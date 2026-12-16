/* La interfaz del instrumento.
 *
 * La pantalla se dibuja en 1024 × 600 píxeles de diseño y se escala al tamaño
 * FÍSICO del panel: 154,21 × 85,92 mm. El escalado es distinto en horizontal
 * y en vertical a propósito, porque el paso de píxel es 0,1506 × 0,1432 mm y
 * los píxeles son un 5,2 % más anchos que altos. Esa es justo la clase de
 * detalle que se pierde si uno juzga la interfaz en el monitor del PC y luego
 * se encuentra con el equipo armado.
 */

const AW = 154.21, AH = 85.92, DW = 1024, DH = 600;
const CW = 85.60, CH = 53.98;          /* tarjeta ISO 7810 ID-1 */

/* Tablets frecuentes, con su resolución nativa y su densidad. Sirven para
 * dos cosas: reconocer el dispositivo por el tamaño de pantalla que declara
 * el navegador, y ofrecerlo en la lista si no se reconoce solo.
 *
 * La detección automática es una comodidad, no una garantía: el navegador
 * informa de píxeles lógicos y el zoom los altera, así que el deslizador y
 * la tarjeta bancaria siguen siendo la referencia buena. */
const PERFILES = [
  { id: 'tabs11',  n: 'Galaxy Tab S11 (11″)',          w: 2560, h: 1600, ppi: 274 },
  { id: 'tabs11u', n: 'Galaxy Tab S11 Ultra (14,6″)',  w: 2960, h: 1848, ppi: 239 },
  { id: 'tabs10p', n: 'Galaxy Tab S10+ (12,4″)',       w: 2800, h: 1752, ppi: 266 },
  { id: 'tabs9',   n: 'Galaxy Tab S9 (11″)',           w: 2560, h: 1600, ppi: 274 },
  { id: 'taba9p',  n: 'Galaxy Tab A9+ (11″)',          w: 1920, h: 1200, ppi: 206 },
  { id: 'lenp12',  n: 'Lenovo Tab P12 (12,7″)',        w: 2944, h: 1840, ppi: 275 },
  { id: 'lenp11',  n: 'Lenovo Tab P11 2.ª gen (11,5″)', w: 2000, h: 1200, ppi: 206 },
  { id: 'lenm11',  n: 'Lenovo Tab M11 (11″)',          w: 1920, h: 1200, ppi: 206 },
  { id: 'ipad10',  n: 'iPad 10.ª gen (10,9″)',         w: 2360, h: 1640, ppi: 264 },
  { id: 'ipada11', n: 'iPad Air 11″',                  w: 2360, h: 1640, ppi: 264 },
  { id: 'ipada13', n: 'iPad Air 13″',                  w: 2732, h: 2048, ppi: 264 },
  { id: 'ipadp11', n: 'iPad Pro 11″',                  w: 2420, h: 1668, ppi: 264 },
  { id: 'ipadp13', n: 'iPad Pro 13″',                  w: 2752, h: 2064, ppi: 264 },
  { id: 'ipadmini', n: 'iPad mini (8,3″)',             w: 2266, h: 1488, ppi: 326 },
  { id: 'xiaopad6', n: 'Xiaomi Pad 6 (11″)',           w: 2880, h: 1800, ppi: 309 },
  { id: 'gen',     n: 'Otro — ajustar con la tarjeta', w: 0,    h: 0,    ppi: 0 }
];

let mmpx = 3.7795, disposit = null;
const $ = id => document.getElementById(id);
const dec = (v, d) => v.toFixed(d).replace('.', ',');

/* ------------------------------------------------------------ calibración */
function detectar() {
  const dpr = window.devicePixelRatio || 1;
  const a = Math.round(Math.max(screen.width, screen.height) * dpr);
  const b = Math.round(Math.min(screen.width, screen.height) * dpr);
  for (const p of PERFILES)
    if (p.ppi && Math.abs(a - p.w) <= 24 && Math.abs(b - p.h) <= 24) return p;
  return null;
}
const mmpxDe = p => (p.ppi / 25.4) / (window.devicePixelRatio || 1);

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

function aplicarEscala() {
  const libre = $('marco').parentElement.clientWidth - 26;
  const f = Math.min(1, libre / (AW * mmpx));
  const sx = (AW * mmpx * f) / DW, sy = (AH * mmpx * f) / DH;
  $('pantalla').style.transform = `scale(${sx},${sy})`;
  $('envoltura').style.width = Math.round(DW * sx) + 'px';
  $('envoltura').style.height = Math.round(DH * sy) + 'px';
  $('cal').value = mmpx;
  $('tarjetaCal').style.width = (CW * mmpx) + 'px';
  $('tarjetaCal').style.height = (CH * mmpx) + 'px';
  $('estadoCal').textContent = '1 mm = ' + dec(mmpx, 3) + ' px CSS' +
    (f < 1 ? '  ·  reducido al ' + Math.round(f * 100) + ' % porque no cabe a lo ancho'
           : '  ·  a tamaño real');
  regla();
}

function regla() {
  let h = '';
  const n = Math.floor(Math.min(100, ($('marco').parentElement.clientWidth - 16) / mmpx));
  for (let i = 0; i <= n; i++) {
    const L = (i * mmpx).toFixed(2);
    if (i % 10 === 0) h += `<i class="cm" style="left:${L}px"></i><b style="left:${L}px">${i / 10}</b>`;
    else if (i % 5 === 0) h += `<i style="left:${L}px;height:10px"></i>`;
    else h += `<i style="left:${L}px"></i>`;
  }
  $('regla').innerHTML = h;
}

function pintarAuto() {
  const a = $('auto');
  if (disposit && disposit.ppi) {
    a.innerHTML = `<div class="aviso-ok"><span class="marca ok" style="width:24px;height:24px;` +
      `font-size:12px"><span class="palomita"></span></span><span>Escala fijada para ` +
      `<b>${disposit.n}</b>, ${disposit.ppi} ppi.</span></div>`;
  } else {
    a.innerHTML = '<div class="aviso-pendiente"><span>Pantalla no reconocida: la escala ' +
      'es aproximada. Elige el dispositivo en la lista, o ajústala con una tarjeta.</span></div>';
  }
}
function guardar() {
  try {
    localStorage.setItem('gonio_mmpx', String(mmpx));
    localStorage.setItem('gonio_disp', disposit ? disposit.id : 'gen');
  } catch (e) {}
}

/* =================================================== pulsación de botones
 * Se hunde al tocar y la acción ocurre AL SOLTAR dentro. Si el dedo se
 * desliza fuera antes de soltar, se cancela. Con un dedo sobre una pantalla
 * de siete pulgadas uno aterriza torcido y se corrige; disparar al tocar
 * convertiría cada corrección en un toque no querido, y el botón de detener
 * está justo debajo del visor que estás mirando.
 *
 * En el instrumento esto sale gratis: QPushButton ya emite `clicked` al
 * soltar dentro, muestra `:pressed` mientras está apretado y cancela si
 * arrastras afuera. Aquí hay que escribirlo porque el navegador no lo hace. */
