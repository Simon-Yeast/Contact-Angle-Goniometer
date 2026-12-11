/* La interfaz: las cuatro pantallas del instrumento más la capa de ayuda.
 *
 * La pantalla se dibuja en un espacio de 1024 × 600 píxeles de diseño y se
 * escala al tamaño FÍSICO del panel real: 154,21 × 85,92 mm. El escalado es
 * distinto en horizontal y en vertical a propósito —el paso de píxel del panel
 * es 0,1506 × 0,1432 mm, o sea los píxeles son 5,2 % más anchos que altos— y
 * ésa es justo la clase de detalle que se pierde si uno mira la interfaz en el
 * monitor del PC y luego se encuentra con el equipo armado.
 */

/* ---------- Panel físico y calibración ----------------------------------- */
const AW = 154.21, AH = 85.92;          /* área activa del LCD, en mm */
const DW = 1024, DH = 600;              /* píxeles del panel */
const CW = 85.60, CH = 53.98;           /* tarjeta ISO 7810 ID-1, en mm */

const PERFILES = [
  { id:'tabs11',  n:'Galaxy Tab S11 (11″)',        w:2560, h:1600, ppi:274 },
  { id:'tabs11u', n:'Galaxy Tab S11 Ultra (14,6″)', w:2960, h:1848, ppi:239 },
  { id:'tabs10',  n:'Galaxy Tab S10+ (12,4″)',     w:2800, h:1752, ppi:266 },
  { id:'ipada',   n:'iPad Air 11″',                w:2360, h:1640, ppi:264 },
  { id:'ipadp13', n:'iPad Pro 13″',                w:2752, h:2064, ppi:264 },
  { id:'gen',     n:'Otro — calibrar con tarjeta', w:0,    h:0,    ppi:0 }
];

let mmpx = 3.7795, disposit = null;

function detectar() {
  const dpr = window.devicePixelRatio || 1;
  const a = Math.round(Math.max(screen.width, screen.height) * dpr);
  const b = Math.round(Math.min(screen.width, screen.height) * dpr);
  for (const p of PERFILES)
    if (p.ppi && Math.abs(a - p.w) <= 24 && Math.abs(b - p.h) <= 24) return p;
  return null;
}
function mmpxDe(p) { return (p.ppi / 25.4) / (window.devicePixelRatio || 1); }
function estimaNavegador() {
  try {
    const d = document.createElement('div');
    d.style.cssText = 'width:100mm;position:absolute;visibility:hidden';
    document.body.appendChild(d);
    const m = d.getBoundingClientRect().width / 100;
    d.remove();
    if (m > 1 && m < 24) return m;
  } catch (e) {}
  return 3.7795;
}

const $ = id => document.getElementById(id);

function aplicarEscala() {
  /* Lo que cabe. Si el dispositivo es más angosto que 154 mm, se reduce todo
   * por igual y se avisa: a tamaño menor que el real no se puede juzgar si un
   * botón se alcanza con el dedo. */
  const disponible = $('marco').parentElement.clientWidth - 24;
  const anchoReal = AW * mmpx;
  const f = Math.min(1, disponible / anchoReal);
  const sx = (AW * mmpx * f) / DW, sy = (AH * mmpx * f) / DH;
  const p = $('pantalla');
  p.style.transform = 'scale(' + sx + ',' + sy + ')';
  $('envoltura').style.width = Math.round(DW * sx) + 'px';
  $('envoltura').style.height = Math.round(DH * sy) + 'px';

  $('cal').value = mmpx;
  $('tarjetaCal').style.width = (CW * mmpx) + 'px';
  $('tarjetaCal').style.height = (CH * mmpx) + 'px';
  $('estadoCal').textContent = '1 mm = ' + mmpx.toFixed(3) + ' px CSS' +
    (f < 1 ? '  ·  reducido al ' + Math.round(f * 100) + ' % porque no cabe a lo ancho'
           : '  ·  a tamaño real');
  regla();
}

