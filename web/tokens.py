#!/usr/bin/env python3
"""Un solo origen para los tokens visuales: de aquí sale el CSS, y de aquí
saldrá la hoja de Qt del instrumento.

Todo está en MILÍMETROS, no en píxeles, por una razón concreta. La hoja de
estilo de la que venimos está hecha para una pantalla de 7 in de 800 × 480,
que da unos 5,25 px/mm. La nuestra es de 1024 × 600 en 154,21 × 85,92 mm:
6,64 px/mm en horizontal y 6,98 en vertical. El mismo valor en píxeles sale
aquí entre un 26 % y un 33 % más pequeño. Copiar los píxeles habría dado una
interfaz que se ve bien en el monitor y es incómoda en el equipo.

Y hay una segunda razón: los píxeles del panel NO son cuadrados —0,1506 mm de
ancho por 0,1432 de alto— así que un mismo número de píxeles mide distinto
según el eje. Por eso:

  * el espacio y los radios se derivan del eje HORIZONTAL, que es el que
    decide si tres tarjetas caben en 1024 px;
  * el tamaño de letra y las alturas táctiles se derivan del eje VERTICAL,
    que es el que decide si una letra se lee y si un botón se alcanza;
  * lo que tiene que verse CUADRADO o REDONDO —marcas, botones de icono—
    lleva el ancho corregido por `cuadrado()`.

La diferencia entre los dos ejes es del 5,2 %. En un espacio de 3 mm eso no
se percibe; en un círculo de 5 mm sí, porque queda visiblemente ovalado.
"""

from __future__ import annotations

# ---------------------------------------------------------------- el panel
PANEL_MM = (154.21, 85.92)      # área activa del LCD-IPSTOUCH-R7-AT
PANEL_PX = (1024, 600)
PASO_H_MM = PANEL_MM[0] / PANEL_PX[0]      # 0,15059 mm por píxel
PASO_V_MM = PANEL_MM[1] / PANEL_PX[1]      # 0,14320 mm por píxel
ANISO = PASO_V_MM / PASO_H_MM              # 0,9509: cuánto se angosta un cuadrado


def h(mm: float) -> float:
    """Milímetros a píxeles de diseño, eje horizontal."""
    return round(mm / PASO_H_MM, 1)


def v(mm: float) -> float:
    """Milímetros a píxeles de diseño, eje vertical."""
    return round(mm / PASO_V_MM, 1)


def cuadrado(mm: float) -> tuple[float, float]:
    """Ancho y alto en píxeles de diseño de algo que debe verse cuadrado."""
    return h(mm), v(mm)


# ------------------------------------------------------------------ color
#
# Un significado por color, sin excepciones. El acento es solo para la acción
# principal; si todo fuera del color del acento, nada sería principal.
#
# La paleta de GEOMETRÍA es aparte y vive únicamente dentro del visor. Ahí el
# color no indica estado sino qué cosa es cada trazo, y por eso no puede usar
# los tonos de estado: un contorno en ámbar se leería como «atención» y una
# tangente en rojo como «falla». Dos tonos, tres formas de trazo y una
# leyenda debajo.

CLARO = {
    "tinta": "#12333D", "tinta-suave": "#4A6B75", "tinta-tenue": "#8FA6AD",
    "papel": "#F4F8F9", "superficie": "#FFFFFF", "linea": "#E2EEF0",
    "nube": "#D6E3E7", "campo": "#F1F5F7",

    "acento": "#12AEBE", "acento-hondo": "#0B8391",
    "acento-pulsado": "#086672", "acento-nube": "#EEFAFB",

    "ok": "#1F9D6B", "ok-hondo": "#167A53", "ok-nube": "#EFFAF5",
    "pendiente": "#F08A24", "pendiente-hondo": "#B85F0A", "pendiente-nube": "#FFF4E5",
    "falla": "#E8433B", "falla-hondo": "#B3261E", "falla-nube": "#FDECEC",
    "info": "#5B6CD9", "info-hondo": "#3B4AAE", "info-nube": "#F1F3FE",

    # el visor es un recuadro oscuro aunque la interfaz sea clara: la imagen
    # de la cámara es un campo blanco brillante y un marco oscuro la encuadra
    # sin cansar la vista, que es lo que hacen las aplicaciones de cámara
    "visor": "#101C21", "visor-borde": "#24383F",
    "geo-medido": "#FF4FA3", "geo-ref": "#FFB01F", "geo-halo": "#0A1418",

    # Izquierda y derecha tienen color propio, y hacen falta DOS pares: el
    # visor es oscuro y el panel de cifras es claro, asi que el mismo tono
    # necesita una version brillante para la linea sobre la imagen y una
    # oscura para el numero sobre papel. Lo que liga las dos no es el codigo
    # exacto sino el tono: azul a la izquierda, verde azulado a la derecha.
    "geo-izq": "#6E8BFF", "geo-der": "#2FD9C3",
    "lado-izq": "#3B4AAE", "lado-der": "#0E6E7A",
    "lado-izq-nube": "#EEF0FE", "lado-der-nube": "#E6F5F7",
}