const SOSTENER_MS = 1200;
let activo = null, fuera = false, reloj = null;

/* Lo pulsable no es solo `.btn`: las filas de una lista también lo son, y
 * antes el despachador solo miraba `.btn`, así que tocar un ensayo guardado
 * no hacía nada. */
const PULSABLE = '.btn,[data-accion]';

const dentro = (el, x, y) => {
  const r = el.getBoundingClientRect();
  return x >= r.left - 8 && x <= r.right + 8 && y >= r.top - 8 && y <= r.bottom + 8;
};

function montarPulsacion() {
  addEventListener('pointerdown', e => {
    const b = e.target.closest(PULSABLE);
    if (!b || b.disabled) return;
    activo = b; fuera = false; b.classList.add('hundido');
    try { b.setPointerCapture(e.pointerId); } catch (_) {}
    if (b.classList.contains('sostener')) {
      const t0 = performance.now();
      reloj = setInterval(() => {
        const p = Math.min(1, (performance.now() - t0) / SOSTENER_MS);
        b.style.setProperty('--carga', p);
        if (p >= 1) {
          clearInterval(reloj); reloj = null;
          b.classList.remove('hundido'); b.style.setProperty('--carga', 0);
          activo = null; hacer(b);
        }
      }, 16);
    }
  });
  addEventListener('pointermove', e => {
    if (!activo) return;
    const d = dentro(activo, e.clientX, e.clientY);
    fuera = !d;
    activo.classList.toggle('hundido', d);
  });
  const soltar = (e, cancel) => {
    if (!activo) return;
    const b = activo; activo = null;
    b.classList.remove('hundido');
    if (reloj) {
      clearInterval(reloj); reloj = null; b.style.setProperty('--carga', 0);
      avisar('Soltaste antes de tiempo: no se detuvo. Hay que mantenerlo ' +
             dec(SOSTENER_MS / 1000, 1) + ' s.', 'alerta');
      return;
    }
    if (cancel || fuera || !dentro(b, e.clientX, e.clientY)) return;
    hacer(b);
  };
  addEventListener('pointerup', e => soltar(e, false));
  addEventListener('pointercancel', e => soltar(e, true));
  addEventListener('click', e => {           /* teclado físico, si lo hubiera */
    const b = e.target.closest(PULSABLE);
    if (b && e.detail === 0 && !b.disabled) hacer(b);
  });
}

function hacer(b) {
  const f = ACCIONES[b.dataset.accion];
  if (f) f(b);
}

/* ============================================================ el estado */
const app = {
  ensayo: null, optica: 'usb', paso: 1, t: 0,
  /* Temperatura ambiente del BMP280. null mientras no haya sensor: es
   * distinto de 20,0, que sería inventársela. */
  tempC: null,
  corriendo: false, pausado: false, muestras: [], confirmados: [],
  gammaPrevio: 0, msCuadro: 0, tic: null, ayIdx: 0, ayClaves: [],
  off: null, roi: null
};

/* La ventana que se muestra del sensor.
 *
 * El campo de la cámara mide 10 mm de ancho y la gota de vidrio mide 0,85 mm
 * de alto: a cuadro completo la gota ocupa el 8 % de la altura y no se ve
 * nada útil, solo una barra negra de aguja. Un instrumento de verdad encuadra
 * la región de interés, así que aquí también — y se dice el aumento en la
 * leyenda, porque una vista ampliada sin avisar engaña sobre el tamaño real.
 *
 * La ventana se mueve suavizada entre cuadros: saltar de encuadre en cada
 * captura marea y hace creer que la gota se está moviendo cuando la que se
 * mueve es la cámara. */
/* El visor tiene la forma de lo que mira.
 *
 * Una gota de agua sobre vidrio a 35° mide 5,6 mm de base y 0,85 de alto:
 * seis veces y media más ancha que alta. En una ventana 4:3 ocupa el 13 % de
 * la altura por mucho que se recorte, y lo que se ve es aire arriba y un
 * bloque negro de sustrato abajo. No es un defecto del recorte, es que la
 * caja tiene la proporción equivocada. Así que la caja cambia: apaisada para
 * los ensayos de gota sésil, vertical para la gota colgante. */
const VISOR = {
  sesil:     { an: 500, al: 300 },
  pendiente: { an: 330, al: 420 }
};

function montarVisor(clave) {
  const v = VISOR[clave === 'C' ? 'pendiente' : 'sesil'];
  const el = $('visor');
  el.style.width = v.an + 'px';
  el.style.height = v.al + 'px';
  for (const c of el.querySelectorAll('canvas')) {
    c.style.width = v.an + 'px';
    c.style.height = v.al + 'px';
  }
  $('curso').style.gridTemplateColumns = v.an + 'px 1fr';
  /* la relación de aspecto FÍSICA, que no es la de los píxeles de diseño
   * porque los del panel no son cuadrados */
  app.ar = (v.an / v.al) * (0.1506 / 0.1432);
  app.lienzoAn = v.an * 2; app.lienzoAl = v.al * 2;
}

/* La ventana del sensor que se muestra, en píxeles de imagen. Se toma del
 * tamaño de la gota y se suaviza entre cuadros: saltar de encuadre en cada
 * captura hace creer que la gota se mueve cuando la que se mueve es la
 * cámara. */
function ventana(m, opt, clave) {
  const AR = app.ar;
  let cx, cy, an;
  if (clave === 'C' && m && m.valido) {
    an = Math.max(m.dePx * 1.3, m.altoPx * 1.22 * AR, 100);
    cx = m.xCentro;
    cy = m.yApice - m.altoPx * 0.5;
  } else if (m && m.valido) {
    const base = m.xDer - m.xIzq;
    an = Math.max(base * 1.22, m.altoPx * 1.4 * AR, 120);
    cx = 0.5 * (m.xIzq + m.xDer);
    /* la línea base al 76 % de la altura: deja ver la aguja arriba y apenas
     * una franja de sustrato abajo */
    cy = m.yBase - (0.76 - 0.5) * (an / AR);
  } else {
    cx = opt.w / 2; an = opt.w; cy = opt.h / 2;
  }
  let al = an / AR;
  if (an > opt.w) { an = opt.w; al = an / AR; }
  if (al > opt.h) { al = opt.h; an = al * AR; }
  const v = {
    x: Math.max(0, Math.min(opt.w - an, cx - an / 2)),
    y: Math.max(0, Math.min(opt.h - al, cy - al / 2)),
    an, al
  };
  const p = app.roi;
  if (p && p.opt === opt.id && p.clave === clave) {
    const f = 0.3;
    v.x = p.x + (v.x - p.x) * f; v.y = p.y + (v.y - p.y) * f;
    v.an = p.an + (v.an - p.an) * f; v.al = p.al + (v.al - p.al) * f;
  }
  v.opt = opt.id; v.clave = clave;
  app.roi = v;
  return v;
}

