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

/* Un volumen es un punto de montaje. En el Pi, `interno` es la microSD y
 * `usb` aparece cuando udisks2 monta algo bajo /media. */
function fsVacio() {
  return {
    vol: {
      interno: { nombre: 'Almacenamiento principal', tipo: 'interno',
                 carpetas: { 'Sin clasificar': [] } }
    }
  };
}

function fsLeer() {
  try {
    const t = localStorage.getItem(FS_CLAVE);
    if (t) {
      const d = JSON.parse(t);
      if (d && d.vol) return d;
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
let gdVol = 'interno', gdCarpeta = null, gdNombre = '', gdEtiq = null;

function nombrePorDefecto(ens) {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  return ens.clave + '_' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) +
         '_' + p(d.getHours()) + p(d.getMinutes());
}

function guardarAbrir() {
  const fs = fsLeer();
  if (!fs.vol[gdVol]) gdVol = 'interno';
  const cs = Object.keys(fs.vol[gdVol].carpetas);
  gdCarpeta = cs.includes(gdCarpeta) ? gdCarpeta : cs[0] || 'Sin clasificar';
  gdNombre = nombrePorDefecto(app.ensayo);
  /* El ensayo C no toca ninguna superficie: la gota cuelga libre. Dejar ahí
   * «Vidrio limpio» por inercia sería una etiqueta falsa. */
  gdEtiq = { liquido: 'Agua destilada',
             superficie: app.ensayo.clave === 'C' ? '' : 'Vidrio limpio',
             otras: [] };
  guardarPaso(1);
  $('gdCapa').classList.add('on');
}

/* El árbol de volúmenes y carpetas. Se usa igual al guardar y al explorar, y
 * por eso recibe qué está elegido y qué acción emite cada fila. */
function arbolHtml(fs, volSel, carSel, accion, conTodos) {
  let h = '';
  if (conTodos)
    h += `<button class="item fila-sel${volSel === '*' ? ' sel' : ''}" data-accion="${accion}"` +
      ` data-v="*" data-c=""><div class="tx"><b>Todos los ensayos</b>` +
      `<span>${contarTodo(fs)}</span></div></button>`;
  for (const [vid, v] of Object.entries(fs.vol)) {
    /* Expulsar tiene que estar DENTRO de la interfaz, no solo en el banco:
     * en el Pi, tirar de la memoria sin desmontarla pierde lo último escrito,
     * porque el núcleo guarda la escritura en caché. El botón hace sync y
     * umount antes de decir que ya se puede sacar. */
    h += `<div class="volumen${v.tipo === 'usb' ? ' usb' : ''}"><span class="nom">${v.nombre}</span>` +
      (v.tipo === 'usb'
        ? '<span class="eti">USB</span><div class="crece"></div>' +
          '<button class="btn texto expulsar" data-accion="usbQuitar">Expulsar</button>'
        : '') + '</div>';
    for (const c of Object.keys(v.carpetas)) {
      const sel = volSel === vid && carSel === c;
      h += `<button class="item fila-sel sangria${sel ? ' sel' : ''}" data-accion="${accion}"` +
        ` data-v="${vid}" data-c="${c}"><div class="tx"><b>${c}</b>` +
        `<span>${v.carpetas[c].length}</span></div></button>`;
    }
  }
  return h;
}
function contarTodo(fs) {
  let n = 0;
  for (const v of Object.values(fs.vol)) for (const l of Object.values(v.carpetas)) n += l.length;
  return n;
}

function guardarPaso(n) {
  const fs = fsLeer();
  $('gdPaso').textContent = 'Paso ' + n + ' de 2 · ' + (n === 1 ? 'dónde se guarda' : 'nombre y etiquetas');
  $('gdUno').classList.toggle('on', n === 1);
  $('gdDos').classList.toggle('on', n === 2);
  if (n === 1) {
    $('gdCarpetas').innerHTML = arbolHtml(fs, gdVol, gdCarpeta, 'gdElegir', false);
  } else {
    $('gdDestino').textContent = fs.vol[gdVol].nombre + ' · ' + gdCarpeta;
    $('gdNombre').textContent = gdNombre;
    $('gdLiquido').textContent = gdEtiq.liquido || 'sin indicar';
    $('gdSuperficie').textContent = gdEtiq.superficie || 'no aplica';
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
    etiquetas: JSON.parse(JSON.stringify(gdEtiq)),
    resumen: res.slice(0, 3).map(([r, v]) => [r, v]),
    csv: hacerCsv(ens, app.muestras, meta, gdEtiq)
  };
  const dest = fs.vol[gdVol].carpetas;
  if (!dest[gdCarpeta]) dest[gdCarpeta] = [];
  dest[gdCarpeta] = dest[gdCarpeta].filter(x => x.nombre !== gdNombre);
  dest[gdCarpeta].unshift(reg);
  const ok = fsGuardar(fs);
  $('gdCapa').classList.remove('on');
  avisarFin(ok
    ? `Guardado en ${fs.vol[gdVol].nombre} · ${gdCarpeta} · ${gdNombre}.csv · ` +
      `${(reg.csv.length / 1024).toFixed(1)} kB`
    : 'No se pudo guardar: no queda espacio.', ok);
}

function avisarFin(t, ok) {
  $('finAviso').innerHTML = insignia(ok ? 'ok' : 'falla', t, ok ? 'ok' : 'no');
}

/* ------------------------------------------------- explorador de guardados */
let axVol = 'interno', axCar = null, axSel = null;
let axBusca = '', axFiltros = [], axPortapapeles = null;

function archivosAbrir() {
  const fs = fsLeer();
  if (!fs.vol[axVol] || axVol === '*') { axVol = 'interno'; axCar = null; }
  if (!axCar || !fs.vol[axVol].carpetas[axCar]) axCar = Object.keys(fs.vol[axVol].carpetas)[0];
  axSel = null;
  archivosPintar();
  $('axCapa').classList.add('on');
}

/* Los registros visibles: la carpeta elegida —o todas— pasada por la
 * búsqueda y por los filtros de etiqueta, que se acumulan con Y. */
function axVisibles(fs) {
  let L = [];
  if (axVol === '*') {
    for (const [vid, v] of Object.entries(fs.vol))
      for (const [c, l] of Object.entries(v.carpetas))
        L = L.concat(l.map(r => ({ r, vol: vid, car: c })));
  } else {
    L = (fs.vol[axVol].carpetas[axCar] || []).map(r => ({ r, vol: axVol, car: axCar }));
  }
  const q = axBusca.trim().toLowerCase();
  if (q) L = L.filter(({ r }) =>
    r.nombre.toLowerCase().includes(q) ||
    etiquetasDe(r).some(e => e.toLowerCase().includes(q)));
  for (const f of axFiltros) L = L.filter(({ r }) => etiquetasDe(r).includes(f));
  return L;
}

/* Las etiquetas que existen ahora mismo, para ofrecerlas como filtro. No hay
 * una lista fija: las que el usuario inventa aparecen solas. */
function axEtiquetasVivas(fs) {
  const s = new Set();
  for (const v of Object.values(fs.vol))
    for (const l of Object.values(v.carpetas))
      for (const r of l) for (const e of etiquetasDe(r)) s.add(e);
  return [...s].sort((a, b) => a.localeCompare(b, 'es'));
}

function archivosPintar() {
  const fs = fsLeer();
  $('axArbol').innerHTML = arbolHtml(fs, axVol, axCar, 'axIr', true);

  $('axBuscaTexto').textContent = axBusca || 'Buscar por nombre o etiqueta';
  $('axBuscaTexto').classList.toggle('vacio', !axBusca);
  $('axLimpiar').hidden = !axBusca && !axFiltros.length;
  $('axChips').innerHTML = axEtiquetasVivas(fs).map(e =>
    `<button class="chip${axFiltros.includes(e) ? ' on' : ''}" data-accion="axChip"` +
    ` data-e="${e}">${e}</button>`).join('') || '<span class="pista">Sin etiquetas todavía</span>';

  const L = axVisibles(fs);
  if (axSel != null && axSel >= L.length) axSel = null;
  $('axRuta').textContent = axVol === '*' ? 'Todos los ensayos'
    : (fs.vol[axVol].tipo === 'usb' ? fs.vol[axVol].nombre + ' · ' : '') + axCar;
  $('axPegar').disabled = !axPortapapeles || axVol === '*';
  $('axNueva').disabled = axVol === '*';

  $('axLista').innerHTML = L.length
    ? L.map((x, i) =>
      `<button class="item fila-sel${i === axSel ? ' sel' : ''}" data-accion="axSel" data-i="${i}">` +
      `<div class="tx"><b>${x.r.nombre}</b><span>Ensayo ${x.r.ensayo} · ${x.r.fecha} · ` +
      `${x.r.cuadros} cuadros${axVol === '*' ? ' · ' + x.car : ''}</span></div></button>`).join('')
    : `<div class="vacio-lista">${axBusca || axFiltros.length
        ? 'Ningún ensayo coincide con la búsqueda.'
        : 'Esta carpeta no tiene ensayos todavía.'}</div>`;

  const x = L[axSel];
  const r = x && x.r;
  $('axDetalle').innerHTML = r
    ? r.resumen.map(([et, v]) => `<div><b>${v}</b><span>${et}</span></div>`).join('') +
      '<div class="etiquetas">' +
      EJES.map(([k, rot]) =>
        `<button class="chip eje" data-accion="axEje" data-k="${k}">` +
        `<i>${rot}</i> ${(r.etiquetas && r.etiquetas[k]) || '—'}</button>`).join('') +
      ((r.etiquetas && r.etiquetas.otras) || []).map(e =>
        `<button class="chip quita" data-accion="axQuita" data-e="${e}">${e} ×</button>`).join('') +
      '<button class="chip mas" data-accion="axMas">+ etiqueta</button>' +
      '</div>' +
      `<pre>${r.csv.split('\n').slice(0, 10).join('\n')}\n…</pre>`
    : '<p class="pista">Elige un ensayo para ver su resumen, sus etiquetas y las primeras filas del CSV.</p>';

  for (const id of ['axDuplicar', 'axCopiar', 'axMover', 'axBorrar'])
    $(id).disabled = axSel == null;
}

/* Localiza el registro elegido dentro del sistema de archivos, que no es lo
 * mismo que su posición en la lista: con «Todos» la lista mezcla carpetas. */
function axUbicado(fs) {
  const x = axVisibles(fs)[axSel];
  if (!x) return null;
  const l = fs.vol[x.vol].carpetas[x.car];
  return { x, lista: l, i: l.findIndex(r => r.nombre === x.r.nombre) };
}

function nombreLibre(lista, base) {
  if (!lista.some(r => r.nombre === base)) return base;
  for (let k = 2; ; k++) {
    const n = base + ' (' + k + ')';
    if (!lista.some(r => r.nombre === n)) return n;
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
  gdElegir: b => { gdVol = b.dataset.v; gdCarpeta = b.dataset.c; guardarPaso(1); },
  gdNueva: () => tecladoAbrir('Nombre de la carpeta', '', 28, v => {
    const fs = fsLeer();
    if (!fs.vol[gdVol].carpetas[v]) fs.vol[gdVol].carpetas[v] = [];
    fsGuardar(fs); gdCarpeta = v; guardarPaso(1);
  }),
  gdSiguiente: () => guardarPaso(2),
  gdAtras: () => guardarPaso(1),
  gdNombre: () => tecladoAbrir('Nombre del ensayo', gdNombre, 42, v => {
    gdNombre = v; guardarPaso(2);
  }),
  gdLiquido: () => tecladoAbrir('Líquido medido', gdEtiq.liquido, 28, v => {
    gdEtiq.liquido = v; guardarPaso(2);
  }),
  gdSuperficie: () => tecladoAbrir('Superficie', gdEtiq.superficie, 28, v => {
    gdEtiq.superficie = v; guardarPaso(2);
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
  axSel: b => { axSel = +b.dataset.i; archivosPintar(); },
  axBuscar: () => tecladoAbrir('Buscar', axBusca, 28, v => { axBusca = v; axSel = null; archivosPintar(); }),
  axLimpiar: () => { axBusca = ''; axFiltros = []; axSel = null; archivosPintar(); },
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
    const fs = fsLeer();
    const o = axPortapapeles.origen;
    if (axPortapapeles.modo === 'mover' && o) {
      const l = fs.vol[o.vol] && fs.vol[o.vol].carpetas[o.car];
      if (l) {
        const i = l.findIndex(r => r.nombre === o.nombre);
        if (i >= 0) l.splice(i, 1);
      }
    }
    const dest = fs.vol[axVol].carpetas[axCar] || (fs.vol[axVol].carpetas[axCar] = []);
    const c = JSON.parse(JSON.stringify(axPortapapeles.reg));
    c.nombre = nombreLibre(dest, c.nombre);
    dest.unshift(c);
    fsGuardar(fs);
    axPortapapeles = null;
    axSel = null;
    archivosPintar();
  },
  axBorrar: () => axGuardarY((fs, u) => { u.lista.splice(u.i, 1); axSel = null; }),

  /* Poner y quitar la memoria. En el banco son dos botones; en el Pi no hay
   * botón ninguno: udisks2 monta bajo /media y un vigilante de pyudev avisa
   * de que apareció un volumen. La interfaz solo recibe «hay un volumen más»
   * y vuelve a pintar el árbol, que es exactamente lo que pasa aquí. */
  usbConectar: () => {
    const fs = fsLeer();
    if (!fs.vol.usb) {
      fs.vol.usb = { nombre: 'KINGSTON 32 GB', tipo: 'usb',
                     carpetas: { 'Ensayos': [] } };
      fsGuardar(fs);
    }
    if ($('axCapa').classList.contains('on')) archivosPintar();
    else { axVol = 'usb'; axCar = 'Ensayos'; archivosAbrir(); }
  },
  usbQuitar: () => {
    const fs = fsLeer();
    delete fs.vol.usb;
    fsGuardar(fs);
    if (axVol === 'usb') { axVol = 'interno'; axCar = null; axSel = null; }
    if (gdVol === 'usb') { gdVol = 'interno'; gdCarpeta = null; }
    if ($('axCapa').classList.contains('on')) archivosAbrir();
  }
});
