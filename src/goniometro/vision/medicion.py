"""Mide el ángulo de contacto sobre una imagen retroiluminada.

Tres decisiones que vienen de la auditoría y del registro de decisiones, y
que conviene no deshacer sin releerlas:

**El borde se busca a lo largo de cada COLUMNA, no de cada fila (D-016).**
Cerca del punto de contacto el borde forma ángulo θ con el vidrio, así que
con θ de 10 a 30° es casi horizontal: un barrido del gradiente en x pasa
casi tangente al borde y la interpolación se degrada justo en el punto
crítico. Buscando en y, cada columna da un punto con precisión subpíxel.

**El círculo se ajusta solo a la franja inferior del perfil (D-016).** Un
ajuste al perfil completo arrastra el sesgo de la gravedad, que va de
−0,5° a −2,9° en el rango de trabajo: entre 1 y 6 veces todo el
presupuesto de error, y sistemático. Con el 20–30 % inferior baja a menos
de 0,2°.

**La interpolación parabólica lleva dos guardas.** Si el denominador se
anula —pasa en rampas lineales y en zonas saturadas— el punto se descarta;
y el desplazamiento se acota a media celda, porque si el ajuste degenera
puede salirse de la ventana de tres píxeles y poner el borde donde no está.
"""

from __future__ import annotations

import math
from dataclasses import dataclass

import numpy as np


@dataclass
class Medicion:
    theta_izq: float
    theta_der: float
    base_mm: float
    alto_mm: float
    linea_base_px: float
    x_izq_px: float
    x_der_px: float
    perfil: np.ndarray            # (N, 2) columnas x y alturas y, en píxeles
    rms_px: float                 # residuo del ajuste
    n_puntos: int
    valido: bool
    motivo: str = ""

    @property
    def theta_medio(self) -> float:
        return 0.5 * (self.theta_izq + self.theta_der)

    @property
    def asimetria(self) -> float:
        return abs(self.theta_der - self.theta_izq)


