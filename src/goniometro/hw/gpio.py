"""Acceso a GPIO: interfaz común, implementación real (lgpio) y reloj.

El resto del código solo ve `Gpio` y `Reloj`. En el PC se usan las
versiones simuladas de `goniometro.hw.sim`; en el Pi, `LgpioGpio`.
"""

from __future__ import annotations

import time
from abc import ABC, abstractmethod


class Gpio(ABC):
    @abstractmethod
    def salida(self, pin: int, nivel: int) -> None:
        """Reclama `pin` como salida y lo deja en `nivel` desde el primer instante."""

    @abstractmethod
    def entrada_pullup(self, pin: int) -> None:
        """Reclama `pin` como entrada con pull-up interno."""

    @abstractmethod
    def escribir(self, pin: int, nivel: int) -> None: ...

    @abstractmethod
    def leer(self, pin: int) -> int: ...

    @abstractmethod
    def cerrar(self) -> None: ...


class Reloj(ABC):
    @abstractmethod
    def ahora(self) -> float:
        """Segundos, monotónico."""

    @abstractmethod
    def esperar_hasta(self, t: float) -> None: ...

    def esperar(self, dt: float) -> None:
        self.esperar_hasta(self.ahora() + dt)


class RelojReal(Reloj):
    """Espera híbrida: sleep hasta ~1 ms antes, luego espera activa.

    A las velocidades del instrumento (≤ 1 kHz de pasos) esto da un jitter
    muy por debajo de lo que importa (ver contexto §8.3).
    """

    def ahora(self) -> float:
        return time.perf_counter()

    def esperar_hasta(self, t: float) -> None:
        while True:
            restante = t - time.perf_counter()
            if restante <= 0:
                return
            if restante > 0.0015:
                time.sleep(restante - 0.001)


# Etiquetas del controlador GPIO principal según el modelo de placa.
_ETIQUETAS_CHIP = ("pinctrl-rp1", "pinctrl-bcm2712", "pinctrl-bcm2711", "pinctrl-bcm2835")


class LgpioGpio(Gpio):
    """GPIO real vía lgpio (funciona en Pi 5; pigpio no, ver contexto §9.2)."""

    def __init__(self, chip: str | int = "auto") -> None:
        import lgpio  # importación diferida: en el PC no existe

        self._lg = lgpio
        numero = self._buscar_chip() if chip == "auto" else int(chip)
        self._h = lgpio.gpiochip_open(numero)
        self.chip = numero

    def _buscar_chip(self) -> int:
        lg = self._lg
        encontrados = []
        for n in range(16):
            try:
                h = lg.gpiochip_open(n)
            except lg.error:
                continue
            try:
                _, _lineas, _nombre, etiqueta = lg.gpio_get_chip_info(h)
                encontrados.append((n, etiqueta))
            finally:
                lg.gpiochip_close(h)
        for etiqueta_buscada in _ETIQUETAS_CHIP:
            for n, etiqueta in encontrados:
                if etiqueta == etiqueta_buscada:
                    return n
        raise RuntimeError(f"No se encontró el chip GPIO principal. Chips vistos: {encontrados}")

    def salida(self, pin: int, nivel: int) -> None:
        self._lg.gpio_claim_output(self._h, pin, nivel)

    def entrada_pullup(self, pin: int) -> None:
        self._lg.gpio_claim_input(self._h, pin, self._lg.SET_PULL_UP)

    def escribir(self, pin: int, nivel: int) -> None:
        self._lg.gpio_write(self._h, pin, nivel)

    def leer(self, pin: int) -> int:
        return self._lg.gpio_read(self._h, pin)

    def cerrar(self) -> None:
        self._lg.gpiochip_close(self._h)
