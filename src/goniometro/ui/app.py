"""La interfaz completa, contra el simulador: inicio, preparación, ensayo, resultado.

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


    python -m goniometro.ui.app

Nada de esto necesita hardware. La imagen viene de la cámara sintética, que
la calcula desde la física; el pipeline de visión mide sobre esa imagen; y
la pantalla muestra lo medido junto a lo verdadero, que es algo que con el
equipo real no se puede hacer y mientras tanto vale oro.
"""

from __future__ import annotations

import math
import sys

import numpy as np
from PySide6.QtCore import QPointF, Qt, QTimer, Signal
from PySide6.QtGui import QColor, QFont, QImage, QPainter, QPen, QPixmap
from PySide6.QtWidgets import (QApplication, QFrame, QGridLayout, QHBoxLayout,
                               QLabel, QPushButton, QStackedWidget, QVBoxLayout,
                               QWidget)

from ..config import cargar_hardware
from ..ensayos import ENSAYOS
from ..sistema import Goniometro
from ..vision.medicion import medir
from ..vision.sintetica import MICROSCOPIO_USB, MICROSCOPIO_USB_BAJO, CAMARA_HQ, render
from .ayuda import PanelAyuda
from .estilo import (ALARMA, ALTO, ANCHO, ATENCION, BORDE, BORDE_FUERTE, DATO,
                     FONDO, NEUTRO, SUPERFICIE, TACTIL_ALTO, TACTIL_ANCHO,
                     TEXTO, TEXTO2, TEXTO3, TIPO, VISOR, css_boton, mm_h, mm_v)

OPTICA = MICROSCOPIO_USB


def boton(txt, ancho_mm, destructivo=False):
    b = QPushButton(txt)
    b.setFixedSize(max(mm_h(ancho_mm), TACTIL_ANCHO), TACTIL_ALTO)
    b.setStyleSheet(css_boton(destructivo))
    return b


def etiqueta(txt, tam="cuerpo", color=TEXTO, negrita=False, ajuste=False):
    l = QLabel(txt)
    l.setFont(QFont("DejaVu Sans", TIPO[tam], QFont.Bold if negrita else QFont.Normal))
    l.setStyleSheet(f"color:{color}")
    l.setWordWrap(ajuste)
    return l


class BotonAyuda(QPushButton):
    """El «?». Siempre en el mismo sitio, nunca en el camino."""

    def __init__(self) -> None:
        super().__init__("?")
        d = mm_v(10)
        self.setFixedSize(d, d)
        self.setStyleSheet(
            f"QPushButton{{background:{SUPERFICIE};color:{TEXTO2};"
            f"border:1px solid {BORDE_FUERTE};border-radius:{d//2}px;"
            f"font-size:{TIPO['boton']}pt;font-weight:700}}"
            f"QPushButton:pressed{{background:{BORDE};color:{TEXTO}}}")


# ------------------------------------------------------------------ INICIO
class Tarjeta(QFrame):
    elegido = Signal(str)

    def __init__(self, ensayo) -> None:
        super().__init__()
        self.e = ensayo
        self.setFixedSize(mm_h(45), mm_v(50))
        self.setObjectName("tarjeta")
        # El selector de id es necesario: con "QFrame{...}" a secas el borde se
        # hereda a cada QLabel hijo y todos los textos salen encajonados, que
        # es exactamente la falsa affordance que este diseño evita.
        self.setStyleSheet(
            f"QFrame#tarjeta{{background:{SUPERFICIE};border:1px solid {BORDE_FUERTE};"
            f"border-radius:{mm_v(1.8)}px}} QLabel{{border:none;background:transparent}}")
        col = QVBoxLayout(self)
        col.setContentsMargins(mm_h(4), mm_v(3), mm_h(4), mm_v(3))
        col.addWidget(etiqueta(f"ENSAYO {ensayo.clave}", "etiqueta", TEXTO3))
        col.addWidget(etiqueta(ensayo.nombre, "cuerpo", TEXTO, True, True))
        col.addSpacing(mm_v(2))
        col.addWidget(etiqueta(ensayo.pregunta, "etiqueta", TEXTO2, ajuste=True))
        col.addStretch()
        col.addWidget(etiqueta("ENTREGA", "etiqueta", TEXTO3))
        col.addWidget(etiqueta(ensayo.resultado, "etiqueta", DATO, ajuste=True))
        col.addSpacing(mm_v(2))
        b = boton("Comenzar", 36)
        b.clicked.connect(lambda: self.elegido.emit(self.e.clave))
        col.addWidget(b)


