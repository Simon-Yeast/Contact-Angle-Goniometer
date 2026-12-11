import pytest

from goniometro.movimiento.ejes import EnclavamientoActivo, LimiteAlcanzado, NoReferenciado


def niveles(g, pin):
    return g.gpio.niveles[pin]


# --- Arranque seguro (D-006) -------------------------------------------------

def test_ena_se_reclama_deshabilitado_antes_que_cualquier_otra_linea(gonio, cfg):
    hist = gonio.gpio.historial
    for eje in (cfg.rotacion, cfg.jeringa):
        primera_ena = next(i for i, (_, pin, _) in enumerate(hist) if pin == eje.ena)
        primera_otra = next(i for i, (_, pin, _) in enumerate(hist) if pin in (eje.dir, eje.pul))
        assert primera_ena < primera_otra
        assert hist[primera_ena][2] == 1, "ENA en alto = driver deshabilitado"


def test_cerrar_deshabilita_los_dos_drivers(gonio, cfg):
    gonio.rotacion.home()
    assert niveles(gonio, cfg.rotacion.ena) == 0
    gonio.cerrar()
    assert niveles(gonio, cfg.rotacion.ena) == 1
    assert niveles(gonio, cfg.jeringa.ena) == 1


def test_cerrar_deshabilita_aunque_falle_un_movimiento(cfg):
    from goniometro.sistema import Goniometro

    with pytest.raises(NoReferenciado):
        with Goniometro.simulado(cfg) as g:
            g.rotacion.paso_medicion()
    assert g.gpio.niveles[cfg.rotacion.ena] == 1


# --- Homing ------------------------------------------------------------------

def test_home_desde_angulo_desconocido(gonio):
    gonio.rotacion.home()
    assert gonio.rotacion.referenciado
    assert gonio.rotacion.posicion == 0
    assert gonio.maquina.eje_rotacion.posicion == 0  # el cero cae en el flanco del final


def test_home_partiendo_sobre_el_final(cfg):
    from goniometro.sistema import Goniometro

    with Goniometro.simulado(cfg, angulo_inicial_deg=-0.5) as g:
        g.rotacion.home()
        assert g.maquina.eje_rotacion.posicion == 0


def test_home_falla_si_el_final_minimo_tiene_el_cable_roto(gonio):
    gonio.maquina.final_rot_min.cable_roto = True  # NC roto se lee "accionado" siempre
    with pytest.raises(Exception, match="cable roto"):
        gonio.rotacion.home()


# --- Incremento de medición (D-002, D-003) -----------------------------------

def test_paso_de_medicion_es_entero_constante_y_sin_rampa(gonio, cfg):
    gonio.rotacion.home()
    gonio.rotacion.paso_medicion()
    assert gonio.rotacion.posicion == 7
    iv = gonio.rotacion.ultimos_intervalos
    assert len(iv) == 7
    assert set(iv) == {1 / cfg.rotacion.velocidad_medicion_micropasos_s}


def test_los_incrementos_no_acumulan_error(gonio):
    gonio.rotacion.home()
    for _ in range(200):
        gonio.rotacion.paso_medicion()
    assert gonio.rotacion.posicion == 1400
    assert gonio.rotacion.angulo_modelo_deg == pytest.approx(52.5, abs=1e-9)
    assert gonio.maquina.eje_rotacion.posicion == 1400


def test_ir_a_angulo_redondea_al_micropaso(gonio):
    gonio.rotacion.home()
    gonio.rotacion.ir_a_angulo(0.25)          # 6,67 micropasos -> 7
    assert gonio.rotacion.posicion == 7
    gonio.rotacion.ir_a_angulo(30.0)           # exacto: 800
    assert gonio.rotacion.posicion == 800


