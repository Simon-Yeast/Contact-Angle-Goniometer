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
