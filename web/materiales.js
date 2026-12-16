/* Base de líquidos y superficies.
 *
 * Para qué sirve, por orden de importancia:
 *
 *   1. Para no teclear. Elegir «Glicerol» de una lista es más rápido y más
 *      fiable que escribirlo, y evita que el mismo líquido acabe guardado
 *      como «glicerol», «Glicerol» y «glicerina», que luego no se agrupan.
 *   2. Para comparar. Cada entrada trae su valor de referencia, así que
 *      después de medir se puede ver si la medida cae donde debería. Un
 *      profesor puede decir «caractericen estos tres líquidos y contrasten
 *      con la base», que es un ejercicio de verdad.
 *   3. Para aprender. Cada entrada tiene una explicación corta de por qué
 *      ese material se usa en esto.
 *
 * DE DÓNDE SALEN LOS NÚMEROS Y QUÉ VALEN. Son valores de literatura a 20 °C,
 * redondeados, y están como REFERENCIA, no como verdad. La tensión
 * superficial de un líquido puro es un dato físico fiable; el ángulo de
 * contacto NO lo es: depende de cómo se limpió la superficie, de su
 * rugosidad, de la humedad y de la historia de la gota. Por eso los ángulos
 * van como intervalo y con la palabra «típico». Una medida fuera del
 * intervalo no significa que el equipo esté mal: casi siempre significa que
 * la superficie no estaba como se creía, y ésa es justamente la información
 * que da el ensayo.
 *
 * La temperatura importa y por eso se registra: la tensión superficial del
 * agua baja unos 0,15 mN/m por cada grado que sube.
 */

const LIQUIDOS = [
  { n: 'Agua destilada', f: 'H₂O', gamma: 72.8, rango: [72.6, 73.0],
    d: 'El líquido de referencia de todo el campo. Tensión superficial alta ' +
       'por los puentes de hidrógeno, lo que la vuelve muy sensible a la ' +
       'contaminación: una película de grasa invisible la baja varios mN/m. ' +
       'Por eso el control con agua antes de cada sesión no es opcional: ' +
       'separa «el equipo dispersa» de «la placa está sucia».',
    sobre: { 'Vidrio limpio': [10, 30], 'PTFE': [105, 115], 'Parafilm M': [100, 110],
             'Acrílico (PMMA)': [65, 75], 'Poliestireno': [84, 90] } },
  { n: 'Glicerol', f: 'C₃H₈O₃', gamma: 63.4, rango: [62.5, 64.0],
    d: 'Viscoso y poco volátil, así que la gota no se evapora durante la ' +
       'medición. Eso lo hace cómodo para ensayos largos, pero su viscosidad ' +
       'hace que tarde más en llegar al equilibrio: conviene esperar.',
    sobre: { 'Vidrio limpio': [15, 30], 'PTFE': [95, 105] } },
  { n: 'Etilenglicol', f: 'C₂H₆O₂', gamma: 47.7, rango: [47.0, 48.4],
    d: 'Tensión intermedia, poco volátil. Es uno de los tres líquidos ' +
       'clásicos para calcular energía superficial por el método de ' +
       'Owens–Wendt, junto con agua y diyodometano.',
    sobre: { 'Vidrio limpio': [20, 35], 'PTFE': [85, 95] } },
  { n: 'Diyodometano', f: 'CH₂I₂', gamma: 50.8, rango: [50.0, 51.5],
    d: 'Apolar y de tensión alta para ser apolar, que es una combinación ' +
       'rara y por eso es el tercer líquido de Owens–Wendt: su componente ' +
       'polar es casi cero, lo que permite separar las dos contribuciones. ' +
       'Es tóxico y se oscurece con la luz: guardar en frasco ámbar.',
    sobre: { 'Vidrio limpio': [30, 45], 'PTFE': [80, 90] } },
  { n: 'Formamida', f: 'CH₃NO', gamma: 58.2, rango: [57.0, 59.0],
    d: 'Polar, tensión alta, se usa cuando hacen falta más de tres líquidos ' +
       'para ajustar modelos de energía superficial. Higroscópica: absorbe ' +
       'humedad del aire y su tensión baja, así que se usa recién abierta.',
    sobre: { 'Vidrio limpio': [15, 30], 'PTFE': [90, 100] } },
  { n: 'Etanol absoluto', f: 'C₂H₆O', gamma: 22.1, rango: [21.8, 22.4],
    d: 'Tensión muy baja: moja casi todo y da ángulos cercanos a cero sobre ' +
       'vidrio, donde el método del círculo deja de ser aplicable. Sirve ' +
       'sobre todo para limpiar y como extremo inferior de la escala.',
    sobre: { 'Vidrio limpio': [0, 10], 'PTFE': [40, 50] } },
  { n: 'Isopropanol', f: 'C₃H₈O', gamma: 21.7, rango: [21.3, 22.0],
    d: 'Parecido al etanol y más común en laboratorio. Volátil: la gota ' +
       'encoge mientras se mide, lo que se ve como un retroceso falso. Si ' +
       'hace falta medirlo, hay que hacerlo rápido o en cámara saturada.',
    sobre: { 'Vidrio limpio': [0, 10], 'PTFE': [35, 45] } },
  { n: 'n-Hexadecano', f: 'C₁₆H₃₄', gamma: 27.5, rango: [27.0, 28.0],
    d: 'Apolar, nada volátil, muy reproducible. Es el patrón habitual para ' +
       'caracterizar superficies oleofóbicas, donde el agua no distingue.',
    sobre: { 'PTFE': [40, 50], 'Vidrio limpio': [0, 15] } },
  { n: 'Acetona', f: 'C₃H₆O', gamma: 23.7, rango: [23.0, 24.3],
    d: 'Muy volátil. Prácticamente no se puede medir su ángulo con este ' +
       'método porque la gota desaparece. Está en la lista porque se usa ' +
       'para limpiar portaobjetos.',
    sobre: { 'Vidrio limpio': [0, 10] } }
];

