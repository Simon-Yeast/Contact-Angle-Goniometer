"""Reglas visuales de la interfaz. Un solo lugar para todas.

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


Dos fuentes, y las dos tiran en direcciones distintas:

**ISA-101 / High-Performance HMI** (ANSI/ISA-101.01, filosofía del consorcio
ASM) dice que la pantalla en estado normal debe ser **neutra y apagada**, y
que el color se reserva para lo anormal. Si todo está bien, la pantalla no
llama la atención; en el instante en que algo se sale de rango, ese algo
salta. También: nunca codificar solo por color, y que la pantalla siga
siendo legible en escala de grises.

**Investigación de affordance táctil** (Norman; Nielsen Norman Group, 2015)
dice que el diseño plano quitó los indicios de "esto se toca" y que la gente
gasta ~22 % más de tiempo averiguando qué es tocable. Cada elemento
accionable necesita señales **redundantes**: forma, contenedor, contraste.

La tensión entre las dos se resuelve así: **lo accionable lleva contenedor
relleno; lo informativo no lleva contenedor en absoluto.** No es cuestión de
color ni de relieve, sino de una sola regla de forma que no admite dudas.

> La falsa affordance es el error que esto evita: un dato encajonado se ve
> igual que un botón, la persona lo toca, no pasa nada, y deja de confiar en
> lo que sí es tocable. La primera versión de esta pantalla lo tenía: los
> campos de valor llevaban el mismo recuadro de 1 px y el mismo radio que
> los botones.

Sobre el fondo: ISA-101 pide gris neutro, ni blanco ni negro. Aquí se usa un
gris **oscuro** y no claro, a propósito: el instrumento trabaja con control
de iluminación y una pantalla clara al lado de la muestra es una fuente de
luz parásita. Se conserva lo esencial de la regla —neutro, no negro puro—
para que lo anormal tenga contra qué destacar.
"""

from __future__ import annotations

import math

# --- Panel físico ------------------------------------------------------------
# LCD-IPSTOUCH-R7-AT: IPS capacitivo, 1024×600, hasta 5 puntos.
# Área activa 154,21 × 85,92 mm · paso 0,1506 (H) × 0,1432 (V) mm.
# Diagonal real 176,5 mm = 6,95". Los píxeles son 5,2 % más anchos que altos.
ANCHO, ALTO = 1024, 600
AREA_ACTIVA_MM = (154.21, 85.92)
PASO_H_MM = AREA_ACTIVA_MM[0] / ANCHO
PASO_V_MM = AREA_ACTIVA_MM[1] / ALTO


def mm_h(v: float) -> int:
    return round(v / PASO_H_MM)


def mm_v(v: float) -> int:
    return round(v / PASO_V_MM)


def pt(altura_mm: float) -> int:
    return max(6, round(mm_v(altura_mm) * 72 / 96))


# --- Mínimo táctil -----------------------------------------------------------
# Referencias: Material Design 48 dp = 7,62 mm · ISO 9241-9 dedo desnudo 9 mm
# · con guante 12 mm. Es un punto de partida razonable, no un dogma: se ajusta
# cuando se pruebe con el equipo armado y con guante puesto.
TACTIL_MM = 12.0
TACTIL_ALTO = mm_v(TACTIL_MM)        # 84 px
TACTIL_ANCHO = mm_h(TACTIL_MM)       # 80 px

# --- Color -------------------------------------------------------------------
# Normal = neutro. El color aparece solo cuando algo requiere atención.
FONDO = "#242830"        # gris neutro oscuro, no negro
SUPERFICIE = "#2e333d"   # contenedores accionables
VISOR = "#15181d"        # el área de imagen sí va oscura: es video
BORDE = "#454c59"
BORDE_FUERTE = "#5a6372"
TEXTO = "#eceef2"
TEXTO2 = "#a8b0bd"
TEXTO3 = "#79828f"

NEUTRO = "#9aa3b0"       # estado normal: gris, no verde
ATENCION = "#e3b341"     # fuera de rango, revisar
ALARMA = "#f0776c"       # impide medir
DATO = "#7cc5ff"         # valor vivo que se está midiendo

# --- Tipografía, en altura real ---------------------------------------------
TIPO = {
    "titulo":   pt(3.4),
    "valor":    pt(4.0),
    "valor_sm": pt(3.2),
    "etiqueta": pt(2.3),
    "cuerpo":   pt(2.6),
    "boton":    pt(2.9),
}


def css_boton(destructivo: bool = False) -> str:
    """Accionable: contenedor relleno, borde visible, radio consistente.

    Señales redundantes a propósito (relleno + borde + radio + altura fija):
    si una sola se pierde al cambiar el tema o la iluminación, quedan las
    otras. El destructivo no se distingue por color sino por **no llevar
    relleno**, además de ir separado en el layout (Fitts: lo destructivo
    lejos de lo frecuente).
    """
    if destructivo:
        return (f"QPushButton{{background:transparent;color:{TEXTO2};"
                f"border:2px solid {BORDE_FUERTE};border-radius:{mm_v(1.6)}px;"
                f"font-size:{TIPO['boton']}pt}}"
                f"QPushButton:pressed{{background:{SUPERFICIE};color:{ALARMA};"
                f"border-color:{ALARMA}}}")
    return (f"QPushButton{{background:{SUPERFICIE};color:{TEXTO};"
            f"border:1px solid {BORDE_FUERTE};border-top:1px solid {BORDE_FUERTE};"
            f"border-radius:{mm_v(1.6)}px;font-size:{TIPO['boton']}pt;font-weight:600}}"
            f"QPushButton:pressed{{background:{BORDE}}}")


CSS_DATO = "background:transparent;border:none;"
