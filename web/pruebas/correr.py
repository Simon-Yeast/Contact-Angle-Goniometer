#!/usr/bin/env python3
"""Corre las pruebas de interfaz dentro de un navegador sin ventana.

    pip install playwright && playwright install chromium
    python3 web/pruebas/correr.py            # todas
    python3 web/pruebas/correr.py t8         # una suelta

Cada archivo `tN.js` es una suite: se inyecta dentro de `goniometro.html` ya
construido, llama a las acciones de la interfaz como lo haría un dedo y deja
sus resultados en un <pre id="P">, una línea por comprobación, que empieza por
«ok» o por «FALLA».

Esto no sustituye a `verificar.py`, que compara los NÚMEROS del motor de
JavaScript con los de Python. Esto comprueba la INTERFAZ: que los menús no se
aplasten, que los botones lleven a algún sitio, que los filtros filtren.

Dos de los archivos no son suites normales y se ejecutan igual:

- `audit.js`   recorre todas las pantallas y avisa de cualquier elemento cuyo
               contenido desborde sin poder desplazarse. Ese fallo es mudo —no
               rompe nada, solo monta unas líneas sobre otras— así que hace
               falta una sonda que lo busque a propósito.
- `botones.js` comprueba que toda acción declarada en el HTML existe de verdad
               y que ningún botón se queda sin nada que hacer.

El panel se fija a 1024×600, que es el tamaño real del táctil: varias de las
comprobaciones son de reparto de alto y a otro tamaño no medirían lo mismo.
"""
import asyncio
import re
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent
WEB = RAIZ.parent

ENVOLTORIO = """
<script>
try{
  const st = document.createElement('style');
  st.textContent = '*{transition:none!important;animation:none!important}';
  document.documentElement.appendChild(st);
%s
  /* Se OCULTA el resto de la página, no se borra: vaciar el body dejaba a
     medio camino el código de la página de demostración y soltaba un error
     que no tiene nada que ver con lo que se está probando. */
  const marco = document.getElementById('pantalla').closest('.marco');
  for (const n of [...document.body.children]) if (n !== marco) n.style.display = 'none';
  document.body.style.margin = '0';
  const p = document.getElementById('pantalla');
  p.style.transform = 'none'; p.style.width = '1024px'; p.style.height = '600px';
}catch(e){
  const d = document.createElement('pre'); d.id = 'P';
  d.textContent = 'EXCEPCION ' + e.message + ' | ' + (e.stack || '').split('\\n')[1];
  document.documentElement.appendChild(d);
}
</script>"""


def montar(suite: Path, destino: Path) -> None:
    base = (WEB / "goniometro.html").read_text(encoding="utf-8")
    cuerpo = ENVOLTORIO % suite.read_text(encoding="utf-8")
    destino.write_text(base.replace("</body>", cuerpo + "</body>"), encoding="utf-8")


async def main() -> int:
    from playwright.async_api import async_playwright

    pedidas = sys.argv[1:]
    suites = sorted(p for p in RAIZ.glob("*.js")
                    if not pedidas or p.stem in pedidas)
    if not suites:
        print("No hay ninguna suite con ese nombre.")
        return 2

    tmp = RAIZ / "_montadas"
    tmp.mkdir(exist_ok=True)
    total = fallos = 0

    async with async_playwright() as p:
        nav = await p.chromium.launch()
        for suite in suites:
            pagina = tmp / (suite.stem + ".html")
            montar(suite, pagina)
            pg = await nav.new_page(viewport={"width": 1100, "height": 700})
            informe = False
            errores: list[str] = []
            pg.on("pageerror", lambda e: errores.append(str(e)))
            await pg.goto(pagina.as_uri())
            # Las suites hacen esperas cortas con setTimeout para dejar pintar.
            await pg.wait_for_timeout(900)
            texto = await pg.evaluate(
                "() => (document.getElementById('P') || {}).textContent || ''")
            await pg.close()

            lineas = [l for l in texto.split("\n") if l.strip()]
            # «aviso» es informativo y no cuenta como fallo.
            malas = [l for l in lineas
                     if not l.startswith("ok") and not l.startswith("aviso")]
            # audit.js no es una suite de aprobado/suspenso: es un informe.
            # Hay desbordes conocidos y tolerados —el resumen de la pantalla
            # de preparación recorta unos píxeles del dibujo a propósito, para
            # que la lista de pasos se quede con el alto— así que sus hallazgos
            # se imprimen para mirarlos, pero no tumban la ejecución.
            informe = suite.stem == "audit"
            if informe:
                malas = [l for l in lineas
                         if re.search(r": \d+$", l) and ": ok" not in l]
            total += len(lineas)
            if not informe:
                fallos += len(malas)
            marca = "info " if informe else ("FALLA" if malas else "ok   ")
            cuenta = "pantallas" if informe else "comprobaciones"
            print(f"{marca} {suite.stem:9s} {len(lineas):3d} {cuenta}, "
                  f"{len(malas)} con aviso")
            for l in malas:
                print("        " + l.strip())
            for e in errores:
                print("        error de página: " + e)
                fallos += 1

        await nav.close()

    print(f"\n{total} comprobaciones, {fallos} con aviso")
    return 1 if fallos else 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