function regla() {
  let html = '';
  const n = Math.floor(Math.min(100, ($('marco').parentElement.clientWidth - 16) / mmpx));
  for (let i = 0; i <= n; i++) {
    const L = (i * mmpx).toFixed(2);
    if (i % 10 === 0) html += '<i class="cm" style="left:' + L + 'px"></i><b style="left:' + L + 'px">' + (i / 10) + '</b>';
    else if (i % 5 === 0) html += '<i style="left:' + L + 'px;height:11px"></i>';
    else html += '<i style="left:' + L + 'px"></i>';
  }
  $('regla').innerHTML = html;
}

function pintarAuto() {
  const auto = $('auto');
  if (disposit && disposit.ppi) {
    auto.innerHTML = '<div class="ok-banner"><span>✓</span><span>Calibrado para <b>' +
      disposit.n + '</b>, ' + disposit.ppi + ' ppi. No hace falta la tarjeta.</span></div>';
  } else {
    auto.innerHTML = '<div class="fila"><span style="color:var(--fg2);font-size:.92rem;flex:1;' +
      'min-width:200px">No reconocí este dispositivo, así que la escala es aproximada.</span>' +
      '<button id="soytab">Soy una Galaxy Tab S11</button></div>';
    const bt = $('soytab');
    if (bt) bt.addEventListener('click', () => {
      disposit = PERFILES[0]; mmpx = mmpxDe(disposit); $('disp').value = disposit.id;
      guardar(); pintarAuto(); aplicarEscala();
    });
  }
}
function guardar() {
  try {
    localStorage.setItem('gonio_mmpx', String(mmpx));
    localStorage.setItem('gonio_disp', disposit ? disposit.id : 'gen');
  } catch (e) {}
}

/* ---------- Estado de la aplicación -------------------------------------- */
const app = {
  ensayo: null,
  optica: 'hq',
  paso: 1,
  t: 0,
  corriendo: false,
  pausado: false,
  muestras: [],
  confirmados: [],
  gammaPrevio: 0,
  msCuadro: 0,
  reloj: null
};

function ver(id) {
  for (const v of document.querySelectorAll('#pantalla .vista')) v.classList.remove('on');
  $(id).classList.add('on');
}

/* ---------- Pantalla de inicio ------------------------------------------- */
function montarInicio() {
  const cont = $('tarjetas');
  cont.innerHTML = '';
  for (const k of ['A', 'B', 'C']) {
    const e = ENSAYOS[k];
    const b = document.createElement('button');
    b.className = 'tj';
    b.innerHTML = '<div class="k">ENSAYO ' + k + '</div><div class="n">' + e.nombre +
      '</div><div class="p">' + e.pregunta + '</div><div class="r">' + e.resultado + '</div>';
    b.addEventListener('click', () => elegir(k));
    cont.appendChild(b);
  }
  $('estadoInicio').textContent = 'Listo · agua destilada · 20 °C · ' +
    OPTICAS[app.optica].nombre;
}

function elegir(k) {
  app.ensayo = ENSAYOS[k];
  app.confirmados = app.ensayo.pasos.map(() => false);
  montarPreparacion();
  ver('vPrep');
}

