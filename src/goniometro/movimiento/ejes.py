"""Ejes motorizados: rotación de la plataforma y émbolo de la jeringa.

Modelo de posición
------------------
La posición de cada eje se lleva en MICROPASOS ENTEROS. Los grados y los
microlitros se derivan de ella, nunca al revés, así que no hay error que
se acumule por redondeo (D-002).

Esa posición es un modelo: si el motor pierde pasos, el modelo se
desvía. Eso afecta límites y homing, pero NO la medición del ensayo B,
porque el ángulo α se mide con el IMU y no con el conteo (D-004).
"""

from __future__ import annotations

from collections.abc import Callable

from ..config import Calibracion, EjeJeringaCfg, EjeRotacionCfg
from ..hw.finales import FinalDeCarrera
from ..hw.gpio import Reloj
from ..hw.tb6600 import TB6600
from . import perfiles


class ErrorMovimiento(RuntimeError):
    pass


class LimiteAlcanzado(ErrorMovimiento):
    pass


class EnclavamientoActivo(ErrorMovimiento):
    pass


class NoReferenciado(ErrorMovimiento):
    pass


class NoCalibrado(ErrorMovimiento):
    pass


class Eje:
    def __init__(self, nombre: str, driver: TB6600, reloj: Reloj,
                 final_min: FinalDeCarrera, final_max: FinalDeCarrera,
                 nivel_dir_positiva: int, v_inicio: float, v_traslado: float,
                 aceleracion: float) -> None:
        self.nombre = nombre
        self.driver = driver
        self.reloj = reloj
        self.final_min = final_min
        self.final_max = final_max
        self._dir_pos = nivel_dir_positiva
        self.v_inicio = v_inicio
        self.v_traslado = v_traslado
        self.aceleracion = aceleracion
        self.posicion = 0           # micropasos, modelo
        self.referenciado = False
        self.ultimos_intervalos: list[float] = []   # para diagnóstico y pruebas

    # -- primitivas -----------------------------------------------------------

    def _verificar_permiso(self) -> None:
        """Las subclases añaden enclavamientos aquí."""

    def _final_en_sentido(self, sentido: int) -> FinalDeCarrera:
        return self.final_max if sentido > 0 else self.final_min

    def _mover(self, sentido: int, intervalos: list[float],
               parar_si: Callable[[], bool] | None = None) -> int:
        """Da len(intervalos) micropasos en `sentido` (+1/-1).

        Se detiene antes de cada pulso si el final de carrera en el sentido
        del movimiento está accionado (o su cable está roto). Si `parar_si`
        se cumple, se detiene sin error. Devuelve los micropasos dados.
        """
        if sentido not in (1, -1):
            raise ValueError("sentido debe ser +1 o -1")
        self._verificar_permiso()
        self.ultimos_intervalos = list(intervalos)
        if not intervalos:
            return 0
        final = self._final_en_sentido(sentido)
        self.driver.habilitar()
        self.driver.fijar_direccion(self._dir_pos if sentido > 0 else 1 - self._dir_pos)
        t = self.reloj.ahora()
        dados = 0
        for dt in intervalos:
            if parar_si is not None and parar_si():
                break
            # El permiso se revisa en CADA micropaso, no solo al entrar: el carro
            # de la jeringa es manual y una persona puede bajarlo en mitad de un
            # barrido (D-014). Cuesta una lectura de GPIO, la misma que el final.
            self._verificar_permiso()
            if final.accionado():
                raise LimiteAlcanzado(f"{self.nombre}: {final.nombre} accionado tras {dados} micropasos")
            t += dt
            self.reloj.esperar_hasta(t)
            self.driver.pulso()
            dados += 1
            self.posicion += sentido
        return dados

    def _traslado(self, n_con_signo: int) -> None:
        n = abs(n_con_signo)
        if n == 0:
            return
        sentido = 1 if n_con_signo > 0 else -1
        self._mover(sentido, perfiles.trapezoidal(n, self.v_inicio, self.v_traslado, self.aceleracion))

    def home(self, max_micropasos: int, v_busqueda: float, retroceso: int, v_fino: float) -> None:
        """Referencia contra el final mínimo en tres fases.

        1. Búsqueda con rampa de aceleración (sin desaceleración: para el
           final). v_busqueda debe ser baja para poder detenerse en seco.
        2. Retroceso fijo para liberar el final.
        3. Re-aproximación lenta sin rampa: la posición del flanco es la
           que define el cero, y a baja velocidad es repetible.
        """
        self.referenciado = False
        if not self.final_min.accionado():
            busqueda = perfiles.trapezoidal(max_micropasos, self.v_inicio, v_busqueda,
                                            self.aceleracion, desacelerar=False)
            self._mover_hasta_final_min(busqueda)
        # _mover solo vigila el final en el sentido de avance, así que
        # alejarse del mínimo accionado está permitido.
        self._mover(+1, perfiles.constante(retroceso, v_fino))
        if self.final_min.accionado():
            raise ErrorMovimiento(f"{self.nombre}: el final mínimo no se libera tras {retroceso} micropasos "
                                  "(¿cable roto?)")
        self._mover_hasta_final_min(perfiles.constante(retroceso * 2, v_fino))
        self.posicion = 0
        self.referenciado = True

    def _mover_hasta_final_min(self, intervalos: list[float]) -> None:
        # Llegar al final es lo esperado: se detiene sin error.
        self._mover(-1, intervalos, parar_si=self.final_min.accionado)
        if not self.final_min.accionado():
            raise ErrorMovimiento(f"{self.nombre}: no se encontró {self.final_min.nombre}")

    def deshabilitar(self) -> None:
        self.driver.deshabilitar()


