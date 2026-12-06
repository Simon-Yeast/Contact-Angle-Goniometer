"""Carga de config/hardware.yaml y config/calibracion.yaml."""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import yaml

RAIZ = Path(__file__).resolve().parents[2]
CONFIG_HW = RAIZ / "config" / "hardware.yaml"
CONFIG_CAL = RAIZ / "config" / "calibracion.yaml"


@dataclass(frozen=True)
class FinalCfg:
    nombre: str
    gpio: int
    cableado: str  # "NC" o "NO"

    def __post_init__(self) -> None:
        if isinstance(self.cableado, bool):
            raise ValueError(f"{self.nombre}: cableado llegó como booleano. En el YAML escribe \"NO\" "
                             "entre comillas: sin ellas YAML lo lee como false.")
        if self.cableado not in ("NC", "NO"):
            raise ValueError(f"{self.nombre}: cableado debe ser NC o NO, no {self.cableado!r}")

    @property
    def nivel_accionado(self) -> int:
        """Nivel lógico leído cuando el final está accionado (con pull-up interno)."""
        return 1 if self.cableado == "NC" else 0


@dataclass(frozen=True)
class EjeRotacionCfg:
    pul: int
    dir: int
    ena: int
    pasos_motor: int
    micropasos: int
    reduccion: float
    dir_positiva: int
    incremento_medicion_micropasos: int
    velocidad_medicion_micropasos_s: float
    velocidad_inicio_micropasos_s: float
    velocidad_traslado_micropasos_s: float
    aceleracion_micropasos_s2: float
    velocidad_busqueda_home_micropasos_s: float
    retroceso_home_micropasos: int
    angulo_max_deg: float
    final_min: str
    final_max: str

    @property
    def micropasos_por_grado(self) -> float:
        return self.pasos_motor * self.micropasos * self.reduccion / 360.0

    @property
    def grados_por_micropaso(self) -> float:
        return 1.0 / self.micropasos_por_grado


@dataclass(frozen=True)
class EjeJeringaCfg:
    pul: int
    dir: int
    ena: int
    pasos_motor: int
    micropasos: int
    avance_mm_por_vuelta: float
    dir_dispensar: int
    velocidad_inicio_micropasos_s: float
    velocidad_traslado_micropasos_s: float
    aceleracion_micropasos_s2: float
    final_min: str
    final_max: str

    @property
    def mm_por_micropaso(self) -> float:
        return self.avance_mm_por_vuelta / (self.pasos_motor * self.micropasos)


@dataclass(frozen=True)
class LedCfg:
    gpio: int
    frecuencia_hz: float
    pwmchip: int
    canal: int


@dataclass(frozen=True)
class ImuCfg:
    direccion_mpu: int
    direccion_bmp: int
    ventana_muestras: int
    umbral_giro_dps: float
    umbral_acel_desv_g: float


@dataclass(frozen=True)
class CamaraCfg:
    tipo: str
    dispositivo: int
    ruta_archivo: str


@dataclass(frozen=True)
class HardwareCfg:
    placa: str
    gpio_chip: str | int
    i2c_bus: int
    rotacion: EjeRotacionCfg
    jeringa: EjeJeringaCfg
    finales: dict[str, FinalCfg]
    led: LedCfg
    imu: ImuCfg
    camara: CamaraCfg

    def final(self, nombre: str) -> FinalCfg:
        try:
            return self.finales[nombre]
        except KeyError:
            raise KeyError(f"Final de carrera {nombre!r} no está en la configuración") from None


@dataclass
class Calibracion:
    """Valores medidos. Ninguno tiene valor por defecto inventado (D-005)."""

    ul_por_micropaso: float | None = None
    holgura_jeringa_micropasos: int = 0
    um_por_px: float | None = None
    notas: dict[str, Any] = field(default_factory=dict)


def cargar_hardware(ruta: Path | str = CONFIG_HW) -> HardwareCfg:
    datos = yaml.safe_load(Path(ruta).read_text(encoding="utf-8"))
    finales = {
        nombre: FinalCfg(nombre=nombre, **valores)
        for nombre, valores in datos["finales"].items()
    }
    cfg = HardwareCfg(
        placa=datos["placa"],
        gpio_chip=datos["gpio"]["chip"],
        i2c_bus=datos["gpio"]["i2c_bus"],
        rotacion=EjeRotacionCfg(**datos["ejes"]["rotacion"]),
        jeringa=EjeJeringaCfg(**datos["ejes"]["jeringa"]),
        finales=finales,
        led=LedCfg(**datos["led"]),
        imu=ImuCfg(**datos["imu"]),
        camara=CamaraCfg(**datos["camara"]),
    )
    for eje in (cfg.rotacion, cfg.jeringa):
        cfg.final(eje.final_min)
        cfg.final(eje.final_max)
    if cfg.rotacion.velocidad_medicion_micropasos_s > cfg.rotacion.velocidad_inicio_micropasos_s:
        raise ValueError(
            "La velocidad de medición debe ser menor que la velocidad de inicio: "
            "el movimiento de medición no lleva rampa (D-003)."
        )
    return cfg


def cargar_calibracion(ruta: Path | str = CONFIG_CAL) -> Calibracion:
    ruta = Path(ruta)
    if not ruta.exists():
        return Calibracion()
    datos = yaml.safe_load(ruta.read_text(encoding="utf-8")) or {}
    return Calibracion(**datos)


def guardar_calibracion(cal: Calibracion, ruta: Path | str = CONFIG_CAL) -> None:
    datos = {
        "ul_por_micropaso": cal.ul_por_micropaso,
        "holgura_jeringa_micropasos": cal.holgura_jeringa_micropasos,
        "um_por_px": cal.um_por_px,
        "notas": cal.notas,
    }
    Path(ruta).write_text(yaml.safe_dump(datos, allow_unicode=True, sort_keys=False), encoding="utf-8")