function ver(id) {
  for (const v of document.querySelectorAll('#pantalla .vista')) v.classList.toggle('on', v.id === id);
}
/* El equipo real pone en la barra la cámara Y su escala calibrada, porque la
 * escala es lo que hace interpretable todo lo demás y conviene tenerla a la
 * vista mientras se mide. */
const optTexto = () => {
  const o = OPTICAS[app.optica];
  return o.nombre + ' · ' + dec(o.umPx, 2) + ' µm/px';
};

function barra(titulo, sub, estado) {
  $('logo').classList.remove('on');
  $('barArchivos').style.display = 'none';
  $('barTitulo').firstChild.textContent = titulo;
  $('barSub').textContent = sub || '';
  $('barEstado').innerHTML = estado || '';
}
const insignia = (clase, texto, marca) =>
  `<span class="insignia ${clase}"><span class="marca ${marca || ''}">` +
  (marca === 'ok' ? '<span class="palomita"></span>' :
   marca === 'no' ? '<span class="equis"></span>' : '') + `</span>${texto}</span>`;

/* Lo que el equipo sabe de su entorno. La temperatura importa: la tensión
 * superficial del agua cae ~0,15 mN/m por grado, así que comparar contra un
 * valor de tabla sin saber a qué temperatura se midió es comparar mal. */
function estadoAmbiente() {
  return app.tempC != null ? dec(app.tempC, 1) + ' °C' : 'Temperatura: sin sensor';
}

/* Una burbuja que aparece en una esquina y se va sola. Para lo que hay que
 * enterarse pero no interrumpe: una memoria que se enchufa o se saca. Nunca
 * cambia de pantalla, porque hacerlo a mitad de un ensayo sería meterse en
 * medio de una medición. */
let burbujaT = null;
function burbuja(texto, clase) {
  const b = $('burbuja');
  if (!b) return;
  b.innerHTML = texto;
  b.className = 'on' + (clase ? ' ' + clase : '');
  clearTimeout(burbujaT);
  burbujaT = setTimeout(() => { b.className = ''; }, 3200);
}

function avisar(t, clase) {
  const a = $('curAviso');
  if (!a) return;
  a.textContent = t;
  a.className = clase || '';
}

/* ============================================================== INICIO */
function montarInicio() {
  const c = $('tarjetas');
  c.innerHTML = '';
  for (const k of ['A', 'B', 'C']) {
    const e = ENSAYOS[k];
    const d = document.createElement('div');
    d.className = 'tj';
    d.innerHTML = `<div class="k">ENSAYO ${k}</div><h3>${e.nombre}</h3>` +
      `<div class="q">${e.pregunta}</div><div class="dib">${TARJETAS[k]()}</div>` +
      `<div class="r">${e.resultado}</div>` +
      `<button class="btn" data-accion="elegir" data-k="${k}">Comenzar ensayo ${k}</button>`;
    c.appendChild(d);
  }
  /* Sin insignia de estado aquí: «Listo» no informaba de nada, no había
   * ningún otro valor que pudiera tomar. */
  /* El líquido NO va aquí: no siempre es agua, y ponerlo fijo sería una
   * afirmación falsa en cuanto alguien mida otra cosa. Se declara al
   * guardar, que es donde se sabe.
   *
   * La temperatura la da el BMP280 del GY-91, así que es un valor vivo. Aquí
   * se muestra el que haya leído el sensor; mientras no haya sensor, lo que
   * dice es de dónde viene. */
  barra('Goniómetro de ángulo de contacto', estadoAmbiente() + ' · ' + optTexto(), '');
  $('logo').classList.add('on');
  $('barArchivos').style.display = '';
  ver('vInicio');
}

/* ========================================================= PREPARACIÓN */
function montarPrep(k) {
  const e = app.ensayo = ENSAYOS[k];
  app.confirmados = e.pasos.map(() => true);
  const c = $('pasos');
  c.innerHTML = '';
  let n = 0;
  /* Solo los pasos del operador. Los del equipo estaban aquí y eran cinco
   * filas que decían «el equipo»: no son una lista de verificación, son lo
   * que va a pasar después. Ocupaban media pantalla y empujaban el botón de
   * comenzar fuera del panel. */
  e.pasos.forEach((p, i) => {
    if (p.quien !== 'operador') return;
    app.confirmados[i] = false;
    n++;
    const f = document.createElement('div');
    f.className = 'item';
    f.dataset.i = i;
    f.innerHTML = `<span class="marca espera"></span><div class="tx"><b>${p.titulo}</b>` +
      `<span>${p.detalle}</span></div><div class="lado">` +
      `<button class="btn secundario compacto" data-accion="confirmar" data-i="${i}">Confirmar</button>` +
      `</div>`;
    c.appendChild(f);
  });
  /* «operador-en-curso» es un paso tuyo que ocurre A MITAD del ensayo, no
   * antes: subir la jeringa en el ensayo B, con la gota ya depositada. No
   * puede ir en la lista de verificación —todavía no toca— pero tampoco
   * puede desaparecer, porque el equipo se detiene a esperarlo. */
  /* Solo la primera letra, no toLowerCase() entero: eso convertía «10 µL»
   * en «10 µl» y «ES_SYR_UP» en minúsculas. Son unidades y nombres de
   * señal, no prosa. */
  const minuscula = t => t.charAt(0).toLowerCase() + t.slice(1);
  $('luego').innerHTML = '<b>Después:</b> ' +
    e.pasos.filter(p => p.quien !== 'operador').map(p =>
      p.quien === 'operador-en-curso'
        ? `<i class="tuyo">${minuscula(p.titulo)} (tú)</i>`
        : minuscula(p.titulo)).join(' · ');
  $('vistazo').innerHTML = `<div class="dib">${TARJETAS[e.clave]()}</div>` +
    `<div class="tx"><div class="rotulo">Lo que sale de aquí</div>` +
    `<b>${griego(e.resultado)}</b><span>${e.duracion} capturas · ` +
    `${optTexto()}</span></div>`;
  app.ayClaves = e.pasos.map(p => p.grafico);
  revisarPrep();
  ver('vPrep');
}

function confirmar(i) {
  app.confirmados[i] = true;
  const f = document.querySelector(`#pasos .item[data-i="${i}"]`);
  if (!f) return;
  f.classList.add('ok');
  f.querySelector('.marca').className = 'marca ok pop';
  f.querySelector('.marca').innerHTML = '<span class="palomita"></span>';
  f.querySelector('.lado').innerHTML = '<span class="lis">Listo</span>';
  revisarPrep();
}

function revisarPrep() {
  const e = app.ensayo;
  const op = e.pasos.map((p, i) => [p, i]).filter(([p]) => p.quien === 'operador');
  const hechos = op.filter(([, i]) => app.confirmados[i]).length;
  const todo = hechos === op.length;
  $('prepIniciar').disabled = !todo;
  $('prepCuenta').innerHTML = `<b>${hechos}</b> de ${op.length} listas`;
  barra('Ensayo ' + e.clave + ' · ' + e.nombre, 'preparación',
    todo ? insignia('ok', 'Listo para comenzar', 'ok')
         : insignia('pendiente', 'Falta ' + (op.length - hechos), 'espera'));
}

