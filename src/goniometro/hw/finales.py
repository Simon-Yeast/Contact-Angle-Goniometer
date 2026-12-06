"""Finales de carrera con pull-up interno.

`accionado()` responde la pregunta física ("¿está presionado?") según el
cableado declarado en la configuración, para que nadie tenga que recordar
qué nivel significa qué. Ver D-007 sobre por qué ES_SYR_UP es NO.
"""

from __future__ import annotations

from ..config import FinalCfg
from .gpio import Gpio


class FinalDeCarrera:
    def __init__(self, gpio: Gpio, cfg: FinalCfg) -> None:
        self._gpio = gpio
        self.cfg = cfg
        gpio.entrada_pullup(cfg.gpio)

    @property
    def nombre(self) -> str:
        return self.cfg.nombre

    def accionado(self) -> bool:
        """NC: accionado o cable roto -> True.  NO: solo accionado -> True."""
        return self._gpio.leer(self.cfg.gpio) == self.cfg.nivel_accionado
