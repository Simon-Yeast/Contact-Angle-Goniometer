"""Pantalla "Ensayo B en curso" (contexto §11.3), contra el hardware simulado.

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


Se puede correr sin nada conectado:

    python -m goniometro.ui.ensayo_b

Toda la interfaz lee del mismo `Goniometro` que usaría el equipo real; lo
único que cambia es que viene de `Goniometro.simulado()`. El indicador de
estabilidad sale del `MonitorEstabilidad` real, así que muestra el
comportamiento de la compuerta de verdad, sesgo del giroscopio incluido
(D-013).

Las reglas visuales están en `estilo.py`, con su razonamiento.
"""

from __future__ import annotations

import math
import sys

from PySide6.QtCore import QPointF, Qt, QTimer
from PySide6.QtGui import QColor, QFont, QPainter, QPainterPath, QPen
from PySide6.QtWidgets import (
    QApplication, QFrame, QGridLayout, QHBoxLayout, QLabel,
    QPushButton, QVBoxLayout, QWidget,
)

from ..config import cargar_hardware
from ..sistema import Goniometro
from .estilo import (
    ALARMA, ANCHO, ALTO, ATENCION, BORDE, BORDE_FUERTE, CSS_DATO, DATO, FONDO,
    NEUTRO, SUPERFICIE, TACTIL_ALTO, TACTIL_ANCHO, TEXTO, TEXTO2, TEXTO3,
    TIPO, VISOR, css_boton, mm_h, mm_v,
)


class VistaGota(QWidget):
    """Dibuja la gota desde su geometría, no un dibujo decorativo.

    El perfil sale del casquete esférico para el ángulo y el volumen
    actuales, así que **la forma dibujada corresponde al número que se
    muestra**. Una maqueta anterior del proyecto rotulaba 24,8° sobre una
    gota dibujada a 49,5°.
    """

    def __init__(self) -> None:
        super().__init__()
        self.theta_izq = 0.0
        self.theta_der = 0.0
        self.volumen_ul = 10.0
        self.inclinacion_deg = 0.0
        self.setMinimumSize(mm_h(88), mm_v(60))

    def radio_mm(self, theta_deg: float) -> float:
        t = math.radians(max(theta_deg, 1.0))
        c = math.cos(t)
        return (self.volumen_ul / ((math.pi / 3) * (2 - 3 * c + c**3))) ** (1 / 3)

    def paintEvent(self, _ev) -> None:  # noqa: N802
        p = QPainter(self)
        p.setRenderHint(QPainter.Antialiasing)
        w, h = self.width(), self.height()
        p.fillRect(self.rect(), QColor(VISOR))

        theta = (self.theta_izq + self.theta_der) / 2 or 1.0
        R = self.radio_mm(theta)
        base_mm = 2 * R * math.sin(math.radians(theta))
        campo_mm = 10.0                      # campo de visión, §4.3
        px_mm = w * 0.76 / campo_mm

        p.save()
        p.translate(w / 2, h * 0.66)

        # La línea base NO se inclina: cámara, luz y vidrio giran como un solo
        # cuerpo rígido (§6.3). En el cuadro de la cámara el vidrio sigue
        # horizontal y lo que se inclina es la gravedad.
        p.setPen(QPen(QColor(BORDE_FUERTE), 2))
        p.drawLine(int(-w * 0.44), 0, int(w * 0.44), 0)

        semibase = base_mm / 2 * px_mm
        altura = R * (1 - math.cos(math.radians(theta))) * px_mm
        ai, ad = math.radians(self.theta_izq), math.radians(self.theta_der)
        t = semibase * 0.55
        ruta = QPainterPath()
        ruta.moveTo(-semibase, 0)
        ruta.cubicTo(QPointF(-semibase + t * math.cos(ai), -t * math.sin(ai)),
                     QPointF(-t, -altura), QPointF(0, -altura))
        ruta.cubicTo(QPointF(t, -altura),
                     QPointF(semibase - t * math.cos(ad), -t * math.sin(ad)),
                     QPointF(semibase, 0))
        ruta.closeSubpath()
        p.setBrush(QColor(124, 197, 255, 48))
        p.setPen(QPen(QColor(DATO), 2))
        p.drawPath(ruta)

        # Tangentes en los puntos de contacto: la pendiente es lo que se mide
        p.setPen(QPen(QColor(ATENCION), 2, Qt.DashLine))
        largo = mm_h(11)
        for signo, a in ((-1, ai), (1, ad)):
            p.drawLine(QPointF(signo * semibase, 0),
                       QPointF(signo * (semibase - largo * math.cos(a)), -largo * math.sin(a)))

        # Gravedad: lo único que se inclina en el cuadro de la cámara
        gx = math.sin(math.radians(self.inclinacion_deg))
        gy = math.cos(math.radians(self.inclinacion_deg))
        ox, oy, L = w * 0.30, -h * 0.34, mm_v(7)
        p.setPen(QPen(QColor(TEXTO3), 2))
        p.drawLine(QPointF(ox, oy), QPointF(ox + L * gx, oy + L * gy))
        for lado in (-1, 1):
            ang = math.atan2(gy, gx) + lado * 2.6
            p.drawLine(QPointF(ox + L * gx, oy + L * gy),
                       QPointF(ox + L * gx + mm_v(2.2) * math.cos(ang),
                               oy + L * gy + mm_v(2.2) * math.sin(ang)))
        p.setFont(QFont("DejaVu Sans", TIPO["etiqueta"]))
        p.drawText(QPointF(ox - mm_h(3.5), oy), "g")
        p.restore()

        # Escala y contexto
        p.setPen(QPen(QColor(TEXTO3), 1))
        p.setFont(QFont("DejaVu Sans", TIPO["etiqueta"]))
        x0, y0, L = mm_h(5), h - mm_v(6), int(px_mm)
        p.drawLine(x0, y0, x0 + L, y0)
        p.drawLine(x0, y0 - 4, x0, y0 + 4)
        p.drawLine(x0 + L, y0 - 4, x0 + L, y0 + 4)
        p.drawText(x0, y0 - mm_v(1.6), "1 mm")
        p.drawText(x0, mm_v(6), f"campo {campo_mm:.0f} mm  ·  base {base_mm:.2f} mm")
        p.end()


