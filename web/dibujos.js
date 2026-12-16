/* Ilustraciones generadas desde la física, no dibujadas a mano.
 *
 * La primera versión aproximaba las gotas con curvas de Bézier cuyos puntos
 * de control puse al tanteo: salía una gota colgante que parecía un tubo
 * recto que de pronto se convertía en gota. El error de fondo era tonto —
 * estaba dibujando a mano una forma que el integrador de Young–Laplace
 * calcula exacta, a dos módulos de distancia. Aquí el contorno sale de
 * `sesil`, `sesilAsimetrica`, `sesilPorBase` y `pendiente`, así que la gota
 * del dibujo ES la gota, con su ángulo de contacto de verdad.
 *
 * Tres decisiones de construcción, las tres para que no se pueda romper:
 *
 * 1. EMISIÓN DIFERIDA. Cada primitiva apunta los milímetros que toca y
 *    guarda una función; el encuadre se calcula AL FINAL, con todo lo que se
 *    dibujó. Antes el encuadre se fijaba al principio con límites escritos a
 *    mano, y la mitad de las escenas salían con la aguja o un rótulo
 *    cortado. Ahora no hay límites que escribir.
 *
 * 2. LOS TEXTOS LARGOS NO VAN EN EL SVG. El texto de SVG no se ajusta solo,
 *    así que ponerlo en coordenadas absolutas garantiza que tarde o temprano
 *    dos líneas se pisen. Cada escena devuelve el dibujo y aparte sus
 *    líneas, que el panel pinta como HTML. Dentro del SVG solo quedan
 *    rótulos de cuatro o cinco caracteres pegados a la geometría.
 *
 * 3. EL ÁNGULO SE DIBUJA COMO UN ÁNGULO. La versión anterior marcaba θ con
 *    una cota VERTICAL de la altura de la gota: la anotación más importante
 *    del conjunto estaba diciendo una longitud donde debía decir un ángulo.
 */

class Lienzo {
  constructor(o = {}) {
    this.piezas = [];
    this.margen = o.margen != null ? o.margen : 16;
    this.alto = o.alto || 230;
    this.x0 = 1e9; this.y0 = 1e9; this.x1 = -1e9; this.y1 = -1e9;
    this.k = 1; this.ox = 0; this.oy = 0;
    this.extras = [];
  }

  ver(x, y) {
    if (x < this.x0) this.x0 = x;
    if (x > this.x1) this.x1 = x;
    if (y < this.y0) this.y0 = y;
    if (y > this.y1) this.y1 = y;
    return this;
  }
  verLista(p) {
    for (let i = 0; i < p.length / 2; i++) this.ver(p[2 * i], p[2 * i + 1]);
    return this;
  }
  /* Reserva, en unidades, alrededor de un punto en milímetros: los rótulos y
   * los arcos no se miden en milímetros pero sí ocupan sitio. */
  holgura(x, y, izq, arr, der, aba) {
    this.extras.push([x, y, izq, arr, der, aba]);
    return this;
  }

  X(x) { return this.ox + x * this.k; }
  Y(y) { return this.oy - y * this.k; }
  U(mm) { return mm * this.k; }
  add(f) { this.piezas.push(f); return this; }

  /* ----------------------------------------------------------- trazos */
  contorno(p, o = {}) {
    this.verLista(p);
    return this.add(() => {
      let d = '';
      for (let i = 0; i < p.length / 2; i++)
        d += (i ? 'L' : 'M') + this.X(p[2 * i]).toFixed(2) + ' ' + this.Y(p[2 * i + 1]).toFixed(2) + ' ';
      if (o.cerrar !== false) d += 'Z';
      return `<path d="${d}" fill="${o.relleno || 'none'}" stroke="${o.trazo || 'none'}"` +
        ` stroke-width="${o.grosor || 2.2}" stroke-linejoin="round" stroke-linecap="round"` +
        (o.guion ? ` stroke-dasharray="${o.guion}"` : '') +
        (o.opacidad != null ? ` opacity="${o.opacidad}"` : '') + '/>';
    });
  }

  gota(medio, o = {}) {
    const n = medio.length / 2, c = [];
    for (let i = n - 1; i >= 0; i--) c.push(-medio[2 * i], medio[2 * i + 1]);
    for (let i = 0; i < n; i++) c.push(medio[2 * i], medio[2 * i + 1]);
    return this.contorno(c, o);
  }

  linea(x0, y0, x1, y1, o = {}) {
    this.ver(x0, y0).ver(x1, y1);
    return this.add(() =>
      `<line x1="${this.X(x0).toFixed(2)}" y1="${this.Y(y0).toFixed(2)}"` +
      ` x2="${this.X(x1).toFixed(2)}" y2="${this.Y(y1).toFixed(2)}"` +
      ` stroke="${o.trazo || 'var(--tinta-tenue)'}" stroke-width="${o.grosor || 1.6}"` +
      ` stroke-linecap="round"` + (o.guion ? ` stroke-dasharray="${o.guion}"` : '') +
      (o.opacidad != null ? ` opacity="${o.opacidad}"` : '') + '/>');
  }

  /* El portaobjetos. `y` es su CARA SUPERIOR, que es donde se apoya la gota:
   * tenerlo al revés dejaba la gota flotando medio milímetro en el aire, y
   * pasaba en todas las escenas a la vez. */
  vidrio(xc, y, semi, o = {}) {
    const g = o.grueso || 0.6;
    this.ver(xc - semi, y - g).ver(xc + semi, y);
    return this.add(() => {
      const X = this.X(xc - semi), W = this.U(2 * semi), Y = this.Y(y), G = this.U(g);
      return `<rect x="${X.toFixed(2)}" y="${Y.toFixed(2)}" width="${W.toFixed(2)}"` +
        ` height="${G.toFixed(2)}" rx="${Math.min(G * 0.2, 3).toFixed(2)}"` +
        ` fill="${o.relleno || 'var(--nube)'}" stroke="var(--tinta-tenue)" stroke-width="1.2"` +
        (o.opacidad != null ? ` opacity="${o.opacidad}"` : '') + '/>';
    });
  }

  vidrioGirado(semi, grados, o = {}) {
    const g = o.grueso || 0.6;
    return this.contorno(girar([-semi, 0, semi, 0, semi, -g, -semi, -g], grados),
      { relleno: 'var(--nube)', trazo: 'var(--tinta-tenue)', grosor: 1.2, ...o });
  }

