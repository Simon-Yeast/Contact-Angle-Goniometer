"""Ayuda ilustrada: el paso a paso que se abre con el botón «?».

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


La idea es la de los paneles de las impresoras: pantalla pequeña, controles
contados, y un paso a paso con dibujos de lo que hay que hacer. Pero con una
diferencia que importa: **la ayuda no se impone**. Quien ya conoce el
proceso no puede quedar atrapado en un tutorial. Por eso vive detrás de un
botón de interrogación, se abre sobre lo que estuviera haciendo, y se cierra
sin perder el estado.

Las ilustraciones se dibujan con el mismo código que el resto, no son
imágenes pegadas: cuando cambie la geometría de la máquina, cambian solas.
"""

from __future__ import annotations

import math

from PySide6.QtCore import QPointF, Qt, Signal
from PySide6.QtGui import QColor, QFont, QPainter, QPainterPath, QPen
from PySide6.QtWidgets import (QHBoxLayout, QLabel, QPushButton, QVBoxLayout,
                               QWidget)

from .estilo import (ALARMA, ATENCION, BORDE, BORDE_FUERTE, DATO, FONDO,
                     NEUTRO, SUPERFICIE, TACTIL_ALTO, TEXTO, TEXTO2, TEXTO3,
                     TIPO, VISOR, css_boton, mm_h, mm_v)