class Estabilidad(QFrame):
    """Compuerta de estabilidad, al estilo ISA-101.

    Dos reglas aplicadas: en estado normal el indicador es **neutro**, no
    verde —el color se reserva para lo que requiere atención— y el estado
    nunca se codifica solo por color: siempre hay texto y, además, la barra
    muestra dónde está el valor respecto del umbral, que es la idea del
    *moving analog indicator*: se lee de un vistazo sin leer el número.
    """

    def __init__(self) -> None:
        super().__init__()
        self.setFixedHeight(mm_v(16))
        self.giro = self.umbral = 1.0
        self.estado = "midiendo"
        self.texto = "—"
        self.detalle = ""

    def actualizar(self, estable: bool, llena: bool, giro: float, acel: float,
                   umbral_giro: float, umbral_acel: float) -> None:
        self.giro, self.umbral = giro, umbral_giro
        if not llena:
            self.estado, self.texto = "midiendo", "Midiendo estabilidad"
            self.detalle = "ventana incompleta"
        elif estable:
            self.estado, self.texto = "ok", "Estable"
            self.detalle = f"giro {giro:.2f}°/s · acel {acel:.4f} g"
        else:
            self.estado, self.texto = "alarma", "NO capturar"
            partes = []
            if giro > umbral_giro:
                partes.append(f"giro {giro:.1f} de {umbral_giro}°/s")
            if acel > umbral_acel:
                partes.append(f"acel {acel:.4f} de {umbral_acel} g")
            self.detalle = " · ".join(partes)
        self.update()

    def paintEvent(self, _ev) -> None:  # noqa: N802
        p = QPainter(self)
        p.setRenderHint(QPainter.Antialiasing)
        w, h = self.width(), self.height()
        color = {"ok": NEUTRO, "alarma": ALARMA, "midiendo": ATENCION}[self.estado]

        # Sin contenedor relleno: esto es información, no un botón.
        p.setPen(QPen(QColor(TEXTO2), 1))
        p.drawLine(0, 0, w, 0)

        # Marca de estado: la FORMA cambia, no solo el color (doble codificación)
        cy = mm_v(4.2)
        r = mm_v(1.8)
        p.setPen(QPen(QColor(color), 2))
        p.setBrush(QColor(color) if self.estado != "ok" else Qt.NoBrush)
        if self.estado == "alarma":
            ruta = QPainterPath()                      # triángulo de alerta
            ruta.moveTo(mm_h(1.6), cy + r)
            ruta.lineTo(mm_h(1.6) + r, cy - r)
            ruta.lineTo(mm_h(1.6) + 2 * r, cy + r)
            ruta.closeSubpath()
            p.drawPath(ruta)
        else:
            p.drawEllipse(QPointF(mm_h(1.6) + r, cy), r, r)

        p.setFont(QFont("DejaVu Sans", TIPO["cuerpo"], QFont.Bold))
        p.setPen(QColor(color if self.estado != "ok" else TEXTO))
        p.drawText(mm_h(7), cy + mm_v(1.3), self.texto)
        p.setFont(QFont("DejaVu Sans", TIPO["etiqueta"]))
        p.setPen(QColor(TEXTO3))
        p.drawText(mm_h(7), cy + mm_v(4.6), self.detalle)

        # Barra con banda: dónde está el valor respecto del umbral
        bx, by, bw, bh = mm_h(1.6), h - mm_v(3.4), w - mm_h(3.2), mm_v(1.4)
        p.setPen(Qt.NoPen)
        p.setBrush(QColor(BORDE))
        p.drawRoundedRect(bx, by, bw, bh, bh / 2, bh / 2)
        limite = bw * 0.55                               # el umbral, al 55 % de la barra
        frac = min(self.giro / max(self.umbral, 1e-9), 3.0) / 3.0
        p.setBrush(QColor(color))
        p.drawRoundedRect(bx, by, max(bh, bw * frac), bh, bh / 2, bh / 2)
        p.setPen(QPen(QColor(TEXTO2), 2))
        p.drawLine(int(bx + limite / 1.65), by - 3, int(bx + limite / 1.65), by + bh + 3)
        p.end()


