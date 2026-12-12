# El equipo entero, dentro de una página

`goniometro.html` es un solo archivo que corre la interfaz del instrumento y
los tres ensayos **sin red y sin servidor**. Se descarga a la tablet, se abre
con el navegador y funciona con el avión encendido.

No es una maqueta con pantallazos. Dentro va el mismo lazo cerrado que el
Python:

1. El integrador de Young–Laplace construye la gota a partir de la física.
2. La cámara sintética la dibuja con el desenfoque del objetivo, la
   integración sobre el área del píxel y el ruido del sensor.
3. La medición trabaja sobre esa imagen **sin saber de dónde salió**: línea
   base por centroide del gradiente, borde a subpíxel, ajuste del círculo a la
   franja inferior.
4. La interfaz muestra al lado lo medido y lo verdadero.

Esa comparación es justo lo que no se puede hacer con el equipo armado, y por
eso vale la pena mientras se está desarrollando.

## Qué tan bien mide

Verificado contra verdad de referencia, de 12° a 115° (`web/verificar.py`):

| cámara | peor error |
|---|---|
| HQ, 2028 × 1520 a 4,93 µm/px | 0,50° |
| microscopio USB, 640 × 480 a 15,62 µm/px | 1,01°, y rechaza 2 de 10 casos |

Los tres ensayos, de punta a punta, con la cámara HQ:

| ensayo | medido | real |
|---|---|---|
| A · histéresis | θ_A 37,81° · θ_R 21,83° · H 15,98° | 38,00 · 22,00 · 16,00 |
| B · deslizamiento | α 26,25° · θ 17,6°/48,0° | 26,00 · 17,9/48,2 |
| C · tensión superficial | γ 72,89 mN/m | 72,80 |

El ensayo C es un lazo cerrado de verdad: de la imagen salen `de` y `ds`, de
ahí el factor de forma S, y de S se **invierte** γ integrando Young–Laplace
con γ de prueba hasta que la forma coincide. No hay tabla de nadie en el
camino.

## La pantalla está a tamaño físico

El panel del equipo es un LCD-IPSTOUCH-R7-AT: 1024 × 600 píxeles en 154,21 ×
85,92 mm. El escalado es **distinto en horizontal y en vertical** a propósito,
porque el paso de píxel es 0,1506 × 0,1432 mm y los píxeles son 5,2 % más
anchos que altos. Esa es justo la clase de detalle que se pierde si uno juzga
la interfaz en el monitor del PC.

La página reconoce sola la Galaxy Tab S11 y otras tabletas comunes. Si no
reconoce el dispositivo, se calibra apoyando una tarjeta bancaria sobre el
vidrio.

## El lenguaje visual

Interfaz clara y amable, con el visor como recuadro **oscuro** insertado: la
imagen de la cámara es un campo blanco brillante y un marco oscuro la encuadra
sin cansar la vista en una sesión de quince minutos. Es lo que hacen las
aplicaciones de cámara y de microscopía.

**Una sola regla de qué se toca:** lo que tiene relleno y canto se toca; lo que
no, es un dato. El canto de 0,75 mm bajo el botón es lo que lo hace parecer una
tecla, y al tocarlo se hunde. No es adorno: el panel es capacitivo y no tiene
retorno táctil, así que lo único que confirma que el dedo entró es que algo
cambie en la pantalla.

**La acción ocurre al soltar** dentro del botón; si el dedo se desliza fuera
antes, se cancela. Con un dedo sobre una pantalla de siete pulgadas uno
aterriza torcido y se corrige, y disparar al tocar convertiría cada corrección
en un toque no querido. Lo destructivo hay que mantenerlo 1,2 s. En el
instrumento esto sale gratis: `QPushButton` ya se comporta exactamente así.

**El color dentro del visor significa geometría, no estado.** Magenta lo medido,
ámbar la referencia, y la forma del trazo distingue contorno de tangente de
línea base. Si el contorno fuera ámbar se leería como «atención» y las
tangentes rojas como «falla», que son los colores de estado del resto.

## Archivos

| archivo | qué tiene |
|---|---|
| `tokens.py` | **el único origen** de color, letra, espacio y tacto; genera `tokens.css` y mañana la hoja de Qt |
| `motor.js` | Young–Laplace, gota colgante, cámara sintética, medición, inversión de γ |
| `ensayos.js` | los tres ensayos como secuencias en el tiempo |
| `dibujos.js` | las ilustraciones, generadas desde la física |
| `interfaz.js` | calibración, las cuatro pantallas, la capa de ayuda |
| `archivo.js` | carpetas, nombre, CSV y el teclado en pantalla |
| `logo_eia.png` | el logo de la universidad, con fondo transparente |
| `cascara.html` | el HTML y el CSS |
| `fuentes/` | Lexend, IBM Plex Mono y las griegas, con su licencia y su LEEME |
| `construir.py` | los junta, incrusta las fuentes, y escribe `goniometro.html` |
| `verificar.py` | comprueba los números en un Chromium sin ventana |

