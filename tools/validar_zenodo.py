#!/usr/bin/env python3
"""Mide las 20 000 imágenes de Zenodo y compara contra su etiqueta exacta.

    python3 tools/validar_zenodo.py ~/descargas/droplets
    python3 tools/validar_zenodo.py ~/descargas/droplets --limite 300    # prueba rápida
    python3 tools/validar_zenodo.py ~/descargas/droplets --csv out.csv

**Por qué esto importa más que cualquier otra prueba del proyecto.**

Hasta ahora nuestro simulador genera las imágenes y nuestro medidor las mide.
Eso valida la geometría del estimador, no la tubería: los dos lados comparten
el mismo modelo, así que un error de modelo se cancela y no aparece. Es un
lazo cerrado y está señalado como tal en `docs/revision-2026-12.md` §3.1.

Estas imágenes vienen de otra gente, con otro código, y traen cosas que
nuestro simulador no tiene: compresión JPEG, inclinación de platina de hasta
±3°, reflejos, puntos de luz y fondos variables. La etiqueta es exacta por
construcción, porque cada gota se calcula resolviendo Young–Laplace.

> Conjunto: zenodo.org/records/25303637 · CC BY 4.0
> Al publicar cualquier resultado sacado de aquí, hay que citarlo.

**La escala no hace falta.** El ángulo de contacto es invariante a la escala:
θ sale de la forma, no del tamaño. Solo `base_mm` y `alto_mm` dependen de los
µm/px, y aquí no se comprueban. Se pasa 1.0 y los ángulos salen correctos.

**Lo que de verdad se quiere saber**, y que hasta ahora no se podía contestar:

1. El sesgo y la dispersión contra una verdad que no hemos fabricado nosotros.
2. **Si la reja de calidad es honesta.** `RMS_MAXIMO_PX` existe para que el
   equipo diga «no puedo medir esto» en vez de dar un número falso. Con verdad
   independiente se puede por fin medir si rechaza lo malo y deja pasar lo
   bueno, o si rechaza a ciegas. Eso es lo que imprime la tabla del final.
"""

from __future__ import annotations

import argparse
import csv
import math
import sys
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "src"))

# Nombres posibles de las columnas. El conjunto puede cambiarlos entre
# versiones, así que se detectan en vez de darlos por hechos: si falla, lo
# dice con la lista de columnas que sí hay, que es lo único accionable.
COL_ARCHIVO = ("filename", "file", "image", "image_name", "path", "name")
COL_ANGULO = ("contact_angle", "angle", "theta", "contact_angle_deg",
              "ca", "label", "theta_deg")


def _elegir(cabecera: list[str], candidatos: tuple[str, ...], que: str) -> str:
    bajas = {c.lower().strip(): c for c in cabecera}
    for c in candidatos:
        if c in bajas:
            return bajas[c]
    for c in candidatos:                      # por si lleva prefijo o sufijo
        for b, orig in bajas.items():
            if c in b:
                return orig
    raise SystemExit(
        f"No encuentro la columna de {que} en labels.csv.\n"
        f"  Columnas que hay: {', '.join(cabecera)}\n"
        f"  Añade la correcta a COL_{que.upper()} en este archivo.")


