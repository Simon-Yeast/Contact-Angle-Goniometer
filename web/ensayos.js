/* Los tres ensayos: la misma física que en Python, evolucionando en el tiempo.
 *
 * Cada ensayo es una lista de pasos —unos los hace el operador, otros el
 * equipo— y una función estado(t) que devuelve lo que está pasando
 * físicamente en ese instante. Ese estado se le pasa a la cámara sintética,
 * que produce la imagen, y la medición trabaja sobre esa imagen. El lazo
 * completo, sin hardware.
 *
 * Los valores verdaderos que devuelve cada ensayo son la verdad de
 * referencia. La interfaz muestra al lado lo medido y lo verdadero, que es
 * justo lo que no se puede hacer con el equipo armado y por eso vale la pena
 * mientras se está desarrollando.
 *
 * estado(t) es determinista y se consulta varias veces por cuadro, así que
 * cada ensayo guarda en caché lo que ya calculó. El ensayo A es el caro: una
 * bisección sobre θ, y cada paso de esa bisección es a su vez otra bisección
 * con el integrador dentro.
 */

const dec2 = (v, d) => v.toFixed(d).replace('.', ',');

function Ensayo() {}
Ensayo.prototype.estado = function (t) {
  if (!this._cache) this._cache = {};
  if (this._cache[t] === undefined) this._cache[t] = this.calcular(t);
  return this._cache[t];
};

/* ---------------------------------------------------------------- ENSAYO A */
const ENSAYO_A = Object.assign(new Ensayo(), {
  clave: 'A',
  nombre: 'Avance y retroceso',
  pregunta: '¿Qué tan bien moja este líquido esta superficie?',
  resultado: 'Ángulo de avance (θ<sub>A</sub>), de retroceso (θ<sub>R</sub>) e histéresis',
  duracion: 120,
  THETA_A: 38.0,
  THETA_R: 22.0,
  V_INICIAL: 3.0,
  V_MAX: 12.0,
  pide: ['Portaobjetos puesto', 'Aguja abajo, a 0,3 mm del vidrio'],
  pasos: [
    { titulo: 'Portaobjetos nuevo', detalle: 'En la ranura mecanizada, hasta el tope.',
      quien: 'operador', grafico: 'porta', bloqueante: true },
    { titulo: 'Control con agua', detalle: 'Una gota de agua. Si θ se sale de la banda conocida, la placa está contaminada.',
      quien: 'equipo', grafico: 'control' },
    { titulo: 'Bajar la jeringa', detalle: 'Aguja a 0,3 mm del vidrio, contra el tope duro.',
      quien: 'operador', grafico: 'aguja_abajo', bloqueante: true },
    { titulo: 'Gota inicial', detalle: '3 µL. Por debajo de eso la aguja la distorsiona.',
      quien: 'equipo', grafico: 'gota_inicial' },
    { titulo: 'Avanzar', detalle: 'Dosificar a 0,05 µL/s. La base crece y θ se mantiene.',
      quien: 'equipo', grafico: 'avance' },
    { titulo: 'Invertir', detalle: 'Retirar líquido. La base se ancla y θ baja.',
      quien: 'equipo', grafico: 'anclaje' },
    { titulo: 'Retroceder', detalle: 'Cuando θ llega a θ_R la base cede.',
      quien: 'equipo', grafico: 'retroceso' }
  ],

  calcular: function (t) {
    const n = this.duracion, mitad = Math.floor(n / 2);
    let v, th, fase, ev = '';
    if (t <= mitad) {
      const u = Math.min(t, mitad) / mitad;
      v = this.V_INICIAL + (this.V_MAX - this.V_INICIAL) * u;
      th = this.THETA_A;
      fase = 'avance';
    } else {
      const u = (t - mitad) / (n - mitad);
      v = this.V_MAX - (this.V_MAX - 5.0) * u;
      if (this._baseRef === undefined) this._baseRef = sesil(this.V_MAX, this.THETA_A).baseMm;
      const anclado = thetaAnclada(this._baseRef, v);
      if (anclado > this.THETA_R) { th = anclado; fase = 'anclada'; }
      else {
        th = this.THETA_R; fase = 'retroceso';
        if (anclado + 0.6 > this.THETA_R) ev = 'cede';
      }
    }
    return {
      escena: { tipo: 'sesil', volumenUl: v, thetaIzq: th, thetaDer: th,
                agujaDentro: true, agujaVisible: true, baseRel: 0.80,
                desplazamientoMm: 0, sustrato: true, agujaR: 0.359 },
      thetaIzq: th, thetaDer: th, volumenUl: v, inclinacionDeg: 0, fase: fase, evento: ev
    };
  },

  resumen: function (ms) {
    const av = ms.filter(m => m.fase === 'avance' && m.theta);
    const re = ms.filter(m => m.fase === 'retroceso' && m.theta);
    if (!av.length || !re.length) return null;
    const mitad = Math.floor(av.length / 2), cola = av.slice(mitad);
    const ta = cola.reduce((a, m) => a + m.theta, 0) / cola.length;
    const tr = re.reduce((a, m) => a + m.theta, 0) / re.length;
    return [
      ['Ángulo de avance (θ<sub>A</sub>)', dec2(ta, 2) + '°', dec2(this.THETA_A, 2) + '°'],
      ['Ángulo de retroceso (θ<sub>R</sub>)', dec2(tr, 2) + '°', dec2(this.THETA_R, 2) + '°'],
      ['Histéresis (Δθ)', dec2(ta - tr, 2) + '°', dec2(this.THETA_A - this.THETA_R, 2) + '°'],
      ['Cuadros medidos', String(ms.length), '']
    ];
  }
});