## Los tokens van en milímetros

La hoja de estilo de la que viene esto está hecha para un panel de 7 in de
800 × 480, que da unos 5,25 px/mm. El nuestro es de 1024 × 600 en 154,21 ×
85,92 mm: **6,64 px/mm en horizontal y 6,98 en vertical**. El mismo valor en
píxeles sale aquí entre un 26 % y un 33 % más pequeño, y además los píxeles del
panel no son cuadrados, así que un mismo número mide distinto según el eje.

Por eso `tokens.py` lleva todo en milímetros y deriva los píxeles por eje: el
espacio y los radios del horizontal, que es el que decide si tres tarjetas caben
en 1024 px; la letra y las alturas táctiles del vertical, que es el que decide si
se lee y si se alcanza con el dedo.

## Lo que no sobrevive al puerto a Qt

Para no diseñar algo que no se pueda construir en la Raspberry:

| en la página | en PySide6 |
|---|---|
| variables CSS | se generan desde `tokens.py` a una hoja QSS |
| `transform: translateY` del hundido | el canto es el borde inferior real: pasa de 5 px a 0 y el margen superior sube 5 |
| `box-shadow` | no existe en QSS; `QGraphicsDropShadowEffect` rasteriza fuera de pantalla y compite con el lazo de medición. En el equipo se queda el canto duro, que es un borde y es gratis |
| `color-mix()` | precalculado a hexadecimal en `tokens.py` |
| `clip-path` de la palomita | `QPainterPath` |
| `prefers-reduced-motion` | pasa a ser un ajuste del equipo |

`goniometro.html` y `artefacto.html` se **generan**: no se editan a mano.

```
python3 web/construir.py     # arma el archivo único
python3 web/verificar.py     # comprueba que mide bien (necesita playwright)
```

## Lo que este puerto le devolvió al Python

Dos cosas que se vieron aquí primero y que están en el equipo de verdad:

- **D-017**: el borde de la gota se localiza con el centroide del gradiente y
  no con la parábola. Con el microscopio USB el peor error pasó de 2,81° a
  1,37°, y desapareció un salto de 1,8° entre dos gotas casi idénticas.
- **P-05**: queda un sesgo en el lado empinado de las gotas asimétricas con
  poca resolución. En JavaScript está resuelto eligiendo el barrido por lado;
  en Python ese camino no sirve tal cual y está pendiente.

El puerto no es una copia: donde los dos difieren, está anotado en el código y
la razón también.

## Guardar los ensayos

Al terminar, **Guardar** pide primero la carpeta y después el nombre, y escribe
un CSV con una fila por captura más un encabezado de metadatos comentado con
`#`. Las calibraciones usadas van **dentro de cada archivo** y no solo en un
ajuste aparte: si dentro de dos años alguien recalibra la escala, estos datos
siguen siendo interpretables. El botón de carpeta de la barra abre lo guardado.

Aquí el almacenamiento es el del navegador; en el equipo es la microSD. La
forma de los datos es la misma.

### Tres decisiones de compatibilidad con la Raspberry

**El teclado es nuestro.** Qt tiene Qt Virtual Keyboard, pero su licencia es
GPL o comercial, **no LGPL**, y usarla obligaría a publicar todo el proyecto
bajo GPL o a pagar licencia. Un teclado es una rejilla de botones; se dibuja
con `QPushButton` y queda además con nuestras teclas, con su canto y su
hundido, en vez de parecer pegado de otro programa.

**El explorador también.** `QFileDialog` no se opera con el dedo y no respeta
el mínimo táctil. Es una lista de `QPushButton` con el mismo patrón de fila
seleccionable que ya usa la pantalla de preparación.

**Nada de diálogos del sistema.** Borrar se hace manteniendo pulsado 1,2 s, no
con un «¿está seguro?». Un modal encima de un instrumento es torpe y además
los diálogos de Qt no heredan la hoja de estilo sin pelear.

## Lo que la revisión de la interfaz corrigió en la física

La inclinación de la platina estaba **al revés**. Con la platina inclinada
hacia la izquierda la gota baja hacia la izquierda, así que el lado izquierdo
es el de aguas abajo y es el que **avanza**, con el ángulo grande; el derecho
es el de aguas arriba y **retrocede**. El ensayo B lo tenía cambiado, y con él
el sentido del desplazamiento al deslizar: el dibujo mostraba la gota subiendo
la cuesta.

Por eso los dos ángulos del ensayo B ya no se llaman «izquierda» y «derecha»
sino **ángulo de avance (θ_A)** y **ángulo de retroceso (θ_R)**, que es como
los llama la literatura. En el ensayo A sí siguen siendo izquierda y derecha,
porque ahí la gota es simétrica, los dos miden lo mismo y su diferencia es
justamente la comprobación de que el eje óptico está bien alineado.
