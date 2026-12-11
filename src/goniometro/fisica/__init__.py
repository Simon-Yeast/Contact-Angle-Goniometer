"""Forma de la gota por Young–Laplace.

El integrador está en C (`yl.c`) porque la interfaz lo llama varias veces por
cuadro. Se compila al vuelo la primera vez y queda en caché; si no hay
compilador, cae a una implementación en Python que da lo mismo pero despacio.

Todo en SI: metros, m³, radianes. Las funciones públicas aceptan y devuelven
unidades de laboratorio (µL, mm, grados) porque es lo que usa el resto.
"""

from __future__ import annotations

import ctypes
import functools
import math
import subprocess
import sys
from pathlib import Path

# Agua a 20 °C. Es el líquido de referencia del control de calidad (§3.5).
GAMMA_AGUA = 0.0728          # N/m
RHO_AGUA = 998.0             # kg/m³
G = 9.80665

_AQUI = Path(__file__).resolve().parent
_LIB = _AQUI / "_yl.so"


class _Punto(ctypes.Structure):
    _fields_ = [("x", ctypes.c_double), ("z", ctypes.c_double)]


@functools.lru_cache(maxsize=1)
def _lib():
    """Compila y carga el integrador. Devuelve None si no se puede."""
    try:
        if not _LIB.exists() or _LIB.stat().st_mtime < (_AQUI / "yl.c").stat().st_mtime:
            subprocess.run(
                ["gcc", "-O3", "-march=native", "-ffast-math", "-shared", "-fPIC",
                 str(_AQUI / "yl.c"), "-o", str(_LIB), "-lm"],
                check=True, capture_output=True, timeout=120)
        lib = ctypes.CDLL(str(_LIB))
    except Exception:
        return None
    P = ctypes.POINTER(_Punto)
    d = ctypes.c_double
    lib.yl_perfil.restype = ctypes.c_size_t
    lib.yl_perfil.argtypes = [d, d, d, ctypes.c_int, d, d, d, P, ctypes.c_size_t,
                              ctypes.POINTER(d), ctypes.POINTER(d)]
    for f in (lib.yl_buscar_volumen, lib.yl_buscar_base):
        f.restype = d
    lib.yl_buscar_volumen.argtypes = [d, d, ctypes.c_int, d, d, d, d, P,
                                      ctypes.c_size_t, ctypes.c_int]
    lib.yl_buscar_base.argtypes = [d, d, d, d, d, P, ctypes.c_size_t, ctypes.c_int]
    return lib


_MAX_PTS = 40000
_BUF = (_Punto * _MAX_PTS)()


def _perfil_py(b, c, signo, parar, objetivo, ds, s_max):
    """Respaldo en Python. Misma ecuación, sin compilador."""
    x = z = phi = s = 0.0
    pts = [(0.0, 0.0)]
    vol = 0.0
    while s < s_max and len(pts) < _MAX_PTS:
        dphi = b if s == 0 else 2 * b + signo * c * z - math.sin(phi) / x
        xm = x + 0.5 * ds * math.cos(phi)
        zm = z + 0.5 * ds * math.sin(phi)
        pm = phi + 0.5 * ds * dphi
        dphim = 2 * b + signo * c * zm - (math.sin(pm) / xm if xm > 0 else 0.0)
        x0, z0 = x, z
        x += ds * math.cos(pm); z += ds * math.sin(pm); phi += ds * dphim; s += ds
        vol += math.pi * (0.5 * (x0 + x)) ** 2 * (z - z0)
        pts.append((x, z))
        if parar == 0:
            if phi >= objetivo:
                break
        elif phi > math.pi / 2 and x <= objetivo:
            break
        if x <= 0:
            break
    return pts, abs(vol), phi


def _perfil(b, c, signo, parar, objetivo, ds=2e-6, s_max=0.06):
    lib = _lib()
    if lib is None:
        return _perfil_py(b, c, signo, parar, objetivo, ds, s_max)
    vol = ctypes.c_double(); phi = ctypes.c_double()
    n = lib.yl_perfil(b, c, signo, parar, objetivo, ds, s_max,
                      _BUF, _MAX_PTS, ctypes.byref(vol), ctypes.byref(phi))
    return [(_BUF[i].x, _BUF[i].z) for i in range(n)], vol.value, phi.value