  /* La aguja. Arriba lleva una ROTURA en zigzag, porque la cánula sigue y el
   * dibujo la corta: un rectángulo que termina en recto se lee como una pieza
   * flotando. La rotura no puede ser de línea discontinua porque en estos
   * dibujos el trazo discontinuo ya significa otra cosa — la horizontal de
   * referencia del ángulo de inclinación. */
  aguja(xc, yAbajo, yArriba, r, o = {}) {
    r = r || 0.359;
    this.ver(xc - r, yAbajo).ver(xc + r, yArriba);
    return this.add(() => {
      const x0 = this.X(xc - r), x1 = this.X(xc + r);
      const yA = this.Y(yArriba), yB = this.Y(yAbajo), W = x1 - x0;
      /* Más dientes y menos amplitud: con cuatro picos grandes parecían
       * colmillos en vez de una rotura.
       *
       * n PAR, y esto importa. El zigzag arranca en +amp y alterna, así que
       * con n impar terminaba en −amp: el borde izquierdo quedaba abajo y el
       * derecho arriba, con los dos lados verticales de distinta longitud y
       * el diente del final mirando al revés que el del principio. Con n par
       * los dos extremos caen en +amp y la rotura es un espejo exacto: el
       * punto i y el punto n−i están siempre a la misma altura. */
      const amp = Math.min(W * 0.085, 2.6), n = 10;
      let d = `M ${x0.toFixed(2)} ${(yA + amp).toFixed(2)} `;
      for (let i = 1; i <= n; i++)
        d += `L ${(x0 + W * i / n).toFixed(2)} ${(yA + (i % 2 ? -amp : amp)).toFixed(2)} `;
      d += `L ${x1.toFixed(2)} ${yB.toFixed(2)} L ${x0.toFixed(2)} ${yB.toFixed(2)} Z`;
      return `<path d="${d}" fill="var(--campo)" fill-opacity="${o.sumergida ? 0.8 : 1}"` +
        ` stroke="var(--tinta-tenue)" stroke-width="1.4" stroke-linejoin="round"` +
        (o.opacidad != null ? ` opacity="${o.opacidad}"` : '') + '/>';
    });
  }

  flecha(x0, y0, x1, y1, o = {}) {
    this.ver(x0, y0).ver(x1, y1);
    return this.add(() => {
      const A = [this.X(x0), this.Y(y0)], B = [this.X(x1), this.Y(y1)];
      const a = Math.atan2(B[1] - A[1], B[0] - A[0]), L = o.punta || 9, ap = 0.40;
      const c = o.trazo || 'var(--pendiente)';
      /* El asta termina en la BASE de la punta, no en el vértice. Antes iba
       * hasta el vértice y, con el remate redondo y el grosor del trazo, la
       * línea asomaba por los lados del triángulo: la flecha parecía mal
       * pegada. */
      const T = [B[0] - L * 0.82 * Math.cos(a), B[1] - L * 0.82 * Math.sin(a)];
      return `<line x1="${A[0].toFixed(2)}" y1="${A[1].toFixed(2)}" x2="${T[0].toFixed(2)}"` +
        ` y2="${T[1].toFixed(2)}" stroke="${c}" stroke-width="${o.grosor || 2.6}" stroke-linecap="butt"/>` +
        `<path d="M ${B[0].toFixed(2)} ${B[1].toFixed(2)} L ${(B[0] - L * Math.cos(a - ap)).toFixed(2)} ` +
        `${(B[1] - L * Math.sin(a - ap)).toFixed(2)} L ${(B[0] - L * Math.cos(a + ap)).toFixed(2)} ` +
        `${(B[1] - L * Math.sin(a + ap)).toFixed(2)} Z" fill="${c}"/>`;
    });
  }

  /* El arco entre la superficie y la tangente en el punto de contacto, con
   * la tangente trazada para que el arco tenga dos lados que mirar. */
  anguloContacto(xc, theta, lado, o = {}) {
    const R = o.radio || 32;
    const a = theta * Math.PI / 180, giro = (o.inclinacion || 0) * Math.PI / 180;
    const dir = lado === 'izq' ? 1 : -1;
    const base = lado === 'izq' ? giro : Math.PI + giro;
    const tang = base + dir * a;
    this.ver(xc, 0);
    this.holgura(xc, 0, lado === 'izq' ? R * 2.0 : 12, R * 1.7, lado === 'izq' ? 12 : R * 2.0, 12);
    this.add(() => {
      const cx = this.X(xc), cy = this.Y(0);
      const p = (ang, r) => [cx + r * Math.cos(ang), cy - r * Math.sin(ang)];
      const A = p(base, R), B = p(tang, R), T = p(tang, R * 1.6), S = p(base, R * 1.4);
      const c = o.trazo || 'var(--ok-hondo)';
      return `<line x1="${cx.toFixed(2)}" y1="${cy.toFixed(2)}" x2="${S[0].toFixed(2)}" y2="${S[1].toFixed(2)}"` +
        ` stroke="${c}" stroke-width="1.6" stroke-dasharray="4 3" opacity=".75"/>` +
        `<line x1="${cx.toFixed(2)}" y1="${cy.toFixed(2)}" x2="${T[0].toFixed(2)}" y2="${T[1].toFixed(2)}"` +
        ` stroke="${c}" stroke-width="2.6" stroke-linecap="round"/>` +
        `<path d="M ${A[0].toFixed(2)} ${A[1].toFixed(2)} A ${R} ${R} 0 0 ${dir > 0 ? 0 : 1} ` +
        `${B[0].toFixed(2)} ${B[1].toFixed(2)}" fill="none" stroke="${c}" stroke-width="2.4"/>`;
    });
    return this.rotuloU(() => {
      const m = base + dir * a / 2;
      return [this.X(xc) + (R + 16) * Math.cos(m), this.Y(0) - (R + 16) * Math.sin(m) + 6];
    }, o.rotulo || 'θ', { color: o.trazo || 'var(--ok-hondo)', tam: 18, peso: 700 });
  }

