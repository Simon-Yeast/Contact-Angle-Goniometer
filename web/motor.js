/* Motor del simulador: física, cámara sintética y medición.
 *
 * Es el mismo algoritmo que la versión en Python/C del repositorio, portado
 * a JavaScript para que corra dentro del navegador, sin servidor y sin
 * conexión. Los valores están verificados contra la versión validada.
 */
'use strict';

const GAMMA = 0.0728, RHO = 998.0, G = 9.80665;
/* C = ρg/γ es la constante capilar que gobierna la forma. Es variable y no
 * constante porque el ensayo C la invierte: de la forma medida se saca γ, y
 * para eso hay que poder preguntarle al integrador "¿qué forma daría este
 * otro γ?". conGamma la cambia y la restaura; JavaScript es de un solo hilo,
 * así que nadie más la ve a medias. */
let C = RHO * G / GAMMA;
function conGamma(gamma, fn) {
  const previo = C;
  C = RHO * G / gamma;
  try { return fn(); } finally { C = previo; }
}

/* ---------- Young–Laplace ---------------------------------------------
 * dx/ds = cos φ ; dz/ds = sin φ ; dφ/ds = 2b + signo·c·z − sin φ / x
 * Integración por punto medio, igual que en yl.c.
 */
function perfil(b, signo, parar, objetivo, ds, sMax) {
  ds = ds || 6e-6; sMax = sMax || 0.06;
  let x = 0, z = 0, phi = 0, s = 0, vol = 0;
  const pts = [0, 0];
  while (s < sMax) {
    const dphi = (s === 0) ? b : (2 * b + signo * C * z - Math.sin(phi) / x);
    const xm = x + 0.5 * ds * Math.cos(phi);
    const zm = z + 0.5 * ds * Math.sin(phi);
    const pm = phi + 0.5 * ds * dphi;
    const dphim = 2 * b + signo * C * zm - (xm > 0 ? Math.sin(pm) / xm : 0);
    const x0 = x, z0 = z;
    x += ds * Math.cos(pm); z += ds * Math.sin(pm); phi += ds * dphim; s += ds;
    const rm = 0.5 * (x0 + x);
    vol += Math.PI * rm * rm * (z - z0);
    pts.push(x, z);
    if (parar === 0) { if (phi >= objetivo) break; }
    else { if (phi > Math.PI / 2 && x <= objetivo) break; }
    if (x <= 0) break;
  }
  return { pts, vol: Math.abs(vol), phi };
}

function buscarVolumen(signo, parar, objetivo, volObj, it) {
  let lo = 1, hi = 60000;
  for (let i = 0; i < (it || 46); i++) {
    const b = 0.5 * (lo + hi);
    if (perfil(b, signo, parar, objetivo).vol > volObj) lo = b; else hi = b;
  }
  return 0.5 * (lo + hi);
}

function buscarBase(theta, rObj, it) {
  let lo = 1, hi = 60000;
  for (let i = 0; i < (it || 46); i++) {
    const b = 0.5 * (lo + hi);
    const p = perfil(b, 1, 0, theta);
    if (p.pts[p.pts.length - 2] > rObj) lo = b; else hi = b;
  }
  return 0.5 * (lo + hi);
}

function buscarAltura(theta, hObj, it) {
  let lo = 1, hi = 60000;
  for (let i = 0; i < (it || 46); i++) {
    const b = 0.5 * (lo + hi);
    const p = perfil(b, 1, 0, theta);
    if (p.pts[p.pts.length - 1] > hObj) lo = b; else hi = b;
  }
  return 0.5 * (lo + hi);
}

/* Gota apoyada: devuelve el medio perfil en mm, del ápice a la línea de contacto. */
function sesil(volUl, thetaDeg) {
  const th = thetaDeg * Math.PI / 180;
  const b = buscarVolumen(1, 0, th, volUl * 1e-9);
  const p = perfil(b, 1, 0, th);
  const n = p.pts.length / 2;
  const alto = p.pts[2 * n - 1];
  const out = [];
  for (let i = 0; i < n; i++) out.push(p.pts[2 * i] * 1000, (alto - p.pts[2 * i + 1]) * 1000);
  return { medio: out, altoMm: alto * 1000, baseMm: 2 * p.pts[2 * n - 2] * 1000,
           volumenUl: p.vol * 1e9, theta: thetaDeg };
}

function sesilPorBase(baseMm, thetaDeg) {
  const th = thetaDeg * Math.PI / 180;
  const p = perfil(buscarBase(th, baseMm / 2000), 1, 0, th);
  const n = p.pts.length / 2, alto = p.pts[2 * n - 1];
  const out = [];
  for (let i = 0; i < n; i++) out.push(p.pts[2 * i] * 1000, (alto - p.pts[2 * i + 1]) * 1000);
  return { medio: out, altoMm: alto * 1000, baseMm: 2 * p.pts[2 * n - 2] * 1000,
           volumenUl: p.vol * 1e9 };
}