/* ---------- Preparación -------------------------------------------------- */
function montarPreparacion() {
  const e = app.ensayo;
  $('prepTitulo').textContent = 'Ensayo ' + e.clave + ' · ' + e.nombre;
  $('prepAyuda').onclick = () => abrirAyuda(e, 0);
  $('prepPide').textContent = 'lo que hay que hacer antes';

  /* Sólo los pasos del operador. Los del equipo estaban aquí al principio y
   * eran cinco filas que decían "el equipo": no son una lista de verificación,
   * son lo que va a pasar después. Ocupaban media pantalla y empujaban el
   * botón de iniciar fuera del panel. Ahora van abajo en una línea, y el
   * detalle de cada uno está en la ayuda, que es donde se busca. */
  const cont = $('prepPasos');
  cont.innerHTML = '';
  let n = 0;
  e.pasos.forEach((p, i) => {
    if (p.quien !== 'operador') { app.confirmados[i] = true; return; }
    n++;
    const fila = document.createElement('div');
    fila.className = 'paso toca';
    const num = document.createElement('div');
    num.className = 'num'; num.textContent = String(n);
    const tx = document.createElement('div');
    tx.className = 'tx';
    tx.innerHTML = '<div class="t">' + p.titulo + '</div><div class="d">' + p.detalle + '</div>';
    const b = document.createElement('button');
    b.className = 'btn';
    b.textContent = 'Confirmar';
    b.addEventListener('click', () => {
      app.confirmados[i] = true;
      fila.classList.add('hecho');
      num.innerHTML = '✓';
      b.disabled = true;
      b.textContent = 'Confirmado';
      revisarPreparacion();
    });
    const a = document.createElement('button');
    a.className = 'btn ayuda';
    a.setAttribute('aria-label', 'Cómo se hace: ' + p.titulo);
    a.textContent = '?';
    a.addEventListener('click', () => abrirAyuda(e, i));
    fila.appendChild(num); fila.appendChild(tx); fila.appendChild(b); fila.appendChild(a);
    cont.appendChild(fila);
  });

  const luego = document.createElement('div');
  luego.className = 'cuerpo';
  luego.style.marginTop = '14px';
  luego.innerHTML = '<span style="color:#79828f">después, el equipo:</span> ' +
    e.pasos.filter(p => p.quien === 'equipo').map(p => p.titulo.toLowerCase()).join(' → ');
  cont.appendChild(luego);

  revisarPreparacion();
}

function revisarPreparacion() {
  const e = app.ensayo;
  const faltan = e.pasos.filter((p, i) => p.bloqueante && !app.confirmados[i]);
  $('prepIniciar').disabled = faltan.length > 0;
  $('prepAviso').textContent = faltan.length
    ? 'falta confirmar: ' + faltan.map(p => p.titulo.toLowerCase()).join(', ')
    : e.pide.join('  ·  ');
}

/* ---------- Paneles de datos, uno por ensayo ----------------------------- */
const nada = { t: '—', c: 'apagado' };
/* Coma decimal: el instrumento se usa aquí, y un punto en un número medido se
 * lee mal cuando al lado hay un separador de miles. */
const dec = (v, d) => v.toFixed(d).replace('.', ',');
const num = (v, d, u, c) => (v == null || !isFinite(v))
  ? nada : { t: dec(v, d) + (u || ''), c: c || '' };