/* =============================================================== CURSO */

/* El valor de tabla de la tensión superficial del agua destilada a 20 °C.
 * Va aparte de la GAMMA del motor a propósito: aquélla es un parámetro de la
 * física y ésta es un dato de literatura contra el que el equipo se verifica.
 * Coinciden porque el ensayo C se corre con agua, pero no son lo mismo. */
const GAMMA_TABLA = 0.0728;

const PANELES = {
  A: {
    /* El ensayo A mide el MISMO ángulo en los dos lados, y cuál es depende
     * de la fase: mientras la gota crece la línea de contacto avanza, y al
     * encogerse retrocede. Así que el rótulo lo dice y lleva su variable,
     * en vez de un «θ izquierda» que no se encuentra en ninguna literatura. */
    principal: (s, m) => {
      const r = s.fase === 'retroceso'
        ? ['Retroceso izq. (θ<sub>R</sub>)', 'Retroceso der. (θ<sub>R</sub>)']
        : ['Avance izq. (θ<sub>A</sub>)', 'Avance der. (θ<sub>A</sub>)'];
      return [
        [r[0], m && m.valido ? dec(m.thetaIzq, 2) + '°' : '—', 'izq'],
        [r[1], m && m.valido ? dec(m.thetaDer, 2) + '°' : '—', 'der']];
    },
    segundos: [
      ['Asimetría', (s, m) => m && m.valido ? dec(m.asimetria, 2) + '°' : null],
      ['Ancho de base', (s, m) => m && m.valido ? dec(m.baseMm, 3) + ' mm' : null],
      ['Volumen', s => dec(s.volumenUl, 2) + ' µL'],
      ['Alto de la gota', (s, m) => m && m.altoPx ? m.altoPx.toFixed(0) + ' px' : null],
      ['Residuo', (s, m) => m && m.valido ? dec(m.rms, 3) + ' px' : null],
      /* θ medio es lo que se cita en la literatura: la media de los dos
       * lados. Los dos lados por separado están arriba, y su diferencia es
       * la asimetría, que es la comprobación de que la gota está centrada. */
      ['θ medio', (s, m) => m && m.valido ? dec(m.thetaMedio, 2) + '°' : null]],
    leyenda: 'sesil'
  },
  B: {
    /* Un solo titular: α ES el resultado del ensayo B. Dos cifras grandes al
     * lado no caben —«23,8 · 41,0°» son doce glifos— y partirlas en dos
     * líneas rompe la tarjeta. */
    principal: s => [['Inclinación de la platina (α)', dec(s.inclinacionDeg, 3) + '°']],
    /* Seis datos y no ocho: con ocho, la última fila se salía por debajo y
     * se comía el aviso. Y con sus nombres de la literatura: al inclinar, el
     * lado de aguas abajo AVANZA y el de aguas arriba RETROCEDE. En el
     * ensayo A, que es simétrico, sí son izquierda y derecha, porque ahí los
     * dos miden lo mismo y su diferencia es la comprobación. */
    segundos: [
      ['Avance (θ<sub>A</sub>)', (s, m) => m && m.valido ? dec(m.thetaIzq, 2) + '°' : null, 'izq'],
      ['Retroceso (θ<sub>R</sub>)', (s, m) => m && m.valido ? dec(m.thetaDer, 2) + '°' : null, 'der'],
      /* Aquí NO va asimetría: al inclinar, θ_A siempre es el mayor, así que
       * |θ_A − θ_R| es exactamente la histéresis que ya está más abajo, y la
       * pantalla mostraba el mismo número dos veces. El volumen sí dice algo
       * que no está en ningún otro sitio: que la dosis depositada fue la que
       * se pidió. */
      ['Volumen', s => dec(s.volumenUl, 2) + ' µL'],
      ['Micropasos', s => String(Math.round(s.inclinacionDeg / 0.0375))],
      ['Residuo', (s, m) => m && m.valido ? dec(m.rms, 3) + ' px' : null],
      /* La histéresis es el resultado físico del ensayo B y no estaba a la
       * vista en ninguna parte de esta pantalla. θ_A − θ_R, en vivo. */
      ['Histéresis', (s, m) => m && m.valido
        ? dec(m.thetaIzq - m.thetaDer, 2) + '°' : null]],
    leyenda: 'sesil'
  },
  C: {
    principal: (s, m) => [
      ['Tensión superficial (γ)', m && m.valido && m.gamma ? dec(m.gamma * 1000, 2) + ' mN/m' : '—'],
      ['Factor de forma (S)', m && m.valido ? dec(m.S, 4) : '—']],
    segundos: [
      ['Diámetro d<sub>e</sub>', (s, m) => m && m.valido ? dec(m.de, 3) + ' mm' : null, 'izq'],
      ['Diámetro d<sub>s</sub>', (s, m) => m && m.valido ? dec(m.ds, 3) + ' mm' : null, 'der'],
      ['Volumen', s => dec(s.volumenUl, 2) + ' µL'],
      ['Alto ÷ ancho', (s, m) => m && m.altoPx && m.dePx
        ? [dec(m.altoPx / m.dePx, 2), m.altoPx / m.dePx < 1] : null],
      /* Estas dos no son del simulador: el ensayo C se corre con un líquido
       * conocido, y comparar contra su valor de tabla es justamente la
       * verificación. Agua destilada a 20 °C → 72,80 mN/m. */
      ['Valor tabulado', () => '72,80 mN/m'],
      ['Desviación', (s, m) => m && m.valido && m.gamma
        ? [dec(m.gamma * 1000 - GAMMA_TABLA * 1000, 2) + ' mN/m',
           Math.abs(m.gamma - GAMMA_TABLA) * 1000 > 1] : null]],
    leyenda: 'pendiente'
  }
};

/* El color dentro del visor significa GEOMETRÍA, no estado. Si el contorno
 * fuera ámbar se leería como «atención» y las tangentes rojas como «falla»,
 * porque ésos son los colores de estado del resto de la interfaz. Dos tonos
 * que no se usan para nada más, tres formas de trazo, y la leyenda debajo. */
const LEYENDAS = {
  sesil: [['var(--geo-medido)', 'solid', 'contorno medido'],
          ['var(--geo-izq)', 'solid', 'izquierda'],
          ['var(--geo-der)', 'solid', 'derecha'],
          ['var(--geo-ref)', 'dashed', 'línea base']],
  pendiente: [['var(--geo-izq)', 'solid', 'd<sub>e</sub>'],
              ['var(--geo-der)', 'solid', 'd<sub>s</sub>'],
              ['var(--tinta-tenue)', 'dashed', 'ápice']]
};

