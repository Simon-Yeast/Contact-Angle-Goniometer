"""Arma el instrumento completo, real o simulado, a partir de la configuración.

    with Goniometro.simulado() as g:      # en el PC
        g.rotacion.home()

    with Goniometro.real() as g:          # en el Pi 5
        ...

Al salir del `with`, por excepción, Ctrl+C o SIGTERM, los dos drivers
quedan deshabilitados (D-006).
"""

from __future__ import annotations

import atexit
import signal
import sys
from dataclasses import dataclass

from .config import Calibracion, HardwareCfg, cargar_calibracion, cargar_hardware
from .hw.finales import FinalDeCarrera
from .hw.gpio import Gpio, LgpioGpio, Reloj, RelojReal
from .hw.imu import Imu, MonitorEstabilidad
from .hw.led import Led, LedSimulado
from .hw.tb6600 import TB6600
from .movimiento.ejes import EjeJeringa, EjeRotacion


@dataclass
class Goniometro:
    cfg: HardwareCfg
    cal: Calibracion
    gpio: Gpio
    reloj: Reloj
    rotacion: EjeRotacion
    jeringa: EjeJeringa
    jeringa_arriba: FinalDeCarrera
    imu: Imu
    estabilidad: MonitorEstabilidad
    led: Led
    maquina: object | None = None   # MaquinaSimulada cuando es simulado
    _cerrado: bool = False

    @classmethod
    def _armar(cls, cfg: HardwareCfg, cal: Calibracion, gpio: Gpio, reloj: Reloj,
               imu: Imu, led: Led, maquina=None) -> "Goniometro":
        # Drivers primero: TB6600 reclama ENA en alto (deshabilitado) antes que nada.
        r, j = cfg.rotacion, cfg.jeringa
        drv_rot = TB6600(gpio, reloj, r.pul, r.dir, r.ena, "rotacion")
        drv_jer = TB6600(gpio, reloj, j.pul, j.dir, j.ena, "jeringa")
        finales = {nombre: FinalDeCarrera(gpio, f) for nombre, f in cfg.finales.items()}
        arriba = finales["ES_SYR_UP"]
        g = cls(
            cfg=cfg, cal=cal, gpio=gpio, reloj=reloj,
            rotacion=EjeRotacion(r, drv_rot, reloj, finales[r.final_min], finales[r.final_max], arriba),
            jeringa=EjeJeringa(j, cal, drv_jer, reloj, finales[j.final_min], finales[j.final_max]),
            jeringa_arriba=arriba, imu=imu, estabilidad=MonitorEstabilidad(cfg.imu), led=led,
            maquina=maquina,
        )
        atexit.register(g.cerrar)
        return g

    @classmethod
    def simulado(cls, cfg: HardwareCfg | None = None, cal: Calibracion | None = None,
                 **kw_maquina) -> "Goniometro":
        from .hw.sim import MaquinaSimulada

        cfg = cfg or cargar_hardware()
        maquina = MaquinaSimulada(cfg, **kw_maquina)
        return cls._armar(cfg, cal or Calibracion(), maquina.gpio, maquina.reloj,
                          maquina.imu, LedSimulado(), maquina)

    @classmethod
    def real(cls, cfg: HardwareCfg | None = None, cal: Calibracion | None = None) -> "Goniometro":
        from .hw.imu import Gy91
        from .hw.led import LedPwmSysfs

        cfg = cfg or cargar_hardware()
        reloj = RelojReal()
        gpio = LgpioGpio(cfg.gpio_chip)
        g = cls._armar(cfg, cal or cargar_calibracion(), gpio, reloj,
                       Gy91(cfg.imu, cfg.i2c_bus, reloj), LedPwmSysfs(cfg.led))
        signal.signal(signal.SIGTERM, lambda *_: sys.exit(0))  # pasa por atexit
        return g

    def cerrar(self) -> None:
        if self._cerrado:
            return
        self._cerrado = True
        for eje in (self.rotacion, self.jeringa):
            try:
                eje.deshabilitar()
            except Exception:  # noqa: BLE001 - deshabilitar el otro eje igual
                pass
        try:
            self.led.apagar()
        finally:
            self.imu.cerrar()
            self.gpio.cerrar()
        atexit.unregister(self.cerrar)

    def __enter__(self) -> "Goniometro":
        return self

    def __exit__(self, *_exc) -> None:
        self.cerrar()

    def muestrear_imu(self, n: int, periodo_s: float = 0.01) -> None:
        """Llena la ventana de estabilidad con n lecturas recién tomadas.

        Limpia la ventana primero, para que `estable()` no pueda responder
        con muestras de una tanda anterior (A-06).
        """
        self.estabilidad.limpiar()
        for _ in range(n):
            self.estabilidad.agregar(self.imu.leer())
            self.reloj.esperar(periodo_s)