function sesilPorAltura(altoMm, thetaDeg) {
  const th = thetaDeg * Math.PI / 180;
  const p = perfil(buscarAltura(th, altoMm / 1000), 1, 0, th);
  const n = p.pts.length / 2, alto = p.pts[2 * n - 1];
  const out = [];
  for (let i = 0; i < n; i++) out.push(p.pts[2 * i] * 1000, (alto - p.pts[2 * i + 1]) * 1000);
  return { medio: out, altoMm: alto * 1000, radioMm: p.pts[2 * n - 2] * 1000 };
}

/* Contorno completo de una gota inclinada. Cada mitad conserva su ángulo
 * exacto; la base sale más ancha del lado de ángulo menor, que es lo que
 * de verdad pasa al inclinar. */
function sesilAsimetrica(volUl, ti, td) {
  const ref = sesil(volUl, 0.5 * (ti + td));
  const a = sesilPorAltura(ref.altoMm, ti);
  const b = sesilPorAltura(ref.altoMm, td);
  const centro = 0.5 * (-a.radioMm + b.radioMm);
  const c = [];
  for (let i = a.medio.length / 2 - 1; i >= 0; i--) c.push(-a.medio[2 * i] - centro, a.medio[2 * i + 1]);
  for (let i = 0; i < b.medio.length / 2; i++) c.push(b.medio[2 * i] - centro, b.medio[2 * i + 1]);
  return { contorno: c, altoMm: ref.altoMm, radioIzq: a.radioMm, radioDer: b.radioMm };
}

function pendiente(volUl, rAgujaMm) {
  const ra = rAgujaMm / 1000;
  const p = perfil(buscarVolumen(-1, 1, ra, volUl * 1e-9), -1, 1, ra);
  const n = p.pts.length / 2;
  let de = 0, zeq = 0;
  for (let i = 0; i < n; i++) if (p.pts[2 * i] * 2 > de) { de = p.pts[2 * i] * 2; zeq = p.pts[2 * i + 1]; }
  de *= 1000;
  let ds = 0;
  for (let i = 0; i < n - 1; i++) {
    const z0 = p.pts[2 * i + 1] * 1000, z1 = p.pts[2 * i + 3] * 1000;
    if (z0 <= de && de <= z1) {
      const t = z1 !== z0 ? (de - z0) / (z1 - z0) : 0;
      ds = 2 * (p.pts[2 * i] * 1000 + t * (p.pts[2 * i + 2] - p.pts[2 * i]) * 1000);
      break;
    }
  }
  const c = [];
  for (let i = n - 1; i >= 0; i--) c.push(-p.pts[2 * i] * 1000, p.pts[2 * i + 1] * 1000);
  for (let i = 0; i < n; i++) c.push(p.pts[2 * i] * 1000, p.pts[2 * i + 1] * 1000);
  /* `logrado` avisa cuando la gota pedida NO existe. Por encima de cierto
   * volumen la gota se desprende, y el límite baja con γ: a 45 mN/m una gota
   * de 12 µL no se sostiene en una aguja de 0,359 mm y la bisección se va
   * contra el tope devolviendo 8,3 µL sin decir nada. Quien pida un volumen
   * tiene que poder enterarse de que le dieron otro. */
  const vol = p.vol * 1e9;
  return { contorno: c, de, ds, S: de ? ds / de : 0, volumenUl: vol,
           logrado: Math.abs(vol - volUl) < 0.02 * volUl,
           altoMm: p.pts[2 * n - 1] * 1000 };
}

/* ---------- Cámara sintética ------------------------------------------ */
const OPTICAS = {
  usb:    { id:'usb',    nombre: 'Microscopio USB', w: 1920, h: 1080, umPx: 5.21,  blur: 1.0, ruido: 1.8, ss: 1 },
  usb640: { id:'usb640', nombre: 'Microscopio USB', w: 640,  h: 480,  umPx: 15.62, blur: 0.9, ruido: 2.2, ss: 2 },
  hq:     { id:'hq',     nombre: 'Cámara HQ',       w: 2028, h: 1520, umPx: 4.93,  blur: 1.1, ruido: 1.4, ss: 1 }
};
/* Las tres sobre el mismo campo de 10 mm de ancho, que es el que necesita una
 * gota de 10 µL a ángulo bajo (8,34 mm de base).
 *
 * `usb` y `usb640` NO son dos cámaras: son el mismo microscopio bajo las dos
 * lecturas posibles de su escala, que todavía no está medida (P-01). Se
 * anuncia como 1080p; si el sensor de verdad entrega 1920 px, la escala es
 * 5,21 µm/px. Si el 1080p es interpolado desde 640 —cosa habitual en
 * microscopios USB baratos— son 15,62 µm/px, que es el caso malo. Lo que
 * limita la medición es cuántos píxeles de ALTO tiene la gota, así que la
 * diferencia entre los dos escenarios decide si se miden ángulos bajos o no.
 *
 * `hq` queda para comparar de a una imagen en el banco de verificación, no
 * para la interfaz: el equipo lleva el microscopio.
 *
 * A 1920×1080 y 2028×1520 se dibuja sin supermuestrear, porque ya es mucho
 * para una tablet; el desenfoque del objetivo hace de suavizado. */

