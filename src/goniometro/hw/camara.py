"""Abstracción de cámara (contexto §9.4).

Todo lo que viene después (visión, interfaz) solo ve `FuenteCamara`.
Cuando llegue la cámara HQ se cambia `camara.tipo` en la configuración.

La escala µm/px NO es propiedad de la cámara sino de la calibración
(depende de lente, extensión y enfoque), así que se pasa desde fuera.
"""

from __future__ import annotations

import re
from abc import ABC, abstractmethod
from pathlib import Path

import numpy as np

EXTENSIONES_IMAGEN = {".png", ".jpg", ".jpeg", ".tif", ".tiff", ".bmp"}


def _clave_natural(p: Path) -> tuple:
    """Orden natural: cuadro_2 antes de cuadro_10, aunque no lleven ceros."""
    return tuple(int(t) if t.isdigit() else t.lower() for t in re.split(r"(\d+)", p.name))


class FuenteCamara(ABC):
    def __init__(self, um_por_px: float | None) -> None:
        self.um_por_px = um_por_px

    @abstractmethod
    def abrir(self) -> None: ...

    @abstractmethod
    def leer(self) -> np.ndarray:
        """Cuadro BGR (H, W, 3) uint8."""

    @abstractmethod
    def cerrar(self) -> None: ...

    def leer_verde(self) -> np.ndarray:
        """Canal verde: el LED es verde, así se evita aberración cromática (§10.1)."""
        cuadro = self.leer()
        return cuadro[:, :, 1] if cuadro.ndim == 3 else cuadro

    def __enter__(self) -> "FuenteCamara":
        self.abrir()
        return self

    def __exit__(self, *_exc) -> None:
        self.cerrar()


class CamaraArchivo(FuenteCamara):
    """Reproduce un corpus grabado: una carpeta de imágenes o un video.

    Es la pieza que permite desarrollar la visión sin hardware.
    """

    def __init__(self, ruta: str | Path, um_por_px: float | None = None, repetir: bool = True) -> None:
        super().__init__(um_por_px)
        self.ruta = Path(ruta)
        self.repetir = repetir
        self._imagenes: list[Path] = []
        self._i = 0
        self._video = None

    def abrir(self) -> None:
        import cv2

        if self.ruta.is_dir():
            # Orden natural: con sorted() a secas el corpus sale 1, 10, 2, 20, 3.
            self._imagenes = sorted(
                (p for p in self.ruta.iterdir() if p.suffix.lower() in EXTENSIONES_IMAGEN),
                key=_clave_natural,
            )
            if not self._imagenes:
                raise FileNotFoundError(f"No hay imágenes en {self.ruta}")
        elif self.ruta.suffix.lower() in EXTENSIONES_IMAGEN:
            self._imagenes = [self.ruta]
        else:
            self._video = cv2.VideoCapture(str(self.ruta))
            if not self._video.isOpened():
                raise FileNotFoundError(f"No se pudo abrir {self.ruta}")
        self._i = 0

    def leer(self) -> np.ndarray:
        import cv2

        if self._video is not None:
            ok, cuadro = self._video.read()
            if not ok and self.repetir:
                self._video.set(cv2.CAP_PROP_POS_FRAMES, 0)
                ok, cuadro = self._video.read()
            if not ok:
                raise EOFError("Fin del video")
            return cuadro
        if self._i >= len(self._imagenes):
            if not self.repetir:
                raise EOFError("Fin del corpus")
            self._i = 0
        cuadro = cv2.imread(str(self._imagenes[self._i]), cv2.IMREAD_COLOR)
        if cuadro is None:
            raise OSError(f"No se pudo leer {self._imagenes[self._i]}")
        self._i += 1
        return cuadro

    def cerrar(self) -> None:
        if self._video is not None:
            self._video.release()
            self._video = None


class CamaraUsb(FuenteCamara):
    """Cámara UVC por V4L2 (el microscopio MICRO600X-USB).

    Exposición y balance de blancos se fijan en manual cuando el driver lo
    permite: una exposición automática cambia el borde entre cuadros.
    """

    def __init__(self, dispositivo: int = 0, um_por_px: float | None = None,
                 ancho: int | None = None, alto: int | None = None,
                 exposicion: float | None = None) -> None:
        super().__init__(um_por_px)
        self.dispositivo = dispositivo
        self.ancho, self.alto, self.exposicion = ancho, alto, exposicion
        self._cap = None

    def abrir(self) -> None:
        import cv2

        self._cap = cv2.VideoCapture(self.dispositivo, cv2.CAP_V4L2)
        if not self._cap.isOpened():
            raise OSError(f"No se pudo abrir /dev/video{self.dispositivo}")
        if self.ancho and self.alto:
            self._cap.set(cv2.CAP_PROP_FRAME_WIDTH, self.ancho)
            self._cap.set(cv2.CAP_PROP_FRAME_HEIGHT, self.alto)
        if self.exposicion is not None:
            self._cap.set(cv2.CAP_PROP_AUTO_EXPOSURE, 1)  # 1 = manual en V4L2
            self._cap.set(cv2.CAP_PROP_EXPOSURE, self.exposicion)
        self._cap.set(cv2.CAP_PROP_AUTO_WB, 0)

    def leer(self) -> np.ndarray:
        ok, cuadro = self._cap.read()
        if not ok:
            raise OSError("La cámara USB no entregó cuadro")
        return cuadro

    def cerrar(self) -> None:
        if self._cap is not None:
            self._cap.release()
            self._cap = None


class CamaraPi(FuenteCamara):
    """Cámara HQ (IMX477) por CSI con picamera2. Exposición y ganancia fijas."""

    def __init__(self, um_por_px: float | None = None, tamano: tuple[int, int] = (2028, 1520),
                 exposicion_us: int | None = None, ganancia: float | None = None) -> None:
        super().__init__(um_por_px)
        self.tamano = tamano
        self.exposicion_us, self.ganancia = exposicion_us, ganancia
        self._cam = None

    def abrir(self) -> None:
        from picamera2 import Picamera2

        self._cam = Picamera2()
        config = self._cam.create_still_configuration(main={"size": self.tamano, "format": "RGB888"})
        self._cam.configure(config)
        controles = {"AeEnable": False, "AwbEnable": False}
        if self.exposicion_us is not None:
            controles["ExposureTime"] = self.exposicion_us
        if self.ganancia is not None:
            controles["AnalogueGain"] = self.ganancia
        self._cam.set_controls(controles)
        self._cam.start()

    def leer(self) -> np.ndarray:
        # "RGB888" de picamera2 entrega los bytes en orden BGR, igual que OpenCV.
        return self._cam.capture_array()

    def cerrar(self) -> None:
        if self._cam is not None:
            self._cam.stop()
            self._cam.close()
            self._cam = None
