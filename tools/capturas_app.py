"""Captura todas las pantallas de la interfaz a PNG, sin escritorio.

╔══════════════════════════════════════════════════════════════════════╗
║  APARIENCIA SUPERADA — diciembre de 2026                             ║
║                                                                      ║
║  Este módulo tiene el diseño ANTERIOR al rediseño: gris sobre gris,  ║
║  sin distinción clara entre lo accionable y lo informativo.          ║
║                                                                      ║
║  El diseño vigente está en  web/  y la tabla de qué sobrevive al     ║
║  porte a Qt, en  web/README.md.                                      ║
║                                                                      ║
║  Lo que NO está superado es la integración con el hardware simulado  ║
║  y la estructura de pantallas: eso sigue siendo la referencia para   ║
║  portar. Lo superado es cómo se ve.                                  ║
╚══════════════════════════════════════════════════════════════════════╝


    QT_QPA_PLATFORM=offscreen python tools/capturas_app.py <carpeta>
"""
from __future__ import annotations
import sys
from pathlib import Path
from PySide6.QtWidgets import QApplication
from goniometro.config import cargar_hardware
from goniometro.sistema import Goniometro
from goniometro.ensayos import ENSAYOS
from goniometro.ui.app import App


def main() -> int:
    dest = Path(sys.argv[1] if len(sys.argv) > 1 else ".")
    dest.mkdir(parents=True, exist_ok=True)
    app = QApplication([])
    with Goniometro.simulado(cargar_hardware()) as g:
        v = App(g); v.show(); app.processEvents()

        def shot(nombre):
            app.processEvents()
            v.grab().save(str(dest / f"{nombre}.png"))
            print(nombre)

        shot("01_inicio")
        v.elegir("A"); shot("02_preparacion")
        for i in (0, 1, 2):
            if i < len(v.prep.marcados) + 3:
                pass
        v.abrir_ayuda(ENSAYOS["A"], 2); shot("03_ayuda_aguja")
        v.abrir_ayuda(ENSAYOS["A"], 5); shot("04_ayuda_anclaje")
        v.ayuda.hide()
        v.correr(); v.curso.reloj.stop()
        for n, t in (("05_ensayoA_avance", 40), ("06_ensayoA_anclada", 84)):
            v.curso.t = t; v.curso.tic(); v.curso.reloj.stop(); shot(n)
        v.ensayo = ENSAYOS["B"]; v.correr(); v.curso.reloj.stop()
        for n, t in (("07_ensayoB_inclinando", 60), ("08_ensayoB_desliza", 104)):
            v.curso.t = t; v.curso.tic(); v.curso.reloj.stop(); shot(n)
        v.abrir_ayuda(ENSAYOS["B"], 2); shot("09_ayuda_inclinar"); v.ayuda.hide()
        v.ensayo = ENSAYOS["C"]; v.correr(); v.curso.reloj.stop()
        v.curso.t = 78; v.curso.tic(); v.curso.reloj.stop(); shot("10_ensayoC_pendiente")
        v.abrir_ayuda(ENSAYOS["C"], 2); shot("11_ayuda_de_ds"); v.ayuda.hide()
        v.mostrar_resultado(ENSAYOS["C"].resumen(v.curso.muestras)); shot("12_resultado")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