class Inicio(QWidget):
    elegido = Signal(str)
    ayuda = Signal()

    def __init__(self) -> None:
        super().__init__()
        cab = QHBoxLayout()
        cab.addWidget(etiqueta("Goniómetro de ángulo de contacto", "titulo", TEXTO, True))
        cab.addStretch()
        self.b_ayuda = BotonAyuda()
        self.b_ayuda.clicked.connect(self.ayuda.emit)
        cab.addWidget(self.b_ayuda)

        fila = QHBoxLayout()
        fila.setSpacing(mm_h(4))
        for clave in "ABC":
            t = Tarjeta(ENSAYOS[clave])
            t.elegido.connect(self.elegido.emit)
            fila.addWidget(t)
        fila.addStretch()

        self.estado = etiqueta("", "etiqueta", TEXTO3)
        raiz = QVBoxLayout(self)
        raiz.setContentsMargins(mm_h(4), mm_v(3), mm_h(4), mm_v(3))
        raiz.addLayout(cab)
        raiz.addSpacing(mm_v(3))
        raiz.addLayout(fila)
        raiz.addStretch()
        raiz.addWidget(self.estado)


# ------------------------------------------------------------ PREPARACIÓN
class Preparacion(QWidget):
    listo = Signal()
    volver = Signal()
    ayuda_paso = Signal(int)

    def __init__(self) -> None:
        super().__init__()
        self.e = None
        self.marcados: set[int] = set()
        self.titulo = etiqueta("", "titulo", TEXTO, True)
        self.b_ayuda = BotonAyuda()
        self.b_ayuda.clicked.connect(lambda: self.ayuda_paso.emit(0))
        cab = QHBoxLayout()
        cab.addWidget(self.titulo)
        cab.addStretch()
        cab.addWidget(self.b_ayuda)

        self.lista = QVBoxLayout()
        self.lista.setSpacing(mm_v(2))
        caja = QWidget()
        caja.setLayout(self.lista)

        self.b_atras = boton("Volver", 24)
        self.b_atras.clicked.connect(self.volver.emit)
        self.b_ir = boton("Comenzar el ensayo", 44)
        self.b_ir.clicked.connect(self.listo.emit)
        pie = QHBoxLayout()
        pie.addWidget(self.b_atras)
        pie.addStretch()
        pie.addWidget(self.b_ir)

        raiz = QVBoxLayout(self)
        raiz.setContentsMargins(mm_h(4), mm_v(3), mm_h(4), mm_v(3))
        raiz.addLayout(cab)
        raiz.addWidget(etiqueta("Antes de empezar", "etiqueta", TEXTO3))
        raiz.addSpacing(mm_v(1))
        raiz.addWidget(caja)
        raiz.addStretch()
        raiz.addLayout(pie)

    def cargar(self, ensayo) -> None:
        self.e = ensayo
        self.marcados.clear()
        while self.lista.count():
            w = self.lista.takeAt(0).widget()
            if w:
                w.deleteLater()
        for i, paso in enumerate(ensayo.pasos):
            if paso.quien != "operador":
                continue
            self.lista.addWidget(self._fila(i, paso))
        self.titulo.setText(f"Ensayo {ensayo.clave} · {ensayo.nombre}")
        self._refrescar()

    def _fila(self, i, paso) -> QWidget:
        f = QWidget()
        h = QHBoxLayout(f)
        h.setContentsMargins(0, 0, 0, 0)
        b = QPushButton("")
        b.setFixedSize(TACTIL_ALTO, TACTIL_ALTO)
        b.setCheckable(True)
        b.setStyleSheet(
            f"QPushButton{{background:{SUPERFICIE};border:1px solid {BORDE_FUERTE};"
            f"border-radius:{mm_v(1.6)}px;font-size:{TIPO['boton']}pt;color:{TEXTO}}}"
            f"QPushButton:checked{{background:{SUPERFICIE};color:{NEUTRO};"
            f"border:2px solid {NEUTRO}}}")
        b.toggled.connect(lambda ok, k=i, bt=b: self._marcar(k, ok, bt))
        h.addWidget(b)
        col = QVBoxLayout()
        col.setSpacing(0)
        col.addWidget(etiqueta(paso.titulo, "cuerpo", TEXTO, True))
        col.addWidget(etiqueta(paso.detalle, "etiqueta", TEXTO2, ajuste=True))
        h.addLayout(col, 1)
        ver = QPushButton("Ver cómo")
        ver.setFixedSize(mm_h(26), TACTIL_ALTO)
        ver.setStyleSheet(css_boton())
        ver.clicked.connect(lambda _, k=i: self.ayuda_paso.emit(k))
        h.addWidget(ver)
        return f

    def _marcar(self, i, ok, b):
        b.setText("✓" if ok else "")
        (self.marcados.add if ok else self.marcados.discard)(i)
        self._refrescar()

    def _refrescar(self):
        faltan = sum(1 for i, p in enumerate(self.e.pasos)
                     if p.quien == "operador" and i not in self.marcados)
        self.b_ir.setEnabled(faltan == 0)
        self.b_ir.setText("Comenzar el ensayo" if faltan == 0
                          else f"Faltan {faltan} por confirmar")


