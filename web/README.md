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
| microscopio USB, 640 × 480 a 15,62 µm/px | 1,01°, y rechaza por debajo de 30° |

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

## Archivos

| archivo | qué tiene |
|---|---|
| `motor.js` | Young–Laplace, gota colgante, cámara sintética, medición, inversión de γ |
| `ensayos.js` | los tres ensayos como secuencias en el tiempo |
| `ayuda.js` | las ilustraciones del paso a paso, dibujadas en SVG por código |
| `interfaz.js` | calibración, las cuatro pantallas, la capa de ayuda |
| `cascara.html` | el HTML y el CSS |
| `construir.py` | los junta en `goniometro.html` |
| `verificar.py` | comprueba los números en un Chromium sin ventana |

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
