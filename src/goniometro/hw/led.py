"""Retroiluminación LED verde, atenuada por PWM a través del STP36NF06L.

Se usa PWM por hardware (sysfs) y no PWM por software: a 25 kHz el PWM
por software de lgpio no es estable, y el jitter aparece como bandas en
el sensor de obturador rodante (contexto §7.5).

POR VERIFICAR en el Pi 5 (D-010): el overlay que expone GPIO12 como PWM
y el número de pwmchip/canal resultante.
"""

from __future__ import annotations

import time
from abc import ABC, abstractmethod
from pathlib import Path

from ..config import LedCfg


class Led(ABC):
    @abstractmethod
    def fijar_brillo(self, fraccion: float) -> None:
        """0.0 = apagado, 1.0 = máximo."""

    def apagar(self) -> None:
        self.fijar_brillo(0.0)


class LedPwmSysfs(Led):
    def __init__(self, cfg: LedCfg) -> None:
        self._base = Path(f"/sys/class/pwm/pwmchip{cfg.pwmchip}")
        self._canal = self._base / f"pwm{cfg.canal}"
        if not self._canal.exists():
            (self._base / "export").write_text(str(cfg.canal))
            # udev crea los atributos con retardo y les ajusta permisos: sin
            # esta espera, el write_text de abajo falla con FileNotFoundError
            # o PermissionError en el primer arranque (A-04).
            for _ in range(50):
                if (self._canal / "period").exists():
                    break
                time.sleep(0.02)
            else:
                raise RuntimeError(
                    f"{self._canal} no apareció tras exportar. Verificar el overlay de PWM "
                    f"(D-010) y los permisos de /sys/class/pwm (regla udev)."
                )
        self._periodo_ns = int(round(1e9 / cfg.frecuencia_hz))
        # duty ANTES de period: si el canal quedó de una corrida previa con un
        # duty mayor que el período nuevo, escribir period da EINVAL (A-04).
        (self._canal / "duty_cycle").write_text("0")
        (self._canal / "period").write_text(str(self._periodo_ns))
        (self._canal / "enable").write_text("1")

    def fijar_brillo(self, fraccion: float) -> None:
        fraccion = min(max(fraccion, 0.0), 1.0)
        (self._canal / "duty_cycle").write_text(str(int(fraccion * self._periodo_ns)))


class LedSimulado(Led):
    def __init__(self) -> None:
        self.brillo = 0.0

    def fijar_brillo(self, fraccion: float) -> None:
        self.brillo = min(max(fraccion, 0.0), 1.0)
