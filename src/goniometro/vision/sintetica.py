"""Cámara sintética: renderiza lo que vería la cámara real.

No es una ilustración. La silueta sale del perfil de Young–Laplace, se
dibuja a la escala en µm/px que corresponda, y se le aplican los efectos
que degradan una imagen de verdad: integración de área del píxel,
desenfoque, caída de iluminación y ruido del sensor.

Sirve para dos cosas distintas:

1. **Desarrollar el pipeline de visión con verdad de referencia.** Se
   sintetiza con θ conocido, se mide, y la diferencia es el error del
   pipeline — separado del error de la cámara, que todavía no existe.
2. **Alimentar la interfaz** sin hardware, para ver la experiencia completa.

El antialiasing se hace supermuestreando ×4 y bajando con INTER_AREA, que
es lo que hace físicamente un sensor: integrar la luz sobre el área del
píxel. Dibujar con LINE_AA daría un borde más barato pero menos fiel, y
aquí el borde ES la medición.
"""

from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np

from .. import fisica

SS = 4          # factor de supermuestreo


_CUADRO = 0


def reiniciar_ruido() -> None:
    """Vuelve el contador de cuadros a cero, para repetir una secuencia."""
    global _CUADRO
    _CUADRO = 0


@dataclass
class Optica:
    """Cómo ve la cámara. Los valores por defecto son los del microscopio USB
    a su resolución anunciada de 1080p."""
    ancho_px: int = 1920
    alto_px: int = 1080
    um_por_px: float = 5.21         # 10 mm de campo en 1920 px
    desenfoque_px: float = 1.0      # sigma del gaussiano, en píxeles finales
    ruido: float = 1.8              # desviación del ruido, en niveles de gris
    fondo: int = 232                # nivel de la retroiluminación
    vineteo: float = 0.10           # caída de luz hacia los bordes
    semilla: int = 0

    @property
    def campo_mm(self) -> float:
        return self.ancho_px * self.um_por_px / 1000.0


# Perfiles para comparar lado a lado.
#
# MICROSCOPIO_USB y MICROSCOPIO_USB_BAJO no son dos cámaras: son el mismo
# microscopio bajo las dos lecturas posibles de su escala, que sigue sin
# medirse (P-01). Se anuncia como 1080p, que sobre el campo de 10 mm da
# 5,21 µm/px; si ese 1080p es interpolado desde 640 px, son 15,62 µm/px.
# El perfil por defecto del equipo es el de 1080p.
MICROSCOPIO_USB = Optica()
MICROSCOPIO_USB_BAJO = Optica(ancho_px=640, alto_px=480, um_por_px=15.62,
                              desenfoque_px=0.9, ruido=2.2)
CAMARA_HQ = Optica(ancho_px=2028, alto_px=1520, um_por_px=4.93,
                   desenfoque_px=1.1, ruido=1.4)


@dataclass
class Escena:
    """Estado físico que se va a fotografiar. Todo en mm y grados."""
    tipo: str = "sesil"                  # "sesil" | "pendiente" | "vacio"
    volumen_ul: float = 10.0
    theta_izq: float = 30.0
    theta_der: float = 30.0
    # altura de la línea base dentro del cuadro, como fracción desde arriba
    base_rel: float = 0.78
    aguja_r_mm: float = 0.359            # 22G, radio externo
    aguja_dentro: bool = False           # ensayo A: la aguja vive en la gota
    aguja_visible: bool = True
    sustrato: bool = True
    desplazamiento_mm: float = 0.0       # la gota deslizándose
    # Altura de la punta de la aguja sobre el vidrio, en mm. Cuando se da,
    # manda sobre el cálculo automático: con ella se anima el retiro de la
    # aguja en el ensayo B, con la gota ya depositada.
    aguja_fondo_mm: float | None = None
    _cache: dict = field(default_factory=dict, repr=False)


def _contorno(esc: Escena):
    """Contorno de la gota en mm, con el origen en el centro de la base."""
    clave = (esc.tipo, round(esc.volumen_ul, 3),
             round(esc.theta_izq, 3), round(esc.theta_der, 3),
             round(esc.aguja_r_mm, 4))
    if clave in esc._cache:
        return esc._cache[clave]
    # Sin líquido no hay forma que integrar, y Young-Laplace no tiene
    # solución para volumen cero: un ensayo empieza con la aguja sola.
    if esc.volumen_ul <= 1e-4:
        res = ([], 0.0, None)
        esc._cache.clear()
        esc._cache[clave] = res
        return res
    if esc.tipo == "pendiente":
        p = fisica.pendiente(esc.volumen_ul, esc.aguja_r_mm)
        izq = [(-x, y) for x, y in p.pts][::-1]
        res = (izq + list(p.pts), p.alto_mm, p)
    elif esc.tipo == "sesil":
        c, ri, rd, h = fisica.sesil_asimetrica(
            esc.volumen_ul, esc.theta_izq, esc.theta_der)
        res = (c, h, (ri, rd))
    else:
        res = ([], 0.0, None)
    esc._cache.clear()
    esc._cache[clave] = res
    return res