class EjeRotacion(Eje):
    """Inclinación de la plataforma (ensayo B)."""

    def __init__(self, cfg: EjeRotacionCfg, driver: TB6600, reloj: Reloj,
                 final_min: FinalDeCarrera, final_max: FinalDeCarrera,
                 jeringa_arriba: FinalDeCarrera) -> None:
        super().__init__("rotacion", driver, reloj, final_min, final_max, cfg.dir_positiva,
                         cfg.velocidad_inicio_micropasos_s, cfg.velocidad_traslado_micropasos_s,
                         cfg.aceleracion_micropasos_s2)
        self.cfg = cfg
        self.jeringa_arriba = jeringa_arriba
        self.max_micropasos = round(cfg.angulo_max_deg * cfg.micropasos_por_grado)

    def _verificar_permiso(self) -> None:
        # Contexto §6.6: no se rota sin la jeringa arriba confirmada.
        # ES_SYR_UP va cableado NO: un cable roto se lee como "no confirmado" (D-007).
        if not self.jeringa_arriba.accionado():
            raise EnclavamientoActivo("Rotación bloqueada: la jeringa no está confirmada arriba (ES_SYR_UP)")

    @property
    def angulo_modelo_deg(self) -> float:
        """Ángulo según el conteo de pasos. Para posicionar, NO para medir α (D-004)."""
        return self.posicion * self.cfg.grados_por_micropaso

    @property
    def incremento_deg(self) -> float:
        return self.cfg.incremento_medicion_micropasos * self.cfg.grados_por_micropaso

    def home(self) -> None:  # type: ignore[override]
        c = self.cfg
        super().home(max_micropasos=round((c.angulo_max_deg + 10) * c.micropasos_por_grado),
                     v_busqueda=c.velocidad_busqueda_home_micropasos_s,
                     retroceso=c.retroceso_home_micropasos,
                     v_fino=c.velocidad_medicion_micropasos_s)

    def paso_medicion(self) -> None:
        """Un incremento del ensayo B: micropasos enteros, velocidad constante, sin rampa."""
        if not self.referenciado:
            raise NoReferenciado("Hacer home antes del ensayo B")
        n = self.cfg.incremento_medicion_micropasos
        if self.posicion + n > self.max_micropasos:
            raise LimiteAlcanzado(f"El incremento superaría {self.cfg.angulo_max_deg}°")
        self._mover(+1, perfiles.constante(n, self.cfg.velocidad_medicion_micropasos_s))

    def ir_a_micropasos(self, objetivo: int) -> None:
        """Traslado con rampa a una posición absoluta."""
        if not self.referenciado:
            raise NoReferenciado("Hacer home antes de mover a una posición absoluta")
        if not 0 <= objetivo <= self.max_micropasos:
            raise LimiteAlcanzado(f"Objetivo {objetivo} fuera de 0..{self.max_micropasos} micropasos")
        self._traslado(objetivo - self.posicion)

    def ir_a_angulo(self, grados: float) -> None:
        """Redondea al micropaso más cercano (error máx. ±0,019°)."""
        self.ir_a_micropasos(round(grados * self.cfg.micropasos_por_grado))

    def regresar_a_cero(self) -> None:
        self.ir_a_micropasos(0)


