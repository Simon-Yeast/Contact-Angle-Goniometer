import pytest

from goniometro.movimiento import perfiles


def test_constante():
    assert perfiles.constante(7, 20) == [0.05] * 7


def test_trapezoidal_largo_acelera_crucero_y_frena():
    iv = perfiles.trapezoidal(1600, 100, 800, 1600)
    assert len(iv) == 1600
    assert iv[0] == pytest.approx(1 / 100)
    assert min(iv) == pytest.approx(1 / 800)
    assert max(abs(a - b) for a, b in zip(iv, iv[::-1])) < 1e-12  # simétrico
    # Monótono: no hay saltos de velocidad dentro de la rampa.
    medio = len(iv) // 2
    assert all(a >= b for a, b in zip(iv[:medio], iv[1:medio + 1]))


def test_trapezoidal_corto_queda_triangular():
    iv = perfiles.trapezoidal(7, 100, 800, 1600)
    assert min(iv) > 1 / 800


def test_solo_aceleracion():
    iv = perfiles.trapezoidal(500, 100, 200, 1600, desacelerar=False)
    assert iv[-1] == pytest.approx(1 / 200)


def test_validaciones():
    with pytest.raises(ValueError):
        perfiles.constante(5, 0)
    with pytest.raises(ValueError):
        perfiles.trapezoidal(5, 100, 800, 0)