const SUPERFICIES = [
  { n: 'Vidrio limpio', f: 'SiO₂ · sosa-cal', energia: 'alta',
    d: 'El portaobjetos del laboratorio. Energía superficial alta, así que ' +
       'el agua lo moja y da ángulos bajos. Es el caso DIFÍCIL para medir: ' +
       'una gota de 10 µL a 12° mide 0,37 mm de alto, y ahí es donde la ' +
       'resolución de la cámara decide si la medida se sostiene. Su ángulo ' +
       'es muy sensible a la limpieza: recién lavado y secado baja mucho.' },
  { n: 'PTFE', f: '(C₂F₄)ₙ', energia: 'muy baja',
    d: 'Cinta de teflón de fontanería. Da 105–115° con agua, que es una ' +
       'gota alta y fácil de medir, y por eso es la superficie con la que se ' +
       'desarrolla y se valida el pipeline antes de pasar al vidrio. ' +
       'Cuidado: la cinta estirada queda rugosa, y la rugosidad sube el ' +
       'ángulo aparente (Wenzel y Cassie–Baxter).' },
  { n: 'Parafilm M', f: 'poliolefina + parafina', energia: 'muy baja',
    d: 'Alternativa al PTFE, más plana y más repetible porque se estira ' +
       'sobre el portaobjetos sin pliegues. Se deforma con el calor, así ' +
       'que no conviene dejarlo bajo el LED mucho rato.' },
  { n: 'Acrílico (PMMA)', f: '(C₅H₈O₂)ₙ', energia: 'media',
    d: 'Energía intermedia: unos 70° con agua. Útil como punto medio entre ' +
       'el vidrio y el PTFE, que es justo donde el método del círculo ' +
       'trabaja más cómodo.' },
  { n: 'Poliestireno', f: '(C₈H₈)ₙ', energia: 'media-baja',
    d: 'Las placas de Petri comunes. Muy reproducible de fábrica y por eso ' +
       'se usa mucho como referencia en biología de superficies.' },
  { n: 'Vidrio silanizado', f: 'SiO₂ + silano', energia: 'baja',
    d: 'Vidrio tratado con un silano para volverlo hidrófobo: mismo sustrato ' +
       'con otra química de superficie. Es la demostración más limpia de que ' +
       'el ángulo de contacto mide la SUPERFICIE y no el material de debajo.' },
  { n: 'Aluminio pulido', f: 'Al + Al₂O₃', energia: 'variable',
    d: 'Siempre cubierto por su óxido nativo, así que lo que se mide es ' +
       'Al₂O₃ y no aluminio. Su ángulo varía mucho con el pulido y con el ' +
       'tiempo al aire, que va adsorbiendo hidrocarburos: buen ejemplo de ' +
       'por qué hay que anotar cuándo se preparó la muestra.' }
];