  cotaH(x0, x1, y, rotulo, o = {}) {
    const c = o.trazo || 'var(--pendiente-hondo)';
    this.ver(x0, y).ver(x1, y);
    this.holgura((x0 + x1) / 2, y, 22, 26, 22, 6);
    this.add(() => {
      const Y = this.Y(y), A = this.X(x0), B = this.X(x1), t = o.tope || 5;
      return `<line x1="${A.toFixed(2)}" y1="${Y.toFixed(2)}" x2="${B.toFixed(2)}" y2="${Y.toFixed(2)}" stroke="${c}" stroke-width="1.8"/>` +
        `<line x1="${A.toFixed(2)}" y1="${(Y - t).toFixed(2)}" x2="${A.toFixed(2)}" y2="${(Y + t).toFixed(2)}" stroke="${c}" stroke-width="1.8"/>` +
        `<line x1="${B.toFixed(2)}" y1="${(Y - t).toFixed(2)}" x2="${B.toFixed(2)}" y2="${(Y + t).toFixed(2)}" stroke="${c}" stroke-width="1.8"/>`;
    });
    if (rotulo) this.rotuloU(() => [this.X((x0 + x1) / 2), this.Y(y) - 9], rotulo,
      { color: c, tam: o.tam || 16, peso: 700 });
    return this;
  }

  cotaV(x, y0, y1, rotulo, o = {}) {
    const c = o.trazo || 'var(--tinta-suave)';
    this.ver(x, y0).ver(x, y1);
    this.holgura(x, (y0 + y1) / 2, 72, 10, 8, 10);
    this.add(() => {
      const X = this.X(x), A = this.Y(y0), B = this.Y(y1), t = o.tope || 5;
      return `<line x1="${X.toFixed(2)}" y1="${A.toFixed(2)}" x2="${X.toFixed(2)}" y2="${B.toFixed(2)}" stroke="${c}" stroke-width="1.6"/>` +
        `<line x1="${(X - t).toFixed(2)}" y1="${A.toFixed(2)}" x2="${(X + t).toFixed(2)}" y2="${A.toFixed(2)}" stroke="${c}" stroke-width="1.6"/>` +
        `<line x1="${(X - t).toFixed(2)}" y1="${B.toFixed(2)}" x2="${(X + t).toFixed(2)}" y2="${B.toFixed(2)}" stroke="${c}" stroke-width="1.6"/>`;
    });
    if (rotulo) this.rotuloU(() => [this.X(x) - 10, this.Y((y0 + y1) / 2) + 5], rotulo,
      { color: c, tam: o.tam || 14, peso: 600, ancla: 'end' });
    return this;
  }

  rotuloU(donde, t, o = {}) {
    const tam = o.tam || 15, peso = o.peso || 600;
    return this.add(() => {
      const [X, Y] = typeof donde === 'function' ? donde() : donde;
      const com = `x="${X.toFixed(2)}" y="${Y.toFixed(2)}" text-anchor="${o.ancla || 'middle'}"` +
        ` font-size="${tam}" font-weight="${peso}" font-family="var(--letra)"`;
      return `<text ${com} stroke="var(--superficie)" stroke-width="4.5" stroke-linejoin="round"` +
        ` paint-order="stroke">${t}</text><text ${com} fill="${o.color || 'var(--tinta-suave)'}">${t}</text>`;
    });
  }
  rotulo(x, y, t, o = {}) {
    this.ver(x, y);
    const an = (String(t).length * (o.tam || 15)) * 0.62;
    const iz = o.ancla === 'end' ? an + 14 : o.ancla === 'start' ? 6 : an / 2 + 6;
    const de = o.ancla === 'start' ? an + 14 : o.ancla === 'end' ? 6 : an / 2 + 6;
    this.holgura(x, y, iz, 18, de, 12);
    return this.rotuloU(() => [this.X(x) + (o.dx || 0), this.Y(y) + (o.dy || 0)], t, o);
  }

  /* Un arco de inclinación de la platina, medido contra la horizontal. */
  arcoAlfa(grados, R, rotulo) {
    this.holgura(0, 0, 12, R * 0.7, R + 60, 12);
    this.add(() => {
      const cx = this.X(0), cy = this.Y(0), a = grados * Math.PI / 180;
      return `<path d="M ${(cx + R).toFixed(2)} ${cy.toFixed(2)} A ${R} ${R} 0 0 0 ` +
        `${(cx + R * Math.cos(a)).toFixed(2)} ${(cy - R * Math.sin(a)).toFixed(2)}"` +
        ` fill="none" stroke="var(--pendiente-hondo)" stroke-width="2.6"/>`;
    });
    return this.rotuloU(() => [this.X(0) + R + 18, this.Y(0) - R * Math.sin(grados * Math.PI / 360) - 2],
      rotulo || 'α', { color: 'var(--pendiente-hondo)', tam: 19, peso: 700 });
  }

  /* El encuadre sale de todo lo dibujado, en tres pasadas porque las
   * holguras están en unidades y dependen de la escala que se está
   * calculando. Converge de sobra. */
  svg() {
    if (this.x1 < this.x0) { this.x0 = 0; this.y0 = 0; this.x1 = 1; this.y1 = 1; }
    const m = this.margen, H = this.alto, W = Math.round(H * 1.78);
    const aM = Math.max(this.x1 - this.x0, 1e-6), bM = Math.max(this.y1 - this.y0, 1e-6);
    let k = Math.min((W - 2 * m) / aM, (H - 2 * m) / bM);
    for (let i = 0; i < 4; i++) {
      let ix = 0, ia = 0, id = 0, ib = 0;
      for (const [xm, ym, li, ar, de, ab] of this.extras) {
        ix = Math.max(ix, li - (xm - this.x0) * k);
        id = Math.max(id, de - (this.x1 - xm) * k);
        ia = Math.max(ia, ar - (this.y1 - ym) * k);
        ib = Math.max(ib, ab - (ym - this.y0) * k);
      }
      k = Math.min((W - 2 * m - ix - id) / aM, (H - 2 * m - ia - ib) / bM);
      this.ox = m + ix + (W - 2 * m - ix - id - aM * k) / 2 - this.x0 * k;
      this.oy = m + ia + (H - 2 * m - ia - ib - bM * k) / 2 + this.y1 * k;
    }
    this.k = k;
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" height="100%"` +
      ` preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">` +
      this.piezas.map(f => f()).join('') + '</svg>';
  }
}