class Ilustracion(QWidget):
    """Dibuja el gráfico de un paso. Una clave, un dibujo."""

    def __init__(self) -> None:
        super().__init__()
        self.clave = ""
        self.setMinimumSize(mm_h(62), mm_v(40))

    def fijar(self, clave: str) -> None:
        self.clave = clave
        self.update()

    # -- utilidades de dibujo -------------------------------------------
    def _vidrio(self, p, cx, cy, semi):
        p.setPen(QPen(QColor(BORDE_FUERTE), 3))
        p.drawLine(QPointF(cx - semi, cy), QPointF(cx + semi, cy))

    def _gota(self, p, cx, cy, semibase, alto, ti=None, td=None, color=DATO):
        ti = math.radians(ti if ti is not None else 32)
        td = math.radians(td if td is not None else 32)
        t = semibase * 0.55
        r = QPainterPath()
        r.moveTo(cx - semibase, cy)
        r.cubicTo(QPointF(cx - semibase + t * math.cos(ti), cy - t * math.sin(ti)),
                  QPointF(cx - t, cy - alto), QPointF(cx, cy - alto))
        r.cubicTo(QPointF(cx + t, cy - alto),
                  QPointF(cx + semibase - t * math.cos(td), cy - t * math.sin(td)),
                  QPointF(cx + semibase, cy))
        r.closeSubpath()
        c = QColor(color)
        p.setBrush(QColor(c.red(), c.green(), c.blue(), 55))
        p.setPen(QPen(c, 2))
        p.drawPath(r)

    def _aguja(self, p, cx, ytop, ybot, r=None):
        r = r or mm_h(1.2)
        p.setPen(Qt.NoPen)
        p.setBrush(QColor(TEXTO3))
        p.drawRect(int(cx - r), int(ytop), int(2 * r), int(ybot - ytop))

    def _flecha(self, p, x0, y0, x1, y1, color=ATENCION):
        p.setPen(QPen(QColor(color), 2.5))
        p.drawLine(QPointF(x0, y0), QPointF(x1, y1))
        a = math.atan2(y1 - y0, x1 - x0)
        for s in (-1, 1):
            p.drawLine(QPointF(x1, y1),
                       QPointF(x1 - mm_h(2.2) * math.cos(a + s * 0.5),
                               y1 - mm_h(2.2) * math.sin(a + s * 0.5)))

    def _texto(self, p, x, y, txt, color=TEXTO2, pts=None, centro=True):
        p.setPen(QColor(color))
        p.setFont(QFont("DejaVu Sans", pts or TIPO["etiqueta"]))
        f = p.fontMetrics()
        p.drawText(QPointF(x - (f.horizontalAdvance(txt) / 2 if centro else 0), y), txt)

    # -- el dibujo -------------------------------------------------------
    def paintEvent(self, _ev):  # noqa: N802
        p = QPainter(self)
        p.setRenderHint(QPainter.Antialiasing)
        w, h = self.width(), self.height()
        p.fillRect(self.rect(), QColor(VISOR))
        cx, cy = w / 2, h * 0.70
        semi, alto = mm_h(13), mm_v(7)
        k = self.clave

        if k == "porta":
            p.setPen(QPen(QColor(BORDE_FUERTE), 2))
            p.setBrush(QColor(SUPERFICIE))
            p.drawRect(int(cx - mm_h(22)), int(cy - mm_v(3)), mm_h(44), mm_v(6))
            p.setBrush(QColor(DATO).lighter(120))
            p.setPen(QPen(QColor(DATO), 2))
            p.drawRect(int(cx - mm_h(13)), int(cy - mm_v(2)), mm_h(26), mm_v(4))
            self._flecha(p, cx + mm_h(26), cy, cx + mm_h(15), cy)
            self._texto(p, cx, cy + mm_v(10), "Hasta el tope de la ranura")
            self._texto(p, cx, cy + mm_v(15), "La posición repetible es lo que permite",
                        TEXTO3)
            self._texto(p, cx, cy + mm_v(19), "reutilizar la línea base", TEXTO3)

        elif k in ("control", "gota_inicial"):
            self._vidrio(p, cx, cy, mm_h(24))
            self._gota(p, cx, cy, semi * 0.6, alto * 0.7)
            if k == "control":
                self._texto(p, cx, cy + mm_v(9), "Agua, antes de cada ensayo")
                self._texto(p, cx, cy + mm_v(14),
                            "Si θ se sale de la banda, la placa está sucia", TEXTO3)
            else:
                self._aguja(p, cx, mm_v(4), cy - alto * 0.35)
                self._texto(p, cx, cy + mm_v(9), "3 µL para empezar")
                self._texto(p, cx, cy + mm_v(14),
                            "Diámetro de gota ≥ 5× el de la aguja", TEXTO3)

        elif k == "aguja_abajo":
            self._vidrio(p, cx, cy, mm_h(24))
            self._aguja(p, cx, mm_v(4), cy - mm_v(1.2))
            p.setPen(QPen(QColor(ATENCION), 1.5, Qt.DashLine))
            p.drawLine(QPointF(cx + mm_h(4), cy), QPointF(cx + mm_h(14), cy))
            p.drawLine(QPointF(cx + mm_h(4), cy - mm_v(1.2)),
                       QPointF(cx + mm_h(14), cy - mm_v(1.2)))
            self._texto(p, cx + mm_h(19), cy - mm_v(0.2), "0,3 mm", ATENCION)
            self._texto(p, cx, cy + mm_v(9), "Bajar el carro hasta el tope duro")
            self._texto(p, cx, cy + mm_v(14),
                        "Es manual: el equipo solo sabe si está ARRIBA", TEXTO3)

        elif k == "aguja_arriba":
            self._vidrio(p, cx, cy, mm_h(24))
            self._gota(p, cx, cy, semi, alto)
            self._aguja(p, cx, mm_v(3), mm_v(12))
            self._flecha(p, cx + mm_h(6), mm_v(14), cx + mm_h(6), mm_v(5))
            p.setPen(QPen(QColor(NEUTRO), 2))
            p.drawEllipse(QPointF(cx - mm_h(16), mm_v(8)), mm_h(2), mm_h(2))
            self._texto(p, cx - mm_h(16), mm_v(14), "final", TEXTO3)
            self._texto(p, cx, cy + mm_v(9), "Arriba del todo, y confirmado")
            self._texto(p, cx, cy + mm_v(14),
                        "Sin esa confirmación la rotación no se habilita", ALARMA)

        elif k == "avance":
            for i, f in enumerate((0.55, 0.78, 1.0)):
                x = cx + (i - 1) * mm_h(19)
                self._vidrio(p, x, cy, mm_h(9))
                self._gota(p, x, cy, semi * 0.5 * f, alto * 0.62 * f)
                self._aguja(p, x, mm_v(6), cy - alto * 0.3 * f)
            self._texto(p, cx, cy + mm_v(9), "θ constante, la base crece")
            self._texto(p, cx, cy + mm_v(14), "0,05 µL/s · el émbolo a 2,8 µm/s", TEXTO3)

        elif k == "anclaje":
            for i, (f, anc) in enumerate(((1.0, False), (0.78, True), (0.6, True))):
                x = cx + (i - 1) * mm_h(19)
                self._vidrio(p, x, cy, mm_h(9))
                self._gota(p, x, cy, semi * 0.5, alto * 0.62 * f)
                p.setPen(QPen(QColor(ALARMA if anc else TEXTO3), 3.5))
                p.drawLine(QPointF(x - semi * 0.5, cy + mm_v(1.6)),
                           QPointF(x + semi * 0.5, cy + mm_v(1.6)))
            self._texto(p, cx, cy + mm_v(9), "La base NO se mueve: θ baja", ALARMA)
            self._texto(p, cx, cy + mm_v(14), "Ese tramo anclado es la histéresis", TEXTO3)

        elif k == "retroceso":
            for i, f in enumerate((1.0, 0.82, 0.64)):
                x = cx + (i - 1) * mm_h(19)
                self._vidrio(p, x, cy, mm_h(9))
                self._gota(p, x, cy, semi * 0.5 * f, alto * 0.42 * f, 22, 22)
            self._texto(p, cx, cy + mm_v(9), "Ahora sí cede, a θ_R constante")

        elif k == "volumen_fijo":
            self._vidrio(p, cx, cy, mm_h(24))
            self._gota(p, cx, cy, semi, alto)
            self._texto(p, cx, cy + mm_v(9), "10 µL, siempre el mismo")
            self._texto(p, cx, cy + mm_v(14),
                        "El ángulo de deslizamiento depende del volumen:", TEXTO3)
            self._texto(p, cx, cy + mm_v(18), "hay que reportarlo con el resultado", TEXTO3)

        elif k == "inclinar":
            for i, a in enumerate((0, 14, 26)):
                x = cx + (i - 1) * mm_h(19)
                self._vidrio(p, x, cy, mm_h(9))
                self._gota(p, x, cy, semi * 0.5, alto * 0.62,
                           32 - a * 0.5, 32 + a * 0.6)
                gx, gy = math.sin(math.radians(a)), math.cos(math.radians(a))
                self._flecha(p, x, mm_v(7), x + mm_v(7) * gx, mm_v(7) + mm_v(7) * gy, TEXTO3)
                self._texto(p, x, cy + mm_v(8), f"{a}°", TEXTO2)
            self._texto(p, cx, cy + mm_v(14), "El vidrio se ve horizontal: la cámara gira con él")
            self._texto(p, cx, cy + mm_v(18), "Lo que se inclina es la gravedad", TEXTO3)

        elif k == "desliza":
            self._vidrio(p, cx, cy, mm_h(24))
            self._gota(p, cx + mm_h(5), cy, semi, alto, 18, 48, ALARMA)
            self._flecha(p, cx - mm_h(2), cy - mm_v(10), cx + mm_h(10), cy - mm_v(10), ALARMA)
            self._texto(p, cx, cy + mm_v(9), "El centroide de la base se mueve", ALARMA)
            self._texto(p, cx, cy + mm_v(14), "Esa inclinación es el resultado", TEXTO3)

        elif k == "home":
            self._vidrio(p, cx, cy, mm_h(24))
            self._texto(p, cx, cy + mm_v(9), "Regreso a 0° con rampa")
            self._texto(p, cx, cy + mm_v(14),
                        "1.600 micropasos: ese sí necesita aceleración", TEXTO3)

        elif k == "sin_porta":
            self._aguja(p, cx, mm_v(5), mm_v(18))
            p.setPen(QPen(QColor(ALARMA), 2, Qt.DashLine))
            p.drawLine(QPointF(cx - mm_h(16), cy), QPointF(cx + mm_h(16), cy))
            self._flecha(p, cx + mm_h(10), cy + mm_v(6), cx + mm_h(22), cy + mm_v(6), ALARMA)
            self._texto(p, cx, cy + mm_v(13), "Retirar el portaobjetos")
            self._texto(p, cx, cy + mm_v(18), "La gota tiene que colgar libre", TEXTO3)

        elif k in ("colgar", "de_ds", "ajuste_yl", "verificar"):
            cy2 = h * 0.30
            self._aguja(p, cx, mm_v(3), cy2)
            rr, hh = mm_h(9), mm_v(13)
            ruta = QPainterPath()
            ruta.moveTo(cx - mm_h(1.2), cy2)
            ruta.cubicTo(QPointF(cx - rr, cy2 + hh * 0.35),
                         QPointF(cx - rr, cy2 + hh), QPointF(cx, cy2 + hh))
            ruta.cubicTo(QPointF(cx + rr, cy2 + hh), QPointF(cx + rr, cy2 + hh * 0.35),
                         QPointF(cx + mm_h(1.2), cy2))
            p.setBrush(QColor(124, 197, 255, 55))
            p.setPen(QPen(QColor(DATO), 2))
            p.drawPath(ruta)
            if k == "de_ds":
                yeq = cy2 + hh * 0.62
                p.setPen(QPen(QColor(ATENCION), 2))
                p.drawLine(QPointF(cx - rr * 0.97, yeq), QPointF(cx + rr * 0.97, yeq))
                self._texto(p, cx + rr + mm_h(4), yeq + mm_v(1), "de", ATENCION, centro=False)
                yds = cy2 + hh - (2 * rr * 0.97) * 0.52
                p.setPen(QPen(QColor(ATENCION), 2, Qt.DashLine))
                p.drawLine(QPointF(cx - rr * 0.6, yds), QPointF(cx + rr * 0.6, yds))
                self._texto(p, cx + rr + mm_h(4), yds + mm_v(1), "ds", ATENCION, centro=False)
                self._texto(p, cx, h - mm_v(8), "S = ds / de")
            elif k == "ajuste_yl":
                self._texto(p, cx, h - mm_v(11), "De la forma sale el número de Bond")
                self._texto(p, cx, h - mm_v(6), "y de ahí γ. Toda la información", TEXTO3)
                self._texto(p, cx, h - mm_v(2), "está en la silueta", TEXTO3)
            elif k == "verificar":
                self._texto(p, cx, h - mm_v(11), "Agua a 20 °C: 72,8 mN/m", NEUTRO)
                self._texto(p, cx, h - mm_v(6),
                            "Es el único ensayo que se puede verificar", TEXTO3)
                self._texto(p, cx, h - mm_v(2), "contra un valor certificado", TEXTO3)
            else:
                self._texto(p, cx, h - mm_v(8), "Crecer hasta cerca del desprendimiento")
                self._texto(p, cx, h - mm_v(3), "Más llena, mejor condicionado el ajuste", TEXTO3)
        else:
            self._texto(p, cx, cy, "—", TEXTO3)
        p.end()


