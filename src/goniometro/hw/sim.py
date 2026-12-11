"""Hardware simulado para desarrollar y probar en el PC sin nada conectado.

No es un mock que solo registra llamadas: modela la máquina. Los pulsos
de PUL mueven una posición física por eje, y los finales de carrera se
accionan según esa posición. Así el homing, los límites y los
enclavamientos se prueban de verdad, incluida la pérdida de pasos y los
cables rotos.
"""

from __future__ import annotations

import math
import random
from dataclasses import dataclass, field

from ..config import EjeJeringaCfg, EjeRotacionCfg, FinalCfg, HardwareCfg
from .gpio import Gpio, Reloj
from .imu import Imu, MuestraImu


class RelojSimulado(Reloj):
    """Tiempo virtual: esperar no tarda nada, pero el tiempo avanza."""

    def __init__(self) -> None:
        self.t = 0.0

    def ahora(self) -> float:
        return self.t

    def esperar_hasta(self, t: float) -> None:
        self.t = max(self.t, t)


@dataclass
class EjeFisico:
    nombre: str
    pul: int
    dir: int
    ena: int
    dir_positiva: int
    posicion: int = 0                     # posición física real, en micropasos
    pulsos: list[float] = field(default_factory=list)   # instantes de cada flanco de subida
    pasos_perdidos_cada: int = 0          # si > 0, se pierde 1 de cada N pulsos
    _contador: int = 0

    def pulso(self, t: float, nivel_dir: int) -> None:
        self.pulsos.append(t)
        self._contador += 1
        if self.pasos_perdidos_cada and self._contador % self.pasos_perdidos_cada == 0:
            return
        self.posicion += 1 if nivel_dir == self.dir_positiva else -1


@dataclass
class FinalFisico:
    cfg: FinalCfg
    eje: EjeFisico | None = None
    umbral: int = 0
    lado: str = "min"                     # "min": accionado si pos <= umbral; "max": si pos >= umbral
    presionado_manual: bool = False       # para ES_SYR_UP, que no depende de un eje
    cable_roto: bool = False

    def presionado(self) -> bool:
        if self.eje is None:
            return self.presionado_manual
        if self.lado == "min":
            return self.eje.posicion <= self.umbral
        return self.eje.posicion >= self.umbral

    def nivel(self) -> int:
        if self.cable_roto:
            return 1  # línea abierta: el pull-up la lleva a alto
        if self.cfg.cableado == "NC":
            return 1 if self.presionado() else 0
        return 0 if self.presionado() else 1


class GpioSimulado(Gpio):
    def __init__(self, reloj: RelojSimulado) -> None:
        self.reloj = reloj
        self.niveles: dict[int, int] = {}
        self.modos: dict[int, str] = {}
        self.historial: list[tuple[float, int, int]] = []
        self.ejes: dict[int, EjeFisico] = {}      # indexado por pin PUL
        self.finales: dict[int, FinalFisico] = {}
        self.cerrado = False

    def salida(self, pin: int, nivel: int) -> None:
        self.modos[pin] = "salida"
        self._poner(pin, nivel)

    def entrada_pullup(self, pin: int) -> None:
        self.modos[pin] = "entrada"

    def escribir(self, pin: int, nivel: int) -> None:
        if self.modos.get(pin) != "salida":
            raise RuntimeError(f"GPIO{pin} no está reclamado como salida")
        self._poner(pin, nivel)

    def _poner(self, pin: int, nivel: int) -> None:
        anterior = self.niveles.get(pin, 0)
        self.niveles[pin] = nivel
        self.historial.append((self.reloj.t, pin, nivel))
        eje = self.ejes.get(pin)
        if eje and anterior == 0 and nivel == 1 and self.niveles.get(eje.ena, 1) == 0:
            eje.pulso(self.reloj.t, self.niveles.get(eje.dir, 0))

    def leer(self, pin: int) -> int:
        if pin in self.finales:
            return self.finales[pin].nivel()
        if self.modos.get(pin) == "entrada":
            return 1
        return self.niveles.get(pin, 0)

    def cerrar(self) -> None:
        self.cerrado = True