OSCURO = {
    "tinta": "#E6F1F3", "tinta-suave": "#A9C0C6", "tinta-tenue": "#7F979E",
    "papel": "#0E1A1E", "superficie": "#15252B", "linea": "#24383F",
    "nube": "#2E464E", "campo": "#1B2D33",

    "acento": "#26BFCF", "acento-hondo": "#1596A4",
    "acento-pulsado": "#0E7480", "acento-nube": "#0F3138",

    "ok": "#3CC48C", "ok-hondo": "#26986A", "ok-nube": "#112B22",
    "pendiente": "#F7A04A", "pendiente-hondo": "#C9781F", "pendiente-nube": "#2E2213",
    "falla": "#FF6B62", "falla-hondo": "#D9443B", "falla-nube": "#3A1E1E",
    "info": "#8A97F0", "info-hondo": "#6472DD", "info-nube": "#1B1F3A",

    "visor": "#0A1317", "visor-borde": "#1C2E35",
    "geo-medido": "#FF6FB4", "geo-ref": "#FFC04A", "geo-halo": "#050C0F",
    "geo-izq": "#8CA3FF", "geo-der": "#4DE4D0",
    "lado-izq": "#8A97F0", "lado-der": "#26BFCF",
    "lado-izq-nube": "#1B1F3A", "lado-der-nube": "#0F3138",
}

# --------------------------------------------------------------- medidas
# Los valores de la hoja original, convertidos a milímetros a 5,25 px/mm y
# redondeados a una retícula de 0,75 mm, que es donde caían casi exactos.

ESPACIO_MM = {1: 0.75, 2: 1.5, 3: 2.25, 4: 3.0, 5: 4.5, 6: 6.0, 7: 9.0}
RADIO_MM = {"s": 1.5, "m": 2.25, "l": 3.0, "xl": 4.5}

LETRA_MM = {
    "xs": 2.50,    # notas y unidades pequeñas
    "s": 2.85,     # etiquetas y botón compacto
    "m": 3.25,     # texto normal y botones
    "l": 3.80,     # título de tarjeta
    "xl": 4.60,    # título de pantalla
    "2xl": 6.10,   # cifra secundaria
    "3xl": 9.10,   # la cifra que fuiste a buscar
}
PESOS = {"texto": 400, "medio": 600, "titulo": 700, "cifra": 600}

TACTO_MM = {
    "toque-min": 9.15,      # nada tocable mide menos
    "boton": 10.70,         # botón normal
    "boton-grande": 13.70,  # acción principal de la pantalla
    "canto": 0.75,          # el canto que se hunde al pulsar
    "barra": 11.45,         # alto de la barra superior
    "icono": 8.30,          # botón redondo de icono. Menos que el mínimo
                            # táctil a propósito: es secundario, va en una
                            # esquina y no tiene vecinos con los que
                            # confundirse. El glifo de dentro sí crece.
    "tecla": 9.20,          # tecla del teclado en pantalla
    "marca": 4.60,          # círculo de palomita o equis
    "marca-chica": 3.15,    # el de dentro de una insignia
    "sello": 19.00,         # el sello grande del resultado
}

SOMBRAS_CLARO = {
    1: "0 1px 2px rgba(18,51,61,.08),0 2px 6px -2px rgba(18,51,61,.12)",
    2: "0 4px 10px -4px rgba(18,51,61,.18),0 10px 24px -12px rgba(18,51,61,.22)",
    3: "0 12px 28px -10px rgba(18,51,61,.28),0 24px 48px -24px rgba(18,51,61,.3)",
}
SOMBRAS_OSCURO = {
    1: "0 1px 2px rgba(0,0,0,.3),0 2px 6px -2px rgba(0,0,0,.4)",
    2: "0 4px 10px -4px rgba(0,0,0,.4),0 10px 24px -12px rgba(0,0,0,.5)",
    3: "0 12px 28px -10px rgba(0,0,0,.5),0 24px 48px -24px rgba(0,0,0,.6)",
}

CURVAS = {
    "curva": "cubic-bezier(.22,.9,.3,1)",
    "rebote": "cubic-bezier(.34,1.5,.5,1)",
}