function render(ctx, esc, opt, ss) {
  ss = ss || opt.ss || 2;
  const W = opt.w, H = opt.h;
  const cv = render._cv || (render._cv = document.createElement('canvas'));
  cv.width = W * ss; cv.height = H * ss;
  const c = cv.getContext('2d', { willReadFrequently: true });
  const pxmm = (1000 / opt.umPx) * ss;
  const cx = W * ss / 2;
  let cy = H * esc.baseRel * ss;

  c.fillStyle = '#fff'; c.fillRect(0, 0, W * ss, H * ss);

  /* Un ensayo empieza con la aguja puesta y SIN líquido, que es lo que se ve
   * en el equipo real antes de dosificar. Así que el contorno puede no
   * existir, y la aguja tiene que dibujarse igual: antes colgaba del bloque
   * de la gota y en el primer cuadro no habría nada en pantalla. */
  const hayLiquido = esc.volumenUl > 1e-4;
  if (esc.tipo === 'pendiente') cy = H * 0.26 * ss;

  let cont = null, alto = 0;
  if (hayLiquido && esc.tipo === 'sesil') {
    const r = sesilAsimetrica(esc.volumenUl, esc.thetaIzq, esc.thetaDer);
    cont = r.contorno; alto = r.altoMm;
  } else if (hayLiquido && esc.tipo === 'pendiente') {
    const r = pendiente(esc.volumenUl, esc.agujaR);
    cont = r.contorno; alto = r.altoMm;
  }

  c.fillStyle = '#000';
  const dx = (esc.desplazamientoMm || 0) * pxmm;
  const rr = esc.agujaR * pxmm;
  if (esc.tipo === 'sesil') {
    if (cont) {
      c.beginPath();
      c.moveTo(cx + cont[0] * pxmm + dx, cy - cont[1] * pxmm);
      for (let i = 1; i < cont.length / 2; i++)
        c.lineTo(cx + cont[2 * i] * pxmm + dx, cy - cont[2 * i + 1] * pxmm);
      c.closePath(); c.fill();
    }
    if (esc.agujaDentro) {
      /* agujaFondoMm, cuando viene, manda: es la altura de la punta sobre el
       * vidrio, y con ella se anima el retiro de la aguja con la gota ya
       * depositada. Sin ella, con gota la aguja se hunde en el 55 % superior
       * y sin gota se queda donde la deja el tope duro, a 0,3 mm. */
      const fondo = esc.agujaFondoMm != null
        ? cy - esc.agujaFondoMm * pxmm
        : (cont ? cy - alto * pxmm * 0.45 : cy - 0.3 * pxmm);
      c.fillRect(cx + dx - rr, 0, 2 * rr, fondo);
    }
  } else {
    if (cont) {
      const yap = cy + alto * pxmm;
      c.beginPath();
      c.moveTo(cx + cont[0] * pxmm, yap - cont[1] * pxmm);
      for (let i = 1; i < cont.length / 2; i++)
        c.lineTo(cx + cont[2 * i] * pxmm, yap - cont[2 * i + 1] * pxmm);
      c.closePath(); c.fill();
    }
    c.fillRect(cx - rr, 0, 2 * rr, cy + 2);
  }
  if (esc.sustrato) { c.fillStyle = '#282828'; c.fillRect(0, cy, W * ss, H * ss - cy); }

  /* Bajar a resolución final: es lo que hace el sensor, integrar sobre el
   * área del píxel. Luego desenfoque y ruido. */
  ctx.canvas.width = W; ctx.canvas.height = H;
  ctx.filter = 'none';
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.clearRect(0, 0, W, H);
  ctx.filter = 'blur(' + opt.blur + 'px)';
  ctx.drawImage(cv, 0, 0, W, H);
  ctx.filter = 'none';

  const im = ctx.getImageData(0, 0, W, H);
  const d = im.data;
  /* La semilla AVANZA con cada cuadro. Antes era 12345 fija, así que todos
   * los cuadros de todos los ensayos llevaban exactamente el mismo ruido:
   * promediar N cuadros no lo bajaba, y cualquier sesgo que el ruido
   * introdujera era perfectamente repetible. Sigue siendo determinista
   * —mismo contador, misma secuencia— pero ahora cada cuadro es
   * independiente, que es lo que hace un sensor de verdad.
   *
   * 2654435761 es el primo de Knuth para dispersar enteros consecutivos:
   * sin él, semillas 1, 2, 3 dan primeras muestras casi iguales. */
  render.cuadro = (render.cuadro || 0) + 1;
  let semilla = (12345 ^ Math.imul(render.cuadro, 2654435761)) & 0x7fffffff;
  for (let i = 0; i < d.length; i += 4) {
    semilla = (semilla * 1103515245 + 12345) & 0x7fffffff;
    const n = ((semilla / 0x7fffffff) - 0.5) * 2 * opt.ruido * 1.7;
    const v = Math.max(0, Math.min(255, d[i] * 0.91 + 14 + n));
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  ctx.putImageData(im, 0, 0);
  return { im, baseY: (Math.round(H * esc.baseRel * ss) - ss / 2) / ss };
}

/* ---------- Medición --------------------------------------------------- */
function gris(im, x, y) { return im.data[(y * im.width + x) * 4]; }

function centroide(v, i, radio) {
  radio = radio || 3;
  const a = Math.max(0, i - radio), b = Math.min(v.length, i + radio + 1);
  let mn = Infinity;
  for (let k = a; k < b; k++) mn = Math.min(mn, v[k]);
  let s = 0, sw = 0;
  for (let k = a; k < b; k++) { const w = v[k] - mn; s += k * w; sw += w; }
  return sw > 0 ? s / sw : i;
}

function detectarBase(im, margen) {
  margen = margen || 40;
  const W = im.width, H = im.height, perf = new Float64Array(H);
  for (let y = 0; y < H; y++) {
    let s = 0;
    for (let x = 0; x < margen; x++) s += gris(im, x, y) + gris(im, W - 1 - x, y);
    perf[y] = s / (2 * margen);
  }
  const g = new Float64Array(H - 1);
  for (let y = 0; y < H - 1; y++) g[y] = Math.abs(perf[y + 1] - perf[y]);
  let i = Math.floor(H / 3), best = -1;
  for (let y = Math.floor(H / 3); y < H - 1; y++) if (g[y] > best) { best = g[y]; i = y; }
  return centroide(g, i) + 0.5;
}

/* Dos barridos del borde, y se elige por resultado, no por regla a priori.
 *
 *  - Por COLUMNAS (buscando en Y): acierta cuando el borde es tendido, que
 *    es el caso de ángulos bajos cerca del punto de contacto.
 *  - Por FILAS (buscando en X, de afuera hacia adentro): acierta cuando el
 *    borde es empinado, y es el único que sirve si la gota sobresale.
 *
 * Se intentó decidir con una regla —"¿sobresale la gota?"— y falla en la
 * zona de 60° a 90°, donde el borde ya es empinado pero todavía no hay
 * voladizo: el barrido por columnas consigue tan pocos puntos en la franja
 * de ajuste que el círculo no converge. Así que se calculan los dos y gana
 * el que más puntos deja DENTRO DE LA FRANJA, que es lo único que importa.
 */
/* La puerta de detección es de CONTRASTE, no de gradiente.
 *
 * La primera versión aceptaba un borde si el gradiente máximo superaba una
 * fracción del fondo. Eso supone un borde afilado: con el desenfoque del
 * objetivo el salto de 246 a 15 se reparte en tres píxeles y el gradiente por
 * fila baja a ~70, cerca del umbral. Donde el flanco es empinado se va por
 * debajo y la columna se descarta. En el ensayo B, que es asimétrico a
 * propósito, el lado de 48° se quedaba con 8 puntos y el ángulo salía 9°
 * arriba, con el lado tendido perfecto al lado. Lo peor del caso: el error
 * aparece solo en un lado y solo con cierta inclinación.
 *
 * El contraste de la columna —máximo menos mínimo— no depende del desenfoque:
 * si la gota pasa por esa columna, el contraste está. Y la posición se sigue
 * sacando del centroide del gradiente, que es el estimador validado, así que
 * esto cambia qué se acepta y no cambia dónde se pone el borde.
 *
 * Esto mismo hay que llevarlo al Python: la cámara real da bordes más
 * desenfocados que la sintética, no menos.
 */
function barridoColumnas(im, yBase, contraste) {
  const W = im.width, lim = Math.max(3, Math.round(yBase) - 1), out = [];
  const g = new Float64Array(lim - 1);
  for (let x = 0; x < W; x++) {
    let maxV = -1, minV = 256, best = -1, i = 0;
    for (let y = 0; y < lim - 1; y++) {
      const v0 = gris(im, x, y), v1 = gris(im, x, y + 1);
      if (v0 > maxV) maxV = v0; if (v0 < minV) minV = v0;
      g[y] = Math.abs(v1 - v0);
      if (g[y] > best) { best = g[y]; i = y; }
    }
    if (maxV - minV < contraste) continue;
    const yy = centroide(g, i) + 0.5;
    if (yy < yBase - 0.5) out.push(x + 0.5, yy);
  }
  return out;
}

/* Lo mismo por filas, de afuera hacia adentro. Aquí no vale quedarse con el
 * gradiente máximo de la fila: hay dos bordes y se quieren los dos. Se busca
 * el cruce por la mitad del contraste, que ubica el borde sin depender del
 * desenfoque, y ahí mismo se afina con el centroide del gradiente. */
function barridoFilas(im, yBase, contraste, yTope) {
  const W = im.width, lim = Math.max(3, Math.round(yBase) - 1), out = [];
  const g = new Float64Array(W - 1);
  for (let y = Math.max(1, Math.floor(yTope)); y < lim; y++) {
    let maxV = -1, minV = 256;
    for (let x = 0; x < W; x++) {
      const v = gris(im, x, y);
      if (v > maxV) maxV = v; if (v < minV) minV = v;
    }
    if (maxV - minV < contraste) continue;
    const mitad = 0.5 * (maxV + minV);
    for (let x = 0; x < W - 1; x++) g[x] = Math.abs(gris(im, x + 1, y) - gris(im, x, y));

    let iz = -1, de = -1;
    for (let x = 1; x < W - 1; x++) if (gris(im, x, y) < mitad) { iz = x; break; }
    for (let x = W - 2; x > 0; x--) if (gris(im, x, y) < mitad) { de = x; break; }
    if (iz > 0 && de > iz + 2) {
      out.push(picoCerca(g, iz) + 0.5, y + 0.5);
      out.push(picoCerca(g, de) + 0.5, y + 0.5);
    }
  }
  return out;
}

/* Centroide del gradiente alrededor del pico más cercano a i. El cruce por la
 * mitad cae dentro de la rampa del borde; el pico del gradiente está a un
 * píxel o dos, y es ahí donde el centroide es un buen estimador. */
function picoCerca(g, i) {
  let best = -1, j = i;
  for (let k = Math.max(0, i - 3); k <= Math.min(g.length - 1, i + 3); k++)
    if (g[k] > best) { best = g[k]; j = k; }
  return centroide(g, j);
}

function enFranja(pts, yBase, corte) {
  let n = 0;
  for (let i = 0; i < pts.length / 2; i++) if (yBase - pts[2 * i + 1] <= corte) n++;
  return n;
}

function extraer(im, yBase, franja) {
  const W = im.width;
  let fondo = 0;
  for (let x = 0; x < W; x++) fondo += gris(im, x, 2);
  fondo /= W;
  const contraste = 0.35 * fondo;

  const col = barridoColumnas(im, yBase, contraste);
  if (col.length < 24) return { col: col, fil: [], corte: 0 };
  let ymin = 1e9;
  for (let i = 0; i < col.length / 2; i++) ymin = Math.min(ymin, col[2 * i + 1]);
  return { col: col, fil: barridoFilas(im, yBase, contraste, ymin),
           corte: (yBase - ymin) * franja };
}

function ajustarCirculo(pts, idx) {
  const n = idx.length;
  if (n < 3) return null;
  let Sx = 0, Sy = 0, Sxx = 0, Syy = 0, Sxy = 0, Sz = 0, Sxz = 0, Syz = 0;
  for (const i of idx) {
    const x = pts[2 * i], y = pts[2 * i + 1], z = x * x + y * y;
    Sx += x; Sy += y; Sxx += x * x; Syy += y * y; Sxy += x * y;
    Sz += z; Sxz += x * z; Syz += y * z;
  }
  const M = [[Sxx, Sxy, Sx, -Sxz], [Sxy, Syy, Sy, -Syz], [Sx, Sy, n, -Sz]];
  for (let i = 0; i < 3; i++) {
    let p = i;
    for (let r = i + 1; r < 3; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
    [M[i], M[p]] = [M[p], M[i]];
    if (Math.abs(M[i][i]) < 1e-12) return null;
    for (let r = 0; r < 3; r++) {
      if (r === i) continue;
      const f = M[r][i] / M[i][i];
      for (let c = i; c < 4; c++) M[r][c] -= f * M[i][c];
    }
  }
  const D = M[0][3] / M[0][0], E = M[1][3] / M[1][1], F = M[2][3] / M[2][2];
  const cx = -D / 2, cy = -E / 2, r2 = cx * cx + cy * cy - F;
  return r2 > 0 ? { cx, cy, r: Math.sqrt(r2) } : null;
}

const FRANJA = 0.38;
const RMS_MAXIMO_PX = 0.5;
const ALTO_MINIMO_PX = 45;

function medir(im, umPx, yBase, franja) {
  if (yBase == null) yBase = detectarBase(im);
  franja = franja || FRANJA;
  const ex = extraer(im, yBase, franja);
  const pts = ex.col.length >= ex.fil.length ? ex.col : ex.fil;
  if (pts.length / 2 < 12) return { valido: false, motivo: 'no se encontró gota', pts, yBase };

  /* El alto y el centro se sacan del conjunto más completo; los dos barridos
   * ven la misma gota. */
  let xmin = 1e9, xmax = -1e9, ymin = 1e9;
  for (let i = 0; i < pts.length / 2; i++) {
    xmin = Math.min(xmin, pts[2 * i]); xmax = Math.max(xmax, pts[2 * i]);
    ymin = Math.min(ymin, pts[2 * i + 1]);
  }
  const alto = yBase - ymin;
  if (alto < ALTO_MINIMO_PX)
    return { valido: false, pts, yBase, altoPx: alto,
             motivo: 'gota de solo ' + alto.toFixed(0) + ' px de alto (mínimo ' +
                     ALTO_MINIMO_PX + '): el ángulo no es defendible con esta óptica' };

  const corte = alto * franja, centro = 0.5 * (xmin + xmax), res = {};
  const modos = {};

  /* El barrido se elige POR LADO, no para todo el contorno.
   *
   * En el ensayo B la gota es asimétrica a propósito: un lado queda tendido
   * y el otro empinado. Un solo modo para los dos lados deja al lado
   * empinado con cuatro puntos mal puestos y el ángulo se va 8° arriba. Cada
   * lado se mide con el barrido que más puntos le deja en su propia franja. */
  for (const lado of ['izq', 'der']) {
    const dentro = (p, i) => {
      const x = p[2 * i], h = yBase - p[2 * i + 1];
      return (lado === 'izq' ? x < centro : x >= centro) && h <= corte;
    };
    const juntar = (p, lim) => {
      const idx = [];
      for (let i = 0; i < p.length / 2; i++) {
        const x = p[2 * i], h = yBase - p[2 * i + 1];
        if ((lado === 'izq' ? x < centro : x >= centro) && h <= lim) idx.push(i);
      }
      return idx;
    };
    let nc = 0, nf = 0;
    for (let i = 0; i < ex.col.length / 2; i++) if (dentro(ex.col, i)) nc++;
    for (let i = 0; i < ex.fil.length / 2; i++) if (dentro(ex.fil, i)) nf++;
    const p = nf > nc ? ex.fil : ex.col;
    modos[lado] = nf > nc ? 'fila' : 'col';
    let idx = juntar(p, corte);
    if (idx.length < 5) idx = juntar(p, alto * 0.5);

    const aj = ajustarCirculo(p, idx);
    if (!aj) return { valido: false, pts, yBase, motivo: 'el ajuste del lado ' + lado + ' no converge' };
    const bajo = aj.cy - yBase, disc = aj.r * aj.r - bajo * bajo;
    if (disc <= 0) return { valido: false, pts, yBase, motivo: 'el círculo no corta la línea base' };
    const dx = Math.sqrt(disc);
    const xc = lado === 'izq' ? aj.cx - dx : aj.cx + dx;
    let rms = 0;
    for (const i of idx) {
      const d = Math.hypot(p[2 * i] - aj.cx, p[2 * i + 1] - aj.cy) - aj.r;
      rms += d * d;
    }
    res[lado] = { theta: Math.atan2(dx, bajo) * 180 / Math.PI, xc,
                  rms: Math.sqrt(rms / idx.length), n: idx.length };
  }
  const k = umPx / 1000;
  /* El residuo decide. Se calculaba y se mostraba desde el principio, pero
   * no invalidaba nada, así que un ajuste absurdo salía marcado como bueno.
   * Medido sobre 180 casos: los ajustes correctos no pasan de 0,129 px y los
   * erróneos tienen mediana 18,91. A 0,5 px atrapa 53 de 59 fallos sin
   * rechazar ninguno bueno, y el peor error que se cuela baja de 47° a
   * 1,12°. Mismo umbral que en medicion.py: si divergen, divergen las dos
   * implementaciones (P-06). */
  const rmsMedio = 0.5 * (res.izq.rms + res.der.rms);
  if (rmsMedio > RMS_MAXIMO_PX)
    return { valido: false, pts, yBase, altoPx: alto, rms: rmsMedio,
             motivo: 'el perfil no se ajusta a un círculo (residuo ' +
                     rmsMedio.toFixed(2) + ' px, máximo ' + RMS_MAXIMO_PX + ')' };
  return { valido: true, motivo: '', pts, yBase, altoPx: alto,
           modo: modos.izq === modos.der ? modos.izq : modos.izq + '/' + modos.der,
           thetaIzq: res.izq.theta, thetaDer: res.der.theta,
           thetaMedio: 0.5 * (res.izq.theta + res.der.theta),
           asimetria: Math.abs(res.der.theta - res.izq.theta),
           xIzq: res.izq.xc, xDer: res.der.xc, nIzq: res.izq.n, nDer: res.der.n,
           baseMm: (res.der.xc - res.izq.xc) * k, altoMm: alto * k,
           rms: 0.5 * (res.izq.rms + res.der.rms) };
}

/* --------------------------------------------------------------------------
 * ENSAYO C: medir de y ds sobre la imagen, y de ahí invertir γ.
 *
 * El método es el de Andreas, Hauser y Tucker (1938): de es el diámetro
 * ecuatorial —el más ancho— y ds el diámetro medido a una distancia de por
 * encima del ápice. El factor de forma S = ds/de determina la forma, y la
 * forma determina el número de Bond, que con de da γ.
 *
 * Esto se mide sobre la imagen, no se saca del modelo. Es la única manera de
 * saber si el método recupera γ con precisión útil o no.
 */
function medirPendiente(im, umPx, gammaPrevio) {
  const W = im.width, H = im.height;
  let fondo = 0;
  for (let x = 0; x < W; x++) fondo += gris(im, x, 2);
  fondo /= W;
  const contraste = 0.35 * fondo;

  /* Ancho del contorno en cada fila, con los bordes a nivel de subpíxel y la
   * misma puerta de contraste que el resto de la medición. */
  const anchos = new Float64Array(H), izqs = new Float64Array(H);
  const g = new Float64Array(W - 1);
  let yPrim = -1, yUlt = -1;
  for (let y = 1; y < H - 1; y++) {
    let maxV = -1, minV = 256;
    for (let x = 0; x < W; x++) {
      const v = gris(im, x, y);
      if (v > maxV) maxV = v; if (v < minV) minV = v;
    }
    if (maxV - minV < contraste) continue;
    const mitad = 0.5 * (maxV + minV);
    for (let x = 0; x < W - 1; x++) g[x] = Math.abs(gris(im, x + 1, y) - gris(im, x, y));
    let iz = -1, de = -1;
    for (let x = 1; x < W - 1; x++) if (gris(im, x, y) < mitad) { iz = x; break; }
    for (let x = W - 2; x > 0; x--) if (gris(im, x, y) < mitad) { de = x; break; }
    if (iz > 0 && de > iz + 2) {
      const l = picoCerca(g, iz) + 0.5, r = picoCerca(g, de) + 0.5;
      izqs[y] = l; anchos[y] = r - l;
      if (yPrim < 0) yPrim = y;
      yUlt = y;
    }
  }
  if (yUlt < 0) return { valido: false, motivo: 'no se encontró gota' };

  /* El ecuador es la fila más ancha. No hace falta protegerse de la aguja: la
   * aguja mide 0,718 mm de diámetro y cualquier gota que valga la pena medir
   * es bastante más ancha. */
  let dePx = 0, yEq = yPrim;
  for (let y = yPrim; y <= yUlt; y++) if (anchos[y] > dePx) { dePx = anchos[y]; yEq = y; }
  if (dePx < 30) return { valido: false, motivo: 'gota de solo ' + dePx.toFixed(0) +
                          ' px de ancho: de no es defendible' };

  /* El cuello: subiendo desde el ecuador, la primera fila donde el ancho deja
   * de bajar. Por encima de ahí ya no hay gota sino aguja, y leer ds ahí sería
   * medir la aguja. */
  let yCuello = yPrim;
  for (let y = yEq - 1; y > yPrim; y--) {
    if (!anchos[y]) continue;
    if (anchos[y] > anchos[y + 1] + 0.5) { yCuello = y + 1; break; }
  }

  /* El ápice NO es la última fila con borde: ahí el contorno es casi
   * horizontal y el barrido por filas lo pierde. Se busca por la columna del
   * centro, donde ese mismo borde es el que mejor se ve. */
  const xc = Math.round(izqs[yEq] + dePx / 2);
  const col = new Float64Array(H - 1);
  let gBest = -1, yBest = yEq;
  for (let y = 0; y < H - 1; y++) {
    col[y] = Math.abs(gris(im, xc, y + 1) - gris(im, xc, y));
    if (y >= yEq && col[y] > gBest) { gBest = col[y]; yBest = y; }
  }
  const yApice = centroide(col, yBest) + 0.5;

  /* ds: ancho a una distancia de por encima del ápice. El método de Andreas,
   * Hauser y Tucker lo pide justo ahí, y eso exige que la gota sea al menos
   * tan alta como ancha: sólo pasa cerca del desprendimiento. Si todavía no
   * lo es, no hay factor de forma que medir y hay que seguir creciéndola. */
  const yS = yApice - dePx;
  if (yS <= yCuello)
    return { valido: false, motivo: 'la gota mide ' + (yApice - yCuello).toFixed(0) +
             ' px de alto y ' + dePx.toFixed(0) + ' px de ancho: para medir el factor de ' +
             'forma tiene que ser al menos tan alta como ancha', dePx: dePx,
             altoPx: yApice - yCuello, yApice: yApice, yEq: yEq, yCuello: yCuello };

  const dsPx = anchoEn(anchos, yS, yCuello, yUlt);
  if (!(dsPx > 0)) return { valido: false, motivo: 'no se pudo leer el ancho a la altura de' };

  const k = umPx / 1000;
  const S = dsPx / dePx;
  const g2 = invertirGamma(dePx * k, S, 0.359, gammaPrevio);
  return { valido: true, motivo: '', de: dePx * k, ds: dsPx * k, S: S,
           dePx: dePx, dsPx: dsPx, yApice: yApice, yEq: yEq, yS: yS, yCuello: yCuello,
           xCentro: xc, altoPx: yApice - yCuello,
           izqEq: izqs[yEq], izqS: izqs[Math.round(yS)],
           gamma: g2.gamma, convergio: g2.convergio };
}

/* Ancho a una altura fraccionaria, interpolando entre filas. Salta los huecos:
 * en alguna fila suelta el contraste no alcanza y el ancho queda sin medir, y
 * eso no es razón para tirar toda la medición. */
function anchoEn(anchos, y, lo, hi) {
  let a = Math.floor(y), b = Math.ceil(y);
  while (a > lo && !anchos[a]) a--;
  while (b < hi && !anchos[b]) b++;
  if (!anchos[a] || !anchos[b]) return 0;
  if (a === b) return anchos[a];
  const t = (y - a) / (b - a);
  return anchos[a] * (1 - t) + anchos[b] * t;
}

/* γ a partir de (de, S), por bisección sobre el modelo directo.
 *
 * En vez de la tabla de 1/H publicada se usa el integrador que ya está aquí:
 * para cada γ de prueba se construye la gota cuyo diámetro ecuatorial vale
 * el medido y se mira su S. S crece con el número de Bond, o sea decrece con
 * γ, así que la bisección es limpia. La ventaja sobre la tabla es que no hay
 * interpolación de terceros en el camino y el rango no está acotado a los
 * valores que alguien tabuló. */
function invertirGamma(deMm, S, raMm, gammaPrevio) {
  const raM = (raMm || 0.359) / 1000;

  /* S de una gota de ese diámetro ecuatorial con ese γ. Devuelve NaN cuando
   * no existe: por debajo de cierto γ no hay gota colgante estable tan grande,
   * y la bisección sobre b se va contra el tope sin alcanzar el de pedido. */
  const sDe = gamma => conGamma(gamma, () => {
    let lo = 80, hi = 30000;
    for (let i = 0; i < 34; i++) {
      const b = 0.5 * (lo + hi);
      if (formaPendiente(b, raM).de * 1000 > deMm) lo = b; else hi = b;
    }
    const f = formaPendiente(0.5 * (lo + hi), raM);
    if (Math.abs(f.de * 1000 - deMm) > 0.02 * deMm || !(f.S > 0)) return NaN;
    return f.S;
  });

  /* S decrece con γ, así que basta encerrar el valor medido. Si se conoce el γ
   * del cuadro anterior se arranca de un intervalo estrecho a su alrededor y
   * se ensancha sólo si hace falta: la gota crece despacio y γ no se mueve, de
   * modo que casi siempre se resuelve en dos o tres evaluaciones. */
  let lo, hi;
  if (gammaPrevio > 0) { lo = gammaPrevio * 0.85; hi = gammaPrevio * 1.18; }
  else { lo = 0.050; hi = 0.110; }
  let sLo = sDe(lo), sHi = sDe(hi);

  /* Si el extremo bajo no existe, γ no es "demasiado alto" sino demasiado
   * BAJO: por debajo de cierto γ no hay gota colgante de ese diámetro que se
   * sostenga. Bajar más el extremo lo empeora. Lo que hay que encontrar es el
   * γ mínimo que todavía da gota, y ése es el extremo bajo del intervalo. */
  if (Number.isNaN(sLo)) {
    let a = lo, b = hi;
    if (Number.isNaN(sHi)) { hi = Math.min(0.260, hi * 2.2); sHi = sDe(hi); b = hi; }
    for (let k = 0; k < 16; k++) {
      const m = 0.5 * (a + b);
      if (Number.isNaN(sDe(m))) a = m; else b = m;
    }
    lo = b; sLo = sDe(lo);
  }
  for (let k = 0; k < 7 && !(sLo > S && sHi < S); k++) {
    if (!(sLo > S)) { lo = Math.max(0.012, lo * 0.65); sLo = sDe(lo); if (Number.isNaN(sLo)) break; }
    if (!(sHi < S)) { hi = Math.min(0.260, hi * 1.45); sHi = sDe(hi); }
    if (lo <= 0.012 && hi >= 0.260) break;
  }
  if (!(sLo > S && sHi < S)) return { gamma: NaN, convergio: false };

  for (let i = 0; i < 26; i++) {
    const m = 0.5 * (lo + hi), sm = sDe(m);
    if (!(sm > 0)) { lo = m; continue; }       /* no existe: γ demasiado bajo */
    if (sm > S) lo = m; else hi = m;
  }
  return { gamma: 0.5 * (lo + hi), convergio: true };
}

/* Perfil de una gota colgante dada la curvatura de ápice, y su de y ds.
 *
 * Se trunca en el radio de la aguja, igual que la gota real. Sin truncar no
 * sirve: las soluciones de Young–Laplace para gota colgante no se cierran
 * solas, siguen oscilando, y el radio máximo que se encuentra es el de un
 * abultamiento lejano y no el ecuador de la gota. */
function formaPendiente(b, raM) {
  const p = perfil(b, -1, 1, raM, 1.2e-5, 0.02);
  const n = p.pts.length / 2;
  let rMax = 0, iEq = 0;
  for (let i = 0; i < n; i++) if (p.pts[2 * i] > rMax) { rMax = p.pts[2 * i]; iEq = i; }
  const de = 2 * rMax;
  let ds = 0;
  for (let i = iEq; i < n; i++) {
    if (p.pts[2 * i + 1] >= de) {
      const z0 = p.pts[2 * i - 1], z1 = p.pts[2 * i + 1];
      const t = (de - z0) / (z1 - z0 || 1);
      ds = 2 * (p.pts[2 * i - 2] * (1 - t) + p.pts[2 * i] * t);
      break;
    }
  }
  return { de: de, ds: ds, S: de ? ds / de : 0 };
}
