#!/usr/bin/env python3
"""Comprueba que el motor de JavaScript da los mismos números que el de Python.

    pip install playwright && playwright install chromium
    python3 web/verificar.py

Carga verificar.html en un Chromium sin ventana, corre el barrido de ángulos
con las dos ópticas y los tres ensayos de punta a punta, e imprime los errores
contra la verdad de referencia. Es la única manera honesta de decir qué tan
bien mide el puerto: el navegador no comparte nada con el Python.
"""
import asyncio
from pathlib import Path

RAIZ = Path(__file__).resolve().parent


async def main() -> int:
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        nav = await p.chromium.launch()
        pg = await nav.new_page()
        errs: list[str] = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto((RAIZ / "verificar.html").as_uri())
        for _ in range(60):
            await pg.wait_for_timeout(5000)
            if await pg.evaluate("typeof window.R8 !== 'undefined'"):
                break
        r = await pg.evaluate("window.R8")
        await nav.close()

    if errs:
        print("ERRORES DE JAVASCRIPT:", *errs[:4], sep="\n  ")
        return 1
    if not r:
        print("el verificador no terminó")
        return 1

    print(f"{'óptica':>7}{'V':>4}{'θ':>6}{'alto px':>9}{'medido':>9}{'error':>8}  motivo")
    peor: dict[str, float] = {}
    for x in r["barrido"]:
        if x["med"] is None:
            print(f"{x['op']:>7}{x['v']:>4}{x['t']:>6}{'—':>9}{'—':>9}{'—':>8}  {x['motivo'][:44]}")
            continue
        peor[x["op"]] = max(peor.get(x["op"], 0.0), abs(x["err"]))
        print(f"{x['op']:>7}{x['v']:>4}{x['t']:>6}{x['alto']:>9}{x['med']:>9.2f}{x['err']:>8.2f}")
    print()
    for op, v in peor.items():
        print(f"  peor error {op}: {v:.2f}°")
    print("\nLos tres ensayos con la cámara HQ:")
    for e in r["ens"]:
        print(f"  ensayo {e['k']}: {e['n']} cuadros, {e['porCuadro']} ms por cuadro")
        for fila in (e["res"] or []):
            print(f"     {fila[0]:<26} {fila[1]:<22} real: {fila[2]}")
    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