/* θ de una gota con la base fija y ese volumen. Bisección sobre θ.
 * Esto es lo que hace que la base quede anclada mientras θ baja: el
 * contorno de contacto no se mueve y la gota se va aplanando. */
function thetaAnclada(baseMm, volumenUl) {
  let lo = 1.0, hi = 80.0;
  for (let i = 0; i < 20; i++) {
    const m = 0.5 * (lo + hi);
    if (sesilPorBase(baseMm, m).volumenUl < volumenUl) lo = m; else hi = m;
  }
  return 0.5 * (lo + hi);
}

/* ---------------------------------------------------------------- ENSAYO B */
const ENSAYO_B = Object.assign(new Ensayo(), {
  clave: 'B',
  nombre: 'Ángulo de deslizamiento (α)',
  pregunta: '¿Se escurre el líquido de esta superficie?',
  resultado: 'Ángulo de deslizamiento (α) al que la gota se escurre',
  duracion: 110,
  VOLUMEN: 10.0,
  THETA_0: 32.0,
  ALPHA_DESLIZA: 26.0,
  INCREMENTO: 0.2625,
  pide: ['Portaobjetos puesto', 'Aguja arriba y confirmada por el final de carrera'],
  pasos: [
    { titulo: 'Volumen fijo', detalle: '10 µL. El volumen es parte del resultado, no un detalle de montaje.',
      quien: 'equipo', grafico: 'volumen_fijo' },
    { titulo: 'Retirar la aguja', detalle: 'Por completo, y confirmarlo con el final de carrera.',
      quien: 'operador', grafico: 'aguja_arriba', bloqueante: true },
    { titulo: 'Inclinar', detalle: '7 micropasos por incremento. Esperar estabilidad y capturar en cada uno.',
      quien: 'equipo', grafico: 'inclinar' },
    { titulo: 'Detectar el deslizamiento', detalle: 'Cuando el centroide de la base se mueve más del umbral.',
      quien: 'equipo', grafico: 'desliza' },
    { titulo: 'Volver a cero', detalle: 'Con rampa: ese movimiento sí es largo.',
      quien: 'equipo', grafico: 'home' }
  ],

  calcular: function (t) {
    const alpha = Math.min(t * this.INCREMENTO, this.ALPHA_DESLIZA + 3 * this.INCREMENTO);
    const desliza = alpha >= this.ALPHA_DESLIZA;
    const k = alpha / this.ALPHA_DESLIZA;
    /* La platina se inclina hacia la IZQUIERDA, así que la gota baja hacia la
     * izquierda: el lado izquierdo es el de aguas abajo y es el que AVANZA,
     * con el ángulo grande; el derecho es el de aguas arriba y RETROCEDE. Lo
     * tenía al revés, y con él el sentido del deslizamiento. */
    const ti = this.THETA_0 + 16.0 * k;    // cuesta abajo: avance
    const td = this.THETA_0 - 14.0 * k;    // cuesta arriba: retroceso
    const desp = desliza ? -Math.min((alpha - this.ALPHA_DESLIZA) * 1.4, 0.6) : 0.0;
    return {
      escena: { tipo: 'sesil', volumenUl: this.VOLUMEN, thetaIzq: ti, thetaDer: td,
                agujaDentro: false, agujaVisible: false, baseRel: 0.80,
                desplazamientoMm: desp, sustrato: true, agujaR: 0.359 },
      thetaIzq: ti, thetaDer: td, volumenUl: this.VOLUMEN, inclinacionDeg: alpha,
      fase: desliza ? 'desliza' : 'inclinando',
      evento: (desliza && desp < 0.6) ? 'desliza' : ''
    };
  },

  resumen: function (ms) {
    for (const m of ms) {
      if (m.fase === 'desliza') {
        return [
          ['Ángulo de deslizamiento (α)', dec2(m.alpha, 2) + '°', dec2(this.ALPHA_DESLIZA, 2) + '°'],
          ['Volumen de la gota', dec2(this.VOLUMEN, 1) + ' µL', ''],
          ['Ángulo de avance (θ<sub>A</sub>)',
           (m.thetaIzq ? dec2(m.thetaIzq, 2) : '—') + '°', dec2(m.vIzq, 2) + '°'],
          ['Ángulo de retroceso (θ<sub>R</sub>)',
           (m.thetaDer ? dec2(m.thetaDer, 2) : '—') + '°', dec2(m.vDer, 2) + '°'],
          ['Cuadros medidos', String(ms.length), '']
        ];
      }
    }
    return null;
  }
});