def render(esc: Escena, opt: Optica = MICROSCOPIO_USB) -> np.ndarray:
    """Devuelve una imagen uint8 en escala de grises, como la entregaría la cámara."""
    import cv2

    W, H = opt.ancho_px, opt.alto_px
    px_mm = 1000.0 / opt.um_por_px          # píxeles finales por mm
    w, h = W * SS, H * SS
    s = px_mm * SS                           # píxeles supermuestreados por mm
    cx = w / 2.0
    cy = H * esc.base_rel * SS

    lienzo = np.full((h, w), 255, np.uint8)

    contorno, alto_mm, _ = _contorno(esc)
    dx = esc.desplazamiento_mm * s

    # La aguja se dibuja HAYA O NO gota: un ensayo empieza con la aguja
    # puesta y sin líquido, que es lo que se ve en el equipo real antes de
    # dosificar. Antes colgaba del bloque de la gota y el primer cuadro salía
    # vacío.
    r = esc.aguja_r_mm * s
    if esc.tipo == "pendiente":
        cy = H * 0.30 * SS                   # la aguja entra por arriba
    if esc.tipo == "sesil":
        if contorno:
            pts = np.array([[cx + x * s + dx, cy - y * s] for x, y in contorno], np.int32)
            cv2.fillPoly(lienzo, [pts], 0, lineType=cv2.LINE_8)
        if esc.aguja_dentro and esc.aguja_visible:
            if esc.aguja_fondo_mm is not None:
                y_punta = cy - esc.aguja_fondo_mm * s
            elif contorno:
                # se hunde hasta ~la mitad de la gota
                y_punta = cy - alto_mm * s * 0.45
            else:
                y_punta = cy - 0.3 * s       # donde la deja el tope duro
            cv2.rectangle(lienzo, (int(cx + dx - r), 0),
                          (int(cx + dx + r), int(y_punta)), 0, -1)
    elif esc.tipo == "pendiente":
        if contorno:
            y_apice = cy + alto_mm * s
            pts = np.array([[cx + x * s, y_apice - y * s] for x, y in contorno], np.int32)
            cv2.fillPoly(lienzo, [pts], 0, lineType=cv2.LINE_8)
        if esc.aguja_visible:
            cv2.rectangle(lienzo, (int(cx - r), 0), (int(cx + r), int(cy) + 2), 0, -1)
    elif esc.aguja_visible and esc.tipo == "vacio":
        cv2.rectangle(lienzo, (int(cx - r), 0), (int(cx + r), int(cy - 2.0 * s)), 0, -1)

    if esc.sustrato:
        cv2.rectangle(lienzo, (0, int(cy)), (w, h), 40, -1)

    # Integración de área del píxel: es lo que hace el sensor.
    img = cv2.resize(lienzo, (W, H), interpolation=cv2.INTER_AREA)

    # Iluminación: fondo con caída suave hacia los bordes.
    img = img.astype(np.float32) * (opt.fondo / 255.0)
    if opt.vineteo > 0:
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        rr = (((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2)
        img *= (1.0 - opt.vineteo * rr)

    img = np.clip(img, 0, 255).astype(np.uint8)
    if opt.desenfoque_px > 0:
        k = int(opt.desenfoque_px * 6) | 1
        img = cv2.GaussianBlur(img, (k, k), opt.desenfoque_px)
    if opt.ruido > 0:
        # La semilla avanza con cada cuadro. Con una semilla fija, todos los
        # cuadros de un ensayo llevaban el MISMO ruido: promediar N cuadros
        # no lo bajaba y cualquier sesgo que introdujera era repetible.
        # Sigue siendo determinista —el contador arranca en cero y se puede
        # reiniciar con reiniciar_ruido()— pero cada cuadro es independiente.
        global _CUADRO
        _CUADRO += 1
        rng = np.random.default_rng((opt.semilla, _CUADRO))
        ruido = rng.normal(0.0, opt.ruido, img.shape).astype(np.float32)
        img = np.clip(img.astype(np.float32) + ruido, 0, 255).astype(np.uint8)
    return img


def linea_base_px(esc: Escena, opt: Optica = MICROSCOPIO_USB) -> float:
    """Fila exacta de la línea base: la verdad de referencia del pipeline.

    Devuelve lo que de verdad se dibujó, no lo que se pidió. El rectángulo
    del sustrato se traza en coordenadas enteras del lienzo supermuestreado,
    así que la posición real queda cuantizada a 1/SS de píxel final. Declarar
    la pedida en vez de la dibujada metía un sesgo de hasta 0,1 px en la
    verdad de referencia, y con dθ/dδ = 1/r eso ya es una décima de grado.
    """
    # Convención: el centro del píxel i está en la coordenada i.
    # El sustrato empieza en la fila supermuestreada S, así que el borde cae
    # entre S-1 y S, es decir en la coordenada S-0,5 del lienzo. El píxel
    # final 0 promedia las ss 0..SS-1, cuyo centro es (SS-1)/2, de modo que
    # final = (ss - (SS-1)/2)/SS. Sustituyendo: (S - SS/2)/SS.
    S = int(opt.alto_px * esc.base_rel * SS)
    return (S - SS / 2) / SS
