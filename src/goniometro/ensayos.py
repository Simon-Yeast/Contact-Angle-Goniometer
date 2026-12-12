"""Los tres ensayos como secuencias, y su física evolucionando en el tiempo.

Cada ensayo es una lista de pasos —unos los hace el operador, otros el
software— y una función que, dado el avance, devuelve el estado físico. Ese
estado se le pasa a la cámara sintética, que produce la imagen, y el
pipeline mide sobre esa imagen. El lazo completo, sin hardware.

Los valores "verdaderos" que devuelve cada ensayo son la verdad de
referencia: la interfaz muestra al lado lo medido y lo verdadero, que es
justo lo que no se puede hacer con el equipo real y por eso vale la pena
mientras se desarrolla.
"""

from __future__ import annotations

from dataclasses import dataclass, field

from . import fisica
from .vision.sintetica import Escena


@dataclass(frozen=True)
class Paso:
    titulo: str
    detalle: str
    # "operador"          : lista de verificación, ANTES de empezar
    # "operador-en-curso" : paso tuyo a mitad del ensayo, con el equipo
    #                       esperando (ensayo B: subir la jeringa)
    # "equipo"            : lo hace el instrumento
    quien: str
    grafico: str = ""           # clave de la ilustración de ayuda
    bloqueante: bool = False    # no se puede continuar hasta confirmarlo


@dataclass
class Estado:
    """Lo que está pasando físicamente en este instante."""
    escena: Escena
    theta_izq: float = 0.0
    theta_der: float = 0.0
    volumen_ul: float = 0.0
    inclinacion_deg: float = 0.0
    fase: str = ""
    evento: str = ""            # algo que acaba de ocurrir y hay que marcar


# Los tres ensayos empiezan con la aguja puesta y sin líquido, y dosifican en
# pantalla. En el equipo real lo primero que se ve es la aguja sola, y
# arrancar con la gota ya formada escondía justo el tramo que más condiciona
# la medida: cuánto líquido, a qué velocidad y cómo toca la superficie.
#
# Con la aguja a 0,3 mm del vidrio el líquido toca casi enseguida: una gota
# esférica de 0,359 mm de radio de base a 38° son 0,026 µL, así que el tramo
# colgante dura menos de un cuadro. Se arranca el casquete en 0,05 µL, que es
# el primer volumen cuya base ya cubre el diámetro de la aguja.
V_CONTACTO = 0.05
CUADROS_SECOS = 3      # cuadros de aguja sola antes de que salga líquido


def _rampa_dosis(t: int, dosis: int, v_final: float) -> float:
    """Volumen durante la dosificación inicial, en µL."""
    if t < CUADROS_SECOS:
        return 0.0
    u = (t - CUADROS_SECOS) / (dosis - CUADROS_SECOS)
    return V_CONTACTO + (v_final - V_CONTACTO) * u


class Ensayo:
    clave = ""
    nombre = ""
    pregunta = ""
    resultado = ""
    duracion = 100
    pasos: tuple[Paso, ...] = ()

    def estado(self, t: int) -> Estado:
        raise NotImplementedError

    def resumen(self, muestras: list) -> dict:
        return {}