class EjeJeringa(Eje):
    """Émbolo de la jeringa por husillo Tr8×1.

    El volumen por micropaso SOLO sale de la calibración (D-005). Sin ella
    se puede mover el émbolo en micropasos, pero no dosificar microlitros.
    """

    def __init__(self, cfg: EjeJeringaCfg, cal: Calibracion, driver: TB6600, reloj: Reloj,
                 final_min: FinalDeCarrera, final_max: FinalDeCarrera) -> None:
        super().__init__("jeringa", driver, reloj, final_min, final_max, cfg.dir_dispensar,
                         cfg.velocidad_inicio_micropasos_s, cfg.velocidad_traslado_micropasos_s,
                         cfg.aceleracion_micropasos_s2)
        self.cfg = cfg
        self.cal = cal
        self._ultimo_sentido = 0
        self._micropasos_volumen = 0      # solo los que mueven líquido (sin holgura)
        self._volumen_objetivo_ul = 0.0

    def _ul_por_micropaso(self) -> float:
        if not self.cal.ul_por_micropaso:
            raise NoCalibrado("Falta calibrar µL/micropaso (pantalla Calibración). No se usa un valor teórico.")
        return self.cal.ul_por_micropaso

    @property
    def volumen_ul(self) -> float:
        """Volumen dosificado desde `cero_volumen()`, según micropasos útiles."""
        return self._micropasos_volumen * self._ul_por_micropaso()

    def cero_volumen(self) -> None:
        self._micropasos_volumen = 0
        self._volumen_objetivo_ul = 0.0

    def dosificar(self, volumen_ul: float, caudal_ul_s: float) -> int:
        """Dosifica (+) o retira (−) `volumen_ul` al caudal pedido.

        El objetivo se acumula en µL y se convierte a micropasos absolutos,
        así 100 dosis de 0,05 µL dan 5 µL y no 100 redondeos sumados.
        Al invertir el sentido se toma la holgura calibrada sin contarla
        como volumen (contexto §8.5). Devuelve micropasos útiles dados.
        """
        if caudal_ul_s <= 0:
            raise ValueError("El caudal debe ser positivo")
        k = self._ul_por_micropaso()
        self._volumen_objetivo_ul += volumen_ul
        n = round(self._volumen_objetivo_ul / k) - self._micropasos_volumen
        if n == 0:
            return 0
        sentido = 1 if n > 0 else -1
        velocidad = caudal_ul_s / k
        if self._ultimo_sentido and sentido != self._ultimo_sentido and self.cal.holgura_jeringa_micropasos:
            # La holgura mueve el eje del motor (cuenta en `posicion`) pero no el
            # émbolo (no cuenta como volumen).
            holgura = self.cal.holgura_jeringa_micropasos
            self._mover(sentido, perfiles.constante(holgura, min(velocidad, self.v_inicio)))
        self._ultimo_sentido = sentido
        if velocidad <= self.v_inicio:
            intervalos = perfiles.constante(abs(n), velocidad)
        else:
            intervalos = perfiles.trapezoidal(abs(n), self.v_inicio, velocidad, self.aceleracion)
        antes = self.posicion
        try:
            self._mover(sentido, intervalos)
        finally:
            # También si un final interrumpe: el volumen refleja lo que sí se movió.
            self._micropasos_volumen += self.posicion - antes
        return abs(self.posicion - antes)