const PANELES = {
  A: [
    ['θ izquierda',   (s, m) => num(m && m.valido ? m.thetaIzq : null, 2, '°', 'vivo')],
    ['θ derecha',     (s, m) => num(m && m.valido ? m.thetaDer : null, 2, '°', 'vivo')],
    ['Asimetría',     (s, m) => num(m && m.valido ? m.asimetria : null, 2, '°')],
    ['Ancho de base', (s, m) => num(m && m.valido ? m.baseMm : null, 3, ' mm')],
    ['Volumen',       s => num(s.volumenUl, 2, ' µL')],
    ['Alto en píxeles', (s, m) => num(m ? m.altoPx : null, 0, ' px')],
    ['Medido − real', (s, m) => m && m.valido
                        ? num(0.5 * (m.thetaIzq + m.thetaDer) - s.thetaIzq, 2, '°',
                              Math.abs(0.5 * (m.thetaIzq + m.thetaDer) - s.thetaIzq) > 0.5 ? 'alerta' : '')
                        : nada],
    ['Residuo',       (s, m) => num(m && m.valido ? m.rms : null, 3, ' px')]
  ],
  B: [
    ['θ izquierda',       (s, m) => num(m && m.valido ? m.thetaIzq : null, 2, '°', 'vivo')],
    ['θ derecha',         (s, m) => num(m && m.valido ? m.thetaDer : null, 2, '°', 'vivo')],
    ['Asimetría',         (s, m) => num(m && m.valido ? m.asimetria : null, 2, '°')],
    ['Inclinación · IMU', s => num(s.inclinacionDeg, 3, '°', 'vivo')],
    ['Ancho de base',     (s, m) => num(m && m.valido ? m.baseMm : null, 3, ' mm')],
    ['Micropasos',        s => ({ t: String(Math.round(s.inclinacionDeg / 0.0375)), c: '' })],
    ['Medido − real',     (s, m) => m && m.valido
                            ? { t: dec(m.thetaIzq - s.thetaIzq, 2) + ' / ' +
                                   dec(m.thetaDer - s.thetaDer, 2) + '°',
                                c: Math.max(Math.abs(m.thetaIzq - s.thetaIzq),
                                            Math.abs(m.thetaDer - s.thetaDer)) > 0.5 ? 'alerta' : '' }
                            : nada],
    ['Residuo',           (s, m) => num(m && m.valido ? m.rms : null, 3, ' px')]
  ],
  C: [
    ['Diámetro de',     (s, m) => num(m && m.valido ? m.de : null, 3, ' mm', 'vivo')],
    ['Diámetro ds',     (s, m) => num(m && m.valido ? m.ds : null, 3, ' mm', 'vivo')],
    ['Factor S = ds/de', (s, m) => num(m && m.valido ? m.S : null, 4, '')],
    ['γ medida',        (s, m) => num(m && m.valido && m.gamma ? m.gamma * 1000 : null, 2, ' mN/m', 'vivo')],
    ['Volumen',         s => num(s.volumenUl, 2, ' µL')],
    ['Alto / ancho',    (s, m) => m && m.altoPx && m.dePx
                          ? { t: dec(m.altoPx / m.dePx, 2),
                              c: m.altoPx / m.dePx < 1 ? 'alerta' : '' } : nada],
    ['Error de γ',      (s, m) => m && m.valido && m.gamma
                          ? num(m.gamma * 1000 - GAMMA * 1000, 2, ' mN/m',
                                Math.abs(m.gamma - GAMMA) * 1000 > 1 ? 'alerta' : '')
                          : nada],
    ['Valor tabulado',  () => ({ t: '72,80 mN/m', c: '' })]
  ]
};

function montarRejilla(clave) {
  const cont = $('curRejilla');
  cont.innerHTML = '';
  for (const [etq] of PANELES[clave]) {
    const d = document.createElement('div');
    d.className = 'dato';
    /* text-transform no sabe de notación: convertía la γ en Γ, que es otra
     * cosa. Las letras griegas se marcan para que se queden como están. */
    d.innerHTML = '<div class="e">' + etq.replace(/[γθαµ]/g,
      m => '<span style="text-transform:none">' + m + '</span>') +
      '</div><div class="v apagado">—</div>';
    cont.appendChild(d);
  }
}

function pintarRejilla(clave, st, med) {
  const celdas = $('curRejilla').children;
  PANELES[clave].forEach(([, fn], i) => {
    let r;
    try { r = fn(st, med) || nada; } catch (e) { r = nada; }
    const v = celdas[i].querySelector('.v');
    v.textContent = r.t;
    v.className = 'v ' + (r.c || '');
  });
}

/* ---------- El ensayo corriendo ------------------------------------------ */
function arrancar() {
  const e = app.ensayo;
  app.t = 0; app.muestras = []; app.corriendo = true; app.pausado = false;
  app.gammaPrevio = 0;
  $('curTitulo').textContent = 'Ensayo ' + e.clave + ' · ' + e.nombre;
  $('curFase').textContent = '';
  $('curAviso').textContent = ''; $('curAviso').className = 'aviso';
  $('curPausa').textContent = 'Pausar';
  $('visorVacio').style.display = 'none';
  montarRejilla(e.clave);
  ver('vCurso');
  clearTimeout(app.reloj);
  tic();
}