def _buscar(c, signo, parar, objetivo, vol_obj, ds=2e-6, s_max=0.06, it=60):
    lib = _lib()
    if lib is not None:
        return lib.yl_buscar_volumen(c, signo, parar, objetivo, vol_obj, ds, s_max,
                                     _BUF, _MAX_PTS, it)
    lo, hi = 1.0, 60000.0
    for _ in range(it):
        b = 0.5 * (lo + hi)
        v = _perfil_py(b, c, signo, parar, objetivo, ds, s_max)[1]
        if v > vol_obj:
            lo = b
        else:
            hi = b
    return 0.5 * (lo + hi)


class Perfil:
    """Un perfil de gota. Coordenadas en mm, con el origen en la línea de contacto."""

    def __init__(self, pts_m, volumen_ul, theta_deg):
        self.theta_deg = theta_deg
        self.volumen_ul = volumen_ul
        alto = pts_m[-1][1]
        # (x, y) en mm, y hacia arriba desde la base
        self.pts = [(x * 1000.0, (alto - z) * 1000.0) for x, z in pts_m]
        self.alto_mm = alto * 1000.0
        self.base_mm = 2.0 * pts_m[-1][0] * 1000.0
        self.radio_contacto_mm = self.base_mm / 2.0


def sesil(volumen_ul, theta_deg, gamma=GAMMA_AGUA, rho=RHO_AGUA):
    """Gota apoyada de volumen y ángulo de contacto dados."""
    c = rho * G / gamma
    th = math.radians(theta_deg)
    b = _buscar(c, 1.0, 0, th, volumen_ul * 1e-9)
    pts, vol, _ = _perfil(b, c, 1.0, 0, th)
    return Perfil(pts, vol * 1e9, theta_deg)


def sesil_por_base(base_mm, theta_deg, gamma=GAMMA_AGUA, rho=RHO_AGUA):
    """Gota apoyada con base y ángulo dados; el volumen sale de ahí.

    Es la que hace falta para la histéresis del ensayo A: durante el
    retroceso la línea de contacto queda anclada y lo que baja es θ.
    """
    c = rho * G / gamma
    th = math.radians(theta_deg)
    lib = _lib()
    r = base_mm / 2000.0
    if lib is not None:
        b = lib.yl_buscar_base(c, th, r, 2e-6, 0.06, _BUF, _MAX_PTS, 70)
    else:
        lo, hi = 1.0, 60000.0
        for _ in range(70):
            b = 0.5 * (lo + hi)
            x = _perfil_py(b, c, 1.0, 0, th, 2e-6, 0.06)[0][-1][0]
            if x > r:
                lo = b
            else:
                hi = b
        b = 0.5 * (lo + hi)
    pts, vol, _ = _perfil(b, c, 1.0, 0, th)
    return Perfil(pts, vol * 1e9, theta_deg)


class PerfilPendiente:
    """Gota colgando. Origen en el ápice, y hacia arriba."""

    def __init__(self, pts_m, volumen_ul, r_aguja_mm):
        self.volumen_ul = volumen_ul
        self.r_aguja_mm = r_aguja_mm
        self.pts = [(x * 1000.0, z * 1000.0) for x, z in pts_m]
        self.de_mm = 2.0 * max(p[0] for p in self.pts)
        z_de = self.de_mm
        self.ds_mm = 0.0
        for (x0, z0), (x1, z1) in zip(self.pts, self.pts[1:]):
            if z0 <= z_de <= z1:
                t = (z_de - z0) / (z1 - z0) if z1 != z0 else 0.0
                self.ds_mm = 2.0 * (x0 + t * (x1 - x0))
                break
        self.S = self.ds_mm / self.de_mm if self.de_mm else 0.0
        self.alto_mm = max(p[1] for p in self.pts)


