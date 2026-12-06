import pytest

from goniometro.config import Calibracion, cargar_hardware
from goniometro.sistema import Goniometro


@pytest.fixture
def cfg():
    return cargar_hardware()


@pytest.fixture
def gonio(cfg):
    g = Goniometro.simulado(cfg)
    yield g
    g.cerrar()


@pytest.fixture
def gonio_calibrado(cfg):
    # 0,0056 µL/micropaso es el valor teórico del contexto §8.2; en las
    # pruebas sirve como "valor medido" cualquiera.
    g = Goniometro.simulado(cfg, Calibracion(ul_por_micropaso=0.0056, holgura_jeringa_micropasos=12))
    yield g
    g.cerrar()