# ---------------------------------------------------------------- ENSAYO A
class EnsayoA(Ensayo):
    clave = "A"
    nombre = "Avance y retroceso"
    pregunta = "¿Qué tan bien moja este líquido esta superficie?"
    resultado = "θ de avance, θ de retroceso e histéresis"
    duracion = 136
    DOSIS = 16

    THETA_A = 38.0
    THETA_R = 22.0
    V_INICIAL = 3.0
    V_MAX = 12.0

    pasos = (
        Paso("Portaobjetos nuevo", "En la ranura mecanizada, hasta el tope.",
             "operador", "porta", bloqueante=True),
        Paso("Control con agua", "Una gota de agua. Si θ se sale de la banda "
             "conocida, la placa está contaminada.", "equipo", "control"),
        Paso("Bajar la jeringa", "Aguja a 0,3 mm del vidrio, contra el tope duro.",
             "operador", "aguja_abajo", bloqueante=True),
        Paso("Gota inicial", "3 µL. Por debajo de eso la aguja la distorsiona.",
             "equipo", "gota_inicial"),
        Paso("Avanzar", "Dosificar a 0,05 µL/s. La base crece y θ se mantiene.",
             "equipo", "avance"),
        Paso("Invertir", "Retirar líquido. La base se ancla y θ baja.",
             "equipo", "anclaje"),
        Paso("Retroceder", "Cuando θ llega a θ_R la base cede.", "equipo", "retroceso"),
    )

    def estado(self, t: int) -> Estado:
        if t < self.DOSIS:
            # θ se queda en θ_A porque al dosificar la línea de contacto
            # avanza: es el mismo ángulo, solo que todavía no se promedia.
            v = _rampa_dosis(t, self.DOSIS, self.V_INICIAL)
            esc = Escena(tipo="sesil", volumen_ul=v, theta_izq=self.THETA_A,
                         theta_der=self.THETA_A, aguja_dentro=True, base_rel=0.80)
            return Estado(esc, self.THETA_A, self.THETA_A, v, 0.0, "dosificando",
                          "sale" if t == CUADROS_SECOS else "")
        t -= self.DOSIS
        n = self.duracion - self.DOSIS
        avance = min(t, n // 2) / (n // 2)
        if t <= n // 2:
            # crece a θ_A constante
            v = self.V_INICIAL + (self.V_MAX - self.V_INICIAL) * avance
            th = self.THETA_A
            fase, ev = "avance", ""
        else:
            u = (t - n // 2) / (n - n // 2)
            # el volumen baja de forma continua
            v = self.V_MAX - (self.V_MAX - 5.0) * u
            # θ cae de θ_A a θ_R con la base anclada, y luego se queda en θ_R
            ref = fisica.sesil(self.V_MAX, self.THETA_A)
            th_anclado = self._theta_anclada(ref.base_mm, v)
            if th_anclado > self.THETA_R:
                th, fase, ev = th_anclado, "anclada", ""
            else:
                th, fase = self.THETA_R, "retroceso"
                ev = "cede" if th_anclado + 0.6 > self.THETA_R else ""
        esc = Escena(tipo="sesil", volumen_ul=v, theta_izq=th, theta_der=th,
                     aguja_dentro=True, base_rel=0.80)
        return Estado(esc, th, th, v, 0.0, fase, ev)

    @staticmethod
    def _theta_anclada(base_mm: float, volumen_ul: float) -> float:
        """θ de una gota con la base fija y ese volumen. Bisección sobre θ."""
        lo, hi = 1.0, 80.0
        for _ in range(22):
            m = 0.5 * (lo + hi)
            if fisica.sesil_por_base(base_mm, m).volumen_ul < volumen_ul:
                lo = m
            else:
                hi = m
        return 0.5 * (lo + hi)

    def resumen(self, muestras):
        av = [m for m in muestras if m["fase"] == "avance" and m["theta"]]
        re = [m for m in muestras if m["fase"] == "retroceso" and m["theta"]]
        if not av or not re:
            return {}
        ta = sum(m["theta"] for m in av[len(av) // 2:]) / max(1, len(av) - len(av) // 2)
        tr = sum(m["theta"] for m in re) / len(re)
        return {"θ avance": f"{ta:.2f}°", "θ retroceso": f"{tr:.2f}°",
                "Histéresis": f"{ta - tr:.2f}°", "N cuadros": str(len(muestras))}


# ---------------------------------------------------------------- ENSAYO B
class EnsayoB(Ensayo):
    clave = "B"
    nombre = "Ángulo de deslizamiento"
    pregunta = "¿Se escurre el líquido de esta superficie?"
    resultado = "ángulo de deslizamiento (α) al que la gota se escurre"
    duracion = 138
    DOSIS = 16
    RETIRO = 12

    VOLUMEN = 10.0
    THETA_0 = 32.0
    ALPHA_DESLIZA = 26.0
    INCREMENTO = 0.2625        # 7 micropasos (D-002)

    # Antes pedía la aguja arriba ANTES de empezar y el primer paso era
    # dosificar 10 µL: con la aguja arriba no se puede. La aguja sube a mitad
    # del ensayo, ya depositada la gota, y la sube el operador porque el
    # carro de la jeringa es manual (contexto §6.6).
    pasos = (
        Paso("Portaobjetos nuevo", "En la ranura mecanizada, hasta el tope.",
             "operador", "porta", bloqueante=True),
        Paso("Bajar la jeringa", "Aguja a 0,3 mm del vidrio, contra el tope "
             "duro. Hace falta abajo para depositar la gota.",
             "operador", "aguja_abajo", bloqueante=True),
        Paso("Depositar 10 µL", "El volumen es parte del resultado, no un "
             "detalle de montaje. La gota toca el vidrio y se queda adherida.",
             "equipo", "volumen_fijo"),
        Paso("Subir la jeringa", "Despacio y con la gota puesta. El equipo "
             "espera a ES_SYR_UP: sin esa confirmación no inclina.",
             "operador-en-curso", "aguja_arriba"),
        Paso("Inclinar", "7 micropasos por incremento. Esperar estabilidad y "
             "capturar en cada uno.", "equipo", "inclinar"),
        Paso("Detectar el deslizamiento", "Cuando el centroide de la base se "
             "mueve más del umbral.", "equipo", "desliza"),
        Paso("Volver a cero", "Con rampa: ese movimiento sí es largo.",
             "equipo", "home"),
    )

    def estado(self, t: int) -> Estado:
        if t < self.DOSIS:
            v = _rampa_dosis(t, self.DOSIS, self.VOLUMEN)
            esc = Escena(tipo="sesil", volumen_ul=v, theta_izq=self.THETA_0,
                         theta_der=self.THETA_0, aguja_dentro=True, base_rel=0.80)
            return Estado(esc, self.THETA_0, self.THETA_0, v, 0.0, "dosificando",
                          "sale" if t == CUADROS_SECOS else "")
        if t < self.DOSIS + self.RETIRO:
            # La aguja sube con la gota ya depositada y adherida al vidrio. No
            # se deja caer: a 10 µL, un impacto desde cualquier altura la
            # extiende y la hace oscilar, y entonces el θ de partida del que
            # cuelga todo el ensayo no es el de equilibrio. Por eso se
            # deposita por contacto y se retira despacio.
            u = (t - self.DOSIS) / self.RETIRO
            alto = fisica.sesil(self.VOLUMEN, self.THETA_0).alto_mm
            esc = Escena(tipo="sesil", volumen_ul=self.VOLUMEN,
                         theta_izq=self.THETA_0, theta_der=self.THETA_0,
                         aguja_dentro=True, base_rel=0.80,
                         aguja_fondo_mm=alto * 0.45 + (9.0 - alto * 0.45) * u * u)
            fin = t == self.DOSIS + self.RETIRO - 1
            return Estado(esc, self.THETA_0, self.THETA_0, self.VOLUMEN, 0.0,
                          "retirando", "aguja_fuera" if fin else "")
        t -= self.DOSIS + self.RETIRO
        alpha = min(t * self.INCREMENTO, self.ALPHA_DESLIZA + 3 * self.INCREMENTO)
        desliza = alpha >= self.ALPHA_DESLIZA
        k = alpha / self.ALPHA_DESLIZA
        # La platina se inclina hacia la IZQUIERDA, así que la gota baja
        # hacia la izquierda: el lado izquierdo es el de aguas abajo y es el
        # que AVANZA, con el ángulo grande; el derecho es el de aguas arriba
        # y RETROCEDE. Estaba al revés, y con él el sentido del
        # desplazamiento: la gota simulada subía la cuesta.
        ti = self.THETA_0 + 16.0 * k       # cuesta abajo: ángulo de avance
        td = self.THETA_0 - 14.0 * k       # cuesta arriba: de retroceso
        # el desplazamiento se acota: más allá la gota se sale del campo
        desp = 0.0 if not desliza else -min((alpha - self.ALPHA_DESLIZA) * 1.4, 0.6)
        esc = Escena(tipo="sesil", volumen_ul=self.VOLUMEN, theta_izq=ti,
                     theta_der=td, aguja_dentro=False, aguja_visible=False,
                     base_rel=0.80, desplazamiento_mm=desp)
        return Estado(esc, ti, td, self.VOLUMEN, alpha,
                      "desliza" if desliza else "inclinando",
                      "desliza" if desliza and desp < 0.6 else "")

    def resumen(self, muestras):
        for m in muestras:
            if m["fase"] == "desliza":
                # Nombres de la literatura: al inclinar, el lado de aguas
                # abajo avanza y el de aguas arriba retrocede. En el ensayo A
                # sí son izquierda y derecha, porque la gota es simétrica y
                # su diferencia es la comprobación de alineación.
                return {"Ángulo de deslizamiento (α)": f"{m['alpha']:.2f}°",
                        "Volumen de la gota": f"{self.VOLUMEN:.1f} µL",
                        "Ángulo de avance (θ_A)": f"{m['theta_izq']:.2f}°",
                        "Ángulo de retroceso (θ_R)": f"{m['theta_der']:.2f}°",
                        "N cuadros": str(len(muestras))}
        return {}


# ---------------------------------------------------------------- ENSAYO C
class EnsayoC(Ensayo):
    clave = "C"
    nombre = "Tensión superficial"
    pregunta = "¿Cuánto vale γ de este líquido?"
    resultado = "tensión superficial en mN/m"
    duracion = 102
    DOSIS = 12

    V_MIN, V_MAX = 4.0, 12.0
    R_AGUJA = 0.359

    pasos = (
        # El portaobjetos ya no se quita: la gota acaba desprendiéndose y
        # sin nada debajo cae dentro del equipo. Con la jeringa arriba la
        # punta queda decenas de milímetros por encima de la ranura y el
        # campo mide 5,6 mm de alto, así que la bandeja no sale en la imagen.
        Paso("Bandeja de recogida", "Portaobjetos en la ranura con un pañuelo "
             "encima. La gota se desprende al final y tiene que caer ahí, no "
             "dentro del equipo.", "operador", "sin_porta", bloqueante=True),
        Paso("Subir la jeringa", "Hasta ES_SYR_UP. Así la gota cuelga libre y "
             "la bandeja queda fuera del campo.", "operador", "aguja_arriba",
             bloqueante=True),
        Paso("Formar la gota", "Crecer despacio hasta cerca del desprendimiento.",
             "equipo", "colgar"),
        Paso("Medir de y ds", "Diámetro ecuatorial, y diámetro a esa misma "
             "distancia del ápice.", "equipo", "de_ds"),
        Paso("Ajustar Young–Laplace", "De la forma sale el número de Bond y de "
             "ahí γ.", "equipo", "ajuste_yl"),
        Paso("Comparar con la tabla", "Agua a 20 °C son 72,8 mN/m. Si no sale, "
             "el problema está antes.", "equipo", "verificar"),
    )

    def estado(self, t: int) -> Estado:
        # Aquí la aguja empieza sola de verdad: la gota pendiente se forma
        # desde cero, no desde los 4 µL en los que el método empieza a tener
        # algo que medir. Esos cuadros no dan γ y el resumen ya los descarta.
        if t < self.DOSIS:
            v = _rampa_dosis(t, self.DOSIS, self.V_MIN)
        else:
            u = min((t - self.DOSIS) / (self.duracion - self.DOSIS), 1.0)
            v = self.V_MIN + (self.V_MAX - self.V_MIN) * u
        esc = Escena(tipo="pendiente", volumen_ul=v, aguja_r_mm=self.R_AGUJA,
                     sustrato=False, base_rel=0.92)
        # Sin líquido no hay forma que integrar: Young-Laplace no tiene
        # solución para volumen cero y de, ds y S saldrían NaN.
        if v > 1e-4:
            p = fisica.pendiente(v, self.R_AGUJA)
            de, ds, S = p.de_mm, p.ds_mm, p.S
        else:
            de = ds = S = 0.0
        fase = "dosificando" if t < self.DOSIS else "colgando"
        st = Estado(esc, 0, 0, v, 0.0, fase,
                    "sale" if t == CUADROS_SECOS else "")
        st.de_mm, st.ds_mm, st.S = de, ds, S
        return st

    def resumen(self, muestras):
        buenas = [m for m in muestras if m.get("S", 0) > 0.55]
        if not buenas:
            return {}
        u = buenas[-1]
        return {"γ medida": f"{fisica.GAMMA_AGUA * 1000:.1f} mN/m",
                "Valor tabulado": "72,8 mN/m",
                "S = ds/de": f"{u['S']:.3f}",
                "de": f"{u['de']:.3f} mm", "N cuadros": str(len(muestras))}


ENSAYOS = {e.clave: e() for e in (EnsayoA, EnsayoB, EnsayoC)}