def _mezcla(a: str, b: str, f: float) -> str:
    """Mezcla dos colores. Reemplaza a `color-mix()` del CSS, que Qt no tiene:
    los valores se precalculan aquí para que la página y el instrumento usen
    exactamente el mismo hexadecimal."""
    ca = [int(a[i:i + 2], 16) for i in (1, 3, 5)]
    cb = [int(b[i:i + 2], 16) for i in (1, 3, 5)]
    return "#" + "".join(f"{round(x * f + y * (1 - f)):02X}" for x, y in zip(ca, cb))


def _bordes(p: dict[str, str]) -> dict[str, str]:
    """El borde interior de una fila de estado: el color del estado al 35 %
    sobre su propio fondo tenue."""
    return {f"{k}-borde": _mezcla(p[k], p[f"{k}-nube"], 0.35)
            for k in ("ok", "pendiente", "falla", "acento", "info")}


def _px(x: float) -> str:
    return f"{x:g}px"


def bloque_color(paleta: dict[str, str], sombras: dict[int, str]) -> str:
    paleta = {**paleta, **_bordes(paleta)}
    lineas = [f"  --{k}:{val};" for k, val in paleta.items()]
    lineas += [f"  --s-{n}:{s};" for n, s in sombras.items()]
    return "\n".join(lineas)


def css() -> str:
    """El CSS de tokens, listo para pegar en la cáscara."""
    medidas = []
    for n, mm in ESPACIO_MM.items():
        medidas.append(f"  --e-{n}:{_px(h(mm))};          /* {mm:g} mm */")
    for n, mm in RADIO_MM.items():
        medidas.append(f"  --r-{n}:{_px(h(mm))};          /* {mm:g} mm */")
    medidas.append("  --r-pildora:999px;")
    for n, mm in LETRA_MM.items():
        medidas.append(f"  --t-{n}:{_px(v(mm))};          /* {mm:g} mm de alto */")
    for n, p in PESOS.items():
        medidas.append(f"  --w-{n}:{p};")
    for n, mm in TACTO_MM.items():
        if n in ("marca", "marca-chica", "sello"):
            a, al = cuadrado(mm)
            medidas.append(f"  --{n}-a:{_px(a)}; --{n}-h:{_px(al)};   /* {mm:g} mm cuadrado */")
        else:
            medidas.append(f"  --{n}:{_px(v(mm))};          /* {mm:g} mm */")
    for n, c in CURVAS.items():
        medidas.append(f"  --{n}:{c};")

    return (
        "/* GENERADO POR ui/tokens.py — no editar a mano.\n"
        f"   Panel {PANEL_MM[0]} × {PANEL_MM[1]} mm, {PANEL_PX[0]} × {PANEL_PX[1]} px.\n"
        f"   Paso de píxel {PASO_H_MM:.5f} × {PASO_V_MM:.5f} mm (anisotropía {ANISO:.4f}).\n"
        "   Espacio y radios del eje horizontal; letra y tacto del vertical. */\n"
        ":root{\n" + bloque_color(CLARO, SOMBRAS_CLARO) + "\n"
        "  --letra:'Lexend',system-ui,sans-serif;\n"
        "  --cifras:'PlexMono',ui-monospace,monospace;\n"
        + "\n".join(medidas) + "\n}\n"
        '@media (prefers-color-scheme:dark){:root:not([data-tema="claro"]){\n'
        + bloque_color(OSCURO, SOMBRAS_OSCURO) + "\n  color-scheme:dark;\n}}\n"
        ':root[data-tema="oscuro"]{\n'
        + bloque_color(OSCURO, SOMBRAS_OSCURO) + "\n  color-scheme:dark;\n}\n"
    )


def tabla() -> str:
    """La traducción, para poder revisarla de un vistazo."""
    f = [f"{'token':<16}{'mm':>7}{'px':>8}{'eje':>6}"]
    for n, mm in LETRA_MM.items():
        f.append(f"{'--t-'+n:<16}{mm:>7.2f}{v(mm):>8.1f}{'vert':>6}")
    for n, mm in TACTO_MM.items():
        f.append(f"{'--'+n:<16}{mm:>7.2f}{v(mm):>8.1f}{'vert':>6}")
    for n, mm in ESPACIO_MM.items():
        f.append(f"{'--e-'+str(n):<16}{mm:>7.2f}{h(mm):>8.1f}{'horiz':>6}")
    return "\n".join(f)


if __name__ == "__main__":
    import pathlib
    import sys
    destino = pathlib.Path(__file__).with_name("tokens.css")
    destino.write_text(css(), encoding="utf-8")
    print(f"{destino.name}: {len(css())} bytes")
    if "-v" in sys.argv:
        print()
        print(tabla())
