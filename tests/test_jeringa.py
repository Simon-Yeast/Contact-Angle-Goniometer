import pytest

from goniometro.movimiento.ejes import NoCalibrado


def test_sin_calibracion_no_dosifica(gonio):
    # D-005: ningún µL/micropaso teórico escondido en el código.
    with pytest.raises(NoCalibrado):
        gonio.jeringa.dosificar(3.0, 0.05)


def test_dosificar_redondea_al_micropaso(gonio_calibrado):
    j = gonio_calibrado.jeringa
    dados = j.dosificar(3.0, 0.05)
    assert dados == round(3.0 / 0.0056)
    assert j.volumen_ul == pytest.approx(3.0, abs=0.0056 / 2)


def test_dosis_pequenas_no_acumulan_redondeo(gonio_calibrado):
    j = gonio_calibrado.jeringa
    for _ in range(100):
        j.dosificar(0.05, 0.05)       # 8,93 micropasos cada una
    assert j.volumen_ul == pytest.approx(5.0, abs=0.0056 / 2)


def test_caudal_de_protocolo_va_sin_rampa(gonio_calibrado, cfg):
    j = gonio_calibrado.jeringa
    j.dosificar(1.0, 0.05)             # ~8,9 micropasos/s
    assert len(set(j.ultimos_intervalos)) == 1


def test_retiro_rapido_va_con_rampa(gonio_calibrado, cfg):
    j = gonio_calibrado.jeringa
    j.dosificar(15.0, 0.05)
    j.dosificar(-2.0, 2.0)             # ~357 micropasos/s > velocidad de inicio
    iv = j.ultimos_intervalos
    assert iv[0] == pytest.approx(1 / cfg.jeringa.velocidad_inicio_micropasos_s)
    assert min(iv) < iv[0]


def test_holgura_al_invertir_no_cuenta_como_volumen(gonio_calibrado):
    g = gonio_calibrado
    j = g.jeringa
    fisico = g.maquina.eje_jeringa
    inicio = fisico.posicion
    j.dosificar(10.0, 0.05)
    tras_avance = fisico.posicion
    j.dosificar(-2.0, 0.05)
    retiro = tras_avance - fisico.posicion
    utiles = round(10.0 / 0.0056) - round(8.0 / 0.0056)
    assert retiro == utiles + 12       # 12 = holgura calibrada
    assert j.volumen_ul == pytest.approx(8.0, abs=0.0056 / 2)
    assert tras_avance - inicio == round(10.0 / 0.0056)


def test_sin_inversion_no_hay_holgura(gonio_calibrado):
    j = gonio_calibrado.jeringa
    j.dosificar(1.0, 0.05)
    j.dosificar(1.0, 0.05)
    assert gonio_calibrado.maquina.eje_jeringa.posicion - 1000 == round(2.0 / 0.0056)