function montarCurso() {
  const e = app.ensayo, P = PANELES[e.clave];
  montarVisor(e.clave);
  app.roi = null;
  const pr = P.principal({ volumenUl: 0, inclinacionDeg: 0 }, null);
  /* El lado tiñe la tarjeta con el mismo tono que su línea en el visor:
   * azul la izquierda, verde azulado la derecha. Es lo único que dice de un
   * vistazo cuál número corresponde a cuál línea. */
  $('principal').innerHTML = pr.map(([r, , lado]) =>
    `<div class="tarjeta${lado ? ' lado-' + lado : ''}">` +
    `<div class="rotulo">${griego(r)}</div>` +
    `<div class="cifra${pr.length > 1 ? ' doble' : ''}">—</div></div>`).join('');
  $('secundarios').innerHTML = P.segundos.map(([r, , lado]) =>
    `<div${lado ? ' class="lado-' + lado + '"' : ''}>` +
    `<div class="rotulo">${griego(r)}</div>` +
    `<div class="v apagado">—</div></div>`).join('');
  $('leyenda').innerHTML = LEYENDAS[P.leyenda].map(([c, e2, t]) =>
    `<span><i style="border-top-color:${c};border-top-style:${e2}"></i>${t}</span>`).join('');
  $('avance').style.width = '0%';
}

/* text-transform no sabe de notación y convertía la γ en Γ, que es otra
 * cosa. Las griegas se marcan para que se queden como están. */
const griego = t => t.replace(/[γθαµΔ]/g, m => `<span class="lit">${m}</span>`);

function arrancar() {
  const e = app.ensayo;
  app.t = 0; app.muestras = []; app.corriendo = true; app.pausado = false; app.gammaPrevio = 0;
  montarCurso();
  $('curPausa').textContent = 'Pausar';
  avisar('');
  barra('Ensayo ' + e.clave + ' · ' + e.nombre, optTexto(),
    insignia('curso', 'En curso', ''));
  ver('vCurso');
  clearTimeout(app.tic);
  cuadro();
}

function cuadro() {
  if (!app.corriendo || app.pausado) return;
  const e = app.ensayo, opt = OPTICAS[app.optica], t0 = performance.now();
  const st = e.estado(app.t);
  if (!app.off) app.off = document.createElement('canvas');
  const ctx = app.off.getContext('2d', { willReadFrequently: true });
  const r = render(ctx, st.escena, opt);

  let m;
  if (e.clave === 'C') {
    m = medirPendiente(r.im, opt.umPx, app.gammaPrevio);
    if (m.valido && m.gamma > 0) app.gammaPrevio = m.gamma;
    app.muestras.push({ fase: st.fase, S: m.valido ? m.S : 0, de: m.valido ? m.de : 0,
                        ds: m.valido ? m.ds : 0, gamma: m.valido ? m.gamma : 0,
                        altoPx: m.altoPx, dePx: m.dePx, volumenUl: st.volumenUl });
  } else {
    m = medir(r.im, opt.umPx);
    if (m.valido) app.muestras.push({ fase: st.fase, theta: 0.5 * (m.thetaIzq + m.thetaDer),
      thetaIzq: m.thetaIzq, thetaDer: m.thetaDer, alpha: st.inclinacionDeg,
      vIzq: st.thetaIzq, vDer: st.thetaDer, asimetria: m.asimetria,
      baseMm: m.baseMm, altoMm: m.altoMm, rms: m.rms, volumenUl: st.volumenUl });
  }

  const v = ventana(m, opt, e.clave);
  const lz = $('lienzo'), LA = app.lienzoAn, LH = app.lienzoAl;
  if (lz.width !== LA) { lz.width = LA; lz.height = LH; }
  const lc = lz.getContext('2d');
  lc.imageSmoothingEnabled = true;
  lc.imageSmoothingQuality = 'high';
  lc.drawImage(app.off, v.x, v.y, v.an, v.al, 0, 0, LA, LH);
  encima(m, opt, e.clave, v);
  pintarPanel(st, m);
  app.msCuadro = Math.round(performance.now() - t0);

  $('barSub').textContent = (FASES[st.fase] || st.fase) + ' · ' + optTexto();
  const aum = (opt.w / v.an);
  $('curCuenta').innerHTML = `vista ampliada <b>${dec(aum, 1)}×</b> · ` +
    `${dec(v.an * opt.umPx / 1000, 1)} mm de ancho`;
  $('avance').style.width = Math.min(100, 100 * app.t / e.duracion) + '%';
  if (st.evento === 'sale') avisar('Sale líquido. La gota toca el vidrio y empieza a crecer.');
  else if (st.evento === 'aguja_fuera') avisar('Aguja fuera del campo y confirmada. La gota queda sola.');
  else if (st.evento === 'cede') avisar('La base cedió: desde aquí es retroceso.', 'alerta');
  else if (st.evento === 'desliza') avisar('La gota deslizó. Motor detenido.', 'alerta');
  else if (m && !m.valido) avisar(m.motivo, 'alarma');
  else avisar(app.msCuadro + ' ms por medición' +
              (m.modo ? ' · barrido ' + m.modo : ''), '');

  app.t += app.paso;
  if (app.t > e.duracion) { terminar(true); return; }
  app.tic = setTimeout(cuadro, 10);
}

const FASES = {
  dosificando: 'dosificando', retirando: 'retirando la aguja',
  avance: 'avanzando', anclada: 'base anclada, θ bajando', retroceso: 'retrocediendo',
  inclinando: 'inclinando', desliza: 'deslizó', colgando: 'formando la gota'
};

function pintarPanel(st, m) {
  const P = PANELES[app.ensayo.clave];
  const pr = P.principal(st, m), cel = $('principal').children;
  pr.forEach(([r, v], i) => {
    if (!cel[i]) return;
    cel[i].querySelector('.cifra').textContent = v;
    const rot = cel[i].querySelector('.rotulo'), nuevo = griego(r);
    if (rot.innerHTML !== nuevo) rot.innerHTML = nuevo;
  });
  const sec = $('secundarios').children;
  P.segundos.forEach(([, f], i) => {
    let r;
    try { r = f(st, m); } catch (e) { r = null; }
    const el = sec[i].querySelector('.v');
    if (r == null) { el.textContent = '—'; el.className = 'v apagado'; return; }
    const [t, alerta] = Array.isArray(r) ? r : [r, false];
    el.textContent = t;
    el.className = 'v' + (alerta ? ' alerta' : '');
  });
}

/* Los trazos del visor llevan halo oscuro porque caen sobre un campo blanco
 * brillante y sobre el sustrato oscuro, a veces dentro de la misma línea. */