/* ---------------------------------------------------------------- ENSAYO C */
const ENSAYO_C = Object.assign(new Ensayo(), {
  clave: 'C',
  nombre: 'Tensión superficial',
  pregunta: '¿Cuánto vale γ de este líquido?',
  resultado: 'Tensión superficial (γ) en mN/m',
  duracion: 90,
  V_MIN: 4.0,
  V_MAX: 12.0,
  R_AGUJA: 0.359,
  pide: ['Sin portaobjetos: la gota tiene que colgar libre', 'Aguja arriba'],
  pasos: [
    { titulo: 'Sin portaobjetos', detalle: 'La gota cuelga libre. Si hay placa, retirarla.',
      quien: 'operador', grafico: 'sin_porta', bloqueante: true },
    { titulo: 'Formar la gota', detalle: 'Crecer despacio hasta cerca del desprendimiento.',
      quien: 'equipo', grafico: 'colgar' },
    { titulo: 'Medir de y ds', detalle: 'Diámetro ecuatorial, y diámetro a esa misma distancia del ápice.',
      quien: 'equipo', grafico: 'de_ds' },
    { titulo: 'Ajustar Young–Laplace', detalle: 'De la forma sale el número de Bond y de ahí γ.',
      quien: 'equipo', grafico: 'ajuste_yl' },
    { titulo: 'Comparar con la tabla', detalle: 'Agua a 20 °C son 72,8 mN/m. Si no sale, el problema está antes.',
      quien: 'equipo', grafico: 'verificar' }
  ],

  calcular: function (t) {
    const u = Math.min(t / this.duracion, 1.0);
    const v = this.V_MIN + (this.V_MAX - this.V_MIN) * u;
    const p = pendiente(v, this.R_AGUJA);
    return {
      escena: { tipo: 'pendiente', volumenUl: v, agujaR: this.R_AGUJA,
                sustrato: false, baseRel: 0.92, agujaVisible: true,
                agujaDentro: false, thetaIzq: 0, thetaDer: 0, desplazamientoMm: 0 },
      thetaIzq: 0, thetaDer: 0, volumenUl: v, inclinacionDeg: 0,
      fase: 'colgando', evento: '', de: p.de, ds: p.ds, S: p.S
    };
  },

  resumen: function (ms) {
    /* Se promedian los últimos cuadros con γ resuelto. Los primeros no sirven:
     * mientras la gota no sea tan alta como ancha no hay factor de forma que
     * medir, y eso no es un defecto del montaje sino del método. */
    const buenas = ms.filter(m => m.gamma > 0);
    if (!buenas.length) return null;
    const cola = buenas.slice(-Math.max(1, Math.round(buenas.length / 3)));
    const g = cola.reduce((a, m) => a + m.gamma, 0) / cola.length * 1000;
    const u = buenas[buenas.length - 1];
    return [
      ['Tensión superficial (γ)', dec2(g, 2) + ' mN/m', '72,80 mN/m'],
      ['Error', dec2(g - GAMMA * 1000, 2) + ' mN/m  (' +
                dec2((g - GAMMA * 1000) / (GAMMA * 10), 2) + ' %)', ''],
      ['Factor de forma (S)', dec2(u.S, 4), ''],
      ['Diámetro ecuatorial (d<sub>e</sub>)', dec2(u.de, 3) + ' mm', ''],
      ['Cuadros con γ resuelto', buenas.length + ' de ' + ms.length, '']
    ];
  }
});

const ENSAYOS = { A: ENSAYO_A, B: ENSAYO_B, C: ENSAYO_C };