const DB = { liquido: LIQUIDOS, superficie: SUPERFICIES };

function buscarMaterial(eje, nombre) {
  return (DB[eje] || []).find(m => m.n === nombre) || null;
}

/* El valor de referencia de una combinación, si la base lo tiene. Es lo que
 * permite decir «mediste 103° y la literatura da 105–115» en vez de dejar al
 * estudiante con un número suelto. */
function referencia(liquido, superficie) {
  const l = buscarMaterial('liquido', liquido);
  if (!l || !l.sobre || !l.sobre[superficie]) return null;
  return l.sobre[superficie];
}

/* ---------------------------------------------------------------------------
 * Fórmulas estructurales
 *
 * Se dibujan, no se guardan como imagen: un PNG de cada molécula pesaría más
 * que todo este archivo y no se podría escalar al tamaño del panel.
 *
 * Convención esquelética, la de cualquier libro de orgánica: los carbonos de
 * la cadena son vértices sin letra y sus hidrógenos no se escriben. Sí se
 * escribe lo que cambia el comportamiento del líquido —los OH, el carbonilo,
 * los halógenos—, que es justo lo que explica su tensión superficial.
 *
 *   at: [etiqueta, x, y]   etiqueta vacía = vértice de carbono
 *   en: [i, j, orden]      orden 2 = enlace doble
 *   abre: [i, ángulo]      enlace que sigue fuera del dibujo (polímeros)
 *   anillo: [i, j]         los dos vértices entre los que va un anillo aromático
 * ------------------------------------------------------------------------ */
const Z = 0.866;  // media altura del zigzag: cos(30°)

/* Cadena en zigzag de n vértices desde (x0,y0). */
function zig(n, x0, y0, s) {
  const a = [];
  for (let i = 0; i < n; i++) a.push(['', x0 + i * Z, y0 + ((i % 2) ? (s || 0.5) : 0)]);
  return a;
}
function cadena(d, n) {
  const e = [];
  for (let i = 0; i < n - 1; i++) e.push([d + i, d + i + 1]);
  return e;
}

const MOLECULAS = {
  'Agua destilada': {
    at: [['H', -0.75, -0.29], ['O', 0, 0.3], ['H', 0.75, -0.29]],
    en: [[0, 1], [1, 2]] },

  'Glicerol': {
    at: [...zig(3, 0.866, 0), ['HO', 0, -0.5], ['OH', 1.732, 1.5], ['OH', 3.464, -0.5]],
    en: [[0, 1], [1, 2], [0, 3], [1, 4], [2, 5]] },

  'Etilenglicol': {
    at: [['', 0.866, 0.5], ['', 1.732, 0], ['HO', 0, 0], ['OH', 2.598, 0.5]],
    en: [[0, 1], [0, 2], [1, 3]] },

  'Diyodometano': {
    at: [['I', 0, 1], ['', 0.866, 0], ['I', 1.732, 1]],
    en: [[0, 1], [1, 2]] },

  'Formamida': {
    at: [['H', 0, 0], ['', 0.866, 0.5], ['O', 0.866, 1.5], ['NH₂', 1.732, 0]],
    en: [[0, 1], [1, 2, 2], [1, 3]] },

  'Etanol absoluto': {
    at: [...zig(2, 0, 0), ['OH', 1.732, 0]],
    en: [[0, 1], [1, 2]] },

  'Isopropanol': {
    at: [...zig(3, 0, 0), ['OH', 0.866, 1.5]],
    en: [[0, 1], [1, 2], [1, 3]] },

  'n-Hexadecano': { at: zig(16, 0, 0), en: cadena(0, 16) },

  'Acetona': {
    at: [...zig(3, 0, 0), ['O', 0.866, 1.5]],
    en: [[0, 1], [1, 2], [1, 3, 2]] },

  /* Polímeros: la unidad que se repite, entre corchetes. */
  'PTFE': {
    at: [['', 0, 0], ['', 1, 0], ['F', 0, 1], ['F', 0, -1], ['F', 1, 1], ['F', 1, -1]],
    en: [[0, 1], [0, 2], [0, 3], [1, 4], [1, 5]],
    abre: [0, 1], corchetes: [-0.55, 1.55], rep: 'n' },

  'Poliestireno': {
    at: [['', 0, 0], ['', 1, 0], ['H', 0, 1], ['H', 0, -1], ['H', 1, 1], ['', 1, -1.1]],
    en: [[0, 1], [0, 2], [0, 3], [1, 4], [1, 5]],
    anillo: [5, 1], abre: [0, 1], corchetes: [-0.55, 1.95], rep: 'n' },

  'Acrílico (PMMA)': {
    at: [['', 0, 0], ['', 1, 0], ['H', 0, 1], ['H', 0, -1], ['CH₃', 1, 1],
         ['', 1, -1.15], ['O', 0.35, -1.78], ['OCH₃', 1.7, -1.78]],
    en: [[0, 1], [0, 2], [0, 3], [1, 4], [1, 5], [5, 6, 2], [5, 7]],
    abre: [0, 1], corchetes: [-0.55, 2.3], rep: 'n' },
};

