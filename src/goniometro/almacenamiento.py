"""Volúmenes, carpetas y etiquetas: la parte de la interfaz de archivos que
depende del sistema, aislada para poder probarla sin un Pi delante.

Por qué existe este módulo y no está metido en la interfaz: todo lo que la
pantalla de «Ensayos guardados» hace —listar volúmenes, crear carpetas,
copiar, mover, borrar, filtrar por etiqueta— son llamadas al sistema de
archivos, y son justo las que no se pueden probar desde el HTML. Aquí se
escriben una vez, se prueban con `tests/test_almacenamiento.py`, y la
interfaz Qt solo las llama.

TRES DECISIONES, con su razón:

1. **Las etiquetas viven en el encabezado del CSV**, no en una base de datos
   aparte. Es la misma razón por la que ahí van las calibraciones (D-010): un
   archivo copiado a una memoria USB tiene que seguir siendo interpretable en
   otra máquina. Una base de datos se queda en el equipo y el archivo llega
   al computador del estudiante sin saber de qué líquido era.

2. **El índice es un caché, no la fuente.** Releer el encabezado de cada
   archivo al filtrar es barato con decenas de ensayos y deja de serlo con
   miles, así que hay un índice en SQLite; pero se reconstruye leyendo los
   archivos, nunca al revés. Si el índice se pierde o se desincroniza, se
   borra y se vuelve a hacer.

3. **Expulsar es una operación de la interfaz, no del sistema operativo.**
   El núcleo guarda la escritura en caché: tirar de la memoria justo después
   de guardar pierde el archivo. Por eso `expulsar()` hace sync y desmonta, y
   por eso la pantalla tiene un botón para ello.
"""

from __future__ import annotations

import os
import re
import shutil
import sqlite3
import subprocess
from dataclasses import dataclass, field
from pathlib import Path

# Donde udisks2 monta lo que se enchufa, y donde vive lo del propio equipo.
RAIZ_INTERNA = Path("/var/lib/goniometro/ensayos")
PREFIJOS_EXTERNOS = ("/media/", "/run/media/", "/mnt/")


@dataclass
class Volumen:
    id: str
    nombre: str
    ruta: Path
    tipo: str                      # "interno" | "usb"
    carpetas: list[str] = field(default_factory=list)


def _es_removible(dispositivo: str, leer=None) -> bool:
    """¿El dispositivo de bloque es extraíble? Lo dice /sys/block/<x>/removable.

    `dispositivo` llega como /dev/sda1; el archivo cuelga del disco, no de la
    partición, así que hay que quitarle los dígitos del final.
    """
    leer = leer or (lambda p: Path(p).read_text())
    base = os.path.basename(dispositivo)
    if not base.startswith(("sd", "mmcblk", "nvme")):
        return False
    disco = re.sub(r"p?\d+$", "", base)
    try:
        return leer(f"/sys/block/{disco}/removable").strip() == "1"
    except OSError:
        return False


def volumenes_de(montajes: str, removible=_es_removible,
                 raiz_interna: Path = RAIZ_INTERNA) -> list[Volumen]:
    """Los volúmenes visibles, a partir del texto de /proc/mounts.

    Se separa de `volumenes()` para poder probarla con un /proc/mounts
    inventado: en una máquina de desarrollo no hay memorias que enchufar.
    """
    vols = [Volumen("interno", "Almacenamiento principal", raiz_interna, "interno")]
    vistos: set[str] = set()
    for linea in montajes.splitlines():
        campos = linea.split()
        if len(campos) < 3:
            continue
        disp, punto = campos[0], campos[1].replace("\\040", " ")
        if not punto.startswith(PREFIJOS_EXTERNOS) or punto in vistos:
            continue
        if not removible(disp):
            continue
        vistos.add(punto)
        # udisks2 nombra el punto de montaje con la etiqueta del sistema de
        # archivos, así que el nombre que ve el estudiante sale de ahí.
        vols.append(Volumen(f"usb:{punto}", os.path.basename(punto),
                            Path(punto), "usb"))
    return vols


