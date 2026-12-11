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


def test_estabilidad_inmune_al_sesgo_del_giroscopio(gonio):
    """El zero-rate offset de fábrica llega a ±5 °/s por eje (D-013).

    Con el RMS del módulo que había antes, esta prueba fallaba y el equipo
    real nunca habría dado "estable": la compuerta medía magnitud en vez de
    variación. El simulado tiene sesgo por defecto justamente para que esto
    no pueda volver a pasar sin que una prueba lo note.
    """
    gonio.imu.sesgo_giro_dps = (5.0, 5.0, -5.0)   # límite de especificación
    gonio.muestrear_imu(gonio.estabilidad.cfg.ventana_muestras)
    assert gonio.estabilidad.giro_desv_dps() <= gonio.estabilidad.cfg.umbral_giro_dps
    assert gonio.estabilidad.estable()


def test_vibracion_se_detecta_aun_con_sesgo(gonio):
    gonio.imu.sesgo_giro_dps = (5.0, 5.0, -5.0)
    gonio.imu.vibracion_dps = 2.0
    gonio.muestrear_imu(gonio.estabilidad.cfg.ventana_muestras)
    assert not gonio.estabilidad.estable()


def test_muestrear_limpia_la_ventana(gonio):
    """Una tanda corta no debe poder responder con muestras viejas (A-06)."""
    gonio.muestrear_imu(gonio.estabilidad.cfg.ventana_muestras)
    assert gonio.estabilidad.estable()
    gonio.muestrear_imu(5)
    assert not gonio.estabilidad.llena()
    assert not gonio.estabilidad.estable()


def test_orden_natural_del_corpus(tmp_path):
    from goniometro.hw.camara import CamaraArchivo
    import numpy as np

    try:
        import cv2
    except ImportError:
        import pytest
        pytest.skip("OpenCV no instalado")
    for n in (1, 2, 3, 10, 20):
        cv2.imwrite(str(tmp_path / f"cuadro_{n}.png"), np.full((4, 4, 3), n, np.uint8))
    c = CamaraArchivo(tmp_path, um_por_px=None)
    c.abrir()
    assert [p.name for p in c._imagenes] == [
        "cuadro_1.png", "cuadro_2.png", "cuadro_3.png", "cuadro_10.png", "cuadro_20.png"]
