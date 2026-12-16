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
      interno: { nombre: 'Principal', tipo: 'interno',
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

/* ------------------------------------------------ selector de una opción
 * Una lista modal con búsqueda, en vez de una fila de fichas. Las fichas
 * valían para tres opciones; con una base de nueve líquidos y siete
 * superficies —y las que añada la gente— dejan de caber y hay que
 * desplazarlas de lado, que es justo el gesto que peor funciona con el dedo.
 *
 * Es uno solo y lo usan el líquido, la superficie, la carpeta y el orden.
 * Un selector que se comporta igual en los cuatro sitios se aprende una vez.
 */
let selOpciones = [], selAl = null, selBusca = '', selPermiteOtro = false;

function selectorAbrir(titulo, opciones, actual, alElegir, permiteOtro) {
  selOpciones = opciones; selAl = alElegir; selBusca = '';
  selPermiteOtro = !!permiteOtro;
  $('selTitulo').textContent = titulo;
  selectorPintar(actual);
  $('selCapa').classList.add('on');
}

function selectorPintar(actual) {
  const q = selBusca.trim().toLowerCase();
  const vis = selOpciones.filter(o =>
    !q || o.v.toLowerCase().includes(q) || (o.sub || '').toLowerCase().includes(q));
  $('selBuscaTexto').textContent = selBusca || 'Buscar';
  $('selBuscaTexto').classList.toggle('vacio', !selBusca);
  /* «Escribir otro» va PRIMERO. Al final obligaba a recorrer dieciséis
   * entradas para llegar a él, justo a quien ya sabe que lo suyo no está en
   * la lista. Arriba se ve sin desplazar y no estorba a quien sí va a
   * elegir de la lista, porque lo suyo está en la línea siguiente. */
  /* Nombre y descripción en la MISMA línea, separados por un punto medio.
   * Apilados, la descripción obligaba a que cada fila fuera alta y aun así
   * dejaba las dos líneas pequeñas; en una sola caben las dos con más
   * cuerpo de letra, que es lo que se toca con el dedo. */
  $('selLista').innerHTML = (selPermiteOtro
    ? '<button class="item fila-sel otro" data-accion="selOtro">' +
      svg('mas') + '<b>Otro</b>' +
      '<span class="sub">Escribir uno que no esté en la lista</span></button>'
    : '') + (vis.map(o =>
    `<button class="item fila-sel${o.v === actual ? ' sel' : ''}" data-accion="selElegir"` +
    ` data-v="${o.v}"><b>${o.v}</b>` +
    (o.sub ? `<span class="sub">${o.sub}</span>` : '') +
    /* «3 ensayos» y no «3» a secas: un número suelto a la derecha no dice
     * de qué es. Hay sitio de sobra para la palabra. */
    (o.n ? `<em class="cuenta">${o.n} ${o.n === 1 ? 'ensayo' : 'ensayos'}</em>` : '') +
    '</button>').join('') ||
    '<div class="vacio-lista">Nada coincide. Usa «Otro».</div>');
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
/* Las opciones de un eje: todo lo que trae la base de materiales más lo que
 * alguien haya escrito a mano, cada una con cuántos ensayos la usan. Lo más
 * usado primero, porque en un laboratorio se repiten dos o tres líquidos y
 * tenerlos arriba ahorra buscar. */
function opcionesDe(fs, eje) {
  const cuenta = new Map();
  for (const v of Object.values(fs.vol))
    for (const l of todasLasListas(v))
      for (const r of l) {
        const x = r.etiquetas && r.etiquetas[eje];
        if (x) cuenta.set(x, (cuenta.get(x) || 0) + 1);
      }
  const vistos = new Set();
  const o = (DB[eje] || []).map(m => {
    vistos.add(m.n);
    return { v: m.n, sub: m.f + (m.gamma ? ' · γ ' + dec(m.gamma, 1) + ' mN/m' : ''),
             n: cuenta.get(m.n) || 0 };
  });
  for (const [v, n] of cuenta)
    if (!vistos.has(v)) o.push({ v, sub: 'añadido a mano', n });
  return o.sort((a, b) => (b.n - a.n) || a.v.localeCompare(b.v, 'es'));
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

/* La ruta, tal cual, como la de cualquier explorador. Antes el destino era
 * una fila de fichas, y una ficha dice «etiqueta»: sugeria que la carpeta
 * era una clasificacion mas, cuando es un sitio en el disco. */
function rutaDe(fs, vol, carpeta) {
  const v = fs.vol[vol];
  if (!v) return '—';
  return v.nombre + '/' + (carpeta ? carpeta + '/' : '');
}

/* Los sitios donde se puede guardar, como rutas. */
function sitiosDe(fs) {
  const o = [];
  for (const [vid, v] of Object.entries(fs.vol)) {
    o.push({ v: v.nombre + '/', vol: vid, car: null,
             sub: v.tipo === 'usb' ? 'memoria USB' : 'microSD del equipo' });
    for (const c of Object.keys(v.carpetas).sort((a, b) => a.localeCompare(b, 'es')))
      o.push({ v: v.nombre + '/' + c + '/', vol: vid, car: c,
               sub: lista(v, c).length + ' ensayos' });
  }
  return o;
}

function guardarPintar() {
  const fs = fsLeer();
  $('gdRuta').textContent = rutaDe(fs, gdVol, gdCarpeta) + gdNombre + '.csv';
  $('gdNombre').textContent = gdNombre;
  $('gdSupV').textContent = gdEtiq.superficie || 'sin indicar';
  $('gdLiqV').textContent = gdEtiq.liquido || 'sin indicar';
  const l = buscarMaterial('liquido', gdEtiq.liquido);
  const ref = referencia(gdEtiq.liquido, gdEtiq.superficie);
  /* Si la base conoce la combinacion, se dice ANTES de guardar: es el
   * momento en que el dato sirve para notar que algo no cuadra. */
  $('gdRef').innerHTML = ref
    ? `Referencia de la base: <b>${ref[0]}–${ref[1]}°</b> para esa combinación.`
    : (l ? `γ de referencia: <b>${dec(l.gamma, 1)} mN/m</b> a 20 °C.` : '');
  $('gdDonde').textContent = rutaDe(fs, gdVol, gdCarpeta);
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
    /* El valor comparable, en número y no en texto. El resumen es para leer;
     * esto es para contrastar con la base sin tener que volver a interpretar
     * una cadena con grados y comas. */
    valor: valorComparable(ens.clave, app.muestras),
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

/* El número con el que un ensayo se compara contra la literatura. No es el
 * mismo para los tres: el A y el B dan un ángulo sobre una superficie, que
 * se contrasta con el intervalo típico de esa pareja líquido-superficie; el
 * C da una tensión superficial, que se contrasta con el valor del líquido.
 *
 * Se toma el promedio del último quinto de los cuadros válidos, no el último
 * cuadro: el último puede caer justo en un cuadro con ruido y no hay razón
 * para fiarlo todo a él. */
function valorComparable(clave, ms) {
  const y = clave === 'C' ? m => m.gamma * 1000
          : clave === 'B' ? m => m.thetaIzq
          : m => m.theta;
  const v = [];
  for (const m of ms) {
    if (!m.valido) continue;
    let x; try { x = y(m); } catch (e) { continue; }
    if (isFinite(x)) v.push(x);
  }
  if (!v.length) return null;
  const cola = v.slice(Math.floor(v.length * 0.8));
  const prom = cola.reduce((a, b) => a + b, 0) / cola.length;
  return { n: +prom.toFixed(2), u: clave === 'C' ? 'mN/m' : '°' };
}

/* Para fichas guardadas antes de que existiera `valor`: se reconstruye de la
 * serie, que sí llevan o se saca del CSV. */
function valorDe(r) {
  if (r.valor && r.valor.n != null) return r.valor;
  const s = serieVista(r);
  if (!s.length) return null;
  const cola = s.slice(Math.floor(s.length * 0.8));
  return { n: +(cola.reduce((a, b) => a + b, 0) / cola.length).toFixed(2),
           u: r.ensayo === 'C' ? 'mN/m' : '°' };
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
let axBusca = '', axPortapapeles = null, axOrden = 'fecha';
/* Filtros con estructura, no una lista plana de etiquetas.
 *
 * Antes todo iba en un array de textos y se filtraba por «¿tiene esta
 * etiqueta?». Eso impedía distinguir el líquido de la superficie —si alguien
 * llama «PTFE» a las dos cosas, el filtro no sabe cuál quiso— y no dejaba
 * sitio a nada que no fuera una etiqueta, como un intervalo de fechas. */
let axF = { liq: [], sup: [], ens: [], desde: '', hasta: '' };
let axFBusca = { liq: '', sup: '' };
const axFCuenta = () => axF.liq.length + axF.sup.length + axF.ens.length +
  (axF.desde ? 1 : 0) + (axF.hasta ? 1 : 0);

/* El explorador tiene dos modos y es el MISMO explorador.
 *
 * En «ver» se administran los ensayos. En «elegir» se usa para decir dónde
 * se guarda uno: antes eso era una lista de rutas sueltas, que obliga a
 * acordarse de qué hay en cada carpeta. Aquí se navega igual que siempre y
 * se ve el contenido antes de decidir, que es justo lo que hace falta para
 * decidir bien. Reusar la misma pantalla también significa que se aprende
 * una sola vez. */
let axModo = 'ver', axAlElegir = null, axDestaca = null;

/* Tocar fuera cierra el globo. Se engancha una sola vez, en captura, para
 * que llegue antes que el repintado de la lista. */
if (typeof document !== 'undefined' && !archivosAbrir.fuera) {
  archivosAbrir.fuera = true;
  document.addEventListener('pointerdown', ev => {
    const p = document.getElementById('axPanelFiltro');
    if (!p || !p.classList.contains('on')) return;
    if (ev.target.closest('#axPanelFiltro') || ev.target.closest('#axFiltro')) return;
    p.classList.remove('on');
    archivosPintar();
  }, true);
}

function archivosAbrir(modo, alElegir, destaca) {
  const fs = fsLeer();
  axModo = (modo === 'elegir' || modo === 'comparar') ? modo : 'ver';
  axAlElegir = alElegir || null;
  axDestaca = destaca || null;
  if (axModo === 'comparar') { axVol = '*'; axCar = null; }
  else if (!fs.vol[axVol] || axVol === '*') { axVol = 'interno'; axCar = null; }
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
  if (axF.liq.length) L = L.filter(({ r }) => axF.liq.includes((r.etiquetas || {}).liquido || ''));
  if (axF.sup.length) L = L.filter(({ r }) => axF.sup.includes((r.etiquetas || {}).superficie || ''));
  if (axF.ens.length) L = L.filter(({ r }) => axF.ens.includes(r.ensayo));
  /* Las fechas se comparan como texto porque el formato es AAAA-MM-DD, donde
   * el orden alfabético y el cronológico coinciden. */
  if (axF.desde) L = L.filter(({ r }) => (r.fecha || '').slice(0, 10) >= axF.desde);
  if (axF.hasta) L = L.filter(({ r }) => (r.fecha || '').slice(0, 10) <= axF.hasta);
  const tam = r => (r.csv || '').length;
  const eti = (r, k) => (r.etiquetas && r.etiquetas[k]) || 'zzz';
  const ORD = {
    fecha:      (a, b) => (b.r.fecha || '').localeCompare(a.r.fecha || ''),
    nombre:     (a, b) => a.r.nombre.localeCompare(b.r.nombre, 'es'),
    liquido:    (a, b) => eti(a.r, 'liquido').localeCompare(eti(b.r, 'liquido'), 'es'),
    superficie: (a, b) => eti(a.r, 'superficie').localeCompare(eti(b.r, 'superficie'), 'es'),
    ensayo:     (a, b) => (a.r.ensayo || 'z').localeCompare(b.r.ensayo || 'z'),
    tamano:     (a, b) => tam(b.r) - tam(a.r)
  };
  L.sort(ORD[axOrden] || ORD.fecha);
  /* Al comparar, los ensayos del material que se está mirando suben arriba.
   * No se filtran los demás: un ensayo mal etiquetado es justo el que la
   * comparación automática no alcanza, y es para eso para lo que existe
   * este modo. Subirlos basta; esconder el resto lo rompería. */
  if (axModo === 'comparar' && axDestaca) {
    const casa = x => (x.r.etiquetas || {})[axDestaca.eje] === axDestaca.nombre;
    L = L.filter(casa).concat(L.filter(x => !casa(x)));
  }
  return L;
}

/* Las etiquetas vivas, separadas por eje. Mezclarlas en una sola fila
 * obligaba a saberse de memoria cuál era líquido y cuál superficie; con dos
 * grupos se lee sin pensar. Las marcadas suben arriba de su grupo, que es
 * lo que hace cualquier filtro de tienda. */
function axEtiquetasVivas(fs) {
  const g = { liquido: new Map(), superficie: new Map(), otras: new Map() };
  for (const v of Object.values(fs.vol))
    for (const l of todasLasListas(v))
      for (const r of l) {
        const e = r.etiquetas || {};
        for (const k of ['liquido', 'superficie'])
          if (e[k]) g[k].set(e[k], (g[k].get(e[k]) || 0) + 1);
        for (const x of (e.otras || [])) g.otras.set(x, (g.otras.get(x) || 0) + 1);
      }
  /* Lo elegido primero, luego lo más usado. Así lo que está filtrando no se
   * va de la vista al reordenarse la rejilla. */
  const ord = (m, sel) => [...m].sort((a, b) =>
    (sel.includes(b[0]) - sel.includes(a[0])) ||
    (b[1] - a[1]) || a[0].localeCompare(b[0], 'es'));
  return { liquido: ord(g.liquido, axF.liq), superficie: ord(g.superficie, axF.sup),
           otras: ord(g.otras, []) };
}

const ORDENES = [
  { v: 'fecha', sub: 'lo más reciente arriba' },
  { v: 'nombre', sub: 'alfabético' },
  { v: 'liquido', sub: 'agrupa por lo que se midió' },
  { v: 'superficie', sub: 'agrupa por el sustrato' },
  { v: 'ensayo', sub: 'A, B y C juntos' },
  { v: 'tamano', sub: 'el archivo más grande arriba' }
];

const IC = {
  carpeta: '<path d="M2.5 7A1.5 1.5 0 0 1 4 5.5h5L11.4 8.5H20A1.5 1.5 0 0 1 21.5 10v8.5A1.5 1.5 0 0 1 20 20H4a1.5 1.5 0 0 1-1.5-1.5z"/>',
  archivo: '<path d="M6 3.5h7l5 5v12H6z"/><path d="M13 3.5v5h5"/>',
  mas: '<path d="M12 5.2v13.6" stroke-width="2.6"/><path d="M5.2 12h13.6" stroke-width="2.6"/>',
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
   * pulsable —su raíz— y sus carpetas cuelgan sangradas debajo.
   *
   * Y debajo de cada sitio, **unos cuantos archivos**. Un árbol que solo
   * enseña carpetas obliga a entrar en cada una para saber qué hay dentro.
   * Se muestran cinco como mucho y luego «…»: con todos, el árbol se vuelve
   * una lista infinita y deja de servir para orientarse, que es lo único
   * que tiene que hacer. */
  const ASOMA = 5;
  const asomar = (v, vid, car) => {
    const L = lista(v, car);
    return L.slice(0, ASOMA).map((r, i) =>
      `<button class="nodo nieto" data-accion="axAsoma" data-v="${vid}"` +
      ` data-c="${car || ''}" data-i="${i}">` + svg('archivo') +
      `<span>${r.nombre}</span></button>`).join('') +
      (L.length > ASOMA ? `<div class="nodo nieto mas">… y ${L.length - ASOMA} más</div>` : '');
  };

  let t = `<button class="nodo${axVol === '*' ? ' sel' : ''}" data-accion="axIr" data-v="*" data-c="">` +
    svg('buscar') + `<span>Todos</span></button>`;
  for (const [vid, v] of Object.entries(fs.vol)) {
    const raiz = axVol === vid && !axCar;
    t += `<button class="nodo vol${raiz ? ' sel' : ''}" data-accion="axIr" data-v="${vid}" data-c="">` +
      svg(v.tipo === 'usb' ? 'usb' : 'disco') + `<span>${v.nombre}</span>` +
      (v.tipo === 'usb' ? `<i class="expulsar" data-accion="usbQuitar" data-v="${vid}">⏏</i>` : '') +
      `</button>`;
    /* Las carpetas primero y los archizvos sueltos después: una carpeta
     * puede contener cosas, un archivo no, así que es lo que hay que ver
     * antes para decidir a dónde ir. */
    for (const c of Object.keys(v.carpetas).sort((a, b) => a.localeCompare(b, 'es'))) {
      const aqui = axVol === vid && axCar === c;
      t += `<button class="nodo hijo${aqui ? ' sel' : ''}"` +
        ` data-accion="axIr" data-v="${vid}" data-c="${c}">` +
        svg('carpeta') + `<span>${c}</span>` +
        `<em class="cuenta">${lista(v, c).length}</em></button>`;
      if (aqui) t += asomar(v, vid, c);
    }
    if (raiz) t += asomar(v, vid, null);
  }
  $('axArbol').innerHTML = t;

  $('axBuscaTexto').textContent = axBusca || 'Buscar por nombre';
  $('axBuscaTexto').classList.toggle('vacio', !axBusca);
  const nf = axFCuenta();
  $('axFiltro').classList.toggle('on', nf > 0 || $('axPanelFiltro').classList.contains('on'));
  $('axFiltroN').textContent = nf ? nf : '';
  filtroPintar(fs);

  const L = axVisibles(fs);
  if (axSel != null && axSel >= L.length) axSel = null;
  $('axRuta').textContent = L.length + (L.length === 1 ? ' ensayo' : ' ensayos');

  $('axLista').innerHTML = L.length
    ? L.map((x, i) =>
      `<button class="item fila-sel${i === axSel ? ' sel' : ''}${x.r.ajeno ? ' ajeno' : ''}` +
      `${axModo === 'comparar' && axDestaca &&
         (x.r.etiquetas || {})[axDestaca.eje] === axDestaca.nombre ? ' casa' : ''}"` +
      ` data-accion="axSel" data-i="${i}">` +
      `<div class="tx"><b>${x.r.nombre}</b><span>${x.r.ajeno
        ? 'ajeno · ' + x.r.peso
        : x.r.ensayo + ' · ' + (x.r.fecha || '').slice(5) + ' · ' + x.r.cuadros + ' cd'}` +
      `${axVol === '*' && x.car ? ' · ' + x.car : ''}</span></div>` +
      /* El líquido, en la propia fila. Es lo que de verdad distingue un
       * ensayo de otro cuando los nombres son todos la fecha. La superficie
       * no cabe sin partir la fila, y está en la ficha. */
      (x.r.ajeno ? '' : etqFila(x.r)) + '</button>').join('')
    : `<div class="vacio-lista">${axBusca || axFCuenta()
        ? 'Ningún ensayo coincide.' : 'Aquí no hay nada todavía.'}</div>`;

  axPanel(L[axSel]);
  $('axCapa').classList.toggle('modo-elegir', axModo === 'elegir');
  $('axCapa').classList.toggle('modo-comparar', axModo === 'comparar');
  $('axTitulo').textContent =
    axModo === 'elegir' ? 'Elegir dónde guardar'
    : axModo === 'comparar' ? `Comparar con ${axDestaca.nombre}`
    : 'Ensayos guardados';
  if (axModo === 'elegir')
    $('axDestino').textContent = rutaDe(fs, axVol, axCar);
  if (axModo === 'comparar') {
    const n = L.filter(x => (x.r.etiquetas || {})[axDestaca.eje] === axDestaca.nombre).length;
    $('axAviso').textContent = n
      ? `Tus ${n} ${n === 1 ? 'ensayo' : 'ensayos'} con ${axDestaca.nombre} van primero y marcados. Toca uno para compararlo.`
      : `No hay ensayos etiquetados con ${axDestaca.nombre}. Puedes elegir cualquier otro.`;
  }
  const hay = axSel != null;
  for (const id of ['axCopiar', 'axMover', 'axBorrar'])
    $(id).disabled = !hay;
  $('axPegar').disabled = !axPortapapeles || axVol === '*';
  $('axNueva').disabled = axVol === '*';
  $('axCapa').classList.toggle('con-sel', hay);
}

/* El panel derecho: una pista pequeña cuando no hay nada elegido, y la ficha
 * entera cuando sí. Lo que se muestra no es solo el resumen: también la
 * cámara y su escala, porque quien se lleve el CSV a su propio programa
 * necesita saber a cuántos micrómetros equivale un píxel. */
/* La caracterización: A, B y C del mismo líquido sobre la misma superficie.
 *
 * NO se fusionan en un archivo. Son tres medidas distintas, hechas en momentos
 * distintos y con duraciones distintas; meterlas en un archivo obliga a darles
 * una sola fecha, impide repetir solo la que salió mal sin tocar las otras dos,
 * y deja huecos que no se distinguen entre «no medido» y «medido y fallido».
 * El CSV tampoco sale: cada ensayo tiene columnas propias.
 *
 * Se enlazan, que da lo que hace falta —verlas juntas y saber qué falta— sin
 * perder nada de lo anterior. La clave es el par líquido-superficie, porque
 * eso es lo que define una caracterización; el ensayo C no lleva superficie,
 * así que va por líquido solo. */
function campanaDe(r) {
  const e = r.etiquetas || {};
  if (!e.liquido) return null;
  return r.ensayo === 'C' ? e.liquido + '|' : e.liquido + '|' + (e.superficie || '');
}
function campanaMiembros(fs, r) {
  const liq = (r.etiquetas || {}).liquido, sup = (r.etiquetas || {}).superficie || '';
  if (!liq) return {};
  const g = {};
  for (const v of Object.values(fs.vol))
    for (const l of todasLasListas(v))
      for (const o of l) {
        const e = o.etiquetas || {};
        if (e.liquido !== liq) continue;
        /* El C vale para la caracterización entera: la tensión superficial es
         * del líquido y no cambia con la superficie sobre la que se deje caer. */
        if (o.ensayo !== 'C' && (e.superficie || '') !== sup) continue;
        (g[o.ensayo] = g[o.ensayo] || []).push(o);
      }
  return g;
}
function campanaHtml(fs, r) {
  const liq = (r.etiquetas || {}).liquido;
  if (!liq) return '';
  const g = campanaMiembros(fs, r), sup = (r.etiquetas || {}).superficie;
  const QUE = { A: 'ángulos', B: 'deslizar', C: 'tensión' };
  return '<div class="campana"><div class="rotulo">Caracterización de ' +
    `${liq}${sup ? ' sobre ' + sup : ''}</div><div class="tres-ens">` +
    ['A', 'B', 'C'].map(e => {
      const n = (g[e] || []).length;
      return `<div class="ens-cel${n ? ' hay' : ''}${r.ensayo === e ? ' este' : ''}">` +
        `<b>${e}</b><span>${QUE[e]}</span>` +
        `<em>${n ? n + (n === 1 ? ' ensayo' : ' ensayos') : 'sin medir'}</em></div>`;
    }).join('') + '</div>' +
    (['A', 'B', 'C'].every(e => (g[e] || []).length)
      ? '<p class="pista">Está completa: los tres ensayos medidos.</p>'
      : '<p class="pista">Los tres juntos dan el cuadro entero del líquido: ' +
        'A el ángulo y su histéresis, B lo que cuesta que la gota ruede, ' +
        'C la tensión superficial.</p>') + '</div>';
}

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
    campanaHtml(fsLeer(), r) +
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

/* Las dos etiquetas en la fila. El líquido siempre, porque es lo que
 * distingue un ensayo de otro cuando los nombres son todos la fecha; la
 * superficie detrás y más apagada, porque dos ensayos del mismo líquido
 * sobre superficies distintas son cosas distintas y conviene verlo sin
 * abrir la ficha. */
function etqFila(r) {
  const e = r.etiquetas || {};
  return `<em class="etq-liq">${e.liquido || 'sin clasificar'}</em>` +
    (e.superficie ? `<em class="etq-sup">${e.superficie}</em>` : '');
}

/* El panel de filtros.
 *
 * Es un globo pequeño anclado bajo su botón y no una banda que se mete en la
 * tarjeta: metida dentro, le robaba alto a la lista y las filas se montaban
 * unas sobre otras. Ahora flota encima y la lista no se entera, así que se ve
 * lo que se está filtrando mientras se filtra.
 *
 * Las etiquetas van en rejilla y no en lista porque la base va a crecer: una
 * lista de cuarenta líquidos obliga a desplazarse para ver que existe la
 * superficie, y en rejilla caben cuatro por fila. Con buscador encima, que es
 * lo único que escala de verdad. */
function filtroRejilla(eje, titulo, pares) {
  const sel = eje === 'liq' ? axF.liq : axF.sup;
  const q = axFBusca[eje].toLowerCase();
  const vis = pares.filter(([e]) => !q || e.toLowerCase().includes(q));
  return `<div class="bloque-f"><div class="rotulo">${titulo}` +
    (sel.length ? ` <em>${sel.length}</em>` : '') + '</div>' +
    `<button class="btn secundario compacto buscar chico" data-accion="axFBuscar"` +
    ` data-e="${eje}"><svg class="glifo" viewBox="0 0 24 24">` +
    '<circle cx="10.8" cy="10.8" r="6.3"/><path d="M15.4 15.4 20.5 20.5"/></svg>' +
    `<span class="${axFBusca[eje] ? '' : 'vacio'}">${axFBusca[eje] || 'Buscar'}</span></button>` +
    (vis.length
      ? '<div class="rejilla-f">' + vis.map(([e, n]) =>
        `<button class="loseta${sel.includes(e) ? ' on' : ''}" data-accion="axFEtq"` +
        ` data-e="${eje}" data-v="${e}">${e || 'sin clasificar'}<em>${n}</em></button>`).join('') +
        '</div>'
      : '<p class="pista">Nada coincide.</p>') + '</div>';
}

function filtroPintar(fs) {
  const gr = axEtiquetasVivas(fs);
  const dias = axDiasDe(fs);
  const ens = ['A', 'B', 'C'].map(e => [e, axConEnsayo(fs, e)]).filter(x => x[1]);

  $('axPanelFiltro').innerHTML = '<div class="pop-cuerpo">' +
    '<div class="bloque-f"><div class="rotulo">Ordenar por</div>' +
    '<button class="btn secundario compacto desplegable" data-accion="axOrdenar">' +
    `<span>${axOrden}</span><i class="flecha-abajo"></i></button></div>` +

    '<div class="bloque-f"><div class="rotulo">Fecha</div><div class="par-f">' +
    `<button class="btn secundario compacto desplegable" data-accion="axFFecha" data-k="desde">` +
    `<span class="${axF.desde ? '' : 'vacio'}">${axF.desde || 'Desde'}</span>` +
    '<i class="flecha-abajo"></i></button>' +
    `<button class="btn secundario compacto desplegable" data-accion="axFFecha" data-k="hasta">` +
    `<span class="${axF.hasta ? '' : 'vacio'}">${axF.hasta || 'Hasta'}</span>` +
    '<i class="flecha-abajo"></i></button></div>' +
    (dias.length ? '' : '<p class="pista">No hay ensayos guardados.</p>') + '</div>' +

    (ens.length > 1
      ? '<div class="bloque-f"><div class="rotulo">Ensayo</div><div class="rejilla-f tres">' +
        ens.map(([e, n]) =>
          `<button class="loseta${axF.ens.includes(e) ? ' on' : ''}" data-accion="axFEns"` +
          ` data-v="${e}">${e}<em>${n}</em></button>`).join('') + '</div></div>'
      : '') +

    filtroRejilla('liq', 'Líquido', gr.liquido) +
    filtroRejilla('sup', 'Superficie', gr.superficie) +

    '<div class="pie-f">' +
    `<button class="btn texto compacto" data-accion="axLimpiar"${axFCuenta() ? '' : ' disabled'}>` +
    'Quitar los filtros</button></div></div>';
}

/* Los días que de verdad existen en la memoria. Un calendario libre deja
 * elegir un día en que no se midió nada y devuelve una lista vacía sin que se
 * entienda por qué; esto no puede. */
function axDiasDe(fs) {
  const c = {};
  for (const v of Object.values(fs.vol))
    for (const l of todasLasListas(v))
      for (const r of l) { const d = (r.fecha || '').slice(0, 10); if (d) c[d] = (c[d] || 0) + 1; }
  return Object.entries(c).sort((a, b) => b[0].localeCompare(a[0]));
}
function axConEnsayo(fs, e) {
  let n = 0;
  for (const v of Object.values(fs.vol))
    for (const l of todasLasListas(v)) for (const r of l) if (r.ensayo === e) n++;
  return n;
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

/* ---------------------------------------------- consulta de la base ------
 * La base no sirve de nada si solo se ve al guardar, dentro de una lista
 * desplegable. Aquí se puede leer entera, y —lo que de verdad la hace útil—
 * contrastar los ensayos propios contra el valor de literatura.
 *
 * Esa comparación es el ejercicio: medir tres líquidos y ver dónde cae cada
 * uno. Y cuando algo cae fuera, la pregunta correcta casi nunca es «¿falla
 * el equipo?» sino «¿estaba la superficie como yo creía?».
 */
let mtEje = 'liquido', mtSel = null, mtGrado = 0;
/* La comparación es de CADA material, no una sola global: si añades un ensayo
 * mirando el isopropanol y te vas al agua, lo del isopropanol tiene que
 * seguir ahí cuando vuelvas. Mapa «eje|nombre» → claves de ensayo. */
let mtExtra = {};
const mtClave = () => mtEje + '|' + mtSel;

/* Una clave estable para señalar un ensayo: volumen, carpeta y nombre. No
 * sirve el índice solo, porque mover o borrar otro ensayo lo correría. */
const claveDe = (vid, car, r) => vid + '|' + (car || '') + '|' + r.nombre;
function porClave(fs, k) {
  const [vid, car, nom] = k.split('|');
  const v = fs.vol[vid];
  if (!v) return null;
  return (lista(v, car || null) || []).find(r => r.nombre === nom) || null;
}

function materialesAbrir(eje, nombre) {
  mtEje = eje || 'liquido';
  mtSel = nombre || (DB[mtEje][0] && DB[mtEje][0].n);
  materialesPintar();
  $('mtCapa').classList.add('on');
}

/* Todos los ensayos guardados que usan este material, en cualquier volumen y
 * carpeta, con su valor comparable. */
function ensayosCon(fs, eje, nombre) {
  const o = [];
  for (const v of Object.values(fs.vol))
    for (const l of todasLasListas(v))
      for (const r of l) {
        if (r.ajeno) continue;
        const e = r.etiquetas || {};
        if (e[eje] !== nombre) continue;
        const val = valorDe(r);
        if (val) o.push({ r, val });
      }
  return o.sort((a, b) => (b.r.fecha || '').localeCompare(a.r.fecha || ''));
}

/* La barra que sitúa una medida dentro —o fuera— del intervalo de la base.
 * Un número suelto no dice nada; el mismo número sobre su intervalo se lee
 * de un vistazo. La escala se estira para que siempre quepa la medida,
 * incluso cuando cae muy lejos. */
function barraRef(valor, lo, hi, unidad) {
  const m = Math.max((hi - lo) * 0.6, 4);
  const min = Math.min(lo - m, valor - m * 0.4), max = Math.max(hi + m, valor + m * 0.4);
  const px = x => ((x - min) / (max - min) * 100).toFixed(1);
  const dentro = valor >= lo && valor <= hi;
  return `<div class="barra-ref${dentro ? ' dentro' : ' fuera'}">` +
    `<div class="banda" style="left:${px(lo)}%;width:${(px(hi) - px(lo)).toFixed(1)}%"></div>` +
    `<div class="aguja-ref" style="left:${px(valor)}%"></div></div>` +
    `<div class="pie-ref"><span>${dec(lo, 0)}${unidad}</span>` +
    `<b>${dentro ? 'dentro del intervalo' : 'fuera del intervalo'}</b>` +
    `<span>${dec(hi, 0)}${unidad}</span></div>`;
}

function materialesPintar() {
  const fs = fsLeer();
  const cuentas = {};
  for (const eje of ['liquido', 'superficie'])
    for (const m of DB[eje]) cuentas[eje + '|' + m.n] = ensayosCon(fs, eje, m.n).length;

  /* Pestañas en lugar de dos listas seguidas. Con dos listas, las superficies
   * quedaban debajo de todos los líquidos: hoy son nueve y se llega con un
   * desplazamiento corto, pero la base está hecha para crecer y en cuanto haya
   * veinte líquidos nadie se enterará de que hay superficies. Una pestaña dice
   * que existen aunque no se vean. */
  $('mtPest').innerHTML = [['liquido', 'Líquidos'], ['superficie', 'Superficies']]
    .map(([e, t]) => `<button class="pest${mtEje === e ? ' sel' : ''}"` +
      ` data-accion="mtPestana" data-e="${e}">${t}</button>`).join('');

  $('mtLista').innerHTML = DB[mtEje].map(m =>
    `<button class="nodo${mtSel === m.n ? ' sel' : ''}"` +
    ` data-accion="mtIr" data-e="${mtEje}" data-n="${m.n}"><span>${m.n}</span>` +
    (cuentas[mtEje + '|' + m.n] ? `<em class="cuenta">${cuentas[mtEje + '|' + m.n]}</em>` : '') +
    '</button>').join('');

  const m = buscarMaterial(mtEje, mtSel);
  if (!m) { $('mtFicha').innerHTML = ''; return; }
  const mios = ensayosCon(fs, mtEje, mtSel);

  /* El recuadro de datos, al estilo de una ficha de enciclopedia: lo que se
   * consulta de un vistazo, separado de la explicación. */
  const caja = '<div class="caja-datos">' +
    `<div><span>Fórmula</span><b>${m.f}</b></div>` +
    (m.gamma != null
      ? `<div><span>Tensión superficial</span><b>${dec(m.gamma, 1)} mN/m</b></div>` +
        `<div><span>Intervalo de literatura</span><b>${dec(m.rango[0], 1)}–${dec(m.rango[1], 1)}</b></div>` +
        '<div><span>Temperatura</span><b>20 °C</b></div>'
      : `<div><span>Energía superficial</span><b>${m.energia}</b></div>`) +
    `<div><span>Ensayos tuyos</span><b>${mios.length}</b></div></div>`;

  const estr = molecula(m.n);
  const dibujo = estr
    ? `<div class="estructura">${estr}<span class="pie-fig">Fórmula estructural` +
      (MOLECULAS[m.n].corchetes ? ' · unidad repetitiva' : '') + '</span></div>'
    : '';

  $('mtFicha').innerHTML = `<h4>${m.n}</h4>` + caja + dibujo +
    `<p class="desc">${m.d}</p>` + gradosHtml(m) + tablaRef(m) + comparacion(fs, m);
}

/* La barra de grados, con el mismo reparto que la de almacenamiento de un
 * teléfono: un rectángulo partido en colores. Sirve porque la diferencia
 * entre dos grados es justo una proporción, y verla de un vistazo evita la
 * confusión de siempre —que el alcohol del botiquín y el del laboratorio no
 * son el mismo líquido. */
function gradosHtml(m) {
  const G = GRADOS[m.n];
  if (!G) return '';
  const i = Math.min(mtGrado, G.g.length - 1), g = G.g[i];
  const tramos = g.p.map((x, k) =>
    `<span class="tramo c${k}" style="width:${x[1].toFixed(2)}%"></span>`).join('');
  const leyenda = g.p.map((x, k) =>
    `<em class="ley c${k}">${x[0]} ${dec(x[1], x[1] % 1 ? 2 : 0)} %</em>`).join('');
  return '<h5>Grado y composición</h5>' +
    '<div class="pestanas-grado">' + G.g.map((x, k) =>
      `<button class="pest chica${k === i ? ' sel' : ''}" data-accion="mtGradoIr"` +
      ` data-i="${k}">${x.n}</button>`).join('') + '</div>' +
    `<div class="barra-comp">${tramos}</div><div class="leyenda">${leyenda}</div>` +
    `<p class="pista">γ ${g.aprox ? '≈' : '='} <b>${dec(g.gamma, 1)} mN/m</b> a 20 °C` +
    (g.aprox ? ' (aproximada: depende del lote)' : '') + `. ${G.nota}</p>`;
}

function tablaRef(m) {
  if (m.sobre)
    return '<h5>Ángulo de contacto típico</h5><table class="tabla-ref"><tbody>' +
      Object.entries(m.sobre).map(([sup, [a, b]]) =>
        `<tr><td>${sup}</td><td><b>${a}–${b}°</b></td></tr>`).join('') + '</tbody></table>';
  const conEste = LIQUIDOS.filter(l => l.sobre && l.sobre[m.n]);
  if (!conEste.length) return '';
  return '<h5>Ángulo de contacto típico sobre esta superficie</h5>' +
    '<table class="tabla-ref"><tbody>' + conEste.map(l =>
      `<tr><td>${l.n}</td><td><b>${l.sobre[m.n][0]}–${l.sobre[m.n][1]}°</b></td></tr>`).join('') +
    '</tbody></table>';
}

/* La comparación. Para cada ensayo propio se busca el intervalo que le
 * corresponde: si el ensayo es C, el de la tensión del líquido; si no, el
 * de la pareja líquido-superficie, que hace falta conocer las dos. */
function comparacion(fs, m) {
  /* Nada por defecto.
   *
   * Antes se listaban solos todos los ensayos etiquetados con el material, y
   * entonces el botón de añadir y el de quitar no tenían sentido: quitabas
   * algo que no habías puesto. Ahora la comparación empieza vacía y solo
   * contiene lo que se mete a mano, así que lo que hay ahí es exactamente lo
   * que alguien decidió comparar, y se queda hasta que lo quite. */
  const claves = mtExtra[mtClave()] || [];
  const fichas = claves.map(k => {
    const r = porClave(fs, k);
    const val = r && valorDe(r);
    return val ? { k, r, val } : null;
  }).filter(Boolean);

  let h = '<h5>Comparar con tus ensayos</h5>';
  if (!fichas.length) {
    /* El hueco punteado: dice dónde va a aparecer lo que falta. Un espacio
     * en blanco no se distingue de algo que no cargó. */
    h += '<div class="hueco-comp">Aquí van los ensayos que elijas comparar con ' +
      'el valor de literatura. Toca el botón de abajo para añadir el primero.</div>';
  } else {
    h += fichas.map(({ k, r, val }) => {
      const e = r.etiquetas || {};
      const ref = r.ensayo === 'C'
        ? (buscarMaterial('liquido', e.liquido) || {}).rango
        : referencia(e.liquido, e.superficie);
      const cab = '<div class="cab-comp"><b>' + r.nombre + '</b>' +
        `<span>${r.ensayo} · ${e.liquido || '—'} sobre ${e.superficie || '—'}</span>` +
        `<button class="quitar" data-accion="mtQuitarExtra" data-k="${k}"` +
        ` aria-label="Quitar de la comparación">×</button></div>`;
      const med = `<div class="medido"><b>${dec(val.n, 2)}</b><span>${val.u} medido</span></div>`;
      return '<div class="comp">' + cab + med +
        (ref ? barraRef(val.n, ref[0], ref[1], val.u)
             : '<p class="pista">La base no tiene valor de referencia para esa ' +
               'pareja, así que no hay con qué contrastarlo.</p>') + '</div>';
    }).join('');
  }
  return h + '<button class="btn secundario ancho" data-accion="mtComparar">' +
    (fichas.length ? 'Añadir otro ensayo…' : 'Elegir un ensayo…') + '</button>';
}

/* ------------------------------------------------------------- acciones */
Object.assign(ACCIONES, {
  finGuardar: guardarAbrir,
  gdCerrar: () => $('gdCapa').classList.remove('on'),
  gdCarpetaElegir: () => {
    axVol = gdVol; axCar = gdCarpeta;
    archivosAbrir('elegir', (v, c) => { gdVol = v; gdCarpeta = c; guardarPintar(); });
  },
  gdNombre: () => tecladoAbrir('Nombre del ensayo', gdNombre, 42, v => {
    gdNombre = v; guardarPintar();
  }),
  gdEje: b => {
    const eje = b.dataset.e, rot = eje === 'liquido' ? 'Líquido' : 'Superficie';
    selectorAbrir(rot, opcionesDe(fsLeer(), eje), gdEtiq[eje], x => {
      gdEtiq[eje] = x.v; guardarPintar();
    }, true);
  },

  selCerrar: () => $('selCapa').classList.remove('on'),
  selBuscar: () => tecladoAbrir('Buscar', selBusca, 28, v => {
    selBusca = v; selectorPintar(null); $('selCapa').classList.add('on');
  }),
  selElegir: b => {
    const x = selOpciones.find(o => o.v === b.dataset.v);
    $('selCapa').classList.remove('on');
    if (x && selAl) selAl(x);
  },
  selOtro: () => {
    const al = selAl;
    $('selCapa').classList.remove('on');
    tecladoAbrir('Escribir', '', 30, v => { if (al) al({ v }); });
  },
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
  barMateriales: () => materialesAbrir('liquido', null),
  mtCerrar: () => $('mtCapa').classList.remove('on'),
  mtIr: b => {
    /* Volver a tocar el que ya está abierto no hace nada: repintar le
     * devolvería el desplazamiento al principio sin que nadie lo pidiera. */
    if (b.dataset.e === mtEje && b.dataset.n === mtSel) return;
    mtEje = b.dataset.e; mtSel = b.dataset.n; mtGrado = 0;
    materialesPintar();
    /* Ficha nueva, al principio. Si no, se abre a la altura a la que se
     * quedó la anterior, en mitad de un párrafo que no es el suyo. */
    $('mtFicha').scrollTop = 0;
  },
  mtPestana: b => {
    mtEje = b.dataset.e; mtGrado = 0;
    mtSel = (DB[mtEje][0] || {}).n || null;
    materialesPintar();
  },
  mtGradoIr: b => { mtGrado = +b.dataset.i; materialesPintar(); },
  demoCargar: () => { ejemplosCargar(); burbuja('Cargados los ensayos de ejemplo'); },
  demoVaciar: () => { fsGuardar(fsVacio()); burbuja('Memoria vacía'); },
  mtQuitarExtra: b => {
    const k = mtClave();
    mtExtra[k] = (mtExtra[k] || []).filter(x => x !== b.dataset.k);
    materialesPintar();
  },
  /* Comparar: el explorador entero otra vez, en su tercer modo. Los ensayos
   * del material que se está mirando suben arriba del todo y se marcan, que es
   * lo que casi siempre se busca, pero el resto sigue ahí: si no estuviera,
   * el botón no serviría para lo único que la comparación automática no hace,
   * que es alcanzar un ensayo mal etiquetado o sin etiquetar. */
  mtComparar: () => {
    const m = buscarMaterial(mtEje, mtSel);
    if (!m) return;
    const clave = mtClave();
    archivosAbrir('comparar', k => {
      mtExtra[clave] = mtExtra[clave] || [];
      if (!mtExtra[clave].includes(k)) mtExtra[clave].push(k);
      materialesPintar();
    }, { eje: mtEje, nombre: m.n });
  },
  axCerrar: () => {
    $('axCapa').classList.remove('on');
    axModo = 'ver'; axAlElegir = null; axDestaca = null;
  },
  axAceptarDestino: () => {
    const al = axAlElegir;
    $('axCapa').classList.remove('on');
    const v = axVol, c = axCar;
    axModo = 'ver'; axAlElegir = null;
    if (al) al(v, c);
  },
  axIr: b => { axVol = b.dataset.v; axCar = b.dataset.c || null; axSel = null; archivosPintar(); },
  /* Volver a tocar el archivo elegido lo deselecciona y encoge la ficha. Es
   * lo que hace cualquier explorador, y aquí hace falta más: sin ratón no
   * existe el «clic en el vacío» para soltar la selección. */
  axSel: b => {
    const i = +b.dataset.i;
    /* Al comparar, tocar un ensayo ES elegirlo: no hay nada que hacer
     * después, así que pedir un segundo toque en un botón «aceptar» sería
     * un paso de más. */
    if (axModo === 'comparar') {
      const x = axVisibles(fsLeer())[i];
      if (!x) return;
      const al = axAlElegir;
      $('axCapa').classList.remove('on');
      axModo = 'ver'; axAlElegir = null; axDestaca = null;
      if (al) al(claveDe(x.vol, x.car, x.r));
      return;
    }
    axSel = (axSel === i ? null : i); archivosPintar();
  },
  /* Tocar un archivo asomado en el árbol lleva a su sitio y lo deja
   * elegido, que es lo que espera quien lo vio ahí. */
  axAsoma: b => {
    axVol = b.dataset.v; axCar = b.dataset.c || null;
    archivosPintar();
    axSel = +b.dataset.i;
    archivosPintar();
  },
  axBuscar: () => tecladoAbrir('Buscar por nombre', axBusca, 28, v => {
    axBusca = v; axSel = null; archivosPintar();
  }),
  /* El mismo botón abre y cierra. Un globo pequeño no necesita equis: la
   * equis obliga a apuntar a un blanco de ocho píxeles para deshacer lo que
   * se hizo tocando un botón grande. */
  axFiltro: () => { $('axPanelFiltro').classList.toggle('on'); archivosPintar(); },
  axLimpiar: () => {
    axF = { liq: [], sup: [], ens: [], desde: '', hasta: '' };
    axFBusca = { liq: '', sup: '' };
    axSel = null; archivosPintar();
  },
  axFEtq: b => {
    const k = b.dataset.e === 'liq' ? 'liq' : 'sup', v = b.dataset.v;
    const i = axF[k].indexOf(v);
    if (i < 0) axF[k].push(v); else axF[k].splice(i, 1);
    axSel = null; archivosPintar();
  },
  axFEns: b => {
    const i = axF.ens.indexOf(b.dataset.v);
    if (i < 0) axF.ens.push(b.dataset.v); else axF.ens.splice(i, 1);
    axSel = null; archivosPintar();
  },
  axFBuscar: b => {
    const e = b.dataset.e;
    tecladoAbrir('Buscar ' + (e === 'liq' ? 'líquido' : 'superficie'),
      axFBusca[e], 24, v => { axFBusca[e] = v.trim(); archivosPintar(); });
  },
  axFFecha: b => {
    const k = b.dataset.k, fs = fsLeer();
    const o = [{ v: 'Cualquiera', nula: true }].concat(
      axDiasDe(fs).map(([d, n]) => ({ v: d, sub: n + (n === 1 ? ' ensayo' : ' ensayos') })));
    selectorAbrir(k === 'desde' ? 'Desde el día' : 'Hasta el día', o,
      axF[k] || 'Cualquiera', x => {
        axF[k] = x.nula ? '' : x.v;
        /* Un intervalo al revés no devuelve nada y nadie entiende por qué:
         * si se cruzan, el otro extremo se mueve con este. */
        if (axF.desde && axF.hasta && axF.desde > axF.hasta)
          axF[k === 'desde' ? 'hasta' : 'desde'] = x.v;
        axSel = null; archivosPintar();
      }, false);
  },
  axOrdenar: () => selectorAbrir('Ordenar por', ORDENES, axOrden, x => {
    axOrden = x.v; axSel = null; archivosPintar();
  }, false),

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

  /* Poner y quitar la memoria.
   *
   * UNA sola a la vez, y no es por falta de puertos: el Pi 5 tiene cuatro y
   * el microscopio ocupa uno. Es por corriente. El Pi se alimenta por su
   * USB-C desde el buck, sin negociación Power Delivery, así que se declara
   * «fuente no identificada» y **limita el total de periféricos USB a
   * 600 mA** (contexto §7.11). El presupuesto es: microscopio ~200 mA más
   * memoria ~200 mA = 400 mA, con margen. Dos memorias serían 600 mA justos,
   * sin margen para el pico de arranque, y una memoria USB3 puede pedir
   * bastante más que 200 mA mientras escribe.
   *
   * Y NO abre el explorador. Cambiar de pantalla porque alguien enchufó algo
   * es meterse en medio de una medición: el aviso va en una burbuja que se
   * va sola, y quien quiera usarla entra cuando le convenga. */
  usbConectar: () => {
    const fs = fsLeer();
    if (fs.vol.usb1) { burbuja('Ya hay una memoria puesta. Expúlsala primero.'); return; }
    fs.vol.usb1 = {
      nombre: 'KINGSTON 32 GB', tipo: 'usb',
      raiz: [{ nombre: 'informe_laboratorio.docx', ajeno: true, peso: '48,2 kB',
               fecha: '2026-11-28 14:02' }],
      carpetas: {}
    };
    fsGuardar(fs);
    burbuja('Memoria <b>KINGSTON 32 GB</b> conectada.');
    if ($('axCapa').classList.contains('on')) archivosPintar();
  },
  usbQuitar: () => {
    const fs = fsLeer();
    if (!fs.vol.usb1) return;
    const n = fs.vol.usb1.nombre;
    delete fs.vol.usb1;
    fsGuardar(fs);
    if (axVol === 'usb1') { axVol = 'interno'; axCar = null; axSel = null; }
    if (gdVol === 'usb1') { gdVol = 'interno'; gdCarpeta = null; }
    burbuja('<b>' + n + '</b> desmontada. Ya se puede sacar.');
    if ($('axCapa').classList.contains('on')) archivosPintar();
    if ($('gdCapa').classList.contains('on')) guardarPintar();
  }
});

/* ---------------------------------------------------------------------------
 * Ensayos de ejemplo — SOLO para la página de demostración
 *
 * No existen en el equipo: allí la memoria arranca vacía y se llena midiendo.
 * Están aquí porque un explorador sin archivos no se puede juzgar, y con dos
 * ensayos de agua tampoco: hacen falta repeticiones, varias superficies, algún
 * ensayo sin etiquetar y alguno claramente fuera de intervalo para ver que la
 * comparación lo marca.
 * ------------------------------------------------------------------------ */
const EJEMPLOS = [
  // líquido, superficie, ensayo, θ medido, día, carpeta
  ['Agua destilada',  'Vidrio limpio',    'A', 22.40, 2, 'Agua · vidrio'],
  ['Agua destilada',  'Vidrio limpio',    'A', 24.10, 2, 'Agua · vidrio'],
  ['Agua destilada',  'Vidrio limpio',    'A', 21.80, 3, 'Agua · vidrio'],
  ['Agua destilada',  'Vidrio limpio',    'A', 38.60, 3, 'Agua · vidrio'],  // fuera: placa sucia
  ['Agua destilada',  'Vidrio limpio',    'A', 23.05, 4, 'Agua · vidrio'],
  ['Agua destilada',  'PTFE',             'A', 109.20, 4, 'Agua · PTFE'],
  ['Agua destilada',  'PTFE',             'A', 111.70, 5, 'Agua · PTFE'],
  ['Agua destilada',  'PTFE',             'A', 107.90, 5, 'Agua · PTFE'],
  ['Agua destilada',  'PTFE',             'B',  96.30, 6, 'Agua · PTFE'],   // fuera: histéresis
  ['Agua destilada',  'Parafilm M',       'A', 104.50, 6, null],
  ['Agua destilada',  'Acrílico (PMMA)',  'A',  70.10, 7, null],
  ['Agua destilada',  'Poliestireno',     'A',  87.40, 7, null],
  ['Glicerol',        'Vidrio limpio',    'A',  19.60, 8, 'Otros líquidos'],
  ['Glicerol',        'PTFE',             'A', 100.80, 8, 'Otros líquidos'],
  ['Etilenglicol',    'Vidrio limpio',    'A',  27.30, 9, 'Otros líquidos'],
  ['Etilenglicol',    'PTFE',             'A',  78.20, 9, 'Otros líquidos'],   // fuera: 85–95
  ['Diyodometano',    'Vidrio limpio',    'A',  36.90, 10, 'Otros líquidos'],
  ['Isopropanol',     'Vidrio limpio',    'A',   6.40, 10, 'Otros líquidos'],
  ['Formamida',       'PTFE',             'A',  92.10, 11, 'Otros líquidos'],
  ['Agua destilada',  '',                 'C',  72.63, 11, null],              // tensión, no ángulo
  ['Agua destilada',  '',                 'C',  70.10, 12, null],              // fuera de 72,6–73,0
  ['Acetona',         '',                 '',   31.20, 12, null],              // sin etiquetar bien
];

function ejemplosCargar() {
  const fs = fsVacio();
  const pad = n => String(n).padStart(2, '0');
  let k = 0;
  for (const [liq, sup, ens, th, dia, car] of EJEMPLOS) {
    k++;
    const e = ens || 'A';
    const hora = `2026-11-${pad(dia)} ${pad(8 + (dia % 9))}:${pad((dia * 7) % 60)}`;
    /* Una curva plausible: sube deprisa y se asienta en el valor medido. */
    const serie = [];
    for (let i = 0; i < 24; i++)
      serie.push(+(th * (1 - Math.exp(-i / 3.2)) + Math.sin(i) * 0.22).toFixed(2));
    const esC = e === 'C';
    const u = esC ? 'mN/m' : '°';
    const r = {
      /* El minuto sale del contador y no del día: dos ensayos del mismo día
       * tendrían el mismo nombre, y en el explorador no se distinguirían. */
      nombre: `${e}_202611${pad(dia)}_${pad(9 + (k % 9))}${pad((k * 7) % 60)}`,
      ensayo: e, fecha: hora, cuadros: 100 + (dia * 7) % 60,
      camara: 'Microscopio USB', umPx: 5.21, an: 1920, al: 1080,
      etiquetas: { liquido: ens ? liq : '', superficie: sup, otras: [] },
      resumen: [[esC ? 'γ' : 'θ', dec(th, 2) + ' ' + u]],
      serie, valor: { n: th, u },
      csv: `# liquido=${liq}\n# superficie=${sup}\ncaptura,theta\n` +
        serie.map((v, i) => `${i},${v.toFixed(2)}`).join('\n') + '\n'
    };
    const v = fs.vol.interno;
    if (car) { (v.carpetas[car] = v.carpetas[car] || []).push(r); }
    else v.raiz.push(r);
  }
  fsGuardar(fs);
}