function girar(p, grados, cx = 0, cy = 0) {
  const a = grados * Math.PI / 180, co = Math.cos(a), si = Math.sin(a), o = [];
  for (let i = 0; i < p.length / 2; i++) {
    const x = p[2 * i] - cx, y = p[2 * i + 1] - cy;
    o.push(cx + x * co - y * si, cy + x * si + y * co);
  }
  return o;
}
function ecuador(c) {
  let de = 0, z = 0;
  for (let i = 0; i < c.length / 2; i++) {
    const x = Math.abs(c[2 * i]);
    if (2 * x > de) { de = 2 * x; z = c[2 * i + 1]; }
  }
  return { de, z };
}
function anchoA(c, y) {
  let x = 0;
  for (let i = 0; i < c.length / 2; i++)
    if (Math.abs(c[2 * i + 1] - y) < 0.03) x = Math.max(x, Math.abs(c[2 * i]));
  return 2 * x;
}

const AZUL = { relleno: 'var(--acento-nube)', trazo: 'var(--acento-hondo)', grosor: 2.4 };
const FANTASMA = { relleno: 'none', trazo: 'var(--tinta-tenue)', grosor: 1.8, guion: '6 4' };

/* ===================================================== tarjetas de inicio */

function tarjetaA() {
  const L = new Lienzo({ alto: 197, margen: 8 });
  const a = sesil(4, 38), b = sesil(11, 38);
  L.vidrio(0, 0, b.baseMm * 0.75);
  L.gota(b.medio, AZUL);
  L.gota(a.medio, FANTASMA);
  L.aguja(0, b.altoMm * 0.42, b.altoMm * 3.4, 0.359, { sumergida: true });
  L.flecha(-a.baseMm / 2, -1.35, -b.baseMm / 2, -1.35);
  L.flecha(a.baseMm / 2, -1.35, b.baseMm / 2, -1.35);
  return L.svg();
}

function tarjetaB() {
  const L = new Lienzo({ alto: 197, margen: 8 });
  const g = sesilAsimetrica(10, 48.0, 17.6), al = 26;
  const semi = Math.max(g.radioIzq, g.radioDer) * 1.02;
  L.linea(-semi * 0.8, 0, semi * 0.8, 0, { guion: '6 5', opacidad: 0.65 });
  L.vidrioGirado(semi, al);
  L.contorno(girar(g.contorno, al), AZUL);
  L.arcoAlfa(al, 44);
  return L.svg();
}

function tarjetaC() {
  const L = new Lienzo({ alto: 197, margen: 8 });
  const p = pendiente(12, 0.359), e = ecuador(p.contorno), ds = anchoA(p.contorno, p.de);
  L.aguja(0, p.altoMm - 0.08, p.altoMm + 2.4, 0.359);
  L.contorno(p.contorno, AZUL);
  L.cotaH(-e.de / 2, e.de / 2, e.z, 'de', { tope: 4 });
  if (ds) L.cotaH(-ds / 2, ds / 2, p.de, 'ds', { trazo: 'var(--info)', tope: 4 });
  return L.svg();
}

/* ======================================================== escenas de ayuda */

function escGeneral() {
  const L = new Lienzo({ margen: 0 });
  L.x0 = 0; L.y0 = 0; L.x1 = 1; L.y1 = 1;
  L.add(() => `<rect x="40" y="58" width="172" height="62" rx="31" fill="var(--acento)"/>` +
    `<rect x="40" y="120" width="172" height="7" rx="3.5" fill="var(--acento-hondo)"/>` +
    `<text x="126" y="98" text-anchor="middle" font-size="20" font-weight="600"` +
    ` font-family="var(--letra)" fill="#fff">Comenzar</text>` +
    `<text x="126" y="158" text-anchor="middle" font-size="14" font-family="var(--letra)"` +
    ` fill="var(--tinta-suave)">relleno y canto</text>` +
    `<text x="126" y="180" text-anchor="middle" font-size="16" font-weight="600"` +
    ` font-family="var(--letra)" fill="var(--tinta)">se toca</text>` +
    `<line x1="256" y1="54" x2="256" y2="188" stroke="var(--linea)" stroke-width="2"/>` +
    `<text x="334" y="72" text-anchor="middle" font-size="13" font-weight="600"` +
    ` letter-spacing="1.3" font-family="var(--letra)" fill="var(--tinta-tenue)">θ IZQUIERDA</text>` +
    `<text x="334" y="114" text-anchor="middle" font-size="38" font-weight="600"` +
    ` font-family="var(--cifras)" fill="var(--tinta)">38,02°</text>` +
    `<text x="334" y="158" text-anchor="middle" font-size="14" font-family="var(--letra)"` +
    ` fill="var(--tinta-suave)">sin contenedor</text>` +
    `<text x="334" y="180" text-anchor="middle" font-size="16" font-weight="600"` +
    ` font-family="var(--letra)" fill="var(--tinta)">es un dato</text>`);
  return L.svg();
}

function escPorta() {
  const L = new Lienzo();
  const semi = 3.7, g = 0.9;
  /* la ranura, en sección: una C con el tope al fondo */
  L.contorno([-5.6, 0, 5.6, 0, 5.6, 1.9, 4.3, 1.9, 4.3, 1.05, -5.6, 1.05],
    { relleno: 'var(--campo)', trazo: 'var(--tinta-tenue)', grosor: 1.6 });
  /* dónde aterriza */
  L.contorno([-semi - 0.6, 1.05, semi, 1.05, semi, 1.05 + g, -semi - 0.6, 1.05 + g],
    { trazo: 'var(--tinta-tenue)', grosor: 1.6, guion: '6 4', opacidad: 0.85 });
  /* y la placa, todavía en el aire y algo ladeada */
  const placa = girar([-semi - 0.6, 0, semi, 0, semi, g, -semi - 0.6, g], 11, 0, 0)
    .map((v, i) => (i % 2 === 0 ? v - 0.5 : v + 3.4));
  L.contorno(placa, { relleno: 'var(--nube)', trazo: 'var(--tinta-tenue)', grosor: 1.4 });
  L.flecha(0, 3.0, 0, 1.85, { trazo: 'var(--acento-hondo)' });
  L.flecha(6.3, 0.52, 4.9, 0.52, { trazo: 'var(--pendiente)' });
  L.rotulo(6.5, 0.52, 'tope', { color: 'var(--pendiente-hondo)', ancla: 'start', dx: 9, dy: 5, tam: 14 });
  return L.svg();
}