def pendiente(volumen_ul, r_aguja_mm, gamma=GAMMA_AGUA, rho=RHO_AGUA):
    """Gota colgando de una aguja de radio externo dado."""
    c = rho * G / gamma
    ra = r_aguja_mm / 1000.0
    b = _buscar(c, -1.0, 1, ra, volumen_ul * 1e-9)
    pts, vol, _ = _perfil(b, c, -1.0, 1, ra)
    return PerfilPendiente(pts, vol * 1e9, r_aguja_mm)


def longitud_capilar_mm(gamma=GAMMA_AGUA, rho=RHO_AGUA):
    return math.sqrt(gamma / (rho * G)) * 1000.0


def bond(radio_mm, gamma=GAMMA_AGUA, rho=RHO_AGUA):
    """Número de Bond con el radio de contacto. Por encima de ~1 la gravedad
    deforma lo suficiente para que un ajuste de círculo al perfil completo
    tenga sesgo apreciable (D-016)."""
    return rho * G * (radio_mm / 1000.0) ** 2 / gamma


if __name__ == "__main__":
    import time
    t0 = time.perf_counter()
    p = sesil(10, 30)
    t = time.perf_counter() - t0
    print(f"backend: {'C' if _lib() else 'Python'}")
    print(f"10 µL a 30°: base {p.base_mm:.3f} mm, alto {p.alto_mm:.4f} mm, "
          f"V {p.volumen_ul:.2f} µL   ({t*1000:.1f} ms)")
    q = pendiente(9, 0.359)
    print(f"pendiente 9 µL: de {q.de_mm:.3f} ds {q.ds_mm:.3f} S {q.S:.3f}")
    print(f"longitud capilar {longitud_capilar_mm():.2f} mm · "
          f"Bond(10 µL a 10°) = {bond(sesil(10,10).radio_contacto_mm):.2f}")


def sesil_por_altura(alto_mm, theta_deg, gamma=GAMMA_AGUA, rho=RHO_AGUA):
    """Gota apoyada con altura de ápice y ángulo de contacto dados.

    Sirve para armar una gota **asimétrica**: se calculan dos medios
    perfiles con el mismo ápice y ángulos distintos, y se pegan. Cada mitad
    conserva exactamente su ángulo de contacto —que es lo que se mide— y la
    base sale más ancha del lado de ángulo menor, que es lo que de verdad
    pasa al inclinar. No es la solución de Young–Laplace en 2D, que no es
    axisimétrica; es una aproximación con los ángulos exactos.
    """
    c = rho * G / gamma
    th = math.radians(theta_deg)
    objetivo = alto_mm / 1000.0
    lo, hi = 1.0, 60000.0
    for _ in range(60):
        b = 0.5 * (lo + hi)
        pts, _, _ = _perfil(b, c, 1.0, 0, th)
        if pts[-1][1] > objetivo:
            lo = b
        else:
            hi = b
    pts, vol, _ = _perfil(0.5 * (lo + hi), c, 1.0, 0, th)
    return Perfil(pts, vol * 1e9, theta_deg)


def sesil_asimetrica(volumen_ul, theta_izq_deg, theta_der_deg,
                     gamma=GAMMA_AGUA, rho=RHO_AGUA):
    """Contorno completo de una gota inclinada, de izquierda a derecha.

    Devuelve los puntos (x, y) en mm con y hacia arriba y el origen en el
    centro de la base. Los dos ángulos de contacto son exactos.
    """
    media = 0.5 * (theta_izq_deg + theta_der_deg)
    ref = sesil(volumen_ul, media, gamma, rho)
    izq = sesil_por_altura(ref.alto_mm, theta_izq_deg, gamma, rho)
    der = sesil_por_altura(ref.alto_mm, theta_der_deg, gamma, rho)
    # cada mitad va desde su línea de contacto hasta el ápice
    pi = [(-x, y) for x, y in izq.pts][::-1]      # de la base al ápice, x negativa
    pd = [(x, y) for x, y in der.pts]             # del ápice a la base
    centro = 0.5 * (-izq.radio_contacto_mm + der.radio_contacto_mm)
    contorno = [(x - centro, y) for x, y in (pi + pd)]
    return contorno, izq.radio_contacto_mm, der.radio_contacto_mm, ref.alto_mm
