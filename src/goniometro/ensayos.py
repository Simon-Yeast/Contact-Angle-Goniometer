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
    quien: str                  # "operador" | "equipo"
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
    duracion = 120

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
        n = self.duracion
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
    duracion = 110

    VOLUMEN = 10.0
    THETA_0 = 32.0
    ALPHA_DESLIZA = 26.0
    INCREMENTO = 0.2625        # 7 micropasos (D-002)

    pasos = (
        Paso("Volumen fijo", "10 µL. El volumen es parte del resultado, no un "
             "detalle de montaje.", "equipo", "volumen_fijo"),
        Paso("Retirar la aguja", "Por completo, y confirmarlo con el final de "
             "carrera.", "operador", "aguja_arriba", bloqueante=True),
        Paso("Inclinar", "7 micropasos por incremento. Esperar estabilidad y "
             "capturar en cada uno.", "equipo", "inclinar"),
        Paso("Detectar el deslizamiento", "Cuando el centroide de la base se "
             "mueve más del umbral.", "equipo", "desliza"),
        Paso("Volver a cero", "Con rampa: ese movimiento sí es largo.",
             "equipo", "home"),
    )

    def estado(self, t: int) -> Estado:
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
    duracion = 90

    V_MIN, V_MAX = 4.0, 12.0
    R_AGUJA = 0.359

    pasos = (
        Paso("Sin portaobjetos", "La gota cuelga libre. Si hay placa, retirarla.",
             "operador", "sin_porta", bloqueante=True),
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
        u = min(t / self.duracion, 1.0)
        v = self.V_MIN + (self.V_MAX - self.V_MIN) * u
        esc = Escena(tipo="pendiente", volumen_ul=v, aguja_r_mm=self.R_AGUJA,
                     sustrato=False, base_rel=0.92)
        p = fisica.pendiente(v, self.R_AGUJA)
        st = Estado(esc, 0, 0, v, 0.0, "colgando", "")
        st.de_mm, st.ds_mm, st.S = p.de_mm, p.ds_mm, p.S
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