function escControl() {
  const L = new Lienzo();
  const g = sesil(10, 27);
  L.vidrio(0, 0, g.baseMm * 0.7);
  L.gota(g.medio, AZUL);
  L.anguloContacto(g.baseMm / 2, 27, 'der');
  return L.svg();
}

function escAgujaAbajo() {
  const L = new Lienzo();
  const g = sesil(3, 38), r = g.baseMm / 2;
  /* la cota va FUERA de la gota: a x = −1,4 caía encima del contorno y el
   * rótulo se leía sobre el trazo */
  const xc = -r - 1.1;
  L.vidrio(0, 0, r + 1.9);
  L.gota(g.medio, AZUL);
  L.aguja(0, 0.3, 2.6, 0.359, { sumergida: true });
  L.linea(xc, 0.3, 0, 0.3, { trazo: 'var(--pendiente-hondo)', guion: '3 3', grosor: 1.3 });
  L.cotaV(xc, 0, 0.3, '0,3 mm', { trazo: 'var(--pendiente-hondo)', tope: 4 });
  L.flecha(r + 0.9, 2.2, r + 0.9, 0.55, { trazo: 'var(--pendiente)' });
  return L.svg();
}

function escGotaInicial() {
  const L = new Lienzo();
  const g = sesil(3, 38);
  L.vidrio(0, 0, 3.2);
  L.gota(g.medio, AZUL);
  L.aguja(0, g.altoMm * 0.4, g.altoMm * 2.4, 0.359, { sumergida: true });
  L.rotulo(1.3, g.altoMm * 0.85, '3 µL',
    { color: 'var(--acento-hondo)', ancla: 'start', dx: 10, dy: 5, tam: 18, peso: 700 });
  return L.svg();
}

function escAvance() {
  const L = new Lienzo();
  const a = sesil(4, 38), b = sesil(11, 38);
  L.vidrio(0, 0, b.baseMm * 0.66);
  L.gota(b.medio, AZUL);
  L.gota(a.medio, FANTASMA);
  L.flecha(-a.baseMm / 2, -1.4, -b.baseMm / 2, -1.4);
  L.flecha(a.baseMm / 2, -1.4, b.baseMm / 2, -1.4);
  L.anguloContacto(b.baseMm / 2, 38, 'der');
  return L.svg();
}

function escAnclaje() {
  const L = new Lienzo();
  const b = sesil(11, 38), plano = sesilPorBase(b.baseMm, 26), r = b.baseMm / 2;
  L.vidrio(0, 0, b.baseMm * 0.66);
  L.gota(plano.medio, AZUL);
  L.gota(b.medio, FANTASMA);
  L.linea(-r, -1.2, -r, b.altoMm * 1.0, { trazo: 'var(--pendiente)', guion: '5 4', grosor: 2.2 });
  L.linea(r, -1.2, r, b.altoMm * 1.0, { trazo: 'var(--pendiente)', guion: '5 4', grosor: 2.2 });
  L.flecha(0, b.altoMm + 0.5, 0, plano.altoMm + 0.18, { trazo: 'var(--info)' });
  L.anguloContacto(r, 26, 'der');
  return L.svg();
}

function escRetroceso() {
  const L = new Lienzo();
  const b = sesil(11, 38), anc = sesilPorBase(b.baseMm, 22), ced = sesil(3.6, 22);
  L.vidrio(0, 0, b.baseMm * 0.66);
  L.gota(ced.medio, AZUL);
  L.gota(anc.medio, FANTASMA);
  L.flecha(-b.baseMm / 2, -1.4, -ced.baseMm / 2, -1.4, { trazo: 'var(--falla)' });
  L.flecha(b.baseMm / 2, -1.4, ced.baseMm / 2, -1.4, { trazo: 'var(--falla)' });
  L.anguloContacto(ced.baseMm / 2, 22, 'der');
  return L.svg();
}

function escVolumenFijo() {
  const L = new Lienzo();
  const g = sesil(10, 32);
  L.vidrio(0, 0, g.baseMm * 0.7);
  L.gota(g.medio, AZUL);
  /* El volumen va como rótulo, NO como cota: una línea de cota rotulada
   * «10,0 µL» está diciendo que el ancho de la base mide diez microlitros.
   * Es el mismo error que marcar θ con una cota vertical. */
  L.rotulo(0, g.altoMm, '10,0 µL',
    { color: 'var(--acento-hondo)', dy: -14, tam: 19, peso: 700 });
  return L.svg();
}

function escAgujaArriba() {
  const L = new Lienzo();
  const g = sesil(10, 32), campo = 4.4, semi = 5.2;
  L.vidrio(0, 0, 4.9);
  L.gota(g.medio, AZUL);
  L.add(() => {
    const x = L.X(-semi), y = L.Y(campo), w = L.U(2 * semi), h = L.U(campo + 1.0);
    return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}"` +
      ` height="${h.toFixed(1)}" rx="6" fill="none" stroke="var(--info)" stroke-width="1.8"` +
      ` stroke-dasharray="7 5" opacity=".9"/>`;
  });
  L.ver(-semi, -1.0).ver(semi, campo);
  L.aguja(0, campo + 1.5, campo + 4.2, 0.359);
  L.flecha(2.1, campo - 1.4, 2.1, campo + 2.8, { trazo: 'var(--ok-hondo)' });
  L.rotulo(-semi, campo, 'campo', { color: 'var(--info)', ancla: 'start', dx: 7, dy: -9, tam: 13 });
  return L.svg();
}

function escInclinar() {
  const L = new Lienzo();
  const al = 14, g = sesilAsimetrica(10, 40, 25);
  const semi = Math.max(g.radioIzq, g.radioDer) * 1.35;
  L.linea(-semi, 0, semi, 0, { guion: '6 5', opacidad: 0.65 });
  L.vidrioGirado(semi, al);
  L.contorno(girar(g.contorno, al), AZUL);
  L.arcoAlfa(al, 54);
  return L.svg();
}