class ImuSimulado(Imu):
    """Plataforma quieta o vibrando, con inclinación que sigue al eje físico."""

    def __init__(self, reloj: Reloj, eje: EjeFisico | None = None,
                 micropasos_por_grado: float = 1.0, ruido_g: float = 0.0003,
                 ruido_dps: float = 0.05, semilla: int = 1,
                 sesgo_giro_dps: tuple[float, float, float] = (3.0, -4.0, 2.0)) -> None:
        self._reloj = reloj
        self._eje = eje
        self._k = micropasos_por_grado
        self.ruido_g = ruido_g
        self.ruido_dps = ruido_dps
        # El sesgo por defecto NO es cero a propósito. El zero-rate offset de
        # fábrica del MPU9250/6500 llega a ±5 °/s por eje, y un simulado sin
        # sesgo es más perfecto que cualquier sensor real: con RMS en vez de
        # desviación, las pruebas pasaban y el equipo real nunca habría dado
        # "estable" (D-013). Dejarlo en cero esconde ese error otra vez.
        self.sesgo_giro_dps = sesgo_giro_dps
        self.vibracion_dps = 0.0
        self.temperatura_c = 22.0
        self._rng = random.Random(semilla)

    def leer(self) -> MuestraImu:
        g = self._rng.gauss
        ang = math.radians(self._eje.posicion / self._k) if self._eje else 0.0
        vib = self.vibracion_dps
        return MuestraImu(
            t=self._reloj.ahora(),
            acel_g=(g(0, self.ruido_g), math.sin(ang) + g(0, self.ruido_g), math.cos(ang) + g(0, self.ruido_g)),
            giro_dps=tuple(b + g(0, self.ruido_dps) + g(0, vib) for b in self.sesgo_giro_dps),
            temperatura_c=self.temperatura_c,
        )


class MaquinaSimulada:
    """Arma GPIO, reloj e IMU simulados según la configuración real.

    Posiciones físicas iniciales: la plataforma arranca en un ángulo
    desconocido (como en la máquina real tras encender), y los finales
    están donde estarían en la mecánica.
    """

    def __init__(self, cfg: HardwareCfg, angulo_inicial_deg: float = 3.0,
                 margen_final_max_deg: float = 2.0) -> None:
        self.cfg = cfg
        self.reloj = RelojSimulado()
        self.gpio = GpioSimulado(self.reloj)
        rot: EjeRotacionCfg = cfg.rotacion
        jer: EjeJeringaCfg = cfg.jeringa
        k = rot.micropasos_por_grado

        self.eje_rotacion = EjeFisico("rotacion", rot.pul, rot.dir, rot.ena, rot.dir_positiva,
                                      posicion=round(angulo_inicial_deg * k))
        self.eje_jeringa = EjeFisico("jeringa", jer.pul, jer.dir, jer.ena, jer.dir_dispensar,
                                     posicion=1000)
        for eje in (self.eje_rotacion, self.eje_jeringa):
            self.gpio.ejes[eje.pul] = eje

        def final(nombre: str, **kw) -> FinalFisico:
            f = FinalFisico(cfg.final(nombre), **kw)
            self.gpio.finales[f.cfg.gpio] = f
            return f

        self.final_rot_min = final(rot.final_min, eje=self.eje_rotacion, umbral=0, lado="min")
        self.final_rot_max = final(rot.final_max, eje=self.eje_rotacion,
                                   umbral=round((rot.angulo_max_deg + margen_final_max_deg) * k), lado="max")
        self.final_lin_home = final(jer.final_min, eje=self.eje_jeringa, umbral=0, lado="min")
        self.final_lin_max = final(jer.final_max, eje=self.eje_jeringa, umbral=60_000, lado="max")
        self.final_jeringa_arriba = final("ES_SYR_UP", presionado_manual=True)

        self.imu = ImuSimulado(self.reloj, self.eje_rotacion, micropasos_por_grado=k)

    def subir_jeringa(self, arriba: bool = True) -> None:
        self.final_jeringa_arriba.presionado_manual = arriba

