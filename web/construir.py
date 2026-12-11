#!/usr/bin/env python3
"""Arma goniometro.html: un solo archivo, sin red, para abrir en la tablet.

    python3 web/construir.py

Mete los cuatro módulos de JavaScript dentro de la cáscara y escribe el
resultado en la raíz del repositorio. También deja artefacto.html, que es lo
mismo sin <!DOCTYPE>, <html>, <head> ni <body>, que es como lo pide el
publicador de artifacts.
"""
from pathlib import Path

RAIZ = Path(__file__).resolve().parent
MODULOS = ("motor.js", "ensayos.js", "ayuda.js", "interfaz.js")


def main() -> int:
    casc = (RAIZ / "cascara.html").read_text(encoding="utf-8")
    js = "\n".join(f"/* ===== {n} ===== */\n{(RAIZ / n).read_text(encoding='utf-8')}"
                   for n in MODULOS)
    entero = casc.replace("</body>", "<script>\n" + js + "\n</script>\n</body>")
    (RAIZ / "goniometro.html").write_text(entero, encoding="utf-8")

    a = entero.index("<title>")
    b = entero.index("</head>")
    c0 = entero.index("<body>") + len("<body>")
    c1 = entero.rindex("</body>")
    art = ('<meta name="claude:viewport-fit-sides" content="cover">\n'
           + entero[a:b] + "\n" + entero[c0:c1])
    (RAIZ / "artefacto.html").write_text(art, encoding="utf-8")

    print(f"goniometro.html  {len(entero.encode()):>7} bytes")
    print(f"artefacto.html   {len(art.encode()):>7} bytes")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
