/* Guardar y administrar los ensayos: volúmenes, carpetas, etiquetas, CSV y
 * el teclado en pantalla.
 *
 * El equipo no tiene teclado físico ni ratón, así que todo esto tiene que
 * poder hacerse con el dedo sobre siete pulgadas. Cuatro piezas:
 *
 *   1. Un sistema de archivos con DOS niveles: volúmenes y, dentro, carpetas.
 *      El volumen interno es la microSD del Pi; el otro aparece y desaparece
 *      según haya una memoria USB puesta. Aquí los dos viven en el
 *      almacenamiento del navegador, pero la forma de los datos es la misma
 *      que tendrán allá, que es lo que importa para portarlo.
 *   2. Etiquetas. Un grupo de estudiantes que mide el mismo líquido quiere
 *      encontrar lo que midieron los demás, y eso no lo resuelve una carpeta:
 *      un ensayo pertenece a la vez a un líquido, a una superficie y a lo que
 *      cada quien quiera añadir. Por eso las etiquetas van aparte de las
 *      carpetas, y se filtra por varias a la vez.
 *   3. Un teclado dibujado por nosotros. En Qt existe Qt Virtual Keyboard,
 *      pero su licencia es GPL o comercial, no LGPL, y eso contaminaría todo
 *      el proyecto; un teclado es una rejilla de botones y no vale la pena
 *      pagar esa licencia por ella.
 *   4. CSV, una fila por cuadro. Ocupa poco, se abre en cualquier parte y
 *      dentro de diez años se sigue pudiendo leer.
 *
 * DÓNDE VIVEN LAS ETIQUETAS. En el encabezado del propio CSV, no en una base
 * de datos aparte. Es la misma razón por la que ahí van las calibraciones: un
 * archivo copiado a una memoria USB tiene que seguir siendo interpretable en
 * otra máquina. Una base de datos aparte se queda en el equipo y el archivo
 * llega al computador del estudiante sin saber de qué líquido era. En el Pi
 * se mantiene además un índice en SQLite para no releer todos los
 * encabezados al filtrar, pero ese índice es un caché reconstruible, no la
 * fuente: la fuente es el archivo.
 */

const FS_CLAVE = 'gonio_fs';

/* Un volumen es un punto de montaje. En el Pi, `interno` es la microSD y los
 * `usb*` aparecen cuando udisks2 monta algo bajo /media. Hay dos puertos USB
 * expuestos, así que puede haber dos a la vez.
 *
 * `raiz` son los archivos sueltos del volumen y `carpetas` las que cree el
 * usuario. No hay NINGUNA carpeta por defecto, y es deliberado: una carpeta
 * llamada «Vidrio» o «PTFE» es una etiqueta disfrazada, obliga a elegir una
 * sola cuando un ensayo tiene superficie Y líquido, y parte la lista en
 * cajones que luego hay que recorrer a mano. Para eso están las etiquetas.
 * Las carpetas quedan para lo que sí es jerárquico: el grupo, la materia, el
 * semestre. Quien no quiera ninguna, guarda todo en la raíz. */
function fsVacio() {
  return {
    vol: {
      interno: { nombre: 'Memoria interna', tipo: 'interno',
                 raiz: [], carpetas: {} }
    }
  };
}

/* La lista de una ubicación: la raíz del volumen o una de sus carpetas. */
function lista(v, carpeta) {
  if (!carpeta) return (v.raiz = v.raiz || []);
  return (v.carpetas[carpeta] = v.carpetas[carpeta] || []);
}

function fsLeer() {
  try {
    const t = localStorage.getItem(FS_CLAVE);
    if (t) {
      const d = JSON.parse(t);
      if (d && d.vol) {
        for (const v of Object.values(d.vol)) {
          v.raiz = v.raiz || [];
          v.carpetas = v.carpetas || {};
          /* Formato viejo: traía «Sin clasificar» como carpeta obligatoria.
           * Su contenido pasa a la raíz, que es donde debía estar. */
          if (v.carpetas['Sin clasificar']) {
            v.raiz = v.raiz.concat(v.carpetas['Sin clasificar']);
            delete v.carpetas['Sin clasificar'];
          }
        }
        return d;
      }
      /* Formato viejo: un solo mapa de carpetas y sin volúmenes. */
      if (d && d.carpetas) {
        const n = fsVacio();
        n.vol.interno.carpetas = d.carpetas;
        return n;
      }
    }
  } catch (e) {}
  return fsVacio();
}
function fsGuardar(fs) {
  try { localStorage.setItem(FS_CLAVE, JSON.stringify(fs)); return true; }
  catch (e) { return false; }
}

