"""Pantalla "Ensayo B en curso" (contexto §11.3), contra el hardware simulado.

Se puede correr sin nada conectado:

    python -m goniometro.ui.ensayo_b

Toda la interfaz lee del mismo `Goniometro` que usaría el equipo real; lo
único que cambia es que viene de `Goniometro.simulado()`. El indicador de
estabilidad sale de `MonitorEstabilidad`, así que muestra el
comportamiento real de la compuerta, incluido el sesgo del giroscopio
simulado (D-013).

Resolución objetivo 1024×600, la de la pantalla de 7" (§11.4).
"""

from __future__ import annotations

import math
import sys

from PySide6.QtCore import QPointF, QRectF, Qt, QTimer
from PySide6.QtGui import QColor, QFont, QPainter, QPainterPath, QPen
from PySide6.QtWidgets import (
    QApplication, QFrame, QGridLayout, QHBoxLayout, QLabel,
    QPushButton, QVBoxLayout, QWidget,
)

from ..config import cargar_hardware
from ..sistema import Goniometro

ANCHO, ALTO = 1024, 600

# --- Geometría física del panel ---------------------------------------------
#
# LCD-IPSTOUCH-R7-AT: IPS capacitivo, 1024×600, hasta 5 puntos de contacto.
# El área activa de este panel es un dato estándar del fabricante y coincide
# entre Waveshare, Elecrow y Tailor Pixels:
#
#     área activa     154,21 (H) × 85,92 (V) mm
#     paso de píxel   0,1506 (H) × 0,1432 (V) mm
#
# Dos consecuencias que no se ven mirando "1024×600 de 7 pulgadas":
#
#  1. La diagonal real es 176,5 mm = **6,95"**. Las 7 pulgadas son nominales.
#  2. **Los píxeles NO son cuadrados**: son un 5,2% más anchos que altos. El
#     panel es físicamente 16:9 (1,795) pero la rejilla es 15:9 (1,707), así
#     que la imagen sale estirada en horizontal. Un círculo dibujado con el
#     mismo número de píxeles de ancho y alto se ve como una elipse.
#     → **No se juzgan ángulos ni formas a ojo sobre esta pantalla.** La
#       medición se hace sobre la imagen de la cámara, no sobre el display.
AREA_ACTIVA_MM = (154.21, 85.92)
PASO_H_MM = AREA_ACTIVA_MM[0] / ANCHO      # 0,1506
PASO_V_MM = AREA_ACTIVA_MM[1] / ALTO       # 0,1432


def mm_h(valor_mm: float) -> int:
    """Milímetros reales en horizontal → píxeles."""
    return round(valor_mm / PASO_H_MM)


def mm_v(valor_mm: float) -> int:
    """Milímetros reales en vertical → píxeles."""
    return round(valor_mm / PASO_V_MM)


def pt(altura_mm: float) -> int:
    """Altura de letra en mm reales → tamaño de punto para QFont."""
    return max(6, round(mm_v(altura_mm) * 72 / 96))


# --- Mínimo táctil -----------------------------------------------------------
#
# §11.4 decía "botones de 48 px mínimo, se operan con dedo, a veces con
# guante". En este panel 48 px de alto son **6,87 mm**: por debajo de los
# 9 mm de ISO 9241-9 para dedo desnudo, y muy por debajo de lo que pide un
# guante. La regla venía de pensar en 48 **dp** de Android (7,62 mm a 160
# dpi de referencia), no en 48 píxeles físicos.
#
#   objetivo               alto    ancho
#   Material Design 48 dp  53 px   51 px   (7,62 mm)
#   ISO 9241-9 sin guante  63 px   60 px   (9,00 mm)
#   con guante             84 px   80 px   (12,0 mm)
TACTIL_MIN_MM = 12.0
TACTIL_ALTO_PX = mm_v(TACTIL_MIN_MM)       # 84
TACTIL_ANCHO_MIN_PX = mm_h(TACTIL_MIN_MM)  # 80

