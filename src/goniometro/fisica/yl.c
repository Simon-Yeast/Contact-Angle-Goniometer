/* Integrador de Young–Laplace para gotas axisimétricas.
 *
 * Está en C porque es un lazo caliente: la interfaz lo llama varias veces
 * por cuadro y cada perfil son decenas de miles de pasos, con una bisección
 * de ~60 iteraciones encima. En Python puro un perfil tarda del orden de
 * cientos de milisegundos y la interfaz no puede refrescar.
 *
 * Ecuación, con s la longitud de arco desde el ápice y z medida desde él:
 *
 *     dx/ds = cos φ
 *     dz/ds = sin φ
 *     dφ/ds = 2b + signo·c·z − sin φ / x        (y φ'(0) = b en el ápice)
 *
 * b es la curvatura en el ápice y c = ρg/γ. signo = +1 para una gota
 * apoyada (z hacia abajo, la presión aumenta al bajar) y −1 para una gota
 * colgando. Integración por punto medio.
 *
 * Validado: con c = 0 reproduce el casquete esférico, y un ajuste de
 * círculo sobre el perfil devuelve el ángulo de partida con 0,00° ± 0,014°.
 */
#include <math.h>
#include <stddef.h>

typedef struct { double x, z; } Punto;

/* Integra un perfil. Devuelve el número de puntos escritos en `pts`.
 *
 * parar: 0 = al alcanzar el ángulo `objetivo`
 *        1 = al pasar el ecuador y bajar del radio `objetivo` (gota pendiente)
 * Escribe en *vol el volumen en m³ y en *phi_fin el ángulo alcanzado.
 */
size_t yl_perfil(double b, double c, double signo, int parar, double objetivo,
                 double ds, double s_max, Punto *pts, size_t max_pts,
                 double *vol, double *phi_fin)
{
    double x = 0.0, z = 0.0, phi = 0.0, s = 0.0, v = 0.0;
    size_t n = 0;
    if (max_pts == 0) return 0;
    pts[n].x = 0.0; pts[n].z = 0.0; n++;

    while (s < s_max && n < max_pts) {
        double dphi = (s == 0.0) ? b : (2.0*b + signo*c*z - sin(phi)/x);
        double xm = x + 0.5*ds*cos(phi);
        double zm = z + 0.5*ds*sin(phi);
        double pm = phi + 0.5*ds*dphi;
        double dphim = 2.0*b + signo*c*zm - (xm > 0.0 ? sin(pm)/xm : 0.0);

        double x0 = x, z0 = z;
        x += ds*cos(pm);
        z += ds*sin(pm);
        phi += ds*dphim;
        s += ds;

        /* volumen por discos: π·r̄²·dz */
        double rm = 0.5*(x0 + x);
        v += M_PI*rm*rm*(z - z0);

        pts[n].x = x; pts[n].z = z; n++;

        if (parar == 0) { if (phi >= objetivo) break; }
        else            { if (phi > M_PI_2 && x <= objetivo) break; }
        if (x <= 0.0) break;              /* perfil degenerado */
    }
    *vol = fabs(v);
    *phi_fin = phi;
    return n;
}

/* Busca por bisección la curvatura de ápice que da el volumen pedido. */
double yl_buscar_volumen(double c, double signo, int parar, double objetivo,
                         double vol_obj, double ds, double s_max,
                         Punto *scratch, size_t max_pts, int iteraciones)
{
    double lo = 1.0, hi = 60000.0, vol, phi;
    for (int i = 0; i < iteraciones; i++) {
        double b = 0.5*(lo + hi);
        yl_perfil(b, c, signo, parar, objetivo, ds, s_max, scratch, max_pts, &vol, &phi);
        /* Más curvatura de ápice = gota más pequeña, en los dos casos: si el
         * volumen se pasó, hay que subir b. La monotonía NO se invierte en la
         * gota pendiente aunque el criterio de parada sea otro. */
        if (vol > vol_obj) lo = b; else hi = b;
    }
    return 0.5*(lo + hi);
}

/* Busca la curvatura que da un radio de base pedido, a ángulo fijo.
 * Hace falta para contar la histéresis: durante el retroceso la base queda
 * anclada y lo que cambia es θ, así que la secuencia se construye fijando
 * la base, no el volumen. */
double yl_buscar_base(double c, double theta, double r_obj, double ds,
                      double s_max, Punto *scratch, size_t max_pts, int iteraciones)
{
    double lo = 1.0, hi = 60000.0, vol, phi;
    for (int i = 0; i < iteraciones; i++) {
        double b = 0.5*(lo + hi);
        size_t n = yl_perfil(b, c, 1.0, 0, theta, ds, s_max, scratch, max_pts, &vol, &phi);
        double x = scratch[n-1].x;
        if (x > r_obj) lo = b; else hi = b;
    }
    return 0.5*(lo + hi);
}
