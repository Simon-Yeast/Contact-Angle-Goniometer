import pytest

from goniometro.config import FinalCfg


def test_relacion_de_rotacion(cfg):
    # 200 pasos × 16 micropasos × 3 (correa) / 360° = 26,67 micropasos/°
    assert cfg.rotacion.micropasos_por_grado == pytest.approx(26.6667, rel=1e-5)
    assert cfg.rotacion.grados_por_micropaso == pytest.approx(0.0375)


def test_incremento_de_medicion_es_entero(cfg):
    # D-002: el incremento se define en micropasos, no en grados.
    assert isinstance(cfg.rotacion.incremento_medicion_micropasos, int)
    assert cfg.rotacion.incremento_medicion_micropasos * cfg.rotacion.grados_por_micropaso == pytest.approx(0.2625)


def test_avance_de_jeringa(cfg):
    assert cfg.jeringa.mm_por_micropaso == pytest.approx(1 / 3200)


def test_medicion_mas_lenta_que_arranque(cfg):
    # El movimiento de medición no lleva rampa, así que debe ir por debajo
    # de la velocidad de arranque (D-003).
    r = cfg.rotacion
    assert r.velocidad_medicion_micropasos_s <= r.velocidad_inicio_micropasos_s


def test_sensor_de_jeringa_arriba_es_NO(cfg):
    # D-007: con NC un cable roto se leería como "jeringa arriba".
    assert cfg.final("ES_SYR_UP").cableado == "NO"
    for nombre in ("ES_ROT_MIN", "ES_ROT_MAX", "ES_LIN_HOME", "ES_LIN_MAX"):
        assert cfg.final(nombre).cableado == "NC"


def test_cableado_invalido():
    with pytest.raises(ValueError):
        FinalCfg("X", 5, "NA")


def test_pines_sin_repetir(cfg):
    pines = [cfg.rotacion.pul, cfg.rotacion.dir, cfg.rotacion.ena,
             cfg.jeringa.pul, cfg.jeringa.dir, cfg.jeringa.ena, cfg.led.gpio]
    pines += [f.gpio for f in cfg.finales.values()]
    assert len(pines) == len(set(pines))
    assert not {2, 3} & set(pines), "GPIO2/3 son del I²C del IMU"