function tic() {
  if (!app.corriendo || app.pausado) return;
  const e = app.ensayo, opt = OPTICAS[app.optica];
  const t0 = performance.now();
  const st = e.estado(app.t);

  const lienzo = $('lienzo').getContext('2d', { willReadFrequently: true });
  const r = render(lienzo, st.escena, opt);

  let med;
  if (e.clave === 'C') {
    med = medirPendiente(r.im, opt.umPx, app.gammaPrevio);
    if (med.valido && med.gamma > 0) app.gammaPrevio = med.gamma;
  } else {
    med = medir(r.im, opt.umPx);
  }

  dibujarEncima(med, opt, e.clave);
  pintarRejilla(e.clave, st, med);
  app.msCuadro = Math.round(performance.now() - t0);

  /* La muestra guarda lo medido y lo verdadero. Comparar las dos cosas es lo
   * único que no se puede hacer con el equipo real, y por eso vale la pena
   * mientras se está desarrollando. */
  if (e.clave === 'C') {
    app.muestras.push({ fase: st.fase, S: med.valido ? med.S : 0,
                        de: med.valido ? med.de : 0,
                        gamma: med.valido ? med.gamma : 0 });
  } else if (med.valido) {
    app.muestras.push({ fase: st.fase, theta: 0.5 * (med.thetaIzq + med.thetaDer),
                        thetaIzq: med.thetaIzq, thetaDer: med.thetaDer,
                        alpha: st.inclinacionDeg, vIzq: st.thetaIzq, vDer: st.thetaDer });
  }

  $('curFase').textContent = FASES[st.fase] || st.fase;
  let aviso = '', clase = 'aviso';
  if (st.evento === 'cede') { aviso = 'la base cedió: desde aquí es retroceso'; clase = 'aviso alerta'; }
  else if (st.evento === 'desliza') { aviso = 'la gota deslizó · motor detenido'; clase = 'aviso alerta'; }
  else if (med && !med.valido) { aviso = med.motivo; clase = 'aviso alarma'; }
  else { aviso = opt.nombre + ' · ' + app.msCuadro + ' ms por cuadro' +
                 (med.modo ? ' · barrido ' + med.modo : ''); }
  $('curAviso').textContent = aviso;
  $('curAviso').className = clase;

  app.t += app.paso;
  if (app.t > e.duracion) { terminar(); return; }
  app.reloj = setTimeout(tic, 10);
}

const FASES = {
  avance: 'avanzando', anclada: 'base anclada, θ bajando', retroceso: 'retrocediendo',
  inclinando: 'inclinando', desliza: 'deslizó', colgando: 'formando la gota'
};

