"""Las operaciones de archivo de la pantalla de ensayos guardados.

Lo que se prueba aquí es justo lo que no se puede probar desde el HTML: que
una memoria USB se reconozca y una partición interna no, que las etiquetas
sobrevivan a una copia, que copiar y mover hagan cosas distintas, y que el
índice y el filtro por varias etiquetas devuelvan lo mismo que haría el
recorrido a mano.
"""

import sqlite3
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from goniometro import almacenamiento as al  # noqa: E402

MONTAJES = """\
/dev/mmcblk0p2 / ext4 rw,relatime 0 0
proc /proc proc rw,nosuid 0 0
/dev/mmcblk0p1 /boot/firmware vfat rw,relatime 0 0
/dev/sda1 /media/gonio/KINGSTON\\04032GB vfat rw,nosuid,nodev 0 0
/dev/sdb1 /mnt/respaldo ext4 rw 0 0
"""


def _removible(disp):
    # sda y sdb existen; solo sda es extraíble.
    return disp.startswith("/dev/sda")


def test_solo_lo_extraible_aparece_como_memoria():
    """Un disco fijo montado bajo /mnt no es una memoria del estudiante.

    El filtro no puede ser «está bajo /media o /mnt»: en el Pi, /boot/firmware
    y cualquier respaldo fijo también están montados. Lo que decide es
    /sys/block/<disco>/removable.
    """
    vols = al.volumenes_de(MONTAJES, removible=_removible)
    assert [v.tipo for v in vols] == ["interno", "usb"]
    # el \040 de /proc/mounts es un espacio escapado
    assert vols[1].nombre == "KINGSTON 32GB"
    assert vols[1].ruta == Path("/media/gonio/KINGSTON 32GB")


def test_la_particion_se_resuelve_al_disco():
    """removable cuelga del disco, no de la partición."""
    leido = {}

    def leer(p):
        leido["p"] = p
        return "1\n"

    assert al._es_removible("/dev/sda1", leer) is True
    assert leido["p"] == "/sys/block/sda/removable"
    al._es_removible("/dev/nvme0n1p3", leer)
    assert leido["p"] == "/sys/block/nvme0n1/removable"


CSV = """\
# goniometro de angulo de contacto · Universidad EIA
# ensayo=A (Avance y retroceso)
# fecha=2026-12-12 10:00
# camara=Microscopio USB escala_um_px=5.210
# liquido=Agua destilada  temperatura_C=20,0
# superficie=Vidrio limpio
# etiquetas=control;tesis
captura,fase,theta_izq_deg
0,avance,37.802
1,avance,37.811
"""


def test_las_etiquetas_se_leen_del_encabezado():
    e = al.etiquetas_de_texto(CSV)
    assert e["liquido"] == "Agua destilada"      # no se traga temperatura_C
    assert e["superficie"] == "Vidrio limpio"
    assert e["otras"] == ["control", "tesis"]
    assert al.todas_las_etiquetas(e) == ["Agua destilada", "Vidrio limpio",
                                         "control", "tesis"]


def test_un_csv_sin_etiquetas_no_revienta():
    e = al.etiquetas_de_texto("captura,fase\n0,avance\n")
    assert e == {"liquido": "", "superficie": "", "otras": []}


def test_las_etiquetas_viajan_con_el_archivo(tmp_path):
    """La razón de ponerlas en el CSV: copiar a la memoria no las pierde."""
    interno = tmp_path / "interno" / "Grupo 3"
    usb = tmp_path / "usb" / "Ensayos"
    a = al.guardar(interno, "A_1.csv", CSV)
    b = al.copiar(a, usb)
    assert al.etiquetas_de(b) == al.etiquetas_de(a)


def test_copiar_deja_el_original_y_mover_no(tmp_path):
    origen = tmp_path / "a"
    destino = tmp_path / "b"
    uno = al.guardar(origen, "x.csv", CSV)
    al.copiar(uno, destino)
    assert uno.exists()
    al.mover(uno, destino / "otra")
    assert not uno.exists()
    assert (destino / "otra" / "x.csv").exists()


def test_nunca_se_pisa_un_archivo(tmp_path):
    """Dos ensayos guardados en el mismo minuto tienen el mismo nombre por
    defecto. Si el segundo pisara al primero se perdería una medición."""
    c = tmp_path / "c"
    uno = al.guardar(c, "x.csv", CSV)
    dos = al.guardar(c, "x.csv", CSV)
    assert uno.name == "x.csv" and dos.name == "x (2).csv"
    tres = al.duplicar(uno)
    assert tres.name == "x copia.csv"


def test_nombre_seguro_para_fat32():
    assert al.nombre_seguro('A:1*?.csv') == "A1.csv"
    assert al.nombre_seguro("///") == "sin_nombre"


def _csv(liq, sup, otras=""):
    return (f"# liquido={liq}  temperatura_C=20,0\n# superficie={sup}\n"
            f"# etiquetas={otras}\ncaptura\n0\n")


def test_el_indice_filtra_por_varias_etiquetas(tmp_path):
    raiz = tmp_path / "ensayos"
    al.guardar(raiz / "g1", "uno.csv", _csv("Agua destilada", "PTFE", "control"))
    al.guardar(raiz / "g1", "dos.csv", _csv("Etilenglicol", "PTFE"))
    al.guardar(raiz / "g2", "tres.csv", _csv("Agua destilada", "Vidrio limpio", "tesis"))

    con = sqlite3.connect(":memory:")
    assert al.indexar(con, [raiz]) == 3

    assert len(al.buscar(con, etiquetas=["PTFE"])) == 2
    # dos etiquetas se acumulan con Y, como los chips de la pantalla
    assert [f[1] for f in al.buscar(con, etiquetas=["PTFE", "Agua destilada"])] == ["uno.csv"]
    assert [f[1] for f in al.buscar(con, etiquetas=["tesis"])] == ["tres.csv"]
    # la búsqueda de texto mira el nombre y también las etiquetas
    assert [f[1] for f in al.buscar(con, texto="Etilen")] == ["dos.csv"]
    assert [f[1] for f in al.buscar(con, texto="tres")] == ["tres.csv"]


def test_el_indice_se_pone_al_dia_y_olvida_lo_borrado(tmp_path):
    """El índice es un caché: si el archivo ya no está, deja de aparecer."""
    raiz = tmp_path / "e"
    uno = al.guardar(raiz, "uno.csv", _csv("Agua destilada", "PTFE"))
    con = sqlite3.connect(":memory:")
    al.indexar(con, [raiz])
    assert len(al.buscar(con)) == 1
    uno.unlink()
    al.guardar(raiz, "dos.csv", _csv("Glicerina", "Vidrio limpio"))
    al.indexar(con, [raiz])
    assert [f[1] for f in al.buscar(con)] == ["dos.csv"]


def test_expulsar_hace_sync_y_desmonta():
    llamadas = []

    class R:
        returncode = 0
        stderr = ""

    def correr(cmd, **kw):
        llamadas.append(cmd)
        return R()

    v = al.Volumen("usb:/media/x", "X", Path("/media/x"), "usb")
    ok, _ = al.expulsar(v, correr=correr)
    assert ok and llamadas and llamadas[0][:2] == ["udisksctl", "unmount"]

    interno = al.Volumen("interno", "Principal", Path("/var"), "interno")
    assert al.expulsar(interno, correr=correr)[0] is False