function encima(m, opt, clave, v) {
  const cv = $('encima'), LA = app.lienzoAn, LH = app.lienzoAl;
  if (cv.width !== LA) { cv.width = LA; cv.height = LH; }
  const c = cv.getContext('2d');
  c.clearRect(0, 0, LA, LH);
  if (!m) return;
  const kx = LA / v.an, ky = LH / v.al;
  const X = x => (x - v.x) * kx, Y = y => (y - v.y) * ky;
  const css = getComputedStyle(document.documentElement);
  const MED = css.getPropertyValue('--geo-medido').trim() || '#FF4FA3';
  const REF = css.getPropertyValue('--geo-ref').trim() || '#FFB01F';
  const IZQ = css.getPropertyValue('--geo-izq').trim() || '#6E8BFF';
  const DER = css.getPropertyValue('--geo-der').trim() || '#2FD9C3';
  const HALO = css.getPropertyValue('--geo-halo').trim() || '#0A1418';

  const traza = (f, color, ancho, guion) => {
    c.setLineDash(guion || []);
    c.lineCap = 'round';
    c.strokeStyle = HALO; c.lineWidth = ancho + 3; c.beginPath(); f(); c.stroke();
    c.strokeStyle = color; c.lineWidth = ancho; c.beginPath(); f(); c.stroke();
    c.setLineDash([]);
  };

  if (clave === 'C') {
    if (!m.valido) return;
    traza(() => { c.moveTo(X(m.izqEq), Y(m.yEq)); c.lineTo(X(m.izqEq + m.dePx), Y(m.yEq)); },
      IZQ, 3);
    traza(() => { c.moveTo(X(m.izqS), Y(m.yS)); c.lineTo(X(m.izqS + m.dsPx), Y(m.yS)); },
      DER, 3);
    traza(() => { c.moveTo(0, Y(m.yApice)); c.lineTo(LA, Y(m.yApice)); },
      '#8FA6AD', 1.6, [7, 6]);
    return;
  }

  traza(() => { c.moveTo(0, Y(m.yBase)); c.lineTo(LA, Y(m.yBase)); }, REF, 2.2, [8, 6]);

  if (m.pts && m.pts.length) {
    const n = m.pts.length / 2, salto = Math.max(1, Math.floor(n / 380));
    c.fillStyle = HALO;
    for (let i = 0; i < n; i += salto)
      c.fillRect(X(m.pts[2 * i]) - 2, Y(m.pts[2 * i + 1]) - 2, 4.6, 4.6);
    c.fillStyle = MED;
    for (let i = 0; i < n; i += salto)
      c.fillRect(X(m.pts[2 * i]) - 1, Y(m.pts[2 * i + 1]) - 1, 2.8, 2.8);
  }
  if (m.valido) {
    const L = LA * 0.16, RA = LA * 0.075;
    for (const [xc, th, s, col] of [[m.xIzq, m.thetaIzq, 1, IZQ],
                                    [m.xDer, m.thetaDer, -1, DER]]) {
      const a = th * Math.PI / 180, px = X(xc), py = Y(m.yBase);
      /* El arco entre la línea base y la tangente. Es lo que convierte dos
       * rectas que se cruzan en un ángulo que se ve: sin él hay que
       * imaginarlo. Va por dentro, con el mismo tono que su tangente.
       *
       * El lienzo tiene la Y hacia abajo, así que un ángulo que sube es
       * negativo en coordenadas de canvas, y el lado derecho se recorre al
       * revés: de ahí el signo y el booleano de sentido. */
      traza(() => {
        if (s > 0) c.arc(px, py, RA, -a, 0);
        else c.arc(px, py, RA, Math.PI, Math.PI + a);
      }, col, 2.2);
      traza(() => {
        c.moveTo(px, py);
        c.lineTo(px + s * L * Math.cos(a), py - L * Math.sin(a));
      }, col, 3.4);
    }
  }
}

/* =========================================================== RESULTADO */

/* La curva del ensayo. Tres números no dicen lo que dice la forma: el ensayo
 * A es una meseta, una bajada y otra meseta, y ahí se ve de un vistazo si la
 * base se ancló de verdad o si el ángulo venía derivando desde antes. */
/* Un subíndice DENTRO de un <text> de SVG.
 *
 * No se puede usar <sub> aquí, aunque el SVG se inserte con innerHTML y
 * parezca HTML. <sub> está en la lista de etiquetas que obligan al parser a
 * salir del contenido extranjero: al encontrarla CIERRA el <svg> y todo lo
 * que sigue —el resto de la leyenda y el título del eje— se reinterpreta
 * como HTML suelto y aparece debajo del gráfico. Pasaba exactamente eso.
 *
 * El dy hay que devolverlo en el mismo tspan que lleva el texto siguiente:
 * en SVG los desplazamientos se acumulan, y un tspan vacío no arrastra nada
 * porque no tiene caracteres. Por eso la cola va como segundo argumento. */
const subSvg = (t, cola) =>
  `<tspan dy="3" font-size="9">${t}</tspan><tspan dy="-3">${cola}</tspan>`;

function curva(ms, clave) {
  const series = [];
  if (clave === 'C') {
    series.push({ c: 'var(--acento-hondo)', p: ms.map((m, i) => [i, m.gamma * 1000]) });
  } else if (clave === 'B') {
    series.push({ c: 'var(--info)', n: 'avance (θ' + subSvg('A', ')'),
                  p: ms.map(m => [m.alpha, m.thetaIzq]) });
    series.push({ c: 'var(--acento-hondo)', n: 'retroceso (θ' + subSvg('R', ')'),
                  p: ms.map(m => [m.alpha, m.thetaDer]) });
  } else {
    series.push({ c: 'var(--acento-hondo)', p: ms.map((m, i) => [i, m.theta]) });
  }
  for (const s of series) s.p = s.p.filter(([x, y]) => isFinite(x) && isFinite(y) && y !== 0);
  if (!series.some(s => s.p.length > 2)) return '';

  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const s of series) for (const [x, y] of s.p) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x);
    y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  const m = (y1 - y0) * 0.12 || 1;
  y0 -= m; y1 += m;
  /* pad 56 y no 30: el rótulo va anclado por la derecha a pad−6, y con
   * 30 un valor de cinco caracteres se salía del viewBox y se veía «3,2°»
   * donde decía «23,2°». */
  const W = 860, H = 150, pad = 56;
  const X = x => pad + (x - x0) / (x1 - x0 || 1) * (W - pad - 8);
  const Y = y => H - 22 - (y - y0) / (y1 - y0 || 1) * (H - 34);
  const eje = (v, t) => `<line x1="${pad}" y1="${Y(v).toFixed(1)}" x2="${W - 8}" ` +
    `y2="${Y(v).toFixed(1)}" stroke="var(--linea)" stroke-width="1.5"/>` +
    `<text x="${pad - 6}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end" font-size="11"` +
    ` font-family="var(--cifras)" fill="var(--tinta-tenue)">${t}</text>`;
  const uni = clave === 'C' ? '' : '°';
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" height="100%" aria-hidden="true">` +
    eje(y0 + m, dec(y0 + m, 1) + uni) + eje(y1 - m, dec(y1 - m, 1) + uni) +
    series.map(s => `<polyline fill="none" stroke="${s.c}" stroke-width="2.6"` +
      ` stroke-linejoin="round" stroke-linecap="round" points="` +
      s.p.map(([x, y]) => X(x).toFixed(1) + ',' + Y(y).toFixed(1)).join(' ') + '"/>').join('') +
    series.filter(s => s.n).map((s, i) =>
      `<line x1="${pad + i * 190}" y1="13" x2="${pad + 26 + i * 190}" y2="13"` +
      ` stroke="${s.c}" stroke-width="3" stroke-linecap="round"/>` +
      `<text x="${pad + 33 + i * 190}" y="17" font-size="12" font-family="var(--letra)"` +
      ` fill="var(--tinta-suave)">${s.n}</text>`).join('') +
    `<text x="${W - 8}" y="${H - 4}" text-anchor="end" font-size="12"` +
    ` font-family="var(--letra)" fill="var(--tinta-tenue)">` +
    (clave === 'B' ? 'inclinación de la platina →' : 'captura →') + '</text></svg>';
}
function terminar(completo) {
  app.corriendo = false;
  clearTimeout(app.tic);
  const e = app.ensayo, res = e.resumen(app.muestras);
  const ok = completo && !!res;
  const s = $('sello');
  s.className = 'sello ' + (ok ? 'ok' : 'no');
  s.innerHTML = ok ? '<span class="palomita"></span>' : '<span class="equis"></span>';
  $('finTitulo').textContent = completo
    ? (res ? 'Ensayo completo' : 'Ensayo sin resultado') : 'Ensayo detenido';
  $('finSub').textContent = completo
    ? (res ? app.muestras.length + ' cuadros medidos · agua destilada a 20 °C'
           : 'Ningún cuadro dio una medida defendible a esta escala.')
    : 'Se detuvo a mano. Los datos hasta ese momento quedan aparte.';
  /* La tercera columna del resumen es para valores DE TABLA, y solo el
   * ensayo C tiene uno: la tensión superficial del agua está tabulada. El
   * ángulo de contacto depende del par líquido-sustrato y no lo está, así
   * que en A y en B esa columna va vacía. */
  $('resumen').innerHTML = (res || []).slice(0, 3).map(([r, v, real]) =>
    `<div><b>${v}</b><span>${griego(r)}</span>` +
    (real ? `<em>tabla ${real}</em>` : '') + '</div>').join('');
  $('grafica').innerHTML = curva(app.muestras, e.clave);
  $('finAviso').innerHTML = '';
  $('finGuardar').disabled = !app.muestras.length;
  barra('Ensayo ' + e.clave + ' · ' + e.nombre, app.muestras.length + ' cuadros medidos',
    ok ? insignia('ok', 'Completo', 'ok') : insignia('falla', 'Detenido', 'no'));
  ver('vFin');
}

