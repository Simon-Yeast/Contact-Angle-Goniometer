"""Perfiles de velocidad: devuelven el intervalo (s) antes de cada micropaso.

La regla es por TIPO de movimiento (D-003), no por longitud:

* Incremento de medición (~7 micropasos): velocidad constante baja, sin
  rampa. Una rampa sobre siete micropasos no es una rampa, y a una
  velocidad por debajo de la de arranque el motor no la necesita.
* Traslado (homing, regreso a cero, ~1.600 micropasos): rampa
  trapezoidal. Arrancar eso a velocidad plena desde reposo puede perder
  pasos.
"""

from __future__ import annotations

import math


def constante(n: int, velocidad: float) -> list[float]:
    if n < 0:
        raise ValueError("n debe ser >= 0")
    if velocidad <= 0:
        raise ValueError("La velocidad debe ser positiva")
    return [1.0 / velocidad] * n


def trapezoidal(n: int, v_inicio: float, v_max: float, aceleracion: float,
                desacelerar: bool = True) -> list[float]:
    """Rampa de aceleración constante: v² = v0² + 2·a·s, simétrica si `desacelerar`.

    Si el movimiento es corto, el perfil queda triangular (nunca llega a v_max).
    Con `desacelerar=False` solo acelera; se usa al buscar un final de
    carrera, donde la parada la decide el final y no la distancia.
    """
    if n < 0:
        raise ValueError("n debe ser >= 0")
    if v_inicio <= 0 or v_max <= 0 or aceleracion <= 0:
        raise ValueError("Velocidades y aceleración deben ser positivas")
    if v_max <= v_inicio:
        return constante(n, v_max)
    intervalos = []
    for i in range(n):
        v = math.sqrt(v_inicio**2 + 2 * aceleracion * i)
        if desacelerar:
            v = min(v, math.sqrt(v_inicio**2 + 2 * aceleracion * (n - 1 - i)))
        intervalos.append(1.0 / min(v, v_max))
    return intervalos