# Paleta: fondo oscuro para no deslumbrar en un laboratorio con luz baja.
FONDO = "#15181d"
PANEL = "#1e232b"
BORDE = "#2c3340"
TEXTO = "#e6e9ef"
TENUE = "#8b94a3"
VERDE = "#3fb950"
AMBAR = "#d29922"
ROJO = "#f85149"
ACENTO = "#58a6ff"


class VistaGota(QWidget):
    """Dibuja la gota desde su geometría, no un dibujo decorativo.

    El perfil sale del casquete esférico para el ángulo y el volumen
    actuales, así que **la forma dibujada corresponde al número que se
    muestra**. Suena obvio, pero una maqueta anterior del proyecto tenía
    rotulado 24,8° sobre una gota dibujada a 49,5°.
    """

    def __init__(self) -> None:
        super().__init__()
        self.theta_izq = 0.0
        self.theta_der = 0.0
        self.volumen_ul = 10.0
        self.inclinacion_deg = 0.0
        self.setMinimumSize(560, 400)

    def _radio_mm(self, theta_deg: float) -> float:
        t = math.radians(max(theta_deg, 1.0))
        c = math.cos(t)
        f = (math.pi / 3) * (2 - 3 * c + c**3)
        return (self.volumen_ul / f) ** (1 / 3)

    def paintEvent(self, _ev) -> None:  # noqa: N802
        p = QPainter(self)
        p.setRenderHint(QPainter.Antialiasing)
        w, h = self.width(), self.height()
        p.fillRect(self.rect(), QColor("#0b0d11"))

        theta = (self.theta_izq + self.theta_der) / 2 or 1.0
        R = self._radio_mm(theta)
        base_mm = 2 * R * math.sin(math.radians(theta))
        campo_mm = 10.0                      # campo de visión, §4.3
        px_por_mm = w * 0.78 / campo_mm

        cx, cy = w / 2, h * 0.68
        p.save()
        p.translate(cx, cy)

        # La línea base NO se inclina en la imagen: cámara, luz y vidrio giran
        # como un solo cuerpo rígido (§6.3), así que en el cuadro de la cámara
        # el vidrio sigue horizontal y la gota no se mueve. Lo que cambia es la
        # dirección de la gravedad, y por eso la gota se vuelve asimétrica.
        p.setPen(QPen(QColor("#4a5260"), 2))
        p.drawLine(int(-w * 0.45), 0, int(w * 0.45), 0)

        semibase = base_mm / 2 * px_por_mm
        altura = R * (1 - math.cos(math.radians(theta))) * px_por_mm
        ai, ad = math.radians(self.theta_izq), math.radians(self.theta_der)

        # Perfil asimétrico: dos cúbicas tangentes a la base con cada ángulo y
        # horizontales en el ápice, así la forma dibujada corresponde a los
        # números que muestra el panel.
        t = semibase * 0.55
        ruta = QPainterPath()
        ruta.moveTo(-semibase, 0)
        ruta.cubicTo(QPointF(-semibase + t * math.cos(ai), -t * math.sin(ai)),
                     QPointF(-t, -altura), QPointF(0, -altura))
        ruta.cubicTo(QPointF(t, -altura),
                     QPointF(semibase - t * math.cos(ad), -t * math.sin(ad)),
                     QPointF(semibase, 0))
        ruta.closeSubpath()
        p.setBrush(QColor(88, 166, 255, 55))
        p.setPen(QPen(QColor(ACENTO), 2))
        p.drawPath(ruta)

        # Tangentes en los puntos de contacto: es la pendiente lo que se mide
        p.setPen(QPen(QColor(AMBAR), 1, Qt.DashLine))
        largo = 78
        for signo, a in ((-1, ai), (1, ad)):
            p.drawLine(QPointF(signo * semibase, 0),
                       QPointF(signo * (semibase - largo * math.cos(a)), -largo * math.sin(a)))

        # Gravedad: lo único que realmente se inclina en el cuadro de la cámara
        gx = math.sin(math.radians(self.inclinacion_deg))
        gy = math.cos(math.radians(self.inclinacion_deg))
        ox, oy = w * 0.32, -h * 0.30
        p.setPen(QPen(QColor(TENUE), 2))
        p.drawLine(QPointF(ox, oy), QPointF(ox + 46 * gx, oy + 46 * gy))
        for lado in (-1, 1):
            ang = math.atan2(gy, gx) + lado * 2.6
            p.drawLine(QPointF(ox + 46 * gx, oy + 46 * gy),
                       QPointF(ox + 46 * gx + 11 * math.cos(ang), oy + 46 * gy + 11 * math.sin(ang)))
        p.setFont(QFont("DejaVu Sans", pt(2.3)))
        p.drawText(QPointF(ox - 12, oy - 8), "g")
        p.restore()

        # Escala
        p.setPen(QPen(QColor(TENUE), 1))
        p.setFont(QFont("DejaVu Sans", pt(2.3)))
        largo_px = int(px_por_mm)
        x0, y0 = int(w * 0.06), int(h * 0.93)
        p.drawLine(x0, y0, x0 + largo_px, y0)
        p.drawLine(x0, y0 - 4, x0, y0 + 4)
        p.drawLine(x0 + largo_px, y0 - 4, x0 + largo_px, y0 + 4)
        p.drawText(x0, y0 - 8, "1 mm")
        p.drawText(int(w * 0.06), int(h * 0.08),
                   f"campo {campo_mm:.0f} mm · base {base_mm:.2f} mm")
        p.end()