/* ================================================================ AYUDA */
function abrirAyuda(claves, i) {
  app.ayClaves = claves;
  app.ayIdx = Math.max(0, Math.min(claves.length - 1, i));
  pintarAyuda();
  $('ayuda').classList.add('on');
}
function pintarAyuda() {
  const e = app.ensayo, cl = app.ayClaves[app.ayIdx], il = ilustracion(cl);
  const paso = e ? e.pasos[app.ayIdx] : null;
  /* Los títulos de las páginas que no son un paso de un ensayo. Sin esto,
   * la ayuda del menú principal se anunciaba como «cómo se lee esta
   * pantalla», que es justo lo que ya no explica. */
  const TITULOS = {
    que_es: 'Qué hace este equipo',
    que_es_angulo: 'Qué es un ángulo de contacto',
    mide_a: 'Ensayo A · qué contesta',
    mide_b: 'Ensayo B · qué contesta',
    mide_c: 'Ensayo C · qué contesta'
  };
  $('ayTitulo').textContent =
    paso ? paso.titulo : (TITULOS[cl] || 'Cómo se lee esta pantalla');
  $('ayDib').innerHTML = il.svg;
  $('ayTexto').innerHTML = il.lineas.map(l => `<p>${l}</p>`).join('');
  $('ayCuenta').innerHTML = app.ayClaves.length > 1
    ? `paso ${app.ayIdx + 1} de ${app.ayClaves.length}` +
      (paso ? '  ·  ' + (paso.quien === 'operador' ? 'lo haces tú' : 'lo hace el equipo') : '')
    : '';
  $('ayAnterior').disabled = app.ayIdx === 0;
  $('aySiguiente').disabled = app.ayIdx >= app.ayClaves.length - 1;
}

/* ============================================================ acciones */
const ACCIONES = {
  elegir: b => montarPrep(b.dataset.k),
  confirmar: b => confirmar(+b.dataset.i),
  ayudaPaso: b => abrirAyuda(app.ensayo.pasos.map(p => p.grafico), +b.dataset.i),
  prepVolver: () => { app.ensayo = null; montarInicio(); },
  prepIniciar: () => arrancar(),
  curPausa: b => {
    app.pausado = !app.pausado;
    b.textContent = app.pausado ? 'Seguir' : 'Pausar';
    if (!app.pausado) cuadro();
  },
  curParar: () => terminar(false),
  finRepetir: () => arrancar(),
  finInicio: () => { app.ensayo = null; montarInicio(); },
  ayCerrar: () => $('ayuda').classList.remove('on'),
  ayAnterior: () => { app.ayIdx = Math.max(0, app.ayIdx - 1); pintarAyuda(); },
  aySiguiente: () => { app.ayIdx = Math.min(app.ayClaves.length - 1, app.ayIdx + 1); pintarAyuda(); },
  /* La ayuda de la barra abre en el paso que corresponde a lo que está
   * pasando, no siempre en el primero: antes todos los interrogantes
   * llevaban al mismo sitio y por eso parecía que no servían de nada. */
  barAyuda: () => {
    /* Desde el menú principal, la ayuda explica EL EQUIPO: qué hace, qué es
     * un ángulo de contacto y qué contesta cada ensayo. Explicar la interfaz
     * aquí era redundante —quien está en el menú todavía no tiene nada que
     * tocar— y dejaba sin contestar la pregunta que de verdad se hace quien
     * ve el aparato por primera vez. */
    if (!app.ensayo)
      return abrirAyuda(['que_es', 'que_es_angulo', 'mide_a', 'mide_b', 'mide_c'], 0);
    const cl = app.ensayo.pasos.map(p => p.grafico);
    if (!app.corriendo) {
      const i = app.ensayo.pasos.findIndex((p, j) => p.quien === 'operador' && !app.confirmados[j]);
      return abrirAyuda(cl, i < 0 ? 0 : i);
    }
    const f = app.ensayo.estado(app.t).fase;
    const mapa = { avance: 'avance', anclada: 'anclaje', retroceso: 'retroceso',
      inclinando: 'inclinar', desliza: 'desliza', colgando: 'colgar' };
    const g = mapa[f];
    const i = cl.indexOf(g);
    return abrirAyuda(cl, i < 0 ? 0 : i);
  },
  optica: b => {
    app.optica = b.dataset.op;
    $('opUsb').className = 'btn' + (app.optica === 'usb' ? '' : ' secundario');
    $('opBaja').className = 'btn' + (app.optica === 'usb640' ? '' : ' secundario');
    notaOptica(); medirPrecision();
    if (app.corriendo) arrancar(); else if (!app.ensayo) montarInicio();
  },
  velocidad: b => {
    app.paso = +b.dataset.v;
    $('vel1').className = 'btn' + (app.paso === 1 ? '' : ' secundario');
    $('vel3').className = 'btn' + (app.paso === 3 ? '' : ' secundario');
  },
};