function dibujarEncima(med, opt, clave) {
  const cv = $('encima');
  if (cv.width !== 992) { cv.width = 992; cv.height = 782; }
  const c = cv.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, 992, 782);
  if (!med) return;
  const kx = 992 / opt.w, ky = 782 / opt.h;

  if (clave === 'C') {
    if (!med.valido) return;
    /* de y ds, con la línea del ápice: las tres cosas que el método mide */
    c.strokeStyle = '#e3b341'; c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(med.izqEq * kx, med.yEq * ky);
    c.lineTo((med.izqEq + med.dePx) * kx, med.yEq * ky);
    c.stroke();
    c.strokeStyle = '#7cc5ff';
    c.beginPath();
    c.moveTo(med.izqS * kx, med.yS * ky);
    c.lineTo((med.izqS + med.dsPx) * kx, med.yS * ky);
    c.stroke();
    c.strokeStyle = '#79828f'; c.lineWidth = 1.6;
    c.setLineDash([6, 5]);
    c.beginPath();
    c.moveTo(0, med.yApice * ky); c.lineTo(992, med.yApice * ky);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = '#e3b341'; c.font = '600 20px system-ui,sans-serif';
    c.fillText('de', (med.izqEq + med.dePx) * kx + 8, med.yEq * ky + 7);
    c.fillStyle = '#7cc5ff';
    c.fillText('ds', (med.izqS + med.dsPx) * kx + 8, med.yS * ky + 7);
    return;
  }

  /* línea base detectada */
  c.strokeStyle = '#e3b341'; c.lineWidth = 2;
  c.setLineDash([7, 6]);
  c.beginPath();
  c.moveTo(0, med.yBase * ky); c.lineTo(992, med.yBase * ky);
  c.stroke();
  c.setLineDash([]);

  /* contorno detectado */
  if (med.pts && med.pts.length) {
    c.fillStyle = '#7cc5ff';
    const n = med.pts.length / 2, sal = Math.max(1, Math.floor(n / 420));
    for (let i = 0; i < n; i += sal)
      c.fillRect(med.pts[2 * i] * kx - 1, med.pts[2 * i + 1] * ky - 1, 2.4, 2.4);
  }

  /* tangentes en los puntos de contacto */
  if (med.valido) {
    c.strokeStyle = '#f0776c'; c.lineWidth = 3;
    const L = 150;
    for (const [xc, th, s] of [[med.xIzq, med.thetaIzq, +1], [med.xDer, med.thetaDer, -1]]) {
      const a = th * Math.PI / 180;
      c.beginPath();
      c.moveTo(xc * kx, med.yBase * ky);
      c.lineTo(xc * kx + s * L * Math.cos(a), med.yBase * ky - L * Math.sin(a));
      c.stroke();
    }
  }
}

function terminar() {
  app.corriendo = false;
  clearTimeout(app.reloj);
  const e = app.ensayo;
  const res = e.resumen(app.muestras);
  $('resTitulo').textContent = 'Ensayo ' + e.clave + ' · ' + e.nombre;
  $('resFecha').textContent = OPTICAS[app.optica].nombre + ' · ' +
    app.muestras.length + ' cuadros';
  const t = $('resTabla');
  t.innerHTML = '';
  if (!res) {
    const d = document.createElement('div');
    d.className = 'n';
    d.style.gridColumn = '1 / -1';
    d.textContent = 'No se pudo cerrar el ensayo: ' +
      (app.muestras.length ? 'los cuadros medidos no cubren las dos fases.'
                           : 'ningún cuadro dio una medida defendible con esta cámara.');
    t.appendChild(d);
  } else {
    for (const [etq, valor, real] of res) {
      const a = document.createElement('div'); a.className = 'c'; a.textContent = etq;
      const b = document.createElement('div'); b.className = 'm'; b.textContent = valor;
      const cc = document.createElement('div'); cc.className = 'r';
      cc.textContent = real ? 'real ' + real : '';
      t.appendChild(a); t.appendChild(b); t.appendChild(cc);
    }
  }
  $('resNota').textContent = res ? 'la columna de la derecha es el valor con el que se simuló' : '';
  ver('vResultado');
}

/* ---------- Capa de ayuda ------------------------------------------------ */
let ayEnsayo = null, ayIndice = 0, ayGeneral = false;