function escDesliza() {
  const L = new Lienzo();
  /* Con la platina inclinada a la izquierda la gota baja hacia la IZQUIERDA,
   * así que el lado de abajo —el izquierdo— es el que avanza y el que lleva
   * el ángulo grande, y el desplazamiento es hacia −x. Lo tenía al revés en
   * las dos cosas: el dibujo mostraba la gota subiendo la cuesta. */
  const al = 26, d = -1.9, g = sesilAsimetrica(10, 48, 17.6);
  const semi = Math.max(g.radioIzq, g.radioDer) * 1.45;
  L.vidrioGirado(semi, al);
  L.contorno(girar(g.contorno, al), FANTASMA);
  L.contorno(girar(g.contorno.map((val, i) => (i % 2 === 0 ? val + d : val)), al), AZUL);
  const p0 = girar([-0.25, 1.2], al), p1 = girar([d - 0.25, 1.2], al);
  L.flecha(p0[0], p0[1], p1[0], p1[1], { trazo: 'var(--falla)' });
  return L.svg();
}

function escHome() {
  const L = new Lienzo();
  const semi = 5.2;
  L.linea(-semi, 0, semi, 0, { guion: '6 5', opacidad: 0.55 });
  for (const [a, op] of [[22, 0.25], [14, 0.4], [7, 0.6]]) L.vidrioGirado(semi, a, { opacidad: op });
  L.vidrioGirado(semi, 0);
  L.holgura(0, 0, 12, 46, 96, 12);
  L.add(() => {
    const cx = L.X(0), cy = L.Y(0), R = 56, a = 22 * Math.PI / 180;
    return `<path d="M ${(cx + R * Math.cos(a)).toFixed(2)} ${(cy - R * Math.sin(a)).toFixed(2)}` +
      ` A ${R} ${R} 0 0 1 ${(cx + R).toFixed(2)} ${cy.toFixed(2)}" fill="none"` +
      ` stroke="var(--ok-hondo)" stroke-width="2.6"/>` +
      `<path d="M ${(cx + R).toFixed(2)} ${cy.toFixed(2)} l -4.5 -8.5 l 9.5 0.5 Z" fill="var(--ok-hondo)"/>`;
  });
  L.rotuloU(() => [L.X(0) + 76, L.Y(0) - 18], '0°', { color: 'var(--ok-hondo)', tam: 17, peso: 700 });
  return L.svg();
}

/* El equipo entero, de perfil y esquemático: no es un plano, es para situar
 * las cuatro piezas que intervienen en una medida. */
function escQueEs() {
  const L = new Lienzo();
  const yv = 0;
  L.vidrio(0, yv, 7.5);                                  // el portaobjetos
  const g = sesilAsimetrica(10, 42, 42);
  L.contorno(g.contorno, { relleno: 'var(--tinta)', trazo: 'none' });
  L.aguja(0, g.altoMm * 0.5, g.altoMm + 4.2, 0.359);
  // LED y difusor detrás, cámara delante
  L.vidrio(-9.6, 4.2, 1.1, { grueso: 4.2, relleno: 'var(--ok)', opacidad: 0.8 });
  L.vidrio(-6.6, 4.2, 0.5, { grueso: 4.2, relleno: 'var(--nube)' });
  L.vidrio(9.3, 4.2, 2.0, { grueso: 4.2, relleno: 'var(--tinta-tenue)', opacidad: 0.45 });
  L.linea(-8.4, 1.4, 7.3, 1.4, { guion: '5 4', trazo: 'var(--ok)' });
  L.rotulo(-9.6, 5.1, 'LED verde', { ancla: 'middle' });
  L.rotulo(-6.6, -0.9, 'difusor', { ancla: 'middle' });
  L.rotulo(9.3, 5.1, 'microscopio', { ancla: 'middle' });
  L.rotulo(0, g.altoMm + 4.8, 'aguja', { ancla: 'middle' });
  L.rotulo(0, -1.6, 'portaobjetos', { ancla: 'middle' });
  return L.svg();
}

/* Tres gotas del mismo volumen a tres ángulos: es la forma más rápida de
 * explicar qué significa el número sin una sola fórmula. */
function escMojado() {
  const L = new Lienzo();
  const casos = [[-9.0, 25, 'moja'], [0, 90, 'frontera'], [9.0, 130, 'no moja']];
  L.vidrio(0, 0, 13.5);
  for (const [dx, th, et] of casos) {
    const g = sesilAsimetrica(6, th, th), c = g.contorno.slice();
    for (let i = 0; i < c.length / 2; i++) c[2 * i] += dx;
    L.contorno(c, { relleno: 'var(--tinta)', trazo: 'none' });
    L.anguloContacto(dx, th, 'izq', { radio: 26 });
    L.rotulo(dx, -1.7, th + '° · ' + et, { ancla: 'middle' });
  }
  return L.svg();
}

/* Antes esta escena echaba el portaobjetos fuera con una flecha roja. Ahora
 * se queda, con un pañuelo encima, haciendo de bandeja: la gota acaba
 * desprendiéndose y tiene que caer en algo. El hueco vertical está MUY
 * comprimido —en el equipo son decenas de milímetros, no dos— y por eso la
 * bandeja no sale en la imagen de la cámara. */
function escSinPorta() {
  const L = new Lienzo();
  const p = pendiente(10, 0.359);
  L.aguja(0, p.altoMm - 0.08, p.altoMm + 1.7, 0.359);
  L.contorno(p.contorno, AZUL);
  const yB = -2.5;
  L.vidrio(0, yB, 2.5);
  L.vidrio(0, yB + 0.30, 2.15, { grueso: 0.30, relleno: 'var(--papel)' });
  L.flecha(0, -0.5, 0, yB + 0.55, { trazo: 'var(--pendiente)' });
  L.rotulo(2.9, yB - 0.1, 'fuera del campo', { ancla: 'start' });
  return L.svg();
}

function escColgar() {
  const L = new Lienzo();
  const a = pendiente(4, 0.359), b = pendiente(12, 0.359);
  const alto = Math.max(a.altoMm, b.altoMm);
  /* La aguja va DESPUÉS del contorno y con solape: dibujada antes, la gota
   * chica quedaba como un globo suelto a media pulgada de la cánula. */
  for (const [p, x, est] of [[a, -2.7, FANTASMA], [b, 2.7, AZUL]]) {
    L.contorno(p.contorno.map((v, i) => (i % 2 === 0 ? v + x : v + (alto - p.altoMm))), est);
    L.aguja(x, alto - 0.35, alto + 1.6, 0.359);
  }
  L.flecha(-0.95, alto * 0.5, 0.95, alto * 0.5, { trazo: 'var(--acento-hondo)' });
  return L.svg();
}

