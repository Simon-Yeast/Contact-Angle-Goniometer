"""Captura la interfaz a PNG sin pantalla física, para revisarla desde cualquier parte.

    xvfb-run -a python3 tools/captura.py salida.png [pasos]

Sirve para desarrollar la interfaz en una máquina sin escritorio —un
Codespace, un servidor, esta clase de entorno— y revisar el resultado
como imagen. `pasos` avanza el ensayo simulado antes de capturar, para
ver la pantalla en un estado intermedio y no recién arrancada.
"""
from __future__ import annotations

import sys
from pathlib import Path

from PySide6.QtWidgets import QApplication

from goniometro.config import cargar_hardware
from goniometro.sistema import Goniometro
from goniometro.ui.ensayo_b import construir


def main() -> int:
    salida = Path(sys.argv[1] if len(sys.argv) > 1 else "interfaz.png")
    pasos = int(sys.argv[2]) if len(sys.argv) > 2 else 0
    app = QApplication([])
    with Goniometro.simulado(cargar_hardware()) as g:
        g.rotacion.home()
        v = construir(g)
        v.show()
        app.processEvents()
        for _ in range(pasos):
            v.paso()
        app.processEvents()
        v.grab().save(str(salida))
    print(f"{salida}  ({salida.stat().st_size // 1024} KB)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