/* Dibuja la fórmula como SVG. Devuelve '' si no hay estructura que dibujar:
 * el vidrio y el aluminio son sólidos amorfos y una «molécula» de vidrio no
 * existe, así que inventarle una sería peor que no poner nada. */
function molecula(nombre, alto) {
  const m = MOLECULAS[nombre];
  if (!m) return '';
  const U = 30, P = 20, H = alto || 118;
  const xs = m.at.map(a => a[1]), ys = m.at.map(a => a[2]);
  if (m.corchetes) { xs.push(m.corchetes[0], m.corchetes[1]); }
  if (m.abre) { xs.push(Math.min(...xs) - 0.9, Math.max(...xs) + 0.9); }
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  /* El anillo aromatico cuelga por debajo de su vertice: si no se cuenta en
   * el alto, el viewBox lo corta por la mitad. */
  if (m.anillo) ys.push(m.at[m.anillo[0]][2] - 1.56);
  const y0 = Math.min(...ys), y1 = Math.max(...ys);
  const px = x => (x - x0) * U + P, py = y => (y1 - y) * U + P;
  /* Punto decimal, no coma: dec() formatea en español y «20,0» en un
   * atributo de SVG es inválido, así que el navegador descartaba la línea. */
  const n = (v, d) => v.toFixed(d);
  const an = (x1 - x0) * U + 2 * P, al = (y1 - y0) * U + 2 * P;

  /* El enlace se acorta en el extremo que lleva letra, para que no se meta
   * por debajo del texto. El recorte crece con lo larga que sea la etiqueta. */
  /* El recorte se limita a poco más de un tercio del enlace. Sin tope, una
   * etiqueta larga en un enlace corto se comía la línea entera y hasta la
   * daba la vuelta: eso era lo que partía el diyodometano. */
  const radio = i => { const t = m.at[i][0]; return t ? 7 + 4.6 * t.length : 0; };
  const linea = (xa, ya, xb, yb, cl) =>
    `<line x1="${n(xa, 1)}" y1="${n(ya, 1)}" x2="${n(xb, 1)}" y2="${n(yb, 1)}"${cl || ''}/>`;

  let d = '';
  for (const [i, j, orden] of m.en) {
    let ax = px(m.at[i][1]), ay = py(m.at[i][2]);
    let bx = px(m.at[j][1]), by = py(m.at[j][2]);
    const L = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L;
    const tope = L * 0.37;
    const ra = Math.min(radio(i), tope), rb = Math.min(radio(j), tope);
    ax += ux * ra; ay += uy * ra; bx -= ux * rb; by -= uy * rb;
    if (orden === 2) {
      const ox = -uy * 2.8, oy = ux * 2.8;
      d += linea(ax + ox, ay + oy, bx + ox, by + oy) + linea(ax - ox, ay - oy, bx - ox, by - oy);
    } else d += linea(ax, ay, bx, by);
  }
  if (m.anillo) {
    const [i] = m.anillo, cx = px(m.at[i][1]), cy = py(m.at[i][2]) + U * 0.78, r = U * 0.78;
    void cx;
    let p = '';
    for (let k = 0; k < 6; k++) {
      const a = (k * 60 - 90) * Math.PI / 180;
      p += (k ? 'L' : 'M') + n(cx + r * Math.cos(a), 1) + ' ' + n(cy + r * Math.sin(a), 1);
    }
    d += `<path d="${p}Z"/><circle cx="${n(cx, 1)}" cy="${n(cy, 1)}" r="${n(r * 0.56, 1)}"/>`;
  }
  if (m.abre) {
    const ya = py(m.at[0][2]);
    d += linea(px(x0) + 4, ya, px(m.at[0][1]), ya) +
         linea(px(m.at[1][1]), ya, px(x1) - 4, ya);
  }
  if (m.corchetes) {
    /* Alto fijo alrededor de la cadena, no el alto del dibujo entero: el
     * corchete solo tiene que cruzar la cadena para decir «esto se repite».
     * Estirado hasta los extremos tapaba el anillo del poliestireno. */
    const [ca, cb] = m.corchetes, yc = m.at[0][2], H2 = 1.3;
    const t = py(yc + H2), b = py(yc - H2), g = 7;
    d += `<path d="M${n(px(ca) + g, 1)} ${n(t, 1)}h${-g}v${n(b - t, 1)}h${g}"/>` +
         `<path d="M${n(px(cb) - g, 1)} ${n(t, 1)}h${g}v${n(b - t, 1)}h${-g}"/>` +
         `<text class="rep" x="${n(px(cb) + 4, 1)}" y="${n(b + 2, 1)}">${m.rep}</text>`;
  }
  const txt = m.at.map(([t, x, y]) => t
    ? `<text x="${n(px(x), 1)}" y="${n(py(y), 1)}">${t}</text>` : '').join('');

  return `<svg class="molecula" viewBox="0 0 ${n(an, 0)} ${n(al, 0)}"` +
    ` style="max-height:${H}px" role="img" aria-label="Fórmula estructural de ${nombre}">` +
    d + txt + '</svg>';
}

