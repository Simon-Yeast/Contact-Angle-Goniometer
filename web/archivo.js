/* Guardar los ensayos: carpetas, nombre, CSV, y el teclado en pantalla.
 *
 * El equipo no tiene teclado físico ni ratón, así que todo esto tiene que
 * poder hacerse con el dedo sobre siete pulgadas. Tres piezas:
 *
 *   1. Un sistema de archivos mínimo —carpetas y ensayos dentro— que aquí
 *      vive en el almacenamiento del navegador y en el equipo será la
 *      microSD. La forma de los datos es la misma en los dos.
 *   2. Un teclado dibujado por nosotros. En Qt existe Qt Virtual Keyboard,
 *      pero su licencia es GPL o comercial, no LGPL, y eso contaminaría todo
 *      el proyecto; un teclado es una rejilla de botones y no vale la pena
 *      pagar esa licencia por ella. Además así usa nuestras teclas, con su
 *      canto y su hundido, en vez de parecer pegado de otro programa.
 *   3. CSV, que es lo que pidió el esquema de datos: una fila por cuadro.
 *      Ocupa poco, se abre en cualquier parte y dentro de diez años se sigue
 *      pudiendo leer, que es más de lo que se puede decir de un formato
 *      binario propio.
 */

const FS_CLAVE = 'gonio_fs';

function fsLeer() {
  try {
    const t = localStorage.getItem(FS_CLAVE);
    if (t) return JSON.parse(t);
  } catch (e) {}
  return { carpetas: { 'Vidrio limpio': [], 'PTFE': [], 'Sin clasificar': [] } };
}
function fsGuardar(fs) {
  try { localStorage.setItem(FS_CLAVE, JSON.stringify(fs)); return true; }
  catch (e) { return false; }
}

/* ---------------------------------------------------------------- el CSV */
const CAB = {
  A: ['captura', 'fase', 'theta_izq_deg', 'theta_der_deg', 'theta_medio_deg',
      'asimetria_deg', 'base_ancho_mm', 'alto_gota_mm', 'volumen_uL',
      'ajuste_rms_px', 'theta_simulado_deg'],
  B: ['captura', 'fase', 'inclinacion_deg', 'micropasos', 'theta_avance_deg',
      'theta_retroceso_deg', 'asimetria_deg', 'base_ancho_mm', 'volumen_uL',
      'ajuste_rms_px', 'theta_avance_simulado_deg', 'theta_retroceso_simulado_deg'],
  C: ['captura', 'fase', 'de_mm', 'ds_mm', 'factor_forma_S', 'gamma_mNm',
      'alto_gota_px', 'de_px', 'volumen_uL']
};

function fila(m, i, clave) {
  const n = (v, d) => (v == null || !isFinite(v) ? '' : v.toFixed(d));
  if (clave === 'C')
    return [i, m.fase, n(m.de, 4), n(m.ds, 4), n(m.S, 5), n(m.gamma * 1000, 3),
            n(m.altoPx, 1), n(m.dePx, 1), n(m.volumenUl, 3)];
  if (clave === 'B')
    return [i, m.fase, n(m.alpha, 4), Math.round(m.alpha / 0.0375),
            n(m.thetaIzq, 3), n(m.thetaDer, 3), n(m.asimetria, 3),
            n(m.baseMm, 4), n(m.volumenUl, 3), n(m.rms, 4),
            n(m.vIzq, 3), n(m.vDer, 3)];
  return [i, m.fase, n(m.thetaIzq, 3), n(m.thetaDer, 3), n(m.theta, 3),
          n(m.asimetria, 3), n(m.baseMm, 4), n(m.altoMm, 4), n(m.volumenUl, 3),
          n(m.rms, 4), n(m.vIzq, 3)];
}

/* El CSV lleva encabezado de metadatos comentado con #. Las calibraciones van
 * DENTRO de cada archivo y no solo en un ajuste aparte: si dentro de dos años
 * alguien recalibra la escala, estos datos siguen siendo interpretables. */
function hacerCsv(ens, muestras, meta) {
  const L = [];
  L.push('# goniometro de angulo de contacto · Universidad EIA');
  L.push('# ensayo=' + ens.clave + ' (' + ens.nombre + ')');
  L.push('# fecha=' + meta.fecha);
  L.push('# camara=' + meta.camara + ' escala_um_px=' + meta.umPx.toFixed(3));
  L.push('# liquido=agua destilada  temperatura_C=20,0');
  L.push('# origen=SIMULACION — las columnas *_simulado son la verdad de');
  L.push('#   referencia con la que se dibujo la imagen. En el equipo armado');
  L.push('#   esas columnas no existen.');
  L.push(CAB[ens.clave].join(','));
  muestras.forEach((m, i) => L.push(fila(m, i, ens.clave).join(',')));
  return L.join('\n') + '\n';
}