class Indicador(QFrame):
    """Aviso de estabilidad, al estilo del estabilizador de una cámara."""

    def __init__(self) -> None:
        super().__init__()
        self.setFixedHeight(mm_v(11.0))
        self._punto = QLabel("●")
        self._punto.setFont(QFont("DejaVu Sans", pt(4.2)))
        self._titulo = QLabel("—")
        self._titulo.setFont(QFont("DejaVu Sans", pt(2.9), QFont.Bold))
        self._detalle = QLabel("")
        self._detalle.setFont(QFont("DejaVu Sans", pt(2.3)))
        self._detalle.setStyleSheet(f"color:{TENUE}")
        col = QVBoxLayout()
        col.setSpacing(0)
        col.addWidget(self._titulo)
        col.addWidget(self._detalle)
        fila = QHBoxLayout(self)
        fila.setContentsMargins(12, 6, 12, 6)
        fila.addWidget(self._punto)
        fila.addLayout(col)
        fila.addStretch()

    def actualizar(self, estable: bool, llena: bool, giro: float, acel: float,
                   umbral_giro: float, umbral_acel: float) -> None:
        if not llena:
            color, titulo = AMBAR, "Midiendo…"
            detalle = "ventana de estabilidad incompleta"
        elif estable:
            color, titulo = VERDE, "Estable · capturar"
            detalle = f"giro {giro:.2f}°/s · acel {acel:.4f} g"
        else:
            color, titulo = ROJO, "Movimiento · NO capturar"
            culpa = []
            if giro > umbral_giro:
                culpa.append(f"giro {giro:.2f} > {umbral_giro}°/s")
            if acel > umbral_acel:
                culpa.append(f"acel {acel:.4f} > {umbral_acel} g")
            detalle = " · ".join(culpa)
        self._punto.setStyleSheet(f"color:{color}")
        self._titulo.setStyleSheet(f"color:{color}")
        self._titulo.setText(titulo)
        self._detalle.setText(detalle)
        self.setStyleSheet(
            f"QFrame{{background:{PANEL};border:1px solid {color};border-radius:6px}}")