/* =================================================== tabla de precisión */
const CASOS = [[10, 12], [5, 20], [10, 30], [10, 45], [5, 60], [5, 70],
               [5, 90], [5, 100], [5, 110], [3, 115]];

function medirPrecision() {
  const t = $('tablaPrecision');
  t.innerHTML = '<tr><th>θ real</th><th>Volumen</th><th>Alto</th><th>Medido</th>' +
    '<th>Error</th><th>Residuo</th></tr>';
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const opt = OPTICAS[app.optica];
  let i = 0, peor = 0, n = 0;
  const paso = () => {
    if (i >= CASOS.length) {
      $('notaPrecision').innerHTML = n
        ? `A <b>${dec(opt.umPx, 2)} µm/px</b>, ${n} de ${CASOS.length} casos miden, y el ` +
          `peor error es <b>${dec(peor, 2)}°</b>. Lo que manda es cuántos píxeles de ` +
          `alto tiene la gota: por debajo de 45 px la medición se rechaza en vez de dar ` +
          `un número que no se sostiene.`
        : 'Ningún caso midió a esta escala.';
      return;
    }
    const [v, th] = CASOS[i++];
    const r = render(ctx, { tipo: 'sesil', volumenUl: v, thetaIzq: th, thetaDer: th,
      baseRel: 0.78, agujaR: 0.359, agujaDentro: false, agujaVisible: false,
      sustrato: true, desplazamientoMm: 0 }, opt);
    const m = medir(r.im, opt.umPx);
    const f = document.createElement('tr');
    if (m.valido) {
      const err = m.thetaMedio - th;
      peor = Math.max(peor, Math.abs(err)); n++;
      f.innerHTML = `<td class="n">${th}°</td><td class="n">${v} µL</td>` +
        `<td class="n">${m.altoPx.toFixed(0)} px</td><td class="n">${dec(m.thetaMedio, 2)}°</td>` +
        `<td class="n ${Math.abs(err) <= 0.5 ? 'bien' : 'mal'}">${err >= 0 ? '+' : ''}` +
        `${dec(err, 2)}°</td><td class="n">${dec(m.rms, 3)} px</td>`;
    } else {
      f.innerHTML = `<td class="n">${th}°</td><td class="n">${v} µL</td>` +
        `<td class="n">${m.altoPx ? m.altoPx.toFixed(0) + ' px' : '—'}</td>` +
        `<td colspan="3" style="color:var(--pendiente-hondo)">rechazado · ${m.motivo}</td>`;
    }
    t.appendChild(f);
    setTimeout(paso, 5);
  };
  $('notaPrecision').textContent = 'midiendo…';
  setTimeout(paso, 20);
}

function notaOptica() {
  $('notaOptica').innerHTML = app.optica === 'usb'
    ? 'El microscopio a <b>1080p</b>: 1920 px sobre el campo de 10 mm son 192 píxeles ' +
      'por milímetro, o 5,21 µm/px. Es la escala que anuncia el fabricante y la que se ' +
      'asume mientras no esté medida. Cada cuadro cuesta más de dibujar, así que la ' +
      'animación va más lenta: eso es cosa de la tablet, no del instrumento.'
    : 'El <b>caso malo</b>: si el 1080p es interpolado y el sensor entrega 640 px, son ' +
      '64 píxeles por milímetro. Mismo microscopio, un tercio de la escala. Sirve para ' +
      'ver cuánto se pierde si la medición de la escala sale por ahí: los ángulos bajos ' +
      'son los que se caen primero, porque la gota no alcanza los 45 px de alto.';
}

/* ============================================================= arranque */
function iniciar() {
  const sel = $('disp');
  for (const p of PERFILES) {
    const o = document.createElement('option');
    o.value = p.id; o.textContent = p.n; sel.appendChild(o);
  }
  let g = null;
  try { g = localStorage.getItem('gonio_mmpx'); } catch (e) {}
  disposit = detectar();
  if (g && parseFloat(g) > 0) {
    mmpx = parseFloat(g);
    try {
      const id = localStorage.getItem('gonio_disp');
      disposit = PERFILES.find(p => p.id === id) || disposit;
    } catch (e) {}
  } else if (disposit) mmpx = mmpxDe(disposit);
  else mmpx = estimaNavegador();

  sel.value = disposit ? disposit.id : 'gen';
  pintarAuto();
  if (!disposit) $('manual').open = true;

  sel.addEventListener('change', () => {
    disposit = PERFILES.find(p => p.id === sel.value) || null;
    if (disposit && disposit.ppi) mmpx = mmpxDe(disposit);
    guardar(); pintarAuto(); aplicarEscala();
  });
  /* Mover el deslizador deja la escala en manual, así que el selector y el
   * aviso tienen que decirlo. Antes seguían mostrando el dispositivo
   * anterior mientras la escala ya era otra: funcionaba, pero mentía. */
  $('cal').addEventListener('input', () => {
    mmpx = parseFloat($('cal').value);
    disposit = PERFILES[PERFILES.length - 1];
    sel.value = 'gen';
    guardar(); pintarAuto(); aplicarEscala();
  });
  addEventListener('resize', aplicarEscala);

  for (const [id, a, d] of [['opUsb', 'optica', { op: 'usb' }], ['opBaja', 'optica', { op: 'usb640' }],
      ['vel1', 'velocidad', { v: 1 }], ['vel3', 'velocidad', { v: 3 }],
      ['axUsbConectar', 'usbConectar', {}], ['axUsbQuitar', 'usbQuitar', {}],
      ['demoCargar', 'demoCargar', {}], ['demoVaciar', 'demoVaciar', {}],
      ['prepVolver', 'prepVolver', {}], ['prepIniciar', 'prepIniciar', {}],
      ['curPausa', 'curPausa', {}], ['curParar', 'curParar', {}],
      ['finRepetir', 'finRepetir', {}], ['finInicio', 'finInicio', {}],
      ['ayCerrar', 'ayCerrar', {}], ['ayAnterior', 'ayAnterior', {}],
      ['aySiguiente', 'aySiguiente', {}], ['barAyuda', 'barAyuda', {}]]) {
    const el = $(id);
    if (!el) continue;
    el.dataset.accion = a;
    for (const k in d) el.dataset[k] = d[k];
  }
  montarPulsacion();
  aplicarEscala();
  notaOptica();
  $('vel1').className = 'btn';
  /* Solo en la página de demostración: si la memoria está vacía se cargan
   * los ensayos de ejemplo, para que el explorador se pueda juzgar sin tener
   * que medir veinte veces antes. En el equipo esta función no existe. */
  if (typeof ejemplosCargar === 'function' && $('demoCargar')) {
    const fs = fsLeer();
    const n = Object.values(fs.vol)
      .reduce((a, v) => a + todasLasListas(v).reduce((b, l) => b + l.length, 0), 0);
    if (!n) ejemplosCargar();
  }
  montarInicio();
  medirPrecision();
}

if (document.readyState === 'loading') addEventListener('DOMContentLoaded', iniciar);
else iniciar();