# ------------------------------------------------------------------ CURSO
class Visor(QLabel):
    """La imagen de la cámara, con lo que el pipeline encontró encima."""

    def __init__(self) -> None:
        super().__init__()
        self.setFixedSize(mm_h(88), mm_v(56))
        self.setStyleSheet(f"background:{VISOR}")
        self.img = None
        self.med = None
        self.mostrar_overlay = True

    def fijar(self, img_gris: np.ndarray, med) -> None:
        self.img, self.med = img_gris, med
        self.update()

    def paintEvent(self, _ev):  # noqa: N802
        p = QPainter(self)
        w, h = self.width(), self.height()
        if self.img is None:
            p.fillRect(self.rect(), QColor(VISOR))
            p.end()
            return
        ih, iw = self.img.shape
        buf = np.ascontiguousarray(self.img)
        qi = QImage(buf.data, iw, ih, iw, QImage.Format_Grayscale8)
        p.drawPixmap(self.rect(), QPixmap.fromImage(qi))
        if self.med is None or not self.mostrar_overlay:
            p.end()
            return
        sx, sy = w / iw, h / ih
        m = self.med
        p.setRenderHint(QPainter.Antialiasing)
        # línea base detectada
        p.setPen(QPen(QColor(ATENCION), 1.4, Qt.DashLine))
        yb = m.linea_base_px * sy
        p.drawLine(QPointF(0, yb), QPointF(w, yb))
        # contorno detectado
        if len(m.perfil):
            p.setPen(QPen(QColor(DATO), 1.2))
            paso = max(1, len(m.perfil) // 420)
            for x, y in m.perfil[::paso]:
                p.drawPoint(QPointF(x * sx, y * sy))
        # tangentes en los puntos de contacto
        if m.valido:
            p.setPen(QPen(QColor(ALARMA), 2))
            L = mm_h(13)
            for xc, th, s in ((m.x_izq_px, m.theta_izq, +1), (m.x_der_px, m.theta_der, -1)):
                a = math.radians(th)
                p.drawLine(QPointF(xc * sx, yb),
                           QPointF(xc * sx + s * L * math.cos(a), yb - L * math.sin(a)))
        p.end()


class Curso(QWidget):
    terminado = Signal(dict)
    abortar = Signal()
    ayuda = Signal()

    def __init__(self, gonio) -> None:
        super().__init__()
        self.g = gonio
        self.e = None
        self.t = 0
        self.muestras: list[dict] = []

        self.titulo = etiqueta("", "titulo", TEXTO, True)
        self.fase = etiqueta("", "etiqueta", TEXTO3)
        self.b_ayuda = BotonAyuda()
        self.b_ayuda.clicked.connect(self.ayuda.emit)
        cab = QHBoxLayout()
        cab.addWidget(self.titulo)
        cab.addSpacing(mm_h(4))
        cab.addWidget(self.fase)
        cab.addStretch()
        cab.addWidget(self.b_ayuda)

        self.visor = Visor()
        self.datos = {}
        rej = QGridLayout()
        rej.setVerticalSpacing(mm_v(2.6))
        campos = [("theta_izq", "θ izquierda"), ("theta_der", "θ derecha"),
                  ("asim", "Asimetría"), ("base", "Ancho de base"),
                  ("volumen", "Volumen"), ("alpha", "Inclinación"),
                  ("error", "Medido − real"), ("rms", "Residuo")]
        self.rotulos = {}
        for i, (k, txt) in enumerate(campos):
            cel = QWidget()
            c = QVBoxLayout(cel)
            c.setContentsMargins(0, 0, 0, 0)
            c.setSpacing(0)
            rot = etiqueta(txt.upper(), "etiqueta", TEXTO3)
            c.addWidget(rot)
            v = etiqueta("—", "valor_sm", TEXTO, True)
            v.setFont(QFont("DejaVu Sans Mono", TIPO["valor_sm"], QFont.Bold))
            c.addWidget(v)
            self.rotulos[k], self.datos[k] = rot, v
            rej.addWidget(cel, i // 2, i % 2)


        self.aviso = etiqueta("", "etiqueta", TEXTO3, ajuste=True)
        panel = QVBoxLayout()
        panel.setContentsMargins(mm_h(5), 0, 0, 0)
        panel.addLayout(rej)
        panel.addStretch()
        panel.addWidget(self.aviso)
        caja = QWidget()
        caja.setFixedWidth(mm_h(56))
        caja.setLayout(panel)

        self.b_pausa = boton("Pausar", 22)
        self.b_pausa.clicked.connect(self._pausa)
        b_ab = boton("Abortar", 22, destructivo=True)
        b_ab.clicked.connect(self.abortar.emit)
        pie = QHBoxLayout()
        pie.addWidget(self.b_pausa)
        pie.addStretch()
        pie.addWidget(b_ab)

        izq = QVBoxLayout()
        izq.setSpacing(mm_v(2))
        izq.addWidget(self.visor)
        izq.addLayout(pie)
        cuerpo = QHBoxLayout()
        cuerpo.addLayout(izq)
        cuerpo.addWidget(caja)

        raiz = QVBoxLayout(self)
        raiz.setContentsMargins(mm_h(4), mm_v(3), mm_h(4), mm_v(3))
        raiz.addLayout(cab)
        raiz.addSpacing(mm_v(1))
        raiz.addLayout(cuerpo)

        self.reloj = QTimer(self)
        self.reloj.timeout.connect(self.tic)

    # Cada ensayo mide cosas distintas, así que el panel se rotula para el
    # ensayo que está corriendo en vez de forzar nombres genéricos.
    ROTULOS = {
        "A": {"alpha": "—", "asim": "Asimetría", "base": "Ancho de base"},
        "B": {"alpha": "Inclinación · IMU", "asim": "Asimetría", "base": "Ancho de base"},
        "C": {"alpha": "—", "asim": "Factor de forma S", "base": "Diámetro ecuatorial",
              "theta_izq": "—", "theta_der": "—", "error": "—", "rms": "—"},
    }

    def _rotular(self, clave):
        base = {"theta_izq": "θ izquierda", "theta_der": "θ derecha",
                "asim": "Asimetría", "base": "Ancho de base", "volumen": "Volumen",
                "alpha": "Inclinación", "error": "Medido − real", "rms": "Residuo"}
        base.update(self.ROTULOS.get(clave, {}))
        for k, r in self.rotulos.items():
            txt = base[k]
            r.setText("" if txt == "—" else txt.upper())

    def arrancar(self, ensayo) -> None:
        self.e = ensayo
        self.t = 0
        self.muestras.clear()
        self.titulo.setText(f"Ensayo {ensayo.clave} · {ensayo.nombre}")
        self._rotular(ensayo.clave)
        self.aviso.setText("")
        for v in self.datos.values():
            v.setText("—")
            v.setStyleSheet(f"color:{TEXTO}")
        self.b_pausa.setText("Pausar")
        self.reloj.start(260)
        self.tic()

    def _pausa(self):
        if self.reloj.isActive():
            self.reloj.stop()
            self.b_pausa.setText("Continuar")
        else:
            self.reloj.start(260)
            self.b_pausa.setText("Pausar")

    def tic(self) -> None:
        if self.e is None:
            return
        st = self.e.estado(self.t)
        img = render(st.escena, OPTICA)
        m = medir(img, OPTICA.um_por_px) if st.escena.tipo == "sesil" else None
        self.visor.fijar(img, m)

        d = self.datos
        self.fase.setText(st.fase)
        d["volumen"].setText(f"{st.volumen_ul:.2f} µL")
        d["alpha"].setText(f"{st.inclinacion_deg:.3f}°" if self.e.clave == "B" else "")
        if m is not None and m.valido:
            d["theta_izq"].setText(f"{m.theta_izq:.2f}°")
            d["theta_der"].setText(f"{m.theta_der:.2f}°")
            d["asim"].setText(f"{m.asimetria:.2f}°")
            d["base"].setText(f"{m.base_mm:.3f} mm")
            ei = m.theta_izq - st.theta_izq
            ed = m.theta_der - st.theta_der
            peor = max(abs(ei), abs(ed))
            d["error"].setText(f"{ei:+.2f}/{ed:+.2f}")
            d["error"].setStyleSheet(f"color:{NEUTRO if peor < 0.5 else ATENCION}")
            d["rms"].setText(f"{m.rms_px:.3f} px")
            self.muestras.append({"fase": st.fase, "theta": m.theta_medio,
                                  "theta_izq": m.theta_izq, "theta_der": m.theta_der,
                                  "alpha": st.inclinacion_deg})
        elif st.escena.tipo == "pendiente":
            for k in ("theta_izq", "theta_der", "error", "rms"):
                d[k].setText("")
            d["base"].setText(f"{st.de_mm:.3f} mm")
            d["asim"].setText(f"{st.S:.3f}")
            self.aviso.setText(
                "La forma contiene γ: de la silueta sale el número de Bond.\n"
                "Cuanto más llena, mayor S y mejor condicionado el ajuste.")
            self.aviso.setStyleSheet(f"color:{TEXTO3}")
            self.muestras.append({"fase": st.fase, "S": st.S, "de": st.de_mm})
        else:
            for k in ("theta_izq", "theta_der", "asim", "base", "error", "rms"):
                d[k].setText("—")
            self.aviso.setText(m.motivo if m else "")
            self.aviso.setStyleSheet(f"color:{ATENCION}")

        if st.evento == "cede":
            self.aviso.setText("La línea de contacto cedió: desde aquí θ = θ_R.")
            self.aviso.setStyleSheet(f"color:{ATENCION}")
        elif st.evento == "desliza":
            self.aviso.setText(f"La gota deslizó a {st.inclinacion_deg:.2f}°. "
                               f"Ese es el resultado.")
            self.aviso.setStyleSheet(f"color:{ALARMA}")
        elif st.fase == "anclada":
            self.aviso.setText("Base anclada: baja θ y la base no se mueve. "
                               "Esto es la histéresis.")
            self.aviso.setStyleSheet(f"color:{TEXTO3}")

        self.t += max(1, self.e.duracion // 26)
        if self.t > self.e.duracion:
            self.reloj.stop()
            self.terminado.emit(self.e.resumen(self.muestras))


# -------------------------------------------------------------- RESULTADO
class Resultado(QWidget):
    inicio = Signal()
    repetir = Signal()

    def __init__(self) -> None:
        super().__init__()
        self.titulo = etiqueta("", "titulo", TEXTO, True)
        self.rej = QGridLayout()
        self.rej.setVerticalSpacing(mm_v(3))
        caja = QWidget()
        caja.setLayout(self.rej)
        self.nota = etiqueta("", "etiqueta", TEXTO3, ajuste=True)

        b_rep = boton("Repetir", 26)
        b_rep.clicked.connect(self.repetir.emit)
        b_ini = boton("Volver al inicio", 36)
        b_ini.clicked.connect(self.inicio.emit)
        pie = QHBoxLayout()
        pie.addWidget(b_rep)
        pie.addStretch()
        pie.addWidget(b_ini)

        raiz = QVBoxLayout(self)
        raiz.setContentsMargins(mm_h(4), mm_v(3), mm_h(4), mm_v(3))
        raiz.addWidget(self.titulo)
        raiz.addWidget(etiqueta("Resultado", "etiqueta", TEXTO3))
        raiz.addSpacing(mm_v(2))
        raiz.addWidget(caja)
        raiz.addSpacing(mm_v(2))
        raiz.addWidget(self.nota)
        raiz.addStretch()
        raiz.addLayout(pie)

    def mostrar(self, ensayo, datos: dict) -> None:
        self.titulo.setText(f"Ensayo {ensayo.clave} · {ensayo.nombre}")
        while self.rej.count():
            w = self.rej.takeAt(0).widget()
            if w:
                w.deleteLater()
        if not datos:
            self.rej.addWidget(etiqueta("El ensayo no produjo un resultado válido.",
                                        "cuerpo", ATENCION), 0, 0)
        for i, (k, v) in enumerate(datos.items()):
            self.rej.addWidget(etiqueta(k.upper(), "etiqueta", TEXTO3), i, 0)
            val = etiqueta(v, "valor_sm", TEXTO, True)
            val.setFont(QFont("DejaVu Sans Mono", TIPO["valor_sm"], QFont.Bold))
            self.rej.addWidget(val, i, 1)
        self.nota.setText(
            "Simulación: la imagen la genera la cámara sintética desde la física y el "
            "pipeline mide sobre ella. Con el equipo real el procedimiento es el mismo, "
            "pero no habrá valor verdadero contra el cual comparar.")


# -------------------------------------------------------------------- APP
class App(QWidget):
    def __init__(self, gonio) -> None:
        super().__init__()
        self.setWindowTitle("Goniómetro")
        self.setFixedSize(ANCHO, ALTO)
        self.setStyleSheet(f"background:{FONDO};color:{TEXTO}")
        self.g = gonio
        self.ensayo = None

        self.pila = QStackedWidget(self)
        self.pila.setFixedSize(ANCHO, ALTO)
        self.inicio = Inicio()
        self.prep = Preparacion()
        self.curso = Curso(gonio)
        self.result = Resultado()
        for w in (self.inicio, self.prep, self.curso, self.result):
            self.pila.addWidget(w)

        self.ayuda = PanelAyuda()
        self.ayuda.setParent(self)
        self.ayuda.setFixedSize(ANCHO, ALTO)
        self.ayuda.hide()
        self.ayuda.cerrar.connect(self.ayuda.hide)

        self.inicio.elegido.connect(self.elegir)
        self.inicio.ayuda.connect(lambda: self.abrir_ayuda(ENSAYOS["A"], 0))
        self.prep.volver.connect(lambda: self.pila.setCurrentWidget(self.inicio))
        self.prep.listo.connect(self.correr)
        self.prep.ayuda_paso.connect(lambda i: self.abrir_ayuda(self.ensayo, i))
        self.curso.ayuda.connect(lambda: self.abrir_ayuda(self.ensayo, 0))
        self.curso.abortar.connect(self.al_inicio)
        self.curso.terminado.connect(self.mostrar_resultado)
        self.result.inicio.connect(self.al_inicio)
        self.result.repetir.connect(self.correr)

        self.inicio.estado.setText(
            f"Simulación · óptica {OPTICA.ancho_px}×{OPTICA.alto_px} a "
            f"{OPTICA.um_por_px:.2f} µm/px · campo {OPTICA.campo_mm:.1f} mm")

    def elegir(self, clave: str) -> None:
        self.ensayo = ENSAYOS[clave]
        self.prep.cargar(self.ensayo)
        self.pila.setCurrentWidget(self.prep)

    def correr(self) -> None:
        self.pila.setCurrentWidget(self.curso)
        self.curso.arrancar(self.ensayo)

    def mostrar_resultado(self, datos: dict) -> None:
        self.result.mostrar(self.ensayo, datos)
        self.pila.setCurrentWidget(self.result)

    def al_inicio(self) -> None:
        self.curso.reloj.stop()
        self.pila.setCurrentWidget(self.inicio)

    def abrir_ayuda(self, ensayo, i: int) -> None:
        self.ayuda.abrir(ensayo or ENSAYOS["A"], i)
        self.ayuda.show()
        self.ayuda.raise_()


def main() -> int:
    app = QApplication(sys.argv)
    with Goniometro.simulado(cargar_hardware()) as g:
        v = App(g)
        v.show()
        return app.exec()


if __name__ == "__main__":
    raise SystemExit(main())