function escDeDs() {
  const L = new Lienzo();
  const p = pendiente(12, 0.359), e = ecuador(p.contorno), ds = anchoA(p.contorno, p.de);
  L.aguja(0, p.altoMm - 0.08, p.altoMm + 1.3, 0.359);
  L.contorno(p.contorno, AZUL);
  L.linea(-e.de * 0.6, 0, e.de * 0.6, 0, { guion: '5 4' });
  L.cotaH(-e.de / 2, e.de / 2, e.z, 'de', { tope: 5 });
  if (ds) L.cotaH(-ds / 2, ds / 2, p.de, 'ds', { trazo: 'var(--info)', tope: 5 });
  L.cotaV(e.de / 2 + 1.5, 0, p.de, 'de', { tope: 5 });
  return L.svg();
}

/* Gota colgante de un diámetro ecuatorial dado, con el γ que se pida. Se
 * compara a DIÁMETRO FIJO y no a volumen fijo porque es lo que hace la
 * medición: de se lee de la imagen y lo que se busca es el γ cuya forma
 * encaja. Y porque a volumen fijo la comparación ni siquiera existe — con
 * γ = 45 mN/m una gota de 12 µL no se sostiene, y `pendiente` devolvía 8,3
 * µL en silencio. */
function pendientePorDe(gamma, deMm, ra) {
  return conGamma(gamma, () => {
    let lo = 0.5, hi = 30;
    for (let i = 0; i < 30; i++) {
      const v = 0.5 * (lo + hi);
      if (ecuador(pendiente(v, ra).contorno).de < deMm) lo = v; else hi = v;
    }
    return pendiente(0.5 * (lo + hi), ra);
  });
}

function escAjusteYL() {
  const L = new Lienzo();
  /* de = 2,25 mm y no 2,0: con gotas chicas el número de Bond es bajo y las
   * tres salen casi esféricas, o sea el dibujo no muestra nada. 2,25 está
   * justo por debajo del máximo que se sostiene a 45 mN/m, que es donde la
   * diferencia de forma se ve. */
  const DE = 2.25, ra = 0.359;
  const casos = [[0.045, '45'], [0.0728, '72,8'], [0.110, '110 mN/m']];
  const gotas = casos.map(([g]) => pendientePorDe(g, DE, ra));
  const paso = DE * 1.5, alto = Math.max(...gotas.map(p => p.altoMm));
  casos.forEach(([g, et], i) => {
    const p = gotas[i], x = (i - 1) * paso, dy = alto - p.altoMm;
    const e = ecuador(p.contorno);
    L.contorno(p.contorno.map((v, j) => (j % 2 === 0 ? v + x : v + dy)),
      i === 1 ? AZUL : { ...FANTASMA, guion: '5 4' });
    L.aguja(x, alto - 0.35, alto + 1.1, 0.359);
    /* el ecuador de cada una, del mismo largo: así se ve que el ancho es el
     * mismo sin tener que rotularlo tres veces */
    L.linea(x - e.de / 2, e.z + dy, x + e.de / 2, e.z + dy,
      { trazo: 'var(--tinta-tenue)', grosor: 1.6 });
    L.rotulo(x, -0.3, et, { color: i === 1 ? 'var(--acento-hondo)' : 'var(--tinta-suave)',
      dy: 17, tam: 15, peso: i === 1 ? 700 : 500 });
  });
  return L.svg();
}

function escVerificar() {
  const L = new Lienzo({ margen: 0 });
  L.x0 = 0; L.y0 = 0; L.x1 = 1; L.y1 = 1;
  L.add(() => `<rect x="90" y="58" width="230" height="96" rx="20" fill="var(--ok-nube)"` +
    ` stroke="var(--ok)" stroke-width="2.2"/>` +
    `<text x="205" y="94" text-anchor="middle" font-size="16" font-family="var(--letra)"` +
    ` fill="var(--ok-hondo)">agua destilada a 20 °C</text>` +
    `<text x="205" y="134" text-anchor="middle" font-size="29" font-weight="600"` +
    ` font-family="var(--cifras)" fill="var(--ok-hondo)">72,80 mN/m</text>`);
  return L.svg();
}