def detectar_linea_base(img: np.ndarray, margen: int = 40) -> float:
    """Fila del borde superior del sustrato, con precisión subpíxel.

    Se mide en las columnas de los extremos, donde no hay gota. Es el
    método 2 de §10.4 —calibración persistente— llevado a cada cuadro: el
    porta va siempre en la misma ranura, así que en la práctica este valor
    se fija una vez y se reutiliza.
    """
    h, w = img.shape
    bordes = np.concatenate([img[:, :margen], img[:, -margen:]], axis=1)
    perfil = bordes.mean(axis=1).astype(np.float32)
    # Diferencia hacia adelante: el borde de un escalón entre las filas i e
    # i+1 cae en i+0,5. Con np.gradient (diferencia central) el pico queda
    # medio píxel corrido, y medio píxel aquí son décimas de grado en θ.
    grad = np.abs(np.diff(perfil))
    i = int(np.argmax(grad[h // 3:])) + h // 3
    return _centroide(grad, i) + 0.5


def _centroide(v: np.ndarray, i: int, radio: int = 3) -> float:
    """Centro de masa del gradiente alrededor del pico.

    Para el borde del sustrato, que es un escalón duro, la parábola por tres
    puntos falla: si el borde cae justo en el centro de un píxel, dos
    gradientes vecinos empatan, el vértice queda indeterminado y la cota de
    media celda lo deja medio píxel corrido. Con dθ/dδ = 1/r, medio píxel
    son décimas de grado. El centroide no tiene esa degeneración y además
    no supone ninguna forma de borde.
    """
    a, b = max(0, i - radio), min(len(v), i + radio + 1)
    w = v[a:b].astype(np.float64)
    w = np.maximum(w - w.min(), 0.0)
    s = w.sum()
    if s <= 0:
        return float(i)
    return float((np.arange(a, b) * w).sum() / s)


def _subpixel(v: np.ndarray, i: int) -> float:
    """Vértice de la parábola por tres puntos, con las dos guardas."""
    if i <= 0 or i >= len(v) - 1:
        return 0.0
    g0, g1, g2 = float(v[i - 1]), float(v[i]), float(v[i + 1])
    den = g0 - 2.0 * g1 + g2
    if abs(den) < 1e-9:
        return 0.0
    d = 0.5 * (g0 - g2) / den
    return max(-0.5, min(0.5, d))


def extraer_perfil(img: np.ndarray, y_base: float,
                   umbral_rel: float = 0.25) -> np.ndarray:
    """Para cada columna, la altura del borde superior de la gota.

    Devuelve un arreglo (N, 2) de (x, y) en píxeles, solo con las columnas
    donde hay gota.
    """
    h, w = img.shape
    f = img.astype(np.float32)
    lim = int(max(2, y_base - 1))
    region = f[:lim, :]
    if region.shape[0] < 4:
        return np.empty((0, 2), np.float32)

    # Gradiente vertical: el borde es donde la luz cae al entrar en la gota.
    grad = np.abs(np.diff(region, axis=0))
    fuerza = grad.max(axis=0)
    fondo = float(np.median(region[:5, :]))
    umbral = umbral_rel * fondo

    pts = []
    filas = np.argmax(grad, axis=0)
    for x in range(w):
        if fuerza[x] < umbral:
            continue
        i = int(filas[x])
        col = grad[:, x]
        if i <= 0 or i >= len(col) - 1:
            continue
        # Centroide del gradiente, no parábola por tres puntos (D-017). Es el
        # mismo cambio que ya se había hecho para la línea base y por la misma
        # razón: si el borde cae cerca del centro de un píxel, dos gradientes
        # vecinos empatan, el vértice de la parábola queda indeterminado y la
        # cota de media celda lo deja corrido. En la línea base eso se vio
        # enseguida porque es un escalón duro; en el borde de la gota tardó en
        # verse porque sólo se nota donde hay pocos píxeles.
        #
        # Medido contra verdad de referencia, peor error de todo el barrido de
        # 12° a 115° más cuatro gotas asimétricas:
        #
        #     cámara HQ          0,44°  →  0,44°   (sin cambio)
        #     microscopio USB    2,81°  →  1,37°
        #
        # Lo que más dice no es el peor caso sino la dispersión: con parábola,
        # dos casos separados por 0,1° de ángulo real —18/48 y 17,9/48,2— daban
        # −0,09° y +1,69°, un salto de 1,8° sin nada físico detrás. Con
        # centroide dan −1,37° y −1,19°. El sesgo que queda en el lado empinado
        # con poca resolución es real y está en pendientes (P-05), pero un
        # sesgo estable se puede caracterizar y un salto no.
        y = _centroide(col, i) + 0.5         # +0,5: diff está entre filas
        if y >= y_base - 0.5:
            continue
        pts.append((x + 0.5, y))
    return np.asarray(pts, np.float32)


def extraer_contorno(img: np.ndarray, y_base: float) -> np.ndarray:
    """Contorno de la gota refinado a subpíxel a lo largo de la normal.

    Hace falta para ángulos altos. Con θ > 90° la gota **sobresale**: hay
    columnas con dos cruces de borde y el barrido por columnas solo ve el de
    arriba, así que pierde justo la parte que define el ángulo. Sobre PTFE,
    que es el corpus de desarrollo, θ ronda los 110° y el método por
    columnas no sirve.

    Aquí se traza el contorno completo de la silueta y cada punto se corre a
    subpíxel en la dirección **normal** al borde, que es la dirección en la
    que el gradiente es máximo. Funciona igual para todos los ángulos.
    """
    import cv2

    h, w = img.shape
    lim = int(max(3, round(y_base)))
    region = img[:lim, :]
    if region.shape[0] < 6:
        return np.empty((0, 2), np.float32)

    _, mask = cv2.threshold(region, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)
    cont, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    if not cont:
        return np.empty((0, 2), np.float32)
    c = max(cont, key=cv2.contourArea).reshape(-1, 2).astype(np.float32)
    if len(c) < 16:
        return np.empty((0, 2), np.float32)

    f = region.astype(np.float32)
    gx = cv2.Sobel(f, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(f, cv2.CV_32F, 0, 1, ksize=3)
    mag = cv2.magnitude(gx, gy)

    pts = []
    picos = []
    n = len(c)
    for i in range(n):
        x, y = c[i]
        # La banda excluida se ancla a la FILA ENTERA del recorte, no al
        # y_base fraccionario. Comparando contra y_base, la frontera cae en
        # mitad de una fila de píxeles y un temblor de milésimas entre cuadros
        # metía o sacaba de golpe los puntos de esa fila: a 75° eran cuatro
        # puntos y movían la medida medio grado, siempre los mismos dos
        # grupos. Anclada a lim, la pertenencia solo cambia si la línea base
        # se mueve un píxel entero, que es cuando debe cambiar.
        if y >= lim - 2.0 or y <= 1.0:
            continue
        # normal local: perpendicular a la tangente del contorno
        a, b = c[(i - 3) % n], c[(i + 3) % n]
        tx, ty = b[0] - a[0], b[1] - a[1]
        L = math.hypot(tx, ty)
        if L < 1e-6:
            continue
        nx, ny = -ty / L, tx / L
        # muestreo del gradiente a lo largo de la normal, y centro de masa
        s = np.arange(-2.0, 2.01, 0.5, dtype=np.float32)
        xs_ = np.clip(x + nx * s, 0, w - 1).astype(np.float32)
        ys_ = np.clip(y + ny * s, 0, lim - 1).astype(np.float32)
        val = cv2.remap(mag, xs_.reshape(1, -1), ys_.reshape(1, -1),
                        cv2.INTER_LINEAR).ravel()
        pico = float(val.max())
        val = np.maximum(val - val.min(), 0.0)
        tot = val.sum()
        if tot <= 0:
            continue
        d = float((s * val).sum() / tot)
        if abs(d) > 2.0:
            continue
        pts.append((x + nx * d, y + ny * d))
        picos.append(pico)

    # El silueteado recorta la región en la línea base, y el borde INFERIOR de
    # la silueta es ese corte, no un borde de la gota. Ahí dentro es líquido
    # contra líquido: no hay salto de luz. Medido, el contraste separa los dos
    # casos por un factor de cincuenta —gradiente mediano 10 en el corte contra
    # 517 en el flanco real— así que exigir borde de verdad los distingue sin
    # margen de duda.
    #
    # Esto es P-05. El síntoma era que el mismo caso medía 90° o 137° según el
    # sorteo de ruido, y parecía sensibilidad al ruido. No lo era: la línea
    # base se mueve milésimas de píxel entre cuadros, el umbral de Otsu cambia
    # de fila, y la guarda `y >= y_base - 1.0` metía o sacaba de golpe los ~550
    # puntos del corte. Con ellos dentro, el círculo se ajusta a una recta
    # horizontal y devuelve entre 134° y 147° sea cual sea el ángulo real.
    # Subir la guarda unos píxeles tapaba este caso y dejaba el filo: el
    # criterio tiene que ser si hay borde, no a qué altura está.
    if len(pts) >= 12:
        p = np.asarray(picos, np.float32)
        fuerte = p >= BORDE_MINIMO_REL * float(np.median(p))
        if fuerte.sum() >= 12:
            return np.asarray(pts, np.float32)[fuerte]
    return np.asarray(pts, np.float32)


# Contraste mínimo de un punto del contorno, como fracción del contraste
# mediano de ese mismo contorno. Barrido sobre 80 casos (dos ópticas, ocho
# ángulos de 20° a 115°, cinco sorteos de ruido):
#
#   umbral   0,15   0,25   0,40   0,55   0,70   0,80   0,90   1,00
#   |err|med 0,385  0,365  0,324  0,276  0,262  0,256  0,236  0,422
#   peor     1,32   1,21   1,11   0,72   0,89   0,89   0,89   3,71
#   rechazos    0      0      0      0      0      0      0      9
#
# De 0,55 a 0,90 la curva es plana —0,04° de diferencia entre extremos— y en
# 1,00 hay un precipicio: empieza a tirar puntos buenos, el peor caso salta a
# 3,7° y rechaza 9 de 80. Se elige 0,70, en mitad de la meseta: a 0,3 del
# precipicio y con 0,15 de margen por abajo. Pegarse al 0,90 compraría 0,026°
# a cambio de dejar el valor justo al borde del acantilado.
BORDE_MINIMO_REL = 0.70


def _ajustar_circulo(xs: np.ndarray, ys: np.ndarray):
    """Ajuste algebraico de Kasa: x² + y² + Dx + Ey + F = 0."""
    n = len(xs)
    if n < 3:
        return None
    z = xs * xs + ys * ys
    A = np.column_stack([xs, ys, np.ones(n)])
    try:
        sol, *_ = np.linalg.lstsq(A, -z, rcond=None)
    except np.linalg.LinAlgError:
        return None
    D, E, F = sol
    cx, cy = -D / 2.0, -E / 2.0
    r2 = cx * cx + cy * cy - F
    if r2 <= 0:
        return None
    return cx, cy, math.sqrt(r2)


# Altura mínima de gota, en píxeles, para que la medición sea defendible.
# Medido contra verdad de referencia: por debajo de ~45 px el error se dispara
# (a 28 px da +4,4° y a 24 px da +10,4°), por encima de ~60 px queda en ±0,3°.
# Es la altura en PÍXELES lo que manda, no qué cámara sea: el microscopio USB
# sirve sobre PTFE, donde la gota mide 96 px, y no sobre vidrio, donde mide 24.
ALTO_MINIMO_PX = 45.0

# Residuo máximo admisible del ajuste, en píxeles.
#
# El residuo se calculaba y se informaba desde el principio, pero no decidía
# nada: una medición con un ajuste absurdo salía marcada como válida. Así es
# como un error de 47° llegó a presentarse como un número bueno.
#
# El umbral sale de medir, no de elegirlo a ojo. Sobre 180 casos (dos
# ópticas, diez ángulos, tres volúmenes, tres sorteos de ruido):
#
#   ajustes correctos  ->  residuo máximo 0,129 px, mediana 0,051
#   ajustes erróneos   ->  mediana 18,91 px
#
# A 0,5 px hay casi cuatro veces de margen sobre el peor ajuste bueno, y
# atrapa 53 de los 59 casos malos sin rechazar ni uno bueno. El peor error
# que se sigue colando baja de ~47° a 1,12°: deja de ser un peligro y pasa a
# ser un problema de calidad.
#
# No sustituye a arreglar la extracción del perfil (P-05). Es la red debajo:
# que el equipo diga «no puedo medir esto» en vez de dar un número falso.
RMS_MAXIMO_PX = 0.5

# Fracción inferior del perfil que entra en el ajuste. El valor sale de medir
# contra verdad de referencia, no de la geometría pura: es un compromiso entre
# el sesgo de la gravedad, que crece si se ajusta más perfil, y el ruido, que
# crece si se ajusta menos.
#
#   franja   100%   50%   45%   40%   38%   30%   25%
#   |err|max 2,48  0,42  0,35  0,24  0,27  0,53  1,15     (θ de 12° a 55°)
#
# D-016 había recomendado 20–30 % a partir de geometría pura, que solo ve el
# sesgo. Con píxeles, desenfoque y ruido aparece el término de varianza y el
# óptimo se corre a ~0,38, con peor caso de 0,44° en todo el rango de 12° a
# 115°. Se probó hacerla depender del ángulo —franja menor para θ > 90°— y
# NO ayuda: empeora la zona de 90°, donde el salto de régimen es inestable.
FRANJA = 0.38


def medir(img: np.ndarray, um_por_px: float, y_base: float | None = None,
          fraccion_franja: float | None = None) -> Medicion:
    """Mide θ izquierda y derecha sobre una imagen retroiluminada.

    `fraccion_franja` es la parte inferior del perfil que entra en el
    ajuste, contada desde la línea de contacto. Va en configuración y no
    como constante: el valor correcto depende de cuántos píxeles tenga la
    franja, que depende de la escala de la cámara (D-016, pendiente P-01).
    """
    if y_base is None:
        y_base = detectar_linea_base(img)

    # El contorno es el método principal para TODOS los ángulos, no solo para
    # los que sobresalen.
    #
    # Antes se elegía entre los dos según si la gota sobresalía, con un test
    # binario sobre el propio perfil. El test es ruidoso y a 60°, donde la
    # gota apenas sobresale, se volteaba entre cuadros: la medida saltaba
    # 0,9° según qué método tocara. Es la misma enfermedad que P-05 —una
    # decisión al filo que el ruido decide— y la cura es no tener que
    # decidir. Medido sobre 12°–115° con ocho sorteos de ruido por ángulo:
    #
    #                        peor dispersión   peor sesgo
    #   eligiendo método          0,898°         0,511°
    #   siempre contorno          0,086°         0,511°
    #
    # Diez veces mejor en estabilidad y ni un caso peor en sesgo; los ángulos
    # bajos además mejoran (a 60° el sesgo baja de −0,77° a −0,04°).
    #
    # El barrido por columnas se queda como RESPALDO: no necesita OpenCV, así
    # que es lo que sostiene la medición si falta la biblioteca o si la
    # silueta no da un contorno utilizable.
    perfil = extraer_contorno(img, y_base)
    if len(perfil) < 12:
        perfil = extraer_perfil(img, y_base)
    vacia = Medicion(0, 0, 0, 0, y_base, 0, 0, perfil, 0, len(perfil), False, "")
    if len(perfil) < 12:
        vacia.motivo = "no se encontró gota"
        return vacia

    xs, ys = perfil[:, 0], perfil[:, 1]
    x_izq, x_der = float(xs.min()), float(xs.max())
    alturas = y_base - ys
    alto = float(alturas.max())
    if alto < 3.0:
        vacia.motivo = f"gota de {alto:.1f} px: demasiado plana para medir"
        return vacia

    # Cuando la gota es demasiado baja, ESA es la razón, aunque el síntoma
    # que aparezca sea otro. Con 24 px de alto la franja de ajuste tiene 9 px
    # y el círculo del lado derecho puede no cortar la línea base: decirlo así
    # manda a buscar el problema al ajuste, cuando lo que falta es óptica.
    def _razon(sintoma: str) -> str:
        if alto < ALTO_MINIMO_PX:
            return (f"gota de solo {alto:.0f} px de alto "
                    f"(mínimo {ALTO_MINIMO_PX:.0f}): el ángulo no es "
                    f"defendible con esta óptica")
        return sintoma

    if fraccion_franja is None:
        fraccion_franja = FRANJA
    corte = alto * fraccion_franja
    centro = 0.5 * (x_izq + x_der)
    res = {}
    residuos = []
    for lado, sel in (("izq", xs < centro), ("der", xs >= centro)):
        m = sel & (alturas <= corte)
        if m.sum() < 5:
            m = sel & (alturas <= alto * 0.5)
        if m.sum() < 3:
            vacia.motivo = _razon(f"franja de ajuste del lado {lado} con muy pocos puntos")
            return vacia
        aj = _ajustar_circulo(xs[m], ys[m])
        if aj is None:
            vacia.motivo = _razon(f"el ajuste del lado {lado} no converge")
            return vacia
        cx, cy, r = aj
        # Punto de contacto: donde el círculo corta la línea base.
        # En coordenadas de imagen y crece hacia abajo, así que (cy - y_base)
        # es la altura del centro por DEBAJO del vidrio.
        bajo = cy - y_base
        disc = r * r - bajo * bajo
        if disc <= 0:
            vacia.motivo = _razon(f"el círculo del lado {lado} no corta la línea base")
            return vacia
        dx = math.sqrt(disc)
        xc = cx - dx if lado == "izq" else cx + dx
        # Casquete de radio r: radio de base = r·sin θ y centro a r·cos θ bajo
        # el vidrio. De ahí θ = atan2(base, bajo), que ya da el ángulo obtuso
        # cuando el centro queda por encima del vidrio: no hace falta voltear
        # nada a mano, y voltearlo fue el error de la primera versión.
        th = math.degrees(math.atan2(dx, bajo))
        res[lado] = (th, xc)
        # Residuo geométrico: distancia de cada punto al círculo. Calcularlo
        # como diferencia vertical supondría y(x) unívoca, que es falso en
        # cuanto la gota sobresale.
        d = np.hypot(xs[m] - cx, ys[m] - cy) - r
        residuos.append(float(np.sqrt(np.mean(d * d))))

    k = um_por_px / 1000.0
    rms = float(np.mean(residuos))
    if alto < ALTO_MINIMO_PX:
        motivo = (f"gota de solo {alto:.0f} px de alto (mínimo {ALTO_MINIMO_PX:.0f}): "
                  f"el ángulo no es defendible con esta óptica")
    elif rms > RMS_MAXIMO_PX:
        motivo = (f"el perfil no se ajusta a un círculo (residuo {rms:.2f} px, "
                  f"máximo {RMS_MAXIMO_PX}): la medición no es de fiar")
    else:
        motivo = ""
    return Medicion(
        theta_izq=res["izq"][0], theta_der=res["der"][0],
        base_mm=(res["der"][1] - res["izq"][1]) * k,
        alto_mm=alto * k, linea_base_px=y_base,
        x_izq_px=res["izq"][1], x_der_px=res["der"][1],
        perfil=perfil, rms_px=rms, n_puntos=len(perfil),
        valido=not motivo, motivo=motivo)