class Valor(QWidget):
    def __init__(self, etiqueta: str, unidad: str = "") -> None:
        super().__init__()
        self._et = QLabel(etiqueta)
        self._et.setFont(QFont("DejaVu Sans", pt(2.3)))
        self._et.setStyleSheet(f"color:{TENUE}")
        self._val = QLabel("—")
        self._val.setFont(QFont("DejaVu Sans Mono", pt(4.0), QFont.Bold))
        self._val.setStyleSheet(f"color:{TEXTO}")
        self._unidad = unidad
        col = QVBoxLayout(self)
        col.setContentsMargins(0, 2, 0, 2)
        col.setSpacing(0)
        col.addWidget(self._et)
        col.addWidget(self._val)

    def fijar(self, texto: str, color: str = TEXTO) -> None:
        self._val.setText(f"{texto}{self._unidad}")
        self._val.setStyleSheet(f"color:{color}")


class PantallaEnsayoB(QWidget):
    def __init__(self, gonio: Goniometro) -> None:
        super().__init__()
        self.g = gonio
        self.setWindowTitle("Goniómetro · Ensayo B")
        self.setFixedSize(ANCHO, ALTO)
        self.setStyleSheet(f"background:{FONDO};color:{TEXTO}")
        self._capturas = 0

        titulo = QLabel("Ensayo B · ángulo de deslizamiento")
        titulo.setFont(QFont("DejaVu Sans", pt(3.4), QFont.Bold))
        self._paso = QLabel("—")
        self._paso.setFont(QFont("DejaVu Sans", pt(2.6)))
        self._paso.setStyleSheet(f"color:{TENUE}")
        cab = QHBoxLayout()
        cab.addWidget(titulo)
        cab.addStretch()
        cab.addWidget(self._paso)

        self.vista = VistaGota()
        self.indicador = Indicador()

        self.v = {
            "inclinacion": Valor("Inclinación · IMU", "°"),
            "modelo": Valor("Modelo de pasos", "°"),
            "theta_izq": Valor("θ izquierda", "°"),
            "theta_der": Valor("θ derecha", "°"),
            "asimetria": Valor("Asimetría", "°"),
            "base": Valor("Ancho de base", " mm"),
            "volumen": Valor("Volumen", " µL"),
            "temperatura": Valor("Temperatura", " °C"),
        }
        rej = QGridLayout()
        rej.setVerticalSpacing(10)
        for i, k in enumerate(self.v):
            rej.addWidget(self.v[k], i // 2, i % 2)

        panel = QFrame()
        panel.setStyleSheet(
            f"QFrame{{background:{PANEL};border:1px solid {BORDE};border-radius:6px}}")
        panel.setFixedWidth(mm_h(54))
        pcol = QVBoxLayout(panel)
        pcol.setContentsMargins(16, 12, 16, 12)
        pcol.addWidget(self.indicador)
        pcol.addSpacing(8)
        pcol.addLayout(rej)
        pcol.addStretch()
        self._nota = QLabel("")
        self._nota.setFont(QFont("DejaVu Sans", pt(2.3)))
        self._nota.setWordWrap(True)
        self._nota.setStyleSheet(f"color:{TENUE}")
        pcol.addWidget(self._nota)

        botones = QHBoxLayout()
        for texto, ancho_mm in (("Pausar", 24), ("Ajustar línea base", 36), ("Abortar", 24)):
            b = QPushButton(texto)
            # Alto 12 mm reales (84 px): operable con guante. Ver TACTIL_MIN_MM.
            b.setFixedSize(max(mm_h(ancho_mm), TACTIL_ANCHO_MIN_PX), TACTIL_ALTO_PX)
            b.setStyleSheet(
                f"QPushButton{{background:{PANEL};color:{TEXTO};"
                f"border:1px solid {BORDE};border-radius:6px;font-size:%dpx}}" % mm_v(2.6))
            botones.addWidget(b)
        botones.addStretch()

        izq = QVBoxLayout()
        izq.addWidget(self.vista)
        izq.addLayout(botones)
        cuerpo = QHBoxLayout()
        cuerpo.addLayout(izq)
        cuerpo.addWidget(panel)

        raiz = QVBoxLayout(self)
        raiz.setContentsMargins(18, 14, 18, 14)
        raiz.addLayout(cab)
        raiz.addSpacing(6)
        raiz.addLayout(cuerpo)

        # Hay que llenar la ventana antes del primer refresco: con la ventana
        # vacía, `inclinacion_deg()` lanza RuntimeError. Mismo patrón que
        # `volumen_ul` sin calibración (auditoría, detalles menores): leer un
        # valor sin datos lanza excepción en vez de devolver "sin dato", lo que
        # obliga a la interfaz a conocer el orden de inicialización.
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
        # Vibración durante el movimiento, que se calma al detenerse.
        self.g.imu.vibracion_dps = 3.0
        self.g.muestrear_imu(6)
        self.g.imu.vibracion_dps = 0.0
        self.g.muestrear_imu(self.g.estabilidad.cfg.ventana_muestras)
        if self.g.estabilidad.estable():
            self._capturas += 1
        self.refrescar()

    def refrescar(self) -> None:
        est, mon = self.g.estabilidad, self.g.estabilidad
        alpha = est.inclinacion_deg()
        modelo = self.g.rotacion.angulo_modelo_deg
        # θ de ejemplo: el pipeline de visión todavía no existe. Se modela la
        # asimetría que aparece al inclinar, que es el dato del ensayo B.
        base_th = 32.0
        self.vista.theta_izq = base_th - alpha * 0.45
        self.vista.theta_der = base_th + alpha * 0.55
        self.vista.inclinacion_deg = alpha
        R = self.vista._radio_mm((self.vista.theta_izq + self.vista.theta_der) / 2)
        ancho = 2 * R * math.sin(math.radians((self.vista.theta_izq + self.vista.theta_der) / 2))

        self.v["inclinacion"].fijar(f"{alpha:6.3f}", ACENTO)
        self.v["modelo"].fijar(f"{modelo:6.3f}")
        self.v["theta_izq"].fijar(f"{self.vista.theta_izq:5.2f}")
        self.v["theta_der"].fijar(f"{self.vista.theta_der:5.2f}")
        asim = abs(self.vista.theta_der - self.vista.theta_izq)
        self.v["asimetria"].fijar(f"{asim:5.2f}", AMBAR if asim > 2 else TEXTO)
        self.v["base"].fijar(f"{ancho:5.2f}")
        self.v["volumen"].fijar(f"{self.vista.volumen_ul:5.1f}")
        self.v["temperatura"].fijar(f"{self.g.imu.leer().temperatura_c:5.1f}")

        self.indicador.actualizar(
            mon.estable(), mon.llena(), mon.giro_desv_dps(), mon.acel_desv_g(),
            mon.cfg.umbral_giro_dps, mon.cfg.umbral_acel_desv_g)
        self._paso.setText(
            f"incremento {self.g.rotacion.cfg.incremento_medicion_micropasos} micropasos "
            f"({self.g.rotacion.cfg.incremento_medicion_micropasos * self.g.rotacion.cfg.grados_por_micropaso:.4f}°)"
            f"  ·  {self._capturas} capturas")
        desfase = abs(modelo - alpha)
        if desfase > 0.5:
            self._nota.setText(
                f"⚠ Modelo e IMU difieren {desfase:.2f}°: posible pérdida de pasos (D-004). "
                f"Hacer home antes del siguiente ensayo.")
        else:
            self._nota.setText(
                "El ángulo reportado viene del acelerómetro, no del conteo de pasos (D-004). "
                "La diferencia entre los dos sirve de detector de pasos perdidos.")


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