def volumenes() -> list[Volumen]:
    try:
        montajes = Path("/proc/mounts").read_text()
    except OSError:
        montajes = ""
    vols = volumenes_de(montajes)
    for v in vols:
        v.carpetas = carpetas(v)
    return vols


def carpetas(v: Volumen) -> list[str]:
    try:
        return sorted(d.name for d in v.ruta.iterdir() if d.is_dir())
    except OSError:
        return []


# ------------------------------------------------------------- etiquetas
CLAVES = ("liquido", "superficie", "etiquetas")


def etiquetas_de_texto(texto: str) -> dict:
    """Lee las etiquetas del encabezado comentado de un CSV.

    Solo mira las líneas que empiezan por #, y para en la primera que no lo
    hace: el encabezado va arriba y el resto son decenas de miles de filas
    que no hace falta recorrer.
    """
    e = {"liquido": "", "superficie": "", "otras": []}
    for linea in texto.splitlines():
        if not linea.startswith("#"):
            break
        cuerpo = linea[1:].strip()
        for clave in CLAVES:
            m = re.match(rf"{clave}=(.*?)(?:\s\s+\w+=|$)", cuerpo)
            if m:
                valor = m.group(1).strip()
                if clave == "etiquetas":
                    e["otras"] = [x for x in valor.split(";") if x]
                else:
                    e[clave] = valor
                break
    return e


def etiquetas_de(ruta: Path, bytes_cabecera: int = 4096) -> dict:
    """Igual, pero leyendo solo el principio del archivo."""
    try:
        with open(ruta, "r", encoding="utf-8", errors="replace") as f:
            return etiquetas_de_texto(f.read(bytes_cabecera))
    except OSError:
        return {"liquido": "", "superficie": "", "otras": []}


def todas_las_etiquetas(e: dict) -> list[str]:
    return [x for x in (e.get("liquido"), e.get("superficie")) if x] + list(e.get("otras", []))


# ------------------------------------------------------- operaciones de archivo
PROHIBIDOS = r'\/:*?"<>|'


def nombre_seguro(n: str) -> str:
    """Quita lo que FAT32 no admite. Importa: la memoria del estudiante casi
    siempre viene en FAT32 o exFAT, y un nombre con ':' falla al copiar."""
    return "".join(c for c in n if c not in PROHIBIDOS).strip() or "sin_nombre"


def nombre_libre(carpeta: Path, nombre: str) -> Path:
    destino = carpeta / nombre
    if not destino.exists():
        return destino
    tronco, ext = os.path.splitext(nombre)
    for k in range(2, 1000):
        destino = carpeta / f"{tronco} ({k}){ext}"
        if not destino.exists():
            return destino
    raise OSError("demasiadas copias con el mismo nombre")


def guardar(carpeta: Path, nombre: str, texto: str) -> Path:
    """Escribe el CSV y lo baja a disco de verdad.

    El fsync no es paranoia: si el equipo se queda sin corriente —y es un
    equipo de laboratorio con un solo cable— lo que estaba solo en caché se
    pierde, y lo que se pierde es el ensayo que se acaba de medir.
    """
    carpeta.mkdir(parents=True, exist_ok=True)
    destino = nombre_libre(carpeta, nombre_seguro(nombre))
    with open(destino, "w", encoding="utf-8") as f:
        f.write(texto)
        f.flush()
        os.fsync(f.fileno())
    return destino


def copiar(origen: Path, carpeta: Path) -> Path:
    carpeta.mkdir(parents=True, exist_ok=True)
    return Path(shutil.copy2(origen, nombre_libre(carpeta, origen.name)))


