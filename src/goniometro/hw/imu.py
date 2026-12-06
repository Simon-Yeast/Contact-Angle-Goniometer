"""IMU GY-91 (MPU9250 o clon MPU6500 + BMP280) y compuerta de estabilidad.

Del GY-91 se usan acelerómetro (inclinación), giroscopio (vibración) y
BMP280 (temperatura). El magnetómetro se ignora: con dos motores paso a
paso al lado no mide nada útil (contexto §7.10).
"""

from __future__ import annotations

import math
import struct
from abc import ABC, abstractmethod
from collections import deque
from dataclasses import dataclass

from ..config import ImuCfg


@dataclass(frozen=True)
class MuestraImu:
    t: float
    acel_g: tuple[float, float, float]
    giro_dps: tuple[float, float, float]
    temperatura_c: float | None

    def inclinacion_deg(self) -> float:
        """Inclinación alrededor del eje X del sensor.

        El IMU va montado con X alineado al eje de giro de la plataforma
        (contexto §7.10). Se reporta relativa al cero tomado al arrancar.
        """
        _, ay, az = self.acel_g
        return math.degrees(math.atan2(ay, az))


class Imu(ABC):
    @abstractmethod
    def leer(self) -> MuestraImu: ...

    def cerrar(self) -> None:  # noqa: B027 - opcional
        pass


class MonitorEstabilidad:
    """Decide si el sistema está quieto como para capturar.

    Usa una ventana de muestras: RMS de la velocidad angular y desviación
    estándar del módulo de la aceleración. Es la base del indicador tipo
    "estabilizador de cámara" de la interfaz.
    """

    def __init__(self, cfg: ImuCfg) -> None:
        self.cfg = cfg
        self._ventana: deque[MuestraImu] = deque(maxlen=cfg.ventana_muestras)
        self._cero_deg = 0.0

    def agregar(self, m: MuestraImu) -> None:
        self._ventana.append(m)

    def llena(self) -> bool:
        return len(self._ventana) == self._ventana.maxlen

    def giro_rms_dps(self) -> float:
        if not self._ventana:
            return math.inf
        s = sum(gx * gx + gy * gy + gz * gz for gx, gy, gz in (m.giro_dps for m in self._ventana))
        return math.sqrt(s / len(self._ventana))

    def acel_desv_g(self) -> float:
        if len(self._ventana) < 2:
            return math.inf
        mods = [math.sqrt(ax * ax + ay * ay + az * az) for ax, ay, az in (m.acel_g for m in self._ventana)]
        media = sum(mods) / len(mods)
        return math.sqrt(sum((x - media) ** 2 for x in mods) / (len(mods) - 1))

    def estable(self) -> bool:
        return (
            self.llena()
            and self.giro_rms_dps() <= self.cfg.umbral_giro_dps
            and self.acel_desv_g() <= self.cfg.umbral_acel_desv_g
        )

    def inclinacion_deg(self) -> float:
        """Promedio de la ventana, relativo al cero. Promediar baja el ruido."""
        if not self._ventana:
            raise RuntimeError("Sin muestras de IMU")
        crudo = sum(m.inclinacion_deg() for m in self._ventana) / len(self._ventana)
        return crudo - self._cero_deg

    def fijar_cero(self) -> None:
        self._cero_deg += self.inclinacion_deg()


# --- Implementación real -----------------------------------------------------

_MPU_WHO_AM_I = 0x75
_MPU_PWR_MGMT_1 = 0x6B
_MPU_CONFIG = 0x1A
_MPU_ACCEL_XOUT_H = 0x3B
_MPU_IDS = {0x71: "MPU9250", 0x73: "MPU9255", 0x70: "MPU6500", 0x68: "MPU6050"}

_BMP_ID = 0xD0
_BMP_CTRL_MEAS = 0xF4
_BMP_CALIB = 0x88
_BMP_TEMP = 0xFA


class Gy91(Imu):
    """GY-91 por I²C. Escalas por defecto: ±2 g y ±250 °/s."""

    LSB_POR_G = 16384.0
    LSB_POR_DPS = 131.0

    def __init__(self, cfg: ImuCfg, bus: int, reloj) -> None:
        from smbus2 import SMBus  # importación diferida

        self._bus = SMBus(bus)
        self._cfg = cfg
        self._reloj = reloj
        quien = self._bus.read_byte_data(cfg.direccion_mpu, _MPU_WHO_AM_I)
        # Muchos GY-91 traen un MPU6500 en vez del MPU9250 descontinuado.
        self.chip = _MPU_IDS.get(quien, f"desconocido (0x{quien:02X})")
        self._bus.write_byte_data(cfg.direccion_mpu, _MPU_PWR_MGMT_1, 0x00)
        self._bus.write_byte_data(cfg.direccion_mpu, _MPU_CONFIG, 0x03)  # filtro ~44 Hz
        self._t1, self._t2, self._t3 = self._iniciar_bmp()

    def _iniciar_bmp(self) -> tuple[int, int, int]:
        d = self._cfg.direccion_bmp
        if self._bus.read_byte_data(d, _BMP_ID) != 0x58:
            raise RuntimeError(f"No hay BMP280 en 0x{d:02X}")
        self._bus.write_byte_data(d, _BMP_CTRL_MEAS, 0x27)  # modo normal, x1
        crudo = bytes(self._bus.read_i2c_block_data(d, _BMP_CALIB, 6))
        return struct.unpack("<Hhh", crudo)

    def _temperatura(self) -> float:
        b = self._bus.read_i2c_block_data(self._cfg.direccion_bmp, _BMP_TEMP, 3)
        adc = (b[0] << 12) | (b[1] << 4) | (b[2] >> 4)
        v1 = (adc / 16384.0 - self._t1 / 1024.0) * self._t2
        v2 = ((adc / 131072.0 - self._t1 / 8192.0) ** 2) * self._t3
        return (v1 + v2) / 5120.0

    def leer(self) -> MuestraImu:
        crudo = bytes(self._bus.read_i2c_block_data(self._cfg.direccion_mpu, _MPU_ACCEL_XOUT_H, 14))
        ax, ay, az, _temp, gx, gy, gz = struct.unpack(">7h", crudo)
        return MuestraImu(
            t=self._reloj.ahora(),
            acel_g=(ax / self.LSB_POR_G, ay / self.LSB_POR_G, az / self.LSB_POR_G),
            giro_dps=(gx / self.LSB_POR_DPS, gy / self.LSB_POR_DPS, gz / self.LSB_POR_DPS),
            temperatura_c=self._temperatura(),
        )

    def cerrar(self) -> None:
        self._bus.close()