/* ------------------------------------------------------------ el catálogo */
const ESCENAS = {
  que_es: { dib: escQueEs, lineas: [
    'El equipo mide <b>cómo se comporta un líquido sobre una superficie</b>, fotografiando una gota a contraluz.',
    'La gota se deja sobre el portaobjetos con una aguja. Detrás hay un <b>LED verde con difusor</b>, que recorta la gota en negro sobre fondo claro; delante, el <b>microscopio</b> la fotografía de perfil.',
    'El resto es cálculo: el programa localiza el borde de la gota con precisión de fracción de píxel, le ajusta una curva y mide la <b>pendiente justo donde la gota toca el vidrio</b>. Esa pendiente es el ángulo de contacto.'] },

  que_es_angulo: { dib: escMojado, lineas: [
    'El <b>ángulo de contacto θ</b> se mide dentro del líquido, entre la superficie y la gota.',
    'Dice cuánto moja: <b>ángulo pequeño, el líquido se extiende</b> (vidrio limpio con agua); <b>ángulo grande, se encoge en una bola</b> (teflón con agua). Noventa grados es la frontera que se suele usar entre «moja» y «no moja».',
    'No es una propiedad del líquido solo ni de la superficie sola: <b>es de la pareja</b>. El mismo vidrio con otro líquido da otro número, y por eso caracterizar algo exige decir siempre con qué se midió.'] },

  general: { dib: escGeneral, lineas: [
    'Una sola regla y no tiene excepciones: <b>lo que tiene relleno y canto se toca; lo que no, es un dato</b>.',
    'Al tocar, el botón se hunde: así sabes que la pantalla recibió el toque. La acción ocurre al soltar, y si sacas el dedo antes, se cancela.'] },

  mide_a: { dib: tarjetaA, lineas: [
    '<b>Ensayo A · avance y retroceso.</b> La aguja se queda dentro de la gota, le mete líquido y luego se lo quita.',
    'Mientras crece, el borde <b>avanza</b> sobre vidrio seco y da el ángulo mayor, θ<sub>A</sub>. Mientras encoge, el borde se queda <b>anclado</b> un rato y después <b>retrocede</b>, y da el menor, θ<sub>R</sub>.',
    'La diferencia entre los dos es la <b>histéresis</b>, y mide lo heterogénea o rugosa que es la superficie. Una placa perfecta daría cero; ninguna real lo da.'] },
  mide_b: { dib: tarjetaB, lineas: [
    '<b>Ensayo B · ángulo de deslizamiento.</b> La gota se deposita y la platina se inclina poco a poco.',
    'Al inclinarse, el lado de abajo avanza y el de arriba retrocede, y la gota se deforma sin moverse. Llega un punto en que <b>no aguanta más y desliza</b>: esa inclinación es α.',
    'Es la medida que de verdad predice si una gota de lluvia va a escurrir de una superficie o quedarse pegada.'] },
  mide_c: { dib: tarjetaC, lineas: [
    '<b>Ensayo C · tensión superficial.</b> Aquí no hay superficie: la gota cuelga de la aguja.',
    'La gravedad la estira y la tensión superficial la retiene. <b>La forma de equilibrio entre esas dos fuerzas depende solo de la tensión</b>, así que midiendo la forma se obtiene γ, sin tocar la gota.',
    'Se mide el diámetro mayor y el que hay a esa misma distancia del fondo; su cociente da la forma, y de la forma sale γ en mN/m.'] },

  porta: { dib: escPorta, lineas: [
    'El portaobjetos entra en la ranura mecanizada <b>hasta el tope</b>.',
    'La ranura define la posición, no el ojo: por eso la línea base casi no cambia entre ensayos y se puede calibrar una sola vez.'] },
  control: { dib: escControl, lineas: [
    'Una gota de agua destilada antes de empezar, para medir θ sobre la placa limpia.',
    'Si se sale de la banda conocida, la placa está contaminada y el ensayo no vale. Es la verificación más barata que hay.'] },
  aguja_abajo: { dib: escAgujaAbajo, lineas: [
    'Baja la jeringa hasta el tope duro: la aguja queda a <b>0,3 mm</b> del vidrio.',
    'Más arriba, la gota cae y se deforma al llegar; más abajo, la aguja raya la placa.'] },
  gota_inicial: { dib: escGotaInicial, lineas: [
    'Primera gota de <b>3 µL</b>.',
    'Por debajo de eso la aguja distorsiona la forma, y el ángulo que se mide deja de ser el de la superficie.'] },
  avance: { dib: escAvance, lineas: [
    'Se dosifica a 0,05 µL/s: <b>la base crece y el ángulo se queda quieto</b>.',
    'Ese ángulo constante es θ de avance. La línea punteada es la gota de antes.'] },
  anclaje: { dib: escAnclaje, lineas: [
    'Al retirar líquido <b>la base no se mueve</b>: queda anclada entre los dos topes y la gota se aplana.',
    'θ baja sola mientras el contorno de contacto sigue clavado donde estaba. Esto no se ve en una foto suelta, y es la mitad del ensayo.'] },
  retroceso: { dib: escRetroceso, lineas: [
    'Cuando θ llega a θ de retroceso, <b>la base cede</b> y se encoge.',
    'θ de avance menos θ de retroceso es la histéresis, que mide qué tan heterogénea es la superficie.'] },

  volumen_fijo: { dib: escVolumenFijo, lineas: [
    'Volumen fijo de <b>10,0 µL</b>.',
    'El ángulo de deslizamiento depende del volumen, así que es parte del resultado y se reporta con él. No es un detalle de montaje.'] },
  aguja_arriba: { dib: escAgujaArriba, lineas: [
    'Retira la aguja hasta que salga del campo de la cámara y <b>confírmalo con el final de carrera</b>.',
    'Si queda dentro, el contorno que se mide no es solo la gota y el ángulo sale mal sin avisar.'] },
  inclinar: { dib: escInclinar, lineas: [
    'Se inclina en pasos de <b>0,2625°</b>, siete micropasos cada uno.',
    'En cada paso se espera a que la IMU confirme que está quieto, se captura, y solo entonces viene el siguiente.'] },
  desliza: { dib: escDesliza, lineas: [
    'El centroide de la base se movió más que el umbral: <b>ése es el α que se busca</b>.',
    'El equipo para ahí mismo y no sigue inclinando.'] },
  home: { dib: escHome, lineas: [
    'Vuelta a cero con rampa de aceleración.',
    'El movimiento largo sí se acelera y se frena: a paso fijo el motor pierde pasos y el cero se corre sin que nadie se entere.'] },

  sin_porta: { dib: escSinPorta, lineas: [
    'Deja el portaobjetos en la ranura <b>con un pañuelo encima</b>: es la bandeja de recogida.',
    'La gota acaba desprendiéndose. Sin nada debajo cae dentro del equipo; con la bandeja cae ahí y se cambia.',
    'Con la jeringa arriba la punta queda decenas de milímetros por encima de la ranura, y el campo de la cámara mide 5,6 mm de alto: <b>la bandeja no sale en la imagen</b> ni la gota llega a tocarla mientras cuelga.'] },
  colgar: { dib: escColgar, lineas: [
    'Se hace crecer despacio, de 4 a 12 µL, hasta cerca del desprendimiento.',
    'El método necesita que la gota sea <b>al menos tan alta como ancha</b>, y eso solo pasa cerca del final.'] },
  de_ds: { dib: escDeDs, lineas: [
    '<b>de</b> es el diámetro más ancho. <b>ds</b> es el diámetro medido a una distancia <i>de</i> por encima del ápice.',
    'El cociente S = ds/de determina la forma, y la forma determina el número de Bond.'] },
  ajuste_yl: { dib: escAjusteYL, lineas: [
    'De S sale γ integrando Young–Laplace y buscando el γ que reproduce esa misma forma.',
    'Las tres tienen el <b>mismo ancho</b> y γ de 45, 72,8 y 110 mN/m. Lo único que cambia es la forma, y por eso la forma basta para medir γ, sin tablas de nadie.'] },
  verificar: { dib: escVerificar, lineas: [
    'Si el agua no da 72,8 mN/m, el problema <b>no está en el cálculo</b>.',
    'Está antes: escala de la cámara, enfoque, limpieza de la aguja o temperatura del líquido.'] }
};

function ilustracion(clave) {
  const e = ESCENAS[clave] || ESCENAS.general;
  if (!e._svg) e._svg = e.dib();
  return { svg: e._svg, lineas: e.lineas };
}

const TARJETAS = { A: tarjetaA, B: tarjetaB, C: tarjetaC };
