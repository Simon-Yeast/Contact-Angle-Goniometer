import numpy as np
import pytest

from goniometro.hw.camara import CamaraArchivo


def test_quieto_es_estable(gonio):
    gonio.muestrear_imu(50)
    assert gonio.estabilidad.estable()


def test_ventana_incompleta_no_es_estable(gonio):
    gonio.muestrear_imu(10)
    assert not gonio.estabilidad.estable()


def test_vibracion_no_es_estable(gonio):
    gonio.imu.vibracion_dps = 2.0
    gonio.muestrear_imu(50)
    assert not gonio.estabilidad.estable()


def test_inclinacion_sigue_a_la_plataforma(gonio):
    g = gonio
    g.rotacion.home()
    g.muestrear_imu(50)
    g.estabilidad.fijar_cero()
    g.rotacion.ir_a_angulo(15)
    g.muestrear_imu(50)
    assert g.estabilidad.inclinacion_deg() == pytest.approx(15.0, abs=0.05)


def test_temperatura_disponible(gonio):
    assert gonio.imu.leer().temperatura_c == pytest.approx(22.0)


def test_camara_archivo_lee_corpus(tmp_path):
    import cv2

    img = np.zeros((60, 80, 3), np.uint8)
    img[:, :, 1] = 200
    for i in range(3):
        cv2.imwrite(str(tmp_path / f"cuadro_{i:03d}.png"), img)
    with CamaraArchivo(tmp_path, um_por_px=15.6) as cam:
        verde = cam.leer_verde()
        assert verde.shape == (60, 80)
        assert int(verde.mean()) == 200
        for _ in range(5):          # repite el corpus sin agotarse
            cam.leer()


def test_camara_archivo_sin_imagenes(tmp_path):
    with pytest.raises(FileNotFoundError):
        CamaraArchivo(tmp_path).abrir()