/* ---------------------------------------------------------------------------
 * Grados de pureza
 *
 * Solo los líquidos en que el grado cambia de verdad el resultado. Poner una
 * barra de «99,5 % y nada más» en los nueve sería ruido: una barra de un solo
 * color no dice nada. Aquí dice algo, y es el aviso de que medir con alcohol
 * de farmacia al 70 % en lugar del de laboratorio no es la misma medida.
 * γ en mN/m a 20 °C; «≈» donde el valor depende del lote.
 * ------------------------------------------------------------------------ */
const GRADOS = {
  'Agua destilada': { nota: 'El agua del grifo trae sales e, sobre todo, restos ' +
      'de jabón de los vasos: la tensión apenas se mueve, pero el ángulo sí.',
    g: [{ n: 'Destilada', gamma: 72.8, p: [['H₂O', 99.99], ['sales disueltas', 0.01]] },
        { n: 'Del grifo', gamma: 72.9, aprox: true,
          p: [['H₂O', 99.95], ['sales disueltas', 0.05]] }] },
  'Etanol absoluto': { nota: 'El etanol y el agua forman un azeótropo al 96 %: ' +
      'por destilación simple no se pasa de ahí, y el absoluto se consigue con ' +
      'un desecante. El del 96 % es más barato y bastante común en el laboratorio.',
    g: [{ n: 'Absoluto (99,5 %)', gamma: 22.1, p: [['etanol', 99.5], ['agua', 0.5]] },
        { n: 'Azeotrópico (96 %)', gamma: 22.8, aprox: true,
          p: [['etanol', 95.6], ['agua', 4.4]] }] },
  'Isopropanol': { nota: 'El de 70 % es el alcohol antiséptico de farmacia. Tiene ' +
      'casi un tercio de agua, y eso le sube la tensión superficial más de dos ' +
      'unidades: no sirve para sustituir al de laboratorio en una medida.',
    g: [{ n: 'Laboratorio (99,5 %)', gamma: 21.7, p: [['isopropanol', 99.5], ['agua', 0.5]] },
        { n: 'Antiséptico (70 %)', gamma: 24.0, aprox: true,
          p: [['isopropanol', 70], ['agua', 30]] }] },
  'Glicerol': { nota: 'La glicerina es higroscópica: un frasco abierto va ' +
      'tomando agua del aire y se va acercando al grado del 85 % sin que se note.',
    g: [{ n: 'Anhidro (99,5 %)', gamma: 63.4, p: [['glicerol', 99.5], ['agua', 0.5]] },
        { n: 'Farmacéutico (85 %)', gamma: 65.7, aprox: true,
          p: [['glicerol', 85], ['agua', 15]] }] },
};