class Dato(QWidget):
    """Informativo: SIN contenedor. Es lo que lo distingue de un botón.

    La regla de la pantalla es una sola y no admite dudas: lo accionable
    lleva contenedor relleno con borde; lo informativo no lleva contenedor
    en absoluto.
    """

    def __init__(self, etiqueta: str, unidad: str = "", grande: bool = False) -> None:
        super().__init__()
        self.setStyleSheet(CSS_DATO)
        self._et = QLabel(etiqueta.upper())
        self._et.setFont(QFont("DejaVu Sans", TIPO["etiqueta"]))
        self._et.setStyleSheet(f"color:{TEXTO3}")
        self._val = QLabel("—")
        self._val.setFont(QFont("DejaVu Sans Mono",
                                TIPO["valor"] if grande else TIPO["valor_sm"], QFont.Bold))
        self._val.setStyleSheet(f"color:{TEXTO}")
        self._unidad = unidad
        col = QVBoxLayout(self)
        col.setContentsMargins(0, 0, 0, 0)
        col.setSpacing(0)
        col.addWidget(self._et)
        col.addWidget(self._val)

    def fijar(self, texto: str, color: str = TEXTO) -> None:
        self._val.setText(f"{texto}{self._unidad}")
        self._val.setStyleSheet(f"color:{color}")