class PanelAyuda(QWidget):
    """Capa de ayuda. Se abre encima, se cierra sin perder nada."""

    cerrar = Signal()

    def __init__(self) -> None:
        super().__init__()
        # Sin WA_StyledBackground un QWidget no pinta el fondo de su hoja de
        # estilo, y la pantalla de abajo se transparenta a través de la ayuda.
        self.setAttribute(Qt.WA_StyledBackground, True)
        self.setStyleSheet(f"background:{FONDO}")
        self.ensayo = None
        self.i = 0

        self.titulo = QLabel("")
        self.titulo.setFont(QFont("DejaVu Sans", TIPO["titulo"], QFont.Bold))
        cerrar = QPushButton("Cerrar")
        cerrar.setFixedSize(mm_h(24), TACTIL_ALTO)
        cerrar.setStyleSheet(css_boton())
        cerrar.clicked.connect(self.cerrar.emit)
        cab = QHBoxLayout()
        cab.addWidget(self.titulo)
        cab.addStretch()
        cab.addWidget(cerrar)

        self.ilu = Ilustracion()
        self.paso_n = QLabel("")
        self.paso_n.setFont(QFont("DejaVu Sans", TIPO["etiqueta"]))
        self.paso_n.setStyleSheet(f"color:{TEXTO3}")
        self.paso_t = QLabel("")
        self.paso_t.setFont(QFont("DejaVu Sans", TIPO["cuerpo"], QFont.Bold))
        self.paso_t.setWordWrap(True)
        self.paso_d = QLabel("")
        self.paso_d.setFont(QFont("DejaVu Sans", TIPO["etiqueta"]))
        self.paso_d.setWordWrap(True)
        self.paso_d.setStyleSheet(f"color:{TEXTO2}")
        self.quien = QLabel("")
        self.quien.setFont(QFont("DejaVu Sans", TIPO["etiqueta"], QFont.Bold))

        self.antes = QPushButton("‹  Anterior")
        self.luego = QPushButton("Siguiente  ›")
        for b in (self.antes, self.luego):
            b.setFixedSize(mm_h(30), TACTIL_ALTO)
            b.setStyleSheet(css_boton())
        self.antes.clicked.connect(lambda: self.ir(-1))
        self.luego.clicked.connect(lambda: self.ir(+1))
        nav = QHBoxLayout()
        nav.addWidget(self.antes)
        nav.addStretch()
        nav.addWidget(self.luego)

        der = QVBoxLayout()
        der.setContentsMargins(mm_h(5), 0, 0, 0)
        der.addWidget(self.paso_n)
        der.addWidget(self.paso_t)
        der.addSpacing(mm_v(2))
        der.addWidget(self.paso_d)
        der.addSpacing(mm_v(2))
        der.addWidget(self.quien)
        der.addStretch()
        caja = QWidget()
        caja.setFixedWidth(mm_h(62))
        caja.setLayout(der)

        cuerpo = QHBoxLayout()
        cuerpo.addWidget(self.ilu, 1)
        cuerpo.addWidget(caja)

        raiz = QVBoxLayout(self)
        raiz.setContentsMargins(mm_h(4), mm_v(3), mm_h(4), mm_v(3))
        raiz.addLayout(cab)
        raiz.addSpacing(mm_v(2))
        raiz.addLayout(cuerpo, 1)
        raiz.addLayout(nav)

    def abrir(self, ensayo, i: int = 0) -> None:
        self.ensayo = ensayo
        self.i = max(0, min(i, len(ensayo.pasos) - 1))
        self.pintar()

    def ir(self, d: int) -> None:
        if self.ensayo:
            self.i = max(0, min(self.i + d, len(self.ensayo.pasos) - 1))
            self.pintar()

    def pintar(self) -> None:
        if not self.ensayo:
            return
        e = self.ensayo
        paso = e.pasos[self.i]
        self.titulo.setText(f"Ensayo {e.clave} · {e.nombre}")
        self.paso_n.setText(f"PASO {self.i + 1} DE {len(e.pasos)}")
        self.paso_t.setText(paso.titulo)
        self.paso_d.setText(paso.detalle)
        if paso.quien == "operador":
            self.quien.setText("Lo hace el operador")
            self.quien.setStyleSheet(f"color:{ATENCION}")
        else:
            self.quien.setText("Lo hace el equipo")
            self.quien.setStyleSheet(f"color:{TEXTO3}")
        self.ilu.fijar(paso.grafico)
        self.antes.setEnabled(self.i > 0)
        self.luego.setEnabled(self.i < len(e.pasos) - 1)