function abrirAyuda(e, i) {
  ayEnsayo = e; ayIndice = i; ayGeneral = false;
  pintarAyuda();
  $('capaAyuda').classList.add('on');
}
function abrirAyudaGeneral() {
  ayGeneral = true;
  $('ayTitulo').textContent = 'Cómo se lee esta pantalla';
  $('ayDetalle').textContent = 'Lo que tiene contenedor relleno se toca. Lo que no lo tiene es un dato.';
  $('ayDibujo').innerHTML = ilustracion('general');
  $('ayCuenta').textContent = '';
  $('ayAnterior').disabled = true; $('aySiguiente').disabled = true;
  $('capaAyuda').classList.add('on');
}
function pintarAyuda() {
  const p = ayEnsayo.pasos[ayIndice];
  $('ayTitulo').textContent = p.titulo;
  $('ayDetalle').textContent = p.detalle;
  $('ayDibujo').innerHTML = ilustracion(p.grafico);
  $('ayCuenta').textContent = 'paso ' + (ayIndice + 1) + ' de ' + ayEnsayo.pasos.length +
    '  ·  ' + (p.quien === 'operador' ? 'lo hace usted' : 'lo hace el equipo');
  $('ayAnterior').disabled = ayIndice === 0;
  $('aySiguiente').disabled = ayIndice === ayEnsayo.pasos.length - 1;
}
function moverAyuda(d) {
  if (ayGeneral) return;
  ayIndice = Math.max(0, Math.min(ayEnsayo.pasos.length - 1, ayIndice + d));
  pintarAyuda();
}

/* ---------- Tabla de precisión de la página ------------------------------ */
const CASOS = [[10, 12], [5, 20], [10, 30], [10, 45], [5, 60], [5, 70],
               [5, 90], [5, 100], [5, 110], [3, 115]];

function medirPrecision() {
  const t = $('tablaPrecision');
  t.innerHTML = '<tr><th>θ real</th><th>Volumen</th><th>Alto</th>' +
                '<th>Medido</th><th>Error</th><th>Residuo</th></tr>';
  const cv = document.createElement('canvas');
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  const opt = OPTICAS[app.optica];
  let i = 0, peor = 0, n = 0;
  const paso = () => {
    if (i >= CASOS.length) {
      $('notaPrecision').innerHTML = n
        ? 'Con la <b>' + opt.nombre + '</b>, ' + n + ' de ' + CASOS.length +
          ' casos miden, y el peor error es <b>' + dec(peor, 2) + '°</b>. ' +
          'Lo que manda no es la cámara sino cuántos píxeles de alto tiene la gota: ' +
          'por debajo de 45 px la medición se rechaza en vez de dar un número que no se sostiene.'
        : 'Ningún caso midió con esta cámara.';
      return;
    }
    const [v, th] = CASOS[i++];
    const r = render(ctx, { tipo: 'sesil', volumenUl: v, thetaIzq: th, thetaDer: th,
      baseRel: 0.78, agujaR: 0.359, agujaDentro: false, agujaVisible: false,
      sustrato: true, desplazamientoMm: 0 }, opt);
    const m = medir(r.im, opt.umPx);
    const fila = document.createElement('tr');
    if (m.valido) {
      const err = m.thetaMedio - th;
      peor = Math.max(peor, Math.abs(err)); n++;
      fila.innerHTML = '<td class="n">' + th + '°</td><td class="n">' + v + ' µL</td>' +
        '<td class="n">' + m.altoPx.toFixed(0) + ' px</td>' +
        '<td class="n">' + dec(m.thetaMedio, 2) + '°</td>' +
        '<td class="n ' + (Math.abs(err) <= 0.5 ? 'bien' : 'mal') + '">' +
        (err >= 0 ? '+' : '') + dec(err, 2) + '°</td>' +
        '<td class="n">' + dec(m.rms, 3) + ' px</td>';
    } else {
      fila.innerHTML = '<td class="n">' + th + '°</td><td class="n">' + v + ' µL</td>' +
        '<td class="n">' + (m.altoPx ? m.altoPx.toFixed(0) + ' px' : '—') + '</td>' +
        '<td colspan="3" style="color:var(--alerta)">rechazado · ' + m.motivo + '</td>';
    }
    t.appendChild(fila);
    setTimeout(paso, 5);
  };
  $('notaPrecision').textContent = 'midiendo…';
  setTimeout(paso, 20);
}