def boton(texto: str, ancho_mm: float, destructivo: bool = False) -> QPushButton:
    b = QPushButton(texto)
    b.setFixedSize(max(mm_h(ancho_mm), TACTIL_ANCHO), TACTIL_ALTO)
    b.setStyleSheet(css_boton(destructivo))
    return b


class PantallaEnsayoB(QWidget):
    def __init__(self, gonio: Goniometro) -> None:
        super().__init__()
        self.g = gonio
        self.setWindowTitle("Goniómetro · Ensayo B")
        self.setFixedSize(ANCHO, ALTO)
        self.setStyleSheet(f"background:{FONDO};color:{TEXTO}")
        self._capturas = 0

        titulo = QLabel("Ensayo B · ángulo de deslizamiento")
        titulo.setFont(QFont("DejaVu Sans", TIPO["titulo"], QFont.Bold))
        self._paso = QLabel("—")
        self._paso.setFont(QFont("DejaVu Sans", TIPO["etiqueta"]))
        self._paso.setStyleSheet(f"color:{TEXTO3}")
        cab = QHBoxLayout()
        cab.addWidget(titulo)
        cab.addStretch()
        cab.addWidget(self._paso)

        self.vista = VistaGota()
        self.estab = Estabilidad()

        self.v = {
            "inclinacion": Dato("Inclinación medida", "°", grande=True),
            "modelo": Dato("Modelo", "°"),
            "theta_izq": Dato("θ izquierda", "°"),
            "theta_der": Dato("θ derecha", "°"),
            "asimetria": Dato("Asimetría", "°"),
            "base": Dato("Ancho de base", " mm"),
            "volumen": Dato("Volumen", " µL"),
            "temperatura": Dato("Temperatura", " °C"),
        }
        rej = QGridLayout()
        rej.setVerticalSpacing(mm_v(3.4))
        rej.setHorizontalSpacing(mm_h(4))
        for i, k in enumerate(self.v):
            rej.addWidget(self.v[k], i // 2, i % 2)

        panel = QVBoxLayout()
        panel.setContentsMargins(mm_h(5), 0, 0, 0)
        panel.addWidget(self.estab)
        panel.addSpacing(mm_v(3))
        panel.addLayout(rej)
        panel.addStretch()
        self._nota = QLabel("")
        self._nota.setFont(QFont("DejaVu Sans", TIPO["etiqueta"]))
        self._nota.setWordWrap(True)
        self._nota.setStyleSheet(f"color:{TEXTO3}")
        panel.addWidget(self._nota)
        caja_panel = QWidget()
        caja_panel.setFixedWidth(mm_h(58))
        caja_panel.setLayout(panel)

        # Lo destructivo va separado de lo frecuente (Fitts), y sin relleno.
        botones = QHBoxLayout()
        botones.setSpacing(mm_h(2.5))
        for t, a in (("Pausar", 22), ("Ajustar línea base", 34)):
            botones.addWidget(boton(t, a))
        botones.addStretch()
        botones.addWidget(boton("Abortar", 22, destructivo=True))

        izq = QVBoxLayout()
        izq.setSpacing(mm_v(3))
        izq.addWidget(self.vista)
        izq.addLayout(botones)
        cuerpo = QHBoxLayout()
        cuerpo.addLayout(izq)
        cuerpo.addWidget(caja_panel)

        raiz = QVBoxLayout(self)
        raiz.setContentsMargins(mm_h(4), mm_v(3), mm_h(4), mm_v(3))
        raiz.addLayout(cab)
        raiz.addSpacing(mm_v(2))
        raiz.addLayout(cuerpo)

        # La ventana tiene que estar llena antes del primer refresco: vacía,
        # `inclinacion_deg()` lanza RuntimeError. Mismo patrón que `volumen_ul`
        # sin calibración — leer un valor sin datos lanza en vez de devolver
        # "sin dato", lo que obliga a la interfaz a conocer el orden de inicio.
        self.g.muestrear_imu(self.g.estabilidad.cfg.ventana_muestras)

        self._reloj = QTimer(self)
        self._reloj.timeout.connect(self.paso)
        self._reloj.start(400)
        self.refrescar()

    def paso(self) -> None:
        """Un incremento de medición: inclinar, esperar estabilidad, capturar."""
        try:
            self.g.rotacion.paso_medicion()
        except Exception as e:                 # límite o enclavamiento
            self._reloj.stop()
            self._nota.setText(f"Detenido: {e}")
            return
        self.g.imu.vibracion_dps = 3.0         # vibración del movimiento
        self.g.muestrear_imu(6)
        self.g.imu.vibracion_dps = 0.0         # se calma al detenerse
        self.g.muestrear_imu(self.g.estabilidad.cfg.ventana_muestras)
        if self.g.estabilidad.estable():
            self._capturas += 1
        self.refrescar()

    def refrescar(self) -> None:
        mon = self.g.estabilidad
        alpha = mon.inclinacion_deg()
        modelo = self.g.rotacion.angulo_modelo_deg
        # θ de ejemplo: el pipeline de visión todavía no existe. Se modela la
        # asimetría que aparece al inclinar, que es el dato del ensayo B.
        self.vista.theta_izq = 32.0 - alpha * 0.45
        self.vista.theta_der = 32.0 + alpha * 0.55
        self.vista.inclinacion_deg = alpha
        th = (self.vista.theta_izq + self.vista.theta_der) / 2
        ancho = 2 * self.vista.radio_mm(th) * math.sin(math.radians(th))

        self.v["inclinacion"].fijar(f"{alpha:.3f}", DATO)
        self.v["modelo"].fijar(f"{modelo:.3f}")
        self.v["theta_izq"].fijar(f"{self.vista.theta_izq:.2f}")
        self.v["theta_der"].fijar(f"{self.vista.theta_der:.2f}")
        asim = abs(self.vista.theta_der - self.vista.theta_izq)
        self.v["asimetria"].fijar(f"{asim:.2f}", ATENCION if asim > 2 else TEXTO)
        self.v["base"].fijar(f"{ancho:.2f}")
        self.v["volumen"].fijar(f"{self.vista.volumen_ul:.1f}")
        self.v["temperatura"].fijar(f"{self.g.imu.leer().temperatura_c:.1f}")

        self.estab.actualizar(mon.estable(), mon.llena(), mon.giro_desv_dps(),
                              mon.acel_desv_g(), mon.cfg.umbral_giro_dps,
                              mon.cfg.umbral_acel_desv_g)
        c = self.g.rotacion.cfg
        self._paso.setText(
            f"{c.incremento_medicion_micropasos} micropasos "
            f"({c.incremento_medicion_micropasos * c.grados_por_micropaso:.4f}°)"
            f"   ·   {self._capturas} capturas")
        desfase = abs(modelo - alpha)
        if desfase > 0.5:
            self._nota.setText(
                f"Modelo e IMU difieren {desfase:.2f}°: posible pérdida de pasos (D-004). "
                f"Hacer home antes del siguiente ensayo.")
            self._nota.setStyleSheet(f"color:{ATENCION}")
        else:
            self._nota.setText(
                "El ángulo reportado viene del acelerómetro, no del conteo de pasos "
                "(D-004). La diferencia entre los dos detecta pasos perdidos.")
            self._nota.setStyleSheet(f"color:{TEXTO3}")
        self.vista.update()


def construir(gonio: Goniometro) -> PantallaEnsayoB:
    return PantallaEnsayoB(gonio)


def main() -> int:
    cfg = cargar_hardware()
    app = QApplication(sys.argv)
    with Goniometro.simulado(cfg) as g:
        g.rotacion.home()
        v = construir(g)
        v.show()
        return app.exec()


if __name__ == "__main__":
    raise SystemExit(main())