const EJES = [['liquido', 'Líquido'], ['superficie', 'Superficie']];

/* Todas las etiquetas de un registro, aplanadas, para buscar y filtrar. */
function etiquetasDe(r) {
  const e = r.etiquetas || {};
  return EJES.map(([k]) => e[k]).filter(Boolean).concat(e.otras || []);
}

/* ---------------------------------------------------------------- el CSV */
const CAB = {
  A: ['captura', 'fase', 'theta_izq_deg', 'theta_der_deg', 'theta_medio_deg',
      'asimetria_deg', 'base_ancho_mm', 'alto_gota_mm', 'volumen_uL',
      'ajuste_rms_px'],
  B: ['captura', 'fase', 'inclinacion_deg', 'micropasos', 'theta_avance_deg',
      'theta_retroceso_deg', 'asimetria_deg', 'base_ancho_mm', 'volumen_uL',
      'ajuste_rms_px', 'histeresis_deg'],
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
            n(m.thetaIzq - m.thetaDer, 3)];
  return [i, m.fase, n(m.thetaIzq, 3), n(m.thetaDer, 3), n(m.theta, 3),
          n(m.asimetria, 3), n(m.baseMm, 4), n(m.altoMm, 4), n(m.volumenUl, 3),
          n(m.rms, 4)];
}

/* El CSV lleva encabezado de metadatos comentado con #. Las calibraciones y
 * las etiquetas van DENTRO de cada archivo y no solo en un ajuste aparte: si
 * dentro de dos años alguien recalibra la escala, o se lleva el archivo en
 * una memoria, estos datos siguen siendo interpretables. */
