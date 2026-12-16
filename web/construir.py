#!/usr/bin/env python3
"""Arma goniometro.html: un solo archivo, sin red, para abrir en la tablet.

    python3 ui/construir.py

Mete los tokens, las fuentes en base64 y los cuatro módulos de JavaScript
dentro de la cáscara. También deja artefacto.html, que es lo mismo sin
<!DOCTYPE>, <html>, <head> ni <body>, que es como lo pide el publicador.
"""

from __future__ import annotations

import base64
import pathlib
import re

import tokens

RAIZ = pathlib.Path(__file__).resolve().parent
MODULOS = ("motor.js", "ensayos.js", "dibujos.js", "materiales.js", "interfaz.js", "archivo.js")


def incrustar_fuentes(css: str) -> str:
    """Cambia cada url(fuentes/x.woff2) por su data URI."""
    def uno(m: re.Match[str]) -> str:
        datos = (RAIZ / m.group(1)).read_bytes()
        return "url(data:font/woff2;base64," + base64.b64encode(datos).decode() + ")"
    return re.sub(r"url\((fuentes/[\w.-]+\.woff2)\)", uno, css)


def incrustar_logo(html: str) -> str:
    """El logo de la universidad, en el archivo, para que no dependa de red."""
    datos = (RAIZ / "logo_eia.png").read_bytes()
    uri = "data:image/png;base64," + base64.b64encode(datos).decode()
    return html.replace('src="logo_eia.png"', f'src="{uri}"')


def main() -> int:
    casc = (RAIZ / "cascara.html").read_text(encoding="utf-8")
    casc = casc.replace("/*TOKENS*/", tokens.css())
    casc = incrustar_fuentes(casc)
    casc = incrustar_logo(casc)

    js = "\n".join(
        f"/* ===== {n} ===== */\n{(RAIZ / n).read_text(encoding='utf-8')}"
        for n in MODULOS
    )
    entero = casc.replace("</body>", "<script>\n" + js + "\n</script>\n</body>")
    (RAIZ / "goniometro.html").write_text(entero, encoding="utf-8")

    a = entero.index("<title>")
    b = entero.index("</head>")
    c0 = entero.index("<body>") + len("<body>")
    c1 = entero.rindex("</body>")
    art = ('<meta name="claude:viewport-fit-sides" content="cover">\n'
           + entero[a:b] + "\n" + entero[c0:c1])
    (RAIZ / "artefacto.html").write_text(art, encoding="utf-8")

    print(f"goniometro.html  {len(entero.encode()):>8,} bytes")
    print(f"artefacto.html   {len(art.encode()):>8,} bytes")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