function notaOptica() {
  const o = OPTICAS[app.optica];
  $('notaOptica').innerHTML = app.optica === 'hq'
    ? 'La <b>HQ</b> da 203 píxeles por milímetro, así que la gota ocupa el triple de ' +
      'píxeles de alto. Cada cuadro cuesta más de dibujar y de medir, así que la ' +
      'animación va más lenta: eso es cosa de la tablet, no del instrumento.'
    : 'El <b>microscopio USB</b> da 64 píxeles por milímetro. Va rápido, y se ve ' +
      'en qué casos la gota queda demasiado chica y la medición se rechaza. Es la ' +
      'razón de ser de la cámara buena.';
}

/* ---------- Arranque ----------------------------------------------------- */
function iniciar() {
  const sel = $('disp');
  for (const p of PERFILES) {
    const o = document.createElement('option');
    o.value = p.id; o.textContent = p.n; sel.appendChild(o);
  }

  let guardado = null;
  try { guardado = localStorage.getItem('gonio_mmpx'); } catch (e) {}
  disposit = detectar();
  if (guardado && parseFloat(guardado) > 0) {
    mmpx = parseFloat(guardado);
    try {
      const id = localStorage.getItem('gonio_disp');
      disposit = PERFILES.find(p => p.id === id) || disposit;
    } catch (e) {}
  } else if (disposit) {
    mmpx = mmpxDe(disposit);
  } else {
    mmpx = estimaNavegador();
  }
  sel.value = disposit ? disposit.id : 'gen';
  pintarAuto();
  if (!disposit) $('manual').open = true;

  sel.addEventListener('change', () => {
    disposit = PERFILES.find(p => p.id === sel.value) || null;
    if (disposit && disposit.ppi) mmpx = mmpxDe(disposit);
    guardar(); pintarAuto(); aplicarEscala();
  });
  $('cal').addEventListener('input', () => {
    mmpx = parseFloat($('cal').value);
    disposit = PERFILES[PERFILES.length - 1];
    guardar(); aplicarEscala();
  });
  addEventListener('resize', aplicarEscala);

  for (const [id, k] of [['opUsb', 'usb'], ['opHq', 'hq']]) {
    $(id).addEventListener('click', () => {
      app.optica = k;
      $('opUsb').setAttribute('aria-pressed', String(k === 'usb'));
      $('opHq').setAttribute('aria-pressed', String(k === 'hq'));
      notaOptica(); montarInicio(); medirPrecision();
      if (app.corriendo) { app.pausado = false; arrancar(); }
    });
  }
  for (const [id, v] of [['vel1', 1], ['vel3', 3]]) {
    $(id).addEventListener('click', () => {
      app.paso = v;
      $('vel1').setAttribute('aria-pressed', String(v === 1));
      $('vel3').setAttribute('aria-pressed', String(v === 3));
    });
  }

  $('prepVolver').addEventListener('click', () => ver('vInicio'));
  $('prepIniciar').addEventListener('click', arrancar);
  $('curPausa').addEventListener('click', () => {
    app.pausado = !app.pausado;
    $('curPausa').textContent = app.pausado ? 'Seguir' : 'Pausar';
    if (!app.pausado) tic();
  });
  $('curAbortar').addEventListener('click', () => {
    app.corriendo = false; clearTimeout(app.reloj); ver('vInicio');
  });
  $('curAyuda').addEventListener('click', () => abrirAyuda(app.ensayo, 0));
  $('resInicio').addEventListener('click', () => ver('vInicio'));
  $('resRepetir').addEventListener('click', arrancar);
  $('ayCerrar').addEventListener('click', () => $('capaAyuda').classList.remove('on'));
  $('ayAnterior').addEventListener('click', () => moverAyuda(-1));
  $('aySiguiente').addEventListener('click', () => moverAyuda(1));
  for (const b of document.querySelectorAll('[data-ayuda="general"]'))
    b.addEventListener('click', abrirAyudaGeneral);

  aplicarEscala();
  notaOptica();
  montarInicio();
  medirPrecision();
}

if (document.readyState === 'loading') addEventListener('DOMContentLoaded', iniciar);
else iniciar();