function hacerCsv(ens, muestras, meta, etiquetas) {
  const L = [];
  L.push('# goniometro de angulo de contacto · Universidad EIA');
  L.push('# ensayo=' + ens.clave + ' (' + ens.nombre + ')');
  L.push('# fecha=' + meta.fecha);
  L.push('# camara=' + meta.camara + ' escala_um_px=' + meta.umPx.toFixed(3));
  const e = etiquetas || {};
  L.push('# liquido=' + (e.liquido || '') + '  temperatura_C=20,0');
  L.push('# superficie=' + (e.superficie || ''));
  L.push('# etiquetas=' + (e.otras || []).join(';'));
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
  FILAS.forEach(f => {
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
  if (tecMayus) tecMayus = false;
  tecladoPintar();
}

/* ------------------------------------------------------- guardar un ensayo */
/* UNA sola pantalla. Antes eran dos, y la primera pedía la carpeta mostrando
 * una lista de carpetas que se llamaban «PTFE», «Vidrio» y «Sin clasificar»:
 * es decir, pedía dos veces lo mismo, porque en la segunda pantalla ya se
 * pedía la superficie como etiqueta. Quien guardaba tenía que decidir dos
 * veces y las dos respuestas podían contradecirse. */
let gdVol = 'interno', gdCarpeta = null, gdNombre = '', gdEtiq = null;

/* Las superficies y los líquidos que ya se han usado, para ofrecerlos sin
 * teclear. La lista crece sola: lo que alguien escriba una vez queda para
 * todos los demás. Estas dos semillas son las del protocolo de desarrollo. */
const SUGERIDAS = { superficie: ['Vidrio limpio', 'PTFE'], liquido: ['Agua destilada'] };

function vistosEn(fs, eje) {
  const s = new Set(SUGERIDAS[eje] || []);
  for (const v of Object.values(fs.vol))
    for (const l of todasLasListas(v))
      for (const r of l) if (r.etiquetas && r.etiquetas[eje]) s.add(r.etiquetas[eje]);
  return [...s].sort((a, b) => a.localeCompare(b, 'es'));
}

function todasLasListas(v) {
  return [v.raiz || []].concat(Object.values(v.carpetas || {}));
}

function nombrePorDefecto(ens) {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  return ens.clave + '_' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) +
         '_' + p(d.getHours()) + p(d.getMinutes());
}

function guardarAbrir() {
  const fs = fsLeer();
  if (!fs.vol[gdVol]) gdVol = 'interno';
  if (gdCarpeta && !fs.vol[gdVol].carpetas[gdCarpeta]) gdCarpeta = null;
  gdNombre = nombrePorDefecto(app.ensayo);
  /* El ensayo C no toca ninguna superficie: la gota cuelga libre. */
  gdEtiq = { liquido: 'Agua destilada',
             superficie: app.ensayo.clave === 'C' ? '' : 'Vidrio limpio',
             otras: [] };
  guardarPintar();
  $('gdCapa').classList.add('on');
}

function opciones(valores, actual, accion) {
  return valores.map(v =>
    `<button class="chip${v === actual ? ' on' : ''}" data-accion="${accion}"` +
    ` data-v="${v}">${v}</button>`).join('');
}

function guardarPintar() {
  const fs = fsLeer(), v = fs.vol[gdVol];
  const sitios = [['interno', null, fs.vol.interno.nombre]];
  for (const [vid, vv] of Object.entries(fs.vol)) {
    if (vid !== 'interno') sitios.push([vid, null, vv.nombre]);
    for (const c of Object.keys(vv.carpetas))
      sitios.push([vid, c, (vv.tipo === 'usb' ? vv.nombre + ' · ' : '') + c]);
  }
  $('gdSitios').innerHTML = sitios.map(([vid, c, et]) =>
    `<button class="chip${vid === gdVol && c === gdCarpeta ? ' on' : ''}"` +
    ` data-accion="gdSitio" data-v="${vid}" data-c="${c || ''}">${et}</button>`).join('') +
    '<button class="chip mas" data-accion="gdNueva">+ carpeta</button>';
  $('gdNombre').textContent = gdNombre;
  $('gdSup').innerHTML = opciones(vistosEn(fs, 'superficie'), gdEtiq.superficie, 'gdSup') +
    '<button class="chip mas" data-accion="gdSupNueva">+ otra</button>';
  $('gdLiq').innerHTML = opciones(vistosEn(fs, 'liquido'), gdEtiq.liquido, 'gdLiq') +
    '<button class="chip mas" data-accion="gdLiqNueva">+ otro</button>';
  $('gdDonde').textContent = v.nombre + (gdCarpeta ? ' · ' + gdCarpeta : '');
}

function guardarConfirmar() {
  const fs = fsLeer(), ens = app.ensayo;
  const o = OPTICAS[app.optica];
  const meta = { fecha: new Date().toISOString().slice(0, 16).replace('T', ' '),
                 camara: o.nombre, umPx: o.umPx, an: o.w, al: o.h };
  const res = ens.resumen(app.muestras) || [];
  const reg = {
    nombre: gdNombre, ensayo: ens.clave, fecha: meta.fecha,
    cuadros: app.muestras.length, camara: meta.camara,
    umPx: o.umPx, an: o.w, al: o.h,
    etiquetas: JSON.parse(JSON.stringify(gdEtiq)),
    resumen: res.slice(0, 3).map(([r, v]) => [r, v]),
    serie: serieDe(ens.clave, app.muestras),
    csv: hacerCsv(ens, app.muestras, meta, gdEtiq)
  };
  const L = lista(fs.vol[gdVol], gdCarpeta);
  const i = L.findIndex(x => x.nombre === gdNombre);
  if (i >= 0) L.splice(i, 1);
  L.unshift(reg);
  const ok = fsGuardar(fs);
  $('gdCapa').classList.remove('on');
  avisarFin(ok
    ? `Guardado en ${fs.vol[gdVol].nombre}${gdCarpeta ? ' · ' + gdCarpeta : ''} · ` +
      `${gdNombre}.csv · ${(reg.csv.length / 1024).toFixed(1)} kB`
    : 'No se pudo guardar: no queda espacio.', ok);
}

/* La serie para la miniatura. Si el registro no la trae —lo guardó una
 * versión anterior— se reconstruye del CSV, que sí está entero dentro del
 * propio archivo. Es la ventaja de haber metido los datos en el archivo y no
 * en una base aparte: un ensayo viejo no se queda sin vista previa. */
function serieVista(r) {
  if (r.serie && r.serie.length) return r.serie;
  if (!r.csv) return [];
  const col = { A: 'theta_medio_deg', B: 'theta_avance_deg', C: 'gamma_mNm' }[r.ensayo];
  const L = r.csv.split('\n').filter(x => x && x[0] !== '#');
  if (L.length < 3) return [];
  const j = L[0].split(',').indexOf(col);
  if (j < 0) return [];
  const v = [];
  for (let i = 1; i < L.length; i++) {
    const t = parseFloat(L[i].split(',')[j]);
    if (isFinite(t)) v.push(t);
  }
  if (v.length < 2) return [];
  const paso = Math.max(1, Math.floor(v.length / 100)), o = [];
  for (let i = 0; i < v.length; i += paso) o.push(v[i]);
  return o;
}

/* Una serie reducida para la miniatura del explorador. Guardar los cientos
 * de cuadros enteros multiplicaría por veinte el tamaño del registro y la
 * miniatura no los distingue: con cien puntos la forma es la misma. */
function serieDe(clave, ms) {
  const y = clave === 'C' ? m => m.gamma * 1000
          : clave === 'B' ? m => m.thetaIzq
          : m => m.theta;
  const v = ms.map(m => { try { return m.valido ? y(m) : null; } catch (e) { return null; } })
              .filter(x => x != null && isFinite(x));
  if (v.length < 2) return [];
  const paso = Math.max(1, Math.floor(v.length / 100)), o = [];
  for (let i = 0; i < v.length; i += paso) o.push(+v[i].toFixed(3));
  return o;
}

function avisarFin(t, ok) {
  $('finAviso').innerHTML = insignia(ok ? 'ok' : 'falla', t, ok ? 'ok' : 'no');
}

/* ------------------------------------------------- explorador de guardados */
let axVol = 'interno', axCar = null, axSel = null;
let axBusca = '', axFiltros = [], axPortapapeles = null, axOrden = 'fecha';

function archivosAbrir() {
  const fs = fsLeer();
  if (!fs.vol[axVol] || axVol === '*') { axVol = 'interno'; axCar = null; }
  axSel = null;
  archivosPintar();
  $('axCapa').classList.add('on');
}

function axVisibles(fs) {
  let L = [];
  if (axVol === '*') {
    for (const [vid, v] of Object.entries(fs.vol)) {
      for (const r of (v.raiz || [])) L.push({ r, vol: vid, car: null });
      for (const [c, l] of Object.entries(v.carpetas))
        for (const r of l) L.push({ r, vol: vid, car: c });
    }
  } else {
    L = lista(fs.vol[axVol], axCar).map(r => ({ r, vol: axVol, car: axCar }));
  }
  const q = axBusca.trim().toLowerCase();
  if (q) L = L.filter(({ r }) => r.nombre.toLowerCase().includes(q));
  for (const f of axFiltros) L = L.filter(({ r }) => etiquetasDe(r).includes(f));
  if (axOrden === 'nombre') L.sort((a, b) => a.r.nombre.localeCompare(b.r.nombre, 'es'));
  else L.sort((a, b) => (b.r.fecha || '').localeCompare(a.r.fecha || ''));
  return L;
}

function axEtiquetasVivas(fs) {
  const s = new Set();
  for (const v of Object.values(fs.vol))
    for (const l of todasLasListas(v))
      for (const r of l) for (const e of etiquetasDe(r)) s.add(e);
  return [...s].sort((a, b) => a.localeCompare(b, 'es'));
}

const IC = {
  carpeta: '<path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h4l2 2.5h8A1.5 1.5 0 0 1 20.5 10v6.5A1.5 1.5 0 0 1 19 18H5a1.5 1.5 0 0 1-1.5-1.5z"/>',
  disco: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M7 9h6"/>',
  usb: '<path d="M12 20V7"/><path d="M8.5 10.5 12 7l3.5 3.5"/><rect x="9" y="19" width="6" height="2" rx="1"/>',
  buscar: '<circle cx="10.8" cy="10.8" r="6.3"/><path d="M15.4 15.4 20.5 20.5"/>',
  filtro: '<path d="M3.5 7h17"/><path d="M6.5 12h11"/><path d="M10 17h4"/>',
  copiar: '<rect x="9" y="9" width="11.5" height="11.5" rx="2"/><path d="M15 5.5H5.5A1.5 1.5 0 0 0 4 7v9"/>',
  mover: '<path d="M4 12h12"/><path d="M12 7.5 16.5 12 12 16.5"/><path d="M20 5v14"/>',
  pegar: '<rect x="6" y="5" width="12" height="16" rx="2"/><path d="M9.5 5V3.6h5V5"/><path d="M9.5 12h5"/><path d="M9.5 16h5"/>',
  duplicar: '<rect x="4" y="4" width="11" height="14" rx="2"/><path d="M9 21h9a2 2 0 0 0 2-2V9"/>',
  borrar: '<path d="M4.5 6.5h15"/><path d="M9.5 6.5V4.6h5v1.9"/><path d="M6.5 6.5 7.5 20h9l1-13.5"/>',
  nueva: '<path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h4l2 2.5h8A1.5 1.5 0 0 1 20.5 10v6.5A1.5 1.5 0 0 1 19 18H5a1.5 1.5 0 0 1-1.5-1.5z"/><path d="M12 11v5"/><path d="M9.5 13.5h5"/>'
};
const svg = k => `<svg class="glifo" viewBox="0 0 24 24">${IC[k]}</svg>`;

function archivosPintar() {
  const fs = fsLeer();

  /* El árbol, como el de un explorador de siempre: el volumen es una fila
   * pulsable —su raíz— y sus carpetas cuelgan sangradas debajo. */
  let t = `<button class="nodo${axVol === '*' ? ' sel' : ''}" data-accion="axIr" data-v="*" data-c="">` +
    svg('buscar') + `<span>Todos</span></button>`;
  for (const [vid, v] of Object.entries(fs.vol)) {
    const raiz = axVol === vid && !axCar;
    t += `<button class="nodo vol${raiz ? ' sel' : ''}" data-accion="axIr" data-v="${vid}" data-c="">` +
      svg(v.tipo === 'usb' ? 'usb' : 'disco') + `<span>${v.nombre}</span>` +
      (v.tipo === 'usb' ? `<i class="expulsar" data-accion="usbQuitar" data-v="${vid}">⏏</i>` : '') +
      `</button>`;
    for (const c of Object.keys(v.carpetas).sort((a, b) => a.localeCompare(b, 'es')))
      t += `<button class="nodo hijo${axVol === vid && axCar === c ? ' sel' : ''}"` +
        ` data-accion="axIr" data-v="${vid}" data-c="${c}">` +
        svg('carpeta') + `<span>${c}</span></button>`;
  }
  $('axArbol').innerHTML = t;

  $('axBuscaTexto').textContent = axBusca || 'Buscar por nombre';
  $('axBuscaTexto').classList.toggle('vacio', !axBusca);
  const nf = axFiltros.length;
  $('axFiltro').classList.toggle('on', nf > 0 || $('axPanelFiltro').classList.contains('on'));
  $('axFiltroN').textContent = nf ? nf : '';
  $('axChips').innerHTML =
    '<span class="pista">Ordenar</span>' +
    ['fecha', 'nombre'].map(o =>
      `<button class="chip${axOrden === o ? ' on' : ''}" data-accion="axOrden" data-o="${o}">` +
      `por ${o}</button>`).join('') +
    '<span class="pista">Etiquetas</span>' +
    (axEtiquetasVivas(fs).map(e =>
      `<button class="chip${axFiltros.includes(e) ? ' on' : ''}" data-accion="axChip"` +
      ` data-e="${e}">${e}</button>`).join('') || '<span class="pista">ninguna todavía</span>');

  const L = axVisibles(fs);
  if (axSel != null && axSel >= L.length) axSel = null;
  $('axRuta').textContent = L.length + (L.length === 1 ? ' ensayo' : ' ensayos');

  $('axLista').innerHTML = L.length
    ? L.map((x, i) =>
      `<button class="item fila-sel${i === axSel ? ' sel' : ''}${x.r.ajeno ? ' ajeno' : ''}"` +
      ` data-accion="axSel" data-i="${i}">` +
      `<div class="tx"><b>${x.r.nombre}</b><span>${x.r.ajeno
        ? 'ajeno · ' + x.r.peso
        : x.r.ensayo + ' · ' + (x.r.fecha || '').slice(5) + ' · ' + x.r.cuadros + ' cd'}` +
      `${axVol === '*' && x.car ? ' · ' + x.car : ''}</span></div></button>`).join('')
    : `<div class="vacio-lista">${axBusca || axFiltros.length
        ? 'Ningún ensayo coincide.' : 'Aquí no hay nada todavía.'}</div>`;

  axPanel(L[axSel]);
  const hay = axSel != null;
  for (const id of ['axDuplicar', 'axCopiar', 'axMover', 'axBorrar'])
    $(id).disabled = !hay;
  $('axPegar').disabled = !axPortapapeles || axVol === '*';
  $('axNueva').disabled = axVol === '*';
  $('axCapa').classList.toggle('con-sel', hay);
}

/* El panel derecho: una pista pequeña cuando no hay nada elegido, y la ficha
 * entera cuando sí. Lo que se muestra no es solo el resumen: también la
 * cámara y su escala, porque quien se lleve el CSV a su propio programa
 * necesita saber a cuántos micrómetros equivale un píxel. */
function axPanel(x) {
  const d = $('axDetalle');
  if (!x) {
    d.innerHTML = '<p class="pista centrada">Elige un ensayo para ver su ficha.</p>';
    return;
  }
  const r = x.r;
  if (r.ajeno) {
    d.innerHTML = `<h4>${r.nombre}</h4>` +
      `<p class="pista">${r.peso} · ${r.fecha || ''}</p>` +
      '<p class="pista">Este archivo no lo escribió el equipo, así que no se puede ' +
      'abrir aquí. Sí se puede copiar, mover o borrar.</p>';
    return;
  }
  d.innerHTML =
    `<h4>${r.nombre}</h4>` +
    `<p class="pista">Ensayo ${r.ensayo} · ${r.fecha} · ${r.cuadros} cuadros</p>` +
    mini(serieVista(r), r.ensayo) +
    r.resumen.map(([e, v]) => `<div class="dato"><b>${v}</b><span>${griego(e)}</span></div>`).join('') +
    '<div class="etiquetas">' +
    EJES.map(([k, rot]) =>
      `<button class="chip eje" data-accion="axEje" data-k="${k}">` +
      `<i>${rot}</i> ${(r.etiquetas && r.etiquetas[k]) || '—'}</button>`).join('') +
    ((r.etiquetas && r.etiquetas.otras) || []).map(e =>
      `<button class="chip quita" data-accion="axQuita" data-e="${e}">${e} ×</button>`).join('') +
    '<button class="chip mas" data-accion="axMas">+ etiqueta</button>' +
    '</div>' +
    `<div class="tecnico">${r.camara || '—'} · ${r.an || '?'}×${r.al || '?'} px · ` +
    `${r.umPx ? dec(r.umPx, 2) : '?'} µm/px · ${(r.csv.length / 1024).toFixed(1)} kB</div>` +
    '<button class="btn secundario compacto" data-accion="axAbrir">Ver el CSV</button>';
}

/* La miniatura. Sin ejes ni números: a este tamaño no se leen, y lo que
 * aporta es la FORMA — si el ensayo A tiene su meseta, bajada y meseta, o si
 * el ángulo venía derivando desde el principio. */
function mini(v, clave) {
  if (!v || v.length < 2) return '<p class="pista">Sin curva guardada.</p>';
  const W = 230, H = 54, p = 3;
  const mn = Math.min(...v), mx = Math.max(...v), d = (mx - mn) || 1;
  const px = i => p + i * (W - 2 * p) / (v.length - 1);
  const py = y => H - p - (y - mn) * (H - 2 * p) / d;
  const col = clave === 'C' ? 'var(--acento-hondo)' : 'var(--info)';
  return `<svg class="mini" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">` +
    `<polyline fill="none" stroke="${col}" stroke-width="2" stroke-linejoin="round" ` +
    `points="${v.map((y, i) => px(i).toFixed(1) + ',' + py(y).toFixed(1)).join(' ')}"/></svg>`;
}

function axUbicado(fs) {
  const x = axVisibles(fs)[axSel];
  if (!x) return null;
  const l = lista(fs.vol[x.vol], x.car);
  return { x, lista: l, i: l.findIndex(r => r.nombre === x.r.nombre) };
}

function nombreLibre(L, base) {
  if (!L.some(r => r.nombre === base)) return base;
  for (let k = 2; ; k++) {
    const n = base + ' (' + k + ')';
    if (!L.some(r => r.nombre === n)) return n;
  }
}

function axGuardarY(fn) {
  const fs = fsLeer();
  const u = axUbicado(fs);
  if (!u) return;
  fn(fs, u);
  fsGuardar(fs);
  archivosPintar();
}

/* ------------------------------------------------------------- acciones */
Object.assign(ACCIONES, {
  finGuardar: guardarAbrir,
  gdCerrar: () => $('gdCapa').classList.remove('on'),
  gdSitio: b => { gdVol = b.dataset.v; gdCarpeta = b.dataset.c || null; guardarPintar(); },
  gdNueva: () => tecladoAbrir('Nombre de la carpeta', '', 28, v => {
    const fs = fsLeer();
    if (!fs.vol[gdVol].carpetas[v]) fs.vol[gdVol].carpetas[v] = [];
    fsGuardar(fs); gdCarpeta = v; guardarPintar();
  }),
  gdNombre: () => tecladoAbrir('Nombre del ensayo', gdNombre, 42, v => {
    gdNombre = v; guardarPintar();
  }),
  gdSup: b => { gdEtiq.superficie = b.dataset.v; guardarPintar(); },
  gdLiq: b => { gdEtiq.liquido = b.dataset.v; guardarPintar(); },
  gdSupNueva: () => tecladoAbrir('Superficie', '', 28, v => {
    gdEtiq.superficie = v; guardarPintar();
  }),
  gdLiqNueva: () => tecladoAbrir('Líquido', '', 28, v => {
    gdEtiq.liquido = v; guardarPintar();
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
  axIr: b => { axVol = b.dataset.v; axCar = b.dataset.c || null; axSel = null; archivosPintar(); },
  /* Volver a tocar el archivo elegido lo deselecciona y encoge la ficha. Es
   * lo que hace cualquier explorador, y aquí hace falta más: sin ratón no
   * existe el «clic en el vacío» para soltar la selección. */
  axSel: b => { const i = +b.dataset.i; axSel = (axSel === i ? null : i); archivosPintar(); },
  axBuscar: () => tecladoAbrir('Buscar por nombre', axBusca, 28, v => {
    axBusca = v; axSel = null; archivosPintar();
  }),
  axFiltro: () => {
    const p = $('axPanelFiltro');
    p.classList.toggle('on');
    if (!p.classList.contains('on') && !axFiltros.length) { axBusca = axBusca; }
    archivosPintar();
  },
  axLimpiar: () => { axBusca = ''; axFiltros = []; axSel = null; archivosPintar(); },
  axOrden: b => { axOrden = b.dataset.o; axSel = null; archivosPintar(); },
  axChip: b => {
    const e = b.dataset.e, i = axFiltros.indexOf(e);
    if (i < 0) axFiltros.push(e); else axFiltros.splice(i, 1);
    axSel = null; archivosPintar();
  },
  axNueva: () => tecladoAbrir('Nombre de la carpeta', '', 28, v => {
    const fs = fsLeer();
    if (!fs.vol[axVol].carpetas[v]) fs.vol[axVol].carpetas[v] = [];
    fsGuardar(fs); axCar = v; axSel = null; archivosPintar();
  }),

  axEje: b => {
    const k = b.dataset.k, rot = (EJES.find(e => e[0] === k) || [, k])[1];
    const fs = fsLeer(), u = axUbicado(fs);
    if (!u) return;
    tecladoAbrir(rot, (u.x.r.etiquetas || {})[k] || '', 28, v => axGuardarY((f, uu) => {
      const r = uu.lista[uu.i];
      r.etiquetas = r.etiquetas || { otras: [] };
      r.etiquetas[k] = v;
    }));
  },
  axQuita: b => {
    const e = b.dataset.e;
    axGuardarY((fs, u) => {
      const r = u.lista[u.i];
      r.etiquetas.otras = (r.etiquetas.otras || []).filter(x => x !== e);
    });
  },
  axMas: () => tecladoAbrir('Etiqueta nueva', '', 24, v => axGuardarY((fs, u) => {
    const r = u.lista[u.i];
    r.etiquetas = r.etiquetas || { otras: [] };
    r.etiquetas.otras = r.etiquetas.otras || [];
    if (!etiquetasDe(r).includes(v)) r.etiquetas.otras.push(v);
  })),

  axAbrir: () => {
    const fs = fsLeer(), u = axUbicado(fs);
    if (!u) return;
    $('vcTitulo').textContent = u.x.r.nombre + '.csv';
    $('vcTexto').textContent = u.x.r.csv;
    $('vcCapa').classList.add('on');
  },
  vcCerrar: () => $('vcCapa').classList.remove('on'),

  axDuplicar: () => axGuardarY((fs, u) => {
    const c = JSON.parse(JSON.stringify(u.lista[u.i]));
    c.nombre = nombreLibre(u.lista, c.nombre + ' copia');
    u.lista.splice(u.i + 1, 0, c);
  }),
  axCopiar: () => {
    const fs = fsLeer(), u = axUbicado(fs);
    if (!u) return;
    axPortapapeles = { reg: JSON.parse(JSON.stringify(u.lista[u.i])), modo: 'copiar' };
    archivosPintar();
  },
  axMover: () => {
    const fs = fsLeer(), u = axUbicado(fs);
    if (!u) return;
    axPortapapeles = { reg: JSON.parse(JSON.stringify(u.lista[u.i])), modo: 'mover',
                       origen: { vol: u.x.vol, car: u.x.car, nombre: u.x.r.nombre } };
    archivosPintar();
  },
  axPegar: () => {
    if (!axPortapapeles || axVol === '*') return;
    const fs = fsLeer(), o = axPortapapeles.origen;
    if (axPortapapeles.modo === 'mover' && o && fs.vol[o.vol]) {
      const l = lista(fs.vol[o.vol], o.car);
      const i = l.findIndex(r => r.nombre === o.nombre);
      if (i >= 0) l.splice(i, 1);
    }
    const dest = lista(fs.vol[axVol], axCar);
    const c = JSON.parse(JSON.stringify(axPortapapeles.reg));
    c.nombre = nombreLibre(dest, c.nombre);
    dest.unshift(c);
    fsGuardar(fs);
    axPortapapeles = null; axSel = null;
    archivosPintar();
  },
  axBorrar: () => axGuardarY((fs, u) => { u.lista.splice(u.i, 1); axSel = null; }),

  /* Poner y quitar memorias. Hay DOS puertos USB expuestos, así que puede
   * haber dos a la vez. En el Pi esto no es un botón: udisks2 monta bajo
   * /media y pyudev avisa; la interfaz solo recibe «hay un volumen más». */
  usbConectar: () => {
    const fs = fsLeer();
    const libres = ['usb1', 'usb2'].filter(k => !fs.vol[k]);
    if (!libres.length) return;
    const k = libres[0];
    fs.vol[k] = {
      nombre: k === 'usb1' ? 'KINGSTON 32 GB' : 'SANDISK 64 GB',
      tipo: 'usb', raiz: k === 'usb1'
        ? [{ nombre: 'informe_laboratorio.docx', ajeno: true, peso: '48,2 kB',
             fecha: '2026-11-28 14:02' }]
        : [], carpetas: {}
    };
    fsGuardar(fs);
    axVol = k; axCar = null; axSel = null;
    if ($('axCapa').classList.contains('on')) archivosPintar(); else archivosAbrir();
  },
  usbQuitar: b => {
    const fs = fsLeer();
    const k = (b && b.dataset && b.dataset.v) ||
      ['usb1', 'usb2'].find(x => fs.vol[x]);
    if (!k || !fs.vol[k]) return;
    delete fs.vol[k];
    fsGuardar(fs);
    if (axVol === k) { axVol = 'interno'; axCar = null; axSel = null; }
    if (gdVol === k) { gdVol = 'interno'; gdCarpeta = null; }
    if ($('axCapa').classList.contains('on')) archivosPintar();
  }
});
