"""Driver TB6600 visto desde el Pi, a través de los 2N2222 (contexto §7.4).

Polaridad (ánodo común + 2N2222, lógica NO invertida):
  GPIO alto -> opto encendido.
  En ENA, opto encendido = driver DESHABILITADO.
Por eso ENA se reclama en ALTO antes que cualquier otra línea, y se vuelve
a poner en alto al salir (D-006).
"""

from __future__ import annotations

from .gpio import Gpio, Reloj

ANCHO_PULSO_S = 10e-6       # TB6600 pide >= 2,5 µs
PREPARACION_DIR_S = 1e-3    # TB6600 pide >= 5 µs entre DIR y el primer PUL
ESPERA_HABILITAR_S = 5e-3   # deja que la corriente de fase se establezca


class TB6600:
    def __init__(self, gpio: Gpio, reloj: Reloj, pul: int, dir: int, ena: int, nombre: str) -> None:
        self._gpio = gpio
        self._reloj = reloj
        self.pul, self.dir, self.ena = pul, dir, ena
        self.nombre = nombre
        # Orden importa: primero deshabilitar, luego el resto.
        gpio.salida(ena, 1)
        gpio.salida(dir, 0)
        gpio.salida(pul, 0)
        self._dir_actual = 0
        self.habilitado = False

    def habilitar(self) -> None:
        if not self.habilitado:
            self._gpio.escribir(self.ena, 0)
            self.habilitado = True
            self._reloj.esperar(ESPERA_HABILITAR_S)

    def deshabilitar(self) -> None:
        self._gpio.escribir(self.pul, 0)
        self._gpio.escribir(self.ena, 1)
        self.habilitado = False

    def fijar_direccion(self, nivel: int) -> None:
        if nivel != self._dir_actual:
            self._gpio.escribir(self.dir, nivel)
            self._dir_actual = nivel
            self._reloj.esperar(PREPARACION_DIR_S)

    def pulso(self) -> None:
        if not self.habilitado:
            raise RuntimeError(f"{self.nombre}: pulso con el driver deshabilitado")
        self._gpio.escribir(self.pul, 1)
        self._reloj.esperar(ANCHO_PULSO_S)
        self._gpio.escribir(self.pul, 0)