def cargar_etiquetas(base: Path, limite: int | None) -> list[tuple[Path, float]]:
    csvs = sorted(base.rglob("labels.csv")) or sorted(base.rglob("*.csv"))
    if not csvs:
        raise SystemExit(f"No hay ningún .csv bajo {base}")
    ruta = csvs[0]
    with ruta.open(newline="", encoding="utf-8") as f:
        filas = list(csv.DictReader(f))
    if not filas:
        raise SystemExit(f"{ruta} está vacío")

    cab = list(filas[0].keys())
    c_arch = _elegir(cab, COL_ARCHIVO, "archivo")
    c_ang = _elegir(cab, COL_ANGULO, "angulo")
    print(f"labels.csv: {ruta.relative_to(base)}  ·  {len(filas)} filas")
    print(f"  archivo → «{c_arch}»   ángulo → «{c_ang}»")

    # Índice de los archivos que hay de verdad, por nombre. El CSV puede
    # traer rutas relativas a una carpeta que al descomprimir quedó en otro
    # sitio; buscar por nombre evita pelearse con eso.
    indice: dict[str, Path] = {}
    for ext in ("*.png", "*.jpg", "*.jpeg", "*.bmp"):
        for p in base.rglob(ext):
            indice.setdefault(p.name, p)
    if not indice:
        raise SystemExit(f"No hay imágenes bajo {base}. ¿Falta descomprimir images.zip?")
    print(f"  imágenes encontradas: {len(indice)}")

    casos, sin_archivo = [], 0
    for fila in filas:
        nombre = Path(str(fila[c_arch]).strip()).name
        p = indice.get(nombre)
        if p is None:
            sin_archivo += 1
            continue
        try:
            casos.append((p, float(fila[c_ang])))
        except (TypeError, ValueError):
            continue
    if sin_archivo:
        print(f"  {sin_archivo} filas del CSV sin imagen en disco (se saltan)")
    if not casos:
        raise SystemExit("Ninguna fila del CSV casa con una imagen en disco.")
    casos.sort(key=lambda c: c[0].name)
    return casos[:limite] if limite else casos