/* ------------------------------------------------------ teclado en pantalla */
const FILAS = [
  '1234567890'.split(''),
  'qwertyuiop'.split(''),
  'asdfghjklñ'.split(''),
  'zxcvbnm-_.'.split('')
];

let tecOnAceptar = null, tecValor = '', tecMayus = false, tecLim = 42;

function tecladoMontar() {
  const t = $('teclado');
  if (t.dataset.listo) return;
  let h = '';
  FILAS.forEach((f, i) => {
    h += '<div class="tfila">';
    for (const k of f) h += `<button class="btn secundario tecla" data-accion="tecla" data-k="${k}">${k}</button>`;
    h += '</div>';
  });
  h += '<div class="tfila">' +
    '<button class="btn secundario tecla ancha" data-accion="mayus">Aa</button>' +
    '<button class="btn secundario tecla espacio" data-accion="tecla" data-k=" ">espacio</button>' +
    '<button class="btn secundario tecla ancha" data-accion="borrar" aria-label="Borrar">&#9003;</button>' +
    '</div>';
  t.innerHTML = h;
  t.dataset.listo = '1';
}

function tecladoAbrir(titulo, valor, limite, alAceptar) {
  tecValor = valor || ''; tecOnAceptar = alAceptar; tecMayus = false;
  tecLim = limite || 42;
  tecladoMontar();
  $('tecTitulo').textContent = titulo;
  tecladoPintar();
  $('tecCapa').classList.add('on');
}
function tecladoPintar() {
  $('tecValor').textContent = tecValor || ' ';
  $('tecValor').classList.toggle('vacio', !tecValor);
  $('tecAceptar').disabled = !tecValor.trim();
  for (const b of $('teclado').querySelectorAll('[data-accion="tecla"]')) {
    const k = b.dataset.k;
    if (/[a-zñ]/.test(k)) b.textContent = tecMayus ? k.toUpperCase() : k;
  }
}
function tecladoEscribir(k) {
  if (tecValor.length >= tecLim) return;
  tecValor += (tecMayus && /[a-zñ]/.test(k)) ? k.toUpperCase() : k;
  if (tecMayus) { tecMayus = false; }
  tecladoPintar();
}

/* ------------------------------------------------------- guardar un ensayo */
let gdCarpeta = null, gdNombre = '';

function nombrePorDefecto(ens) {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  return ens.clave + '_' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) +
         '_' + p(d.getHours()) + p(d.getMinutes());
}

function guardarAbrir() {
  const fs = fsLeer();
  gdCarpeta = Object.keys(fs.carpetas)[0] || 'Sin clasificar';
  gdNombre = nombrePorDefecto(app.ensayo);
  guardarPaso(1);
  $('gdCapa').classList.add('on');
}

function guardarPaso(n) {
  const fs = fsLeer();
  $('gdPaso').textContent = 'Paso ' + n + ' de 2 · ' + (n === 1 ? 'dónde se guarda' : 'con qué nombre');
  $('gdUno').classList.toggle('on', n === 1);
  $('gdDos').classList.toggle('on', n === 2);
  if (n === 1) {
    $('gdCarpetas').innerHTML = Object.keys(fs.carpetas).map(c =>
      `<button class="item fila-sel${c === gdCarpeta ? ' sel' : ''}" data-accion="gdElegir" data-c="${c}">` +
      `<span class="marca ${c === gdCarpeta ? 'ok' : 'vacia'}">` +
      (c === gdCarpeta ? '<span class="palomita"></span>' : '') + '</span>' +
      `<div class="tx"><b>${c}</b><span>${fs.carpetas[c].length} ensayo` +
      `${fs.carpetas[c].length === 1 ? '' : 's'}</span></div></button>`).join('');
  } else {
    $('gdDestino').textContent = gdCarpeta;
    $('gdNombre').textContent = gdNombre;
  }
}