def mover(origen: Path, carpeta: Path) -> Path:
    carpeta.mkdir(parents=True, exist_ok=True)
    # shutil.move y no os.rename: entre la microSD y la memoria USB son dos
    # sistemas de archivos distintos y os.rename falla con EXDEV.
    return Path(shutil.move(str(origen), str(nombre_libre(carpeta, origen.name))))


def duplicar(origen: Path) -> Path:
    tronco, ext = os.path.splitext(origen.name)
    return Path(shutil.copy2(origen, nombre_libre(origen.parent, f"{tronco} copia{ext}")))


def expulsar(v: Volumen, correr=subprocess.run) -> tuple[bool, str]:
    """Baja a disco y desmonta. Devuelve si se puede sacar ya."""
    if v.tipo != "usb":
        return False, "Ese volumen no se expulsa."
    os.sync()
    r = correr(["udisksctl", "unmount", "-b", _dispositivo_de(v.ruta)],
               capture_output=True, text=True)
    if r.returncode == 0:
        return True, "Ya se puede sacar la memoria."
    return False, "No se pudo desmontar: " + (r.stderr or "").strip()


def _dispositivo_de(punto: Path) -> str:
    try:
        for linea in Path("/proc/mounts").read_text().splitlines():
            campos = linea.split()
            if len(campos) >= 2 and campos[1].replace("\\040", " ") == str(punto):
                return campos[0]
    except OSError:
        pass
    return str(punto)


# ----------------------------------------------------------------- índice
ESQUEMA = """
CREATE TABLE IF NOT EXISTS ensayo (
  ruta TEXT PRIMARY KEY, nombre TEXT, mtime REAL,
  liquido TEXT, superficie TEXT, otras TEXT);
CREATE INDEX IF NOT EXISTS i_liquido ON ensayo(liquido);
CREATE INDEX IF NOT EXISTS i_superficie ON ensayo(superficie);
"""


def indexar(con: sqlite3.Connection, raices: list[Path]) -> int:
    """Rellena el índice leyendo el encabezado de cada CSV.

    Solo relee los que cambiaron de fecha, así que arrancar la pantalla de
    archivos no cuesta releer todo cada vez.
    """
    con.executescript(ESQUEMA)
    vistos = []
    for raiz in raices:
        if not raiz.exists():
            continue
        for ruta in raiz.rglob("*.csv"):
            vistos.append(str(ruta))
            mt = ruta.stat().st_mtime
            fila = con.execute("SELECT mtime FROM ensayo WHERE ruta=?",
                               (str(ruta),)).fetchone()
            if fila and abs(fila[0] - mt) < 1e-6:
                continue
            e = etiquetas_de(ruta)
            con.execute(
                "INSERT OR REPLACE INTO ensayo VALUES (?,?,?,?,?,?)",
                (str(ruta), ruta.name, mt, e["liquido"], e["superficie"],
                 ";".join(e["otras"])))
    if vistos:
        marcas = ",".join("?" * len(vistos))
        con.execute(f"DELETE FROM ensayo WHERE ruta NOT IN ({marcas})", vistos)
    con.commit()
    return len(vistos)


def buscar(con: sqlite3.Connection, texto: str = "", etiquetas: list[str] | None = None):
    """Nombre o etiqueta que contenga `texto`, y TODAS las etiquetas pedidas."""
    sql = "SELECT ruta, nombre, liquido, superficie, otras FROM ensayo"
    cond, args = [], []
    if texto:
        cond.append("(nombre LIKE ? OR liquido LIKE ? OR superficie LIKE ? OR otras LIKE ?)")
        args += [f"%{texto}%"] * 4
    for e in (etiquetas or []):
        cond.append("(liquido=? OR superficie=? OR otras=? OR otras LIKE ? OR otras LIKE ? OR otras LIKE ?)")
        args += [e, e, e, f"{e};%", f"%;{e}", f"%;{e};%"]
    if cond:
        sql += " WHERE " + " AND ".join(cond)
    return con.execute(sql + " ORDER BY nombre", args).fetchall()