def test_regreso_a_cero_usa_rampa(gonio, cfg):
    gonio.rotacion.home()
    gonio.rotacion.ir_a_angulo(60)
    gonio.rotacion.regresar_a_cero()
    iv = gonio.rotacion.ultimos_intervalos
    assert len(iv) == 1600        # 60° de regreso = ~1.600 micropasos
    assert iv[0] == pytest.approx(1 / cfg.rotacion.velocidad_inicio_micropasos_s)
    assert min(iv) == pytest.approx(1 / cfg.rotacion.velocidad_traslado_micropasos_s)
    assert gonio.maquina.eje_rotacion.posicion == 0


def test_movimientos_absolutos_exigen_home(gonio):
    with pytest.raises(NoReferenciado):
        gonio.rotacion.ir_a_angulo(5)


def test_no_pasa_del_angulo_maximo(gonio):
    gonio.rotacion.home()
    with pytest.raises(LimiteAlcanzado):
        gonio.rotacion.ir_a_angulo(61)


# --- Enclavamiento de la jeringa (contexto §6.6, D-007) -----------------------

def test_no_rota_con_la_jeringa_abajo(gonio):
    gonio.rotacion.home()
    gonio.maquina.subir_jeringa(False)
    antes = gonio.maquina.eje_rotacion.posicion
    with pytest.raises(EnclavamientoActivo):
        gonio.rotacion.paso_medicion()
    with pytest.raises(EnclavamientoActivo):
        gonio.rotacion.home()
    assert gonio.maquina.eje_rotacion.posicion == antes


def test_cable_roto_en_ES_SYR_UP_bloquea_la_rotacion(gonio):
    gonio.maquina.final_jeringa_arriba.cable_roto = True
    with pytest.raises(EnclavamientoActivo):
        gonio.rotacion.home()


def test_cable_roto_en_final_maximo_detiene_el_avance(gonio):
    gonio.rotacion.home()
    gonio.maquina.final_rot_max.cable_roto = True
    with pytest.raises(LimiteAlcanzado):
        gonio.rotacion.paso_medicion()
    assert gonio.rotacion.posicion == 0


# --- Pasos perdidos: corrompen el modelo, no la medición (D-004) --------------

def test_pasos_perdidos_desvian_el_modelo_pero_el_imu_ve_el_angulo_real(gonio):
    g = gonio
    g.rotacion.home()
    g.maquina.eje_rotacion.pasos_perdidos_cada = 20   # pierde 5%
    g.rotacion.ir_a_angulo(20)
    assert g.rotacion.angulo_modelo_deg == pytest.approx(20.0, abs=0.02)
    g.muestrear_imu(50)
    real = g.maquina.eje_rotacion.posicion * g.cfg.rotacion.grados_por_micropaso
    assert real == pytest.approx(19.0, abs=0.05)
    assert g.estabilidad.inclinacion_deg() == pytest.approx(real, abs=0.05)
    # El home rehace el modelo.
    g.maquina.eje_rotacion.pasos_perdidos_cada = 0
    g.rotacion.home()
    assert g.maquina.eje_rotacion.posicion == 0


def test_el_permiso_se_verifica_en_cada_micropaso(gonio):
    """Bajar la jeringa a mano a mitad de un barrido debe detener la rotación.

    Antes el permiso se leía una sola vez al entrar a _mover, así que un
    traslado completo de 30° seguía su curso con la aguja dentro de la gota
    (D-014). El carro de la jeringa es manual: nada impide que alguien lo
    baje mientras la plataforma gira.
    """
    gonio.rotacion.home()
    original = gonio.maquina.final_jeringa_arriba
    lecturas = {"n": 0}

    class SueltaAMitad:
        cfg = original.cfg

        def nivel(self):
            lecturas["n"] += 1
            return 1 if lecturas["n"] > 20 else 0   # NO sin accionar -> lee 1

    gonio.gpio.finales[original.cfg.gpio] = SueltaAMitad()
    antes = gonio.maquina.eje_rotacion.posicion
    with pytest.raises(EnclavamientoActivo):
        gonio.rotacion.ir_a_angulo(30)
    recorrido = gonio.maquina.eje_rotacion.posicion - antes
    assert 0 < recorrido < 800, f"se detuvo tras {recorrido} micropasos de 800"
