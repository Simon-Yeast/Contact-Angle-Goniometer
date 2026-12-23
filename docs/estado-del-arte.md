# Qué hace la gente que ya resolvió esto

Revisión de implementaciones libres, conjuntos de imágenes públicos y métodos
publicados para medir ángulo de contacto por análisis de imagen, hecha para
contestar tres preguntas concretas:

1. ¿Qué hacen distinto los programas que ya funcionan, y qué de eso explica
   los fallos que han salido aquí?
2. ¿Hay conjuntos de imágenes libres que sirvan para validar o para entrenar?
3. ¿Hace falta aprendizaje automático, y puede entrenarse con el simulador?

**Resumen corto:** el método que usamos es el estándar y no hay que cambiarlo.
Lo que falta no es un algoritmo mejor sino tres defensas que los programas
maduros tienen y nosotros no teníamos. Para aprendizaje automático, los
conjuntos públicos existen y son buenos, pero para este instrumento el
aprendizaje no es donde está el problema.

---

## 1. Qué hay publicado y libre

| Programa | Qué hace | Método de ajuste | Por qué nos interesa |
|---|---|---|---|
| **Sessile.drop.analysis** (mvgorcum) — [GitHub](https://github.com/mvgorcum/Sessile.drop.analysis), [drop-analysis.com](https://www.drop-analysis.com/) | Gota sésil: ángulo, volumen y velocidad de la línea de contacto, desde cámara o vídeo | Ajuste al contorno con una franja sobre la línea base | **Es el más maduro y mantenido.** Su ajuste «Edgepixels to fit» es exactamente nuestra franja de D-016 |
| **DropPy** (Orella et al., MIT) — [GitHub](https://github.com/michaelorella/droppy) | ADSA clásico, alto rendimiento, mínima intervención | **Young–Laplace al perfil completo** | Revisado por pares; es el patrón contra el que compararnos |
| **4S-SROF** (Shumaly et al., *Langmuir* 2023) — [PyPI `SFOF4S`](https://pypi.org/project/SFOF4S/) | Gotas **deslizando sobre plano inclinado** | Polinomio por 4 segmentos sobre imagen superresuelta | **Es nuestro ensayo B.** Instalable con pip |
| **Drop_Shape_Detection** (braschke) — [GitHub](https://github.com/braschke/Drop_Shape_Detection) | Gotas en sustratos **inclinados, con plano de reflexión** | Ajustes polinómicos y lineales | Usa el reflejo especular para la línea base, que es nuestro método preferido (contexto §10.4) |
| **OpenDrop** | Gota pendiente y sésil | Young–Laplace | Ya era la referencia del proyecto (contexto §9.3). GPL-3.0 |
| **Dropen3** | Ángulo estático, histéresis, impacto | Varios | Declara explícitamente que **no está validado**. Útil como lectura, no como referencia |

### Lo que confirman

- **La franja sobre la línea base es el método estándar.** El ajuste
  «Edgepixels to fit» de Sessile.drop.analysis es la misma idea que D-016.
  No inventamos nada raro y no hay que cambiar de enfoque.
- **Por encima de 90° todo el mundo empeora.** El trabajo de *Langmuir* 2023
  reporta mejoras del **21 % por debajo de 90° y del 33 % por encima**, lo
  que dice que el caso difícil de todos es el nuestro.
- **Los errores publicados del ajuste polinómico llegan a 5°** y dependen
  mucho de la resolución. Nuestros 0,48° en banco son con imágenes
  sintéticas limpias; no son comparables todavía.

---

## 2. Por qué fallaba lo nuestro, a la luz de esto

El fallo de P-05 —el perfil admite ~550 puntos espurios y el círculo se
ajusta a ellos— no se arregla cambiando de método. Se arregla con tres
defensas que los programas maduros tienen:

**a) Contorno conectado en vez de barridos independientes.** DropPy y
Sessile.drop.analysis sacan **un contorno cerrado** y luego lo cortan por la
línea base. Un contorno conectado no puede saltar al borde del sustrato ni a
la aguja. Nuestro Python barre filas o columnas por separado con un umbral, y
un umbral puede admitir una región entera cuando el ruido cambia unos pocos
niveles de gris.

**b) Rechazo de atípicos antes de ajustar.** Un ajuste de mínimos cuadrados
a un círculo **no tiene ninguna resistencia a atípicos**: un grupo de puntos
malos arrastra el ajuste entero. Ajustar, descartar lo que se aleje más de
k·residuo, y reajustar es barato y habría bastado.

**c) Que el residuo decida.** Esta es la que más duele, porque el dato ya
estaba. Calculábamos el residuo del ajuste, lo mostrábamos en pantalla y lo
guardábamos en el CSV, pero **no invalidaba nada**: la medición de 137,72°
contra 90° salía con `valido=True` y un residuo de 22,45 px.

> **Ya está puesta.** Medido sobre 180 casos (dos ópticas, diez ángulos, tres
> volúmenes, tres sorteos de ruido): los ajustes correctos no pasan de
> **0,129 px** de residuo y los erróneos tienen mediana **18,91**. Con el
> umbral en 0,5 px se atrapan **53 de 59 fallos sin rechazar ni una medición
> buena**, y el peor error que se cuela baja de **47° a 1,12°**. Deja de ser
> un peligro y pasa a ser un problema de calidad.

**Y hay una pista más, de casa.** El mismo barrido en el motor de JavaScript
da 0,48° de peor error y mide 10 de 10 casos con ruido independiente: **el
fallo es solo del Python.** La diferencia es que el JavaScript calcula
**dos barridos** —por columnas y por filas— y se queda con el que más puntos
consigue en la franja, en vez de decidirlo con una regla a priori. El Python
hace una sola extracción. Portar esa selección es el camino más corto, y ya
se intentó una vez y se revirtió porque el contorno de Python arrastra el
tramo basal horizontal: es decir, hay que hacer (a) antes que nada.

---

## 3. Conjuntos de imágenes públicos

| Conjunto | Contenido | Para qué sirve |
|---|---|---|
| **Sliding drops** (Shumaly et al., *Langmuir* 2023) | **14 000 imágenes** de gotas deslizando sobre plano inclinado, en condiciones variadas | Es el ensayo B. El más valioso para nosotros |
| **Instance Segmentation for Droplet** ([IEEE DataPort](https://ieee-dataport.org/documents/instance-segmentation-droplet-through-sessile-drop-technique)) | 420 imágenes reales de gota sésil + 1 008 aumentadas | Segmentación. Acceso abierto; la licencia concreta no está declarada en la página |
| **Kabir y Garg** (*Sci. Rep.* 2023) | 3 375 imágenes de referencia con iluminación frontal variable | Modelo CNN «poco sensible a los bordes», estable ante desenfoque gaussiano |
| **SIMO** (arXiv 1909.05943) | Gotas **sintéticas** con ruido y suavizado gaussianos | Mismo enfoque que nuestro simulador. Útil para comparar métodos, no para validar contra la realidad |

**Lo que se puede hacer sin esperar al hardware:** descargar el conjunto de
gota sésil y pasarle nuestro pipeline. Son imágenes reales, con sus
iluminaciones y sus defectos, y dirían en un día lo que el simulador no puede
decir nunca.

---

## 4. ¿Hace falta aprendizaje automático?

**Para medir el ángulo, no.** El estado del arte en exactitud sigue siendo el
ajuste físico: ADSA y Young–Laplace. El aprendizaje automático aparece en la
literatura resolviendo problemas **auxiliares**, no el ajuste:

- **Superresolución**, cuando la gota ocupa pocos píxeles del encuadre. En el
  trabajo de *Langmuir* la gota medía 170×80 px dentro de una imagen de
  1280×1024. **Nuestro caso es el contrario:** la gota llena el campo de
  10 mm, y a 5,21 µm/px una gota de 10 µL a 12° mide 72 px de alto. No
  tenemos ese problema.
- **Segmentación**, cuando el fondo es sucio. Nosotros tenemos
  retroiluminación controlada, difusor opal y LED verde: es el caso fácil.
- **Línea base**, que la literatura reconoce como el problema difícil de
  verdad (contexto §10.4). **Aquí sí tendría sentido**, y es el único sitio.

**Dicho de otro modo:** nuestro problema es numérico, no perceptivo. Meter una
red donde falla un ajuste de mínimos cuadrados sin resistencia a atípicos es
tapar un defecto con una capa más opaca.

### Y sobre entrenar con el simulador

**La intuición de que 100 imágenes propias son pocas es correcta**, y el
instinto de desconfiar del simulador como fuente de entrenamiento también.
La razón es concreta y tiene nombre: **la brecha simulación–realidad**.

Un modelo entrenado con nuestras imágenes sintéticas aprendería las
particularidades del renderizador, no las de un microscopio:

| Nuestro simulador | Un microscopio USB real |
|---|---|
| Ruido uniforme, independiente de la señal | Ruido de disparo, proporcional a √señal: el fondo claro es más ruidoso que la gota |
| Borde perfectamente simétrico | Borde asimétrico por difracción, desenfoque y diafonía entre fotositos |
| Sin distorsión ni aberración cromática | Las dos, y notables a este aumento |
| Sin compresión | Casi siempre MJPEG, con bloques de 8×8 que atacan justo la localización subpíxel |
| Fondo perfectamente uniforme | Viñeteo y falta de uniformidad del difusor |

Esa lista es también la razón por la que **no conviene añadir grano,
distorsión y aberración inventados al simulador**: haría la imagen más
creíble sin hacerla más válida, y acabamos de ver lo que cuesta eso. Un ruido
inventado ya nos escondió un fallo de 47°. Esas degradaciones se añaden
**cuando se midan del microscopio real**, y entonces sirven para un análisis
de sensibilidad —cuánto cuesta cada una— que sí es ciencia.

Si en algún momento se entrena algo, el camino sano es el que ya conoces de
los tumores: **preentrenar con lo sintético y afinar con lo real**, no
entrenar solo con lo sintético.

---

## 5. Qué haría, en orden

1. **Arreglar la extracción del perfil** (P-05): contorno conectado, cortado
   por la línea base, y rechazo de atípicos antes de ajustar. Sin datos
   nuevos, sin entrenar nada, determinista. Es la causa raíz.
2. **Comparar contra DropPy y Sessile.drop.analysis** sobre las mismas
   imágenes. Es gratis, es lo que pide §13 paso 4 del contexto, y convierte
   «creemos que mide bien» en «mide lo mismo que dos implementaciones
   publicadas». **Ojo con lo que ya avisa la auditoría:** OpenDrop y DropPy
   usan Young–Laplace, así que con un ajuste al perfil completo el criterio
   de ±0,5° es inalcanzable y se perderían días buscando un fallo que no
   existe. La comparación hay que hacerla con el mismo método.
3. **Pasar el pipeline por el conjunto de gota sésil del IEEE DataPort.**
   Imágenes reales, hoy, sin hardware.
4. **Medir la escala del microscopio** (P-01) y tomar imágenes propias. Con
   cincuenta imágenes reales se sabe más que con diez mil sintéticas.
5. **Solo entonces**, y solo para la línea base, considerar un modelo
   afinado sobre los conjuntos públicos.

---

> **Nada de esto se ha descargado ni usado todavía.** Los conjuntos y los
> programas se localizaron por búsqueda; no se bajó ninguna imagen ni se
> entrenó nada. Desde el entorno donde se trabaja, **zenodo.org e
> ieee-dataport.org están bloqueados** por la configuración de red, y GitHub
> sí es accesible. Para traer un conjunto hay que permitir esos dominios en
> claude.ai (Ajustes → Capacidades) o descargarlos en el PC y subirlos.

*Revisión de diciembre de 2026. Las implementaciones y los conjuntos citados
se consultaron por búsqueda web; los enlaces a GitHub no se pudieron abrir
directamente por límite del servicio de descarga, así que los detalles de
método provienen de las descripciones de los repositorios y de los artículos,
no de leer el código. Antes de copiar una técnica concreta, conviene abrir el
código y confirmarla.*

---

# Apéndice · diciembre de 2026

Segunda pasada. Tres cosas que no estaban en la tabla de arriba.

## El conjunto de imágenes que faltaba

**20 000 imágenes sintéticas de gota sésil, de 20° a 160°**, cada una
calculada por Young–Laplace, con la etiqueta exacta por construcción.
Reparto 80/10/10, más 100 secuencias de absorción de 20 cuadros. Incluye
máscaras binarias, `labels.csv` y **el código generador** (`droplet_gen.py`
y un cuaderno). Licencia **CC BY 4.0**. 2,5 GB.

> zenodo.org/records/25303637

Varía fondo, sustrato, reflejo, aguja y punto de luz; mete **inclinación de
platina de hasta ±3°**; y aplica desenfoque, ruido de sensor y **compresión
JPEG** a todas las imágenes.

**Por qué importa más que ningún otro hallazgo de este documento.** Es casi
exactamente lo que hace nuestro `sintetica.py`, pero escrito por otra gente
con otro código. Hoy nuestro simulador genera las imágenes y nuestro medidor
las mide: un lazo cerrado que valida la geometría del estimador, no la
tubería. Pasar `medir()` por estas 20 000 imágenes da una distribución de
error contra una verdad **independiente**, sin comprar nada y sin esperar al
hardware. Y trae justo lo que nuestro simulador no tiene: compresión JPEG e
inclinación de platina.

Para el ensayo B hay además las secuencias de absorción, que es un fenómeno
que no simulamos.

## Dos programas más cercanos que los ya catalogados

**Aviso:** no se pudieron leer sus repositorios directamente. El lector web
tuvo limitada la tasa de peticiones a GitHub durante toda la revisión, y la
herramienta de línea de órdenes solo alcanza repositorios adjuntos a la
sesión. Lo de abajo sale de las fichas de búsqueda y **hay que confirmarlo
antes de apoyarse en ello**.

| Qué es | Por qué importa |
|---|---|
| **DropIX** ([`teeranann/DropIX`](https://github.com/teeranann/DropIX)), sucesor de CASTA. Python · Tkinter · OpenCV · SciPy | Hace ángulo de contacto, **ángulo de deslizamiento** y tensión superficial, desde imagen y vídeo: **los tres ensayos A, B y C en un solo programa**. Es la comparación más directa que existe con el alcance completo de este proyecto |
| **LibreDrop** ([`ohlincha/libredrop`](https://github.com/ohlincha/libredrop)) | Ángulo de contacto sobre imágenes **retroiluminadas de vista lateral**, que es exactamente nuestra óptica. Validado sobre gotas sintéticas de ángulo conocido **y** sobre grabaciones reales de un goniómetro Ossila de 17° a 90°. En desarrollo temprano |

Lo que conviene mirar de cada uno, cuando se pueda:

- De **DropIX**, cómo resuelve el ángulo de deslizamiento: es nuestro ensayo
  B, el que más nos ha costado, y el que tuvimos invertido de sentido.
- De **LibreDrop**, qué error declara entre 17° y 90° contra el Ossila. Es
  la única cifra publicada que compara un método libre contra un goniómetro
  comercial sobre la misma óptica que usamos.