function guardarConfirmar() {
  const fs = fsLeer(), ens = app.ensayo;
  const meta = { fecha: new Date().toISOString().slice(0, 16).replace('T', ' '),
                 camara: OPTICAS[app.optica].nombre, umPx: OPTICAS[app.optica].umPx };
  const res = ens.resumen(app.muestras) || [];
  const reg = {
    nombre: gdNombre, ensayo: ens.clave, fecha: meta.fecha,
    cuadros: app.muestras.length, camara: meta.camara,
    resumen: res.slice(0, 3).map(([r, v]) => [r, v]),
    csv: hacerCsv(ens, app.muestras, meta)
  };
  if (!fs.carpetas[gdCarpeta]) fs.carpetas[gdCarpeta] = [];
  fs.carpetas[gdCarpeta] = fs.carpetas[gdCarpeta].filter(x => x.nombre !== gdNombre);
  fs.carpetas[gdCarpeta].unshift(reg);
  const ok = fsGuardar(fs);
  $('gdCapa').classList.remove('on');
  avisarFin(ok
    ? `Guardado en ${gdCarpeta} · ${gdNombre}.csv · ${(reg.csv.length / 1024).toFixed(1)} kB`
    : 'No se pudo guardar: no queda espacio.', ok);
}

function avisarFin(t, ok) {
  const e = $('finAviso');
  e.innerHTML = insignia(ok ? 'ok' : 'falla', t, ok ? 'ok' : 'no');
}

/* ------------------------------------------------- explorador de guardados */
let axCarpeta = null, axSel = null;

function archivosAbrir() {
  const fs = fsLeer();
  axCarpeta = axCarpeta && fs.carpetas[axCarpeta] ? axCarpeta : Object.keys(fs.carpetas)[0];
  axSel = null;
  archivosPintar();
  $('axCapa').classList.add('on');
}

function archivosPintar() {
  const fs = fsLeer();
  $('axCarpetas').innerHTML = Object.keys(fs.carpetas).map(c =>
    `<button class="item fila-sel${c === axCarpeta ? ' sel' : ''}" data-accion="axCarpeta" data-c="${c}">` +
    `<div class="tx"><b>${c}</b><span>${fs.carpetas[c].length}</span></div></button>`).join('');
  const lista = fs.carpetas[axCarpeta] || [];
  $('axLista').innerHTML = lista.length
    ? lista.map((r, i) =>
      `<button class="item fila-sel${i === axSel ? ' sel' : ''}" data-accion="axSel" data-i="${i}">` +
      `<div class="tx"><b>${r.nombre}</b><span>Ensayo ${r.ensayo} · ${r.fecha} · ` +
      `${r.cuadros} cuadros</span></div></button>`).join('')
    : '<div class="vacio-lista">Esta carpeta no tiene ensayos todavía.</div>';
  const r = lista[axSel];
  $('axDetalle').innerHTML = r
    ? r.resumen.map(([et, v]) => `<div><b>${v}</b><span>${et}</span></div>`).join('') +
      `<pre>${r.csv.split('\n').slice(0, 12).join('\n')}\n…</pre>`
    : '<p class="pista">Elige un ensayo para ver su resumen y las primeras filas del CSV.</p>';
  $('axBorrar').disabled = axSel == null;
}

function archivosBorrar() {
  const fs = fsLeer();
  (fs.carpetas[axCarpeta] || []).splice(axSel, 1);
  fsGuardar(fs);
  axSel = null;
  archivosPintar();
}

/* ------------------------------------------------------------- acciones */
Object.assign(ACCIONES, {
  finGuardar: guardarAbrir,
  gdCerrar: () => $('gdCapa').classList.remove('on'),
  gdElegir: b => { gdCarpeta = b.dataset.c; guardarPaso(1); },
  gdNueva: () => tecladoAbrir('Nombre de la carpeta', '', 28, v => {
    const fs = fsLeer();
    if (!fs.carpetas[v]) fs.carpetas[v] = [];
    fsGuardar(fs); gdCarpeta = v; guardarPaso(1);
  }),
  gdSiguiente: () => guardarPaso(2),
  gdAtras: () => guardarPaso(1),
  gdNombre: () => tecladoAbrir('Nombre del ensayo', gdNombre, 42, v => {
    gdNombre = v; guardarPaso(2);
  }),
  gdConfirmar: guardarConfirmar,

  tecla: b => tecladoEscribir(b.dataset.k),
  mayus: () => { tecMayus = !tecMayus; tecladoPintar(); },
  borrar: () => { tecValor = tecValor.slice(0, -1); tecladoPintar(); },
  tecCancelar: () => $('tecCapa').classList.remove('on'),
  tecAceptar: () => {
    const v = tecValor.trim().replace(/[\\/:*?"<>|]/g, '');
    $('tecCapa').classList.remove('on');
    if (v && tecOnAceptar) tecOnAceptar(v);
  },

  barArchivos: archivosAbrir,
  axCerrar: () => $('axCapa').classList.remove('on'),
  axCarpeta: b => { axCarpeta = b.dataset.c; axSel = null; archivosPintar(); },
  axSel: b => { axSel = +b.dataset.i; archivosPintar(); },
  axBorrar: archivosBorrar
});