def _medir_uno(arg: tuple[str, float]) -> tuple[float, float, float, bool, str]:
    """Devuelve (θ real, θ medido, rms, válido, motivo). Se ejecuta en otro proceso."""
    import numpy as np
    import cv2
    from goniometro.vision.medicion import medir

    ruta, real = arg
    img = cv2.imread(ruta, cv2.IMREAD_GRAYSCALE)
    if img is None:
        return (real, math.nan, math.nan, False, "no se pudo leer la imagen")
    try:
        # µm/px da igual: el ángulo es invariante a la escala.
        m = medir(np.ascontiguousarray(img), 1.0)
    except Exception as e:                    # noqa: BLE001 — queremos el caso, no el traceback
        return (real, math.nan, math.nan, False, f"excepción: {type(e).__name__}: {e}")
    return (real, m.theta_medio, m.rms_px, m.valido, m.motivo)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("carpeta", type=Path, help="raíz del conjunto descomprimido")
    ap.add_argument("--limite", type=int, default=None, help="medir solo las N primeras")
    ap.add_argument("--csv", type=Path, default=None, help="volcar resultado por imagen")
    ap.add_argument("--procesos", type=int, default=0, help="0 = todos los núcleos")
    a = ap.parse_args()

    import numpy as np

    casos = cargar_etiquetas(a.carpeta, a.limite)
    print(f"\nMidiendo {len(casos)} imágenes…\n")
    t0 = time.time()

    entradas = [(str(p), v) for p, v in casos]
    n_proc = a.procesos or None
    with ProcessPoolExecutor(max_workers=n_proc) as ex:
        res = list(ex.map(_medir_uno, entradas, chunksize=16))

    dt = time.time() - t0
    print(f"Hecho en {dt:.0f} s  ({len(casos)/max(dt,1e-9):.1f} img/s)\n")

    if a.csv:
        with a.csv.open("w", newline="", encoding="utf-8") as f:
            w = csv.writer(f)
            w.writerow(["archivo", "theta_real", "theta_medido", "error", "rms_px",
                        "valido", "motivo"])
            for (p, _), (real, med, rms, ok, mot) in zip(casos, res):
                err = med - real if med == med else ""
                w.writerow([p.name, f"{real:.4f}",
                            f"{med:.4f}" if med == med else "",
                            f"{err:.4f}" if err != "" else "", f"{rms:.4f}",
                            int(ok), mot])
        print(f"Detalle por imagen en {a.csv}\n")

    # ---- por tramo de ángulo -------------------------------------------
    TRAMOS = [(0, 30), (30, 60), (60, 90), (90, 120), (120, 160)]
    print("Error contra la etiqueta exacta, por tramo. Solo las ACEPTADAS:\n")
    print(f"{'tramo':>10} {'n':>6} {'acept':>7} {'sesgo':>9} {'|err| med':>10} "
          f"{'p95':>8} {'peor':>8}")
    print("-" * 62)
    glob_err = []
    for lo, hi in TRAMOS:
        sub = [(r, m, ok) for (r, m, _, ok, _) in res if lo <= r < hi]
        if not sub:
            continue
        buenas = [m - r for r, m, ok in sub if ok and m == m]
        acep = 100.0 * len(buenas) / len(sub)
        if not buenas:
            print(f"{lo:4d}–{hi:<4d} {len(sub):6d} {acep:6.1f}%        — todas rechazadas")
            continue
        e = np.array(buenas)
        glob_err += buenas
        print(f"{lo:4d}–{hi:<4d} {len(sub):6d} {acep:6.1f}% {e.mean():+8.3f}° "
              f"{np.abs(e).mean():9.3f}° {np.percentile(np.abs(e),95):7.3f}° "
              f"{np.abs(e).max():7.3f}°")
    if glob_err:
        g = np.array(glob_err)
        print("-" * 62)
        print(f"{'TODO':>10} {len(res):6d} {100.0*len(g)/len(res):6.1f}% "
              f"{g.mean():+8.3f}° {np.abs(g).mean():9.3f}° "
              f"{np.percentile(np.abs(g),95):7.3f}° {np.abs(g).max():7.3f}°")

    # ---- ¿es honesta la reja? -------------------------------------------
    #
    # Esta es la tabla que no se podía hacer con el simulador propio. La reja
    # de RMS decide si el equipo entrega un número o dice «no puedo». Con
    # verdad independiente se puede ver si acierta al decidir.
    print("\n¿La reja de calidad acierta? (umbral: error > 1,0° se considera malo)\n")
    UM = 1.0
    vp = fp = vn = fn = 0
    for real, med, _rms, ok, _ in res:
        malo = (med != med) or abs(med - real) > UM
        if ok and not malo:
            vn += 1          # acepta y era buena
        elif ok and malo:
            fn += 1          # ACEPTA UNA MALA  ← el caso peligroso
        elif not ok and malo:
            vp += 1          # rechaza y era mala
        else:
            fp += 1          # rechaza una buena (coste: trabajo perdido)
    print(f"  acepta y era buena      {vn:6d}")
    print(f"  rechaza y era mala      {vp:6d}")
    print(f"  rechaza una buena       {fp:6d}   ← cuesta tiempo, no credibilidad")
    print(f"  ACEPTA UNA MALA         {fn:6d}   ← esto es lo grave")
    if vp + fn:
        print(f"\n  de las malas, rechaza el {100.0*vp/(vp+fn):.1f} %")
    if vn + fp:
        print(f"  de las buenas, acepta el  {100.0*vn/(vn+fp):.1f} %")

    # ---- los peores casos, para ir a mirarlos ----------------------------
    peores = sorted(((abs(m - r), p.name, r, m, rms)
                     for (p, _), (r, m, rms, ok, _) in zip(casos, res)
                     if ok and m == m), reverse=True)[:10]
    if peores:
        print("\nLas 10 aceptadas con más error, para ir a mirarlas a mano:\n")
        for err, nom, r, m, rms in peores:
            print(f"  {err:7.3f}°  real {r:6.2f}  medido {m:6.2f}  rms {rms:5.2f}  {nom}")

    motivos: dict[str, int] = {}
    for *_, ok, mot in res:
        if not ok:
            clave = mot.split("(")[0].strip()[:58] or "sin motivo"
            motivos[clave] = motivos.get(clave, 0) + 1
    if motivos:
        print("\nPor qué se rechazaron:\n")
        for mot, n in sorted(motivos.items(), key=lambda x: -x[1]):
            print(f"  {n:6d}  {mot}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
