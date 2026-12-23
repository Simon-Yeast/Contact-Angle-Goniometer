# Revisión completa · diciembre de 2026

Revisión de punta a punta del código y del contenido. Qué está bien, qué se
arregló durante la revisión, y qué falta.

Para el fondo de cada decisión, `decisiones.md`. Para lo que queda abierto,
`pendientes.md`. Para la pregunta de los microservicios, `arquitectura.md`.

---

## Resumen

| | |
|---|---|
| Estado general | **Sólido.** El software está por delante del hardware |
| Pruebas | 75 Python · 211 navegador · **0 fallos, 0 marcadas como fallo conocido** |
| Bloqueante crítico | **P-05 resuelto durante esta revisión** (D-026) |
| Exactitud, 12°–115° | peor sesgo **0,46°** (microscopio) / **0,51°** (HQ) |
| Repetibilidad entre cuadros | peor dispersión **0,15°** / **0,09°** |
| Meta de D-008 | **0,5° — cumplida por primera vez en todo el rango** |
| Presupuesto | $3.122.618 de $5.500.000 · **57 %** |
| Riesgo mayor que queda | Nada está medido contra **hardware real** |

---

## 1. Lo que se arregló en esta revisión

### P-05, el bloqueante rojo — resuelto

Era el fallo más grave del proyecto: con ángulos altos, el mismo caso medía
bien o daba **entre 134° y 147° fuera cual fuera el ángulo real**, según el
sorteo de ruido. Cinco de cada ocho cuadros fallaban.

**La causa no era el ruido.** `extraer_contorno` recorta la región en la
línea base, y el borde inferior de la silueta es ese corte, no un borde de
gota: ahí dentro es líquido contra líquido y no hay salto de luz. Medido, el
gradiente mediano en esos puntos es **10 frente a 517** en el flanco real. La
línea base se mueve milésimas de píxel entre cuadros, el umbral de Otsu
cambia de fila, y la guarda por altura metía o sacaba **de golpe unos 550
puntos apoyados en una recta horizontal**. El círculo se ajustaba a ellos.

Los tres arreglos están en D-026 y atacan la misma enfermedad: **decisiones
binarias tomadas al filo, que acaba decidiendo el ruido.** Resultado:

| | peor dispersión | peor sesgo | rechazos |
|---|---|---|---|
| microscopio USB | 0,149° | 0,464° | 0 de 80 |
| cámara HQ | 0,086° | 0,511° | 0 de 80 |

Las ocho pruebas marcadas como fallo conocido pasan. No queda ninguna.

### Una sospecha que resultó falsa, y conviene que conste

El ajuste de círculo usa el método de **Kasa**, que está documentadamente
sesgado en arcos cortos — y aquí se ajusta solo el 38 % inferior del perfil.
Parecía el culpable. En una prueba aislada con ruido gaussiano, **Taubin
salía hasta 90 veces mejor a 20°**.

Contra la tubería real **no mejora nada**: da entre 0,02° y 0,14° *peor* en
los catorce casos probados, en las dos ópticas. La razón es que las gotas
reales dan cientos de puntos por franja y el ruido del detector de bordes no
es independiente entre columnas, que era justo lo que suponía la prueba
aislada.

Queda Kasa, y queda escrito para que nadie vuelva a gastar un día en esto.

---

## 2. Lo que está bien

**La arquitectura.** Capa de hardware con implementación real y simulada
inyectada por constructor, y cierre seguro por contexto. Es lo que permite
que las 75 pruebas corran en cualquier portátil sin un cable. Es el activo
más valioso del proyecto y la razón principal para no trocearlo
(`arquitectura.md`).

**La disciplina de las constantes.** `FRANJA = 0.38`, `RMS_MAXIMO_PX = 0.5`,
`ALTO_MINIMO_PX = 45`, y ahora `BORDE_MINIMO_REL = 0.70`: ninguna está
elegida a ojo. Todas llevan al lado la tabla del barrido que las justifica y
el razonamiento de por qué ese punto y no el vecino. Esto es mejor que lo
que se ve en la mayoría de proyectos publicados.

**La física, verificada contra literatura:**

| | en el código | literatura | |
|---|---|---|---|
| γ agua 20 °C | 72,8 mN/m | 72,8 | ✓ |
| ρ agua 20 °C | 998 kg/m³ | 998,2 | ✓ |
| longitud capilar | 2,727 mm | 2,71 | ✓ |

**La base de materiales de la interfaz**, nueve líquidos contrastados uno a
uno: agua 72,8 · glicerol 63,4 · etilenglicol 47,7 · diyodometano 50,8 ·
formamida 58,2 · etanol 22,1 · isopropanol 21,7 · n-hexadecano 27,5 ·
acetona 23,7. **Los nueve coinciden con la literatura.**

**El registro de decisiones.** 26 decisiones con su porqué, incluidas las que
salieron mal. Dentro de seis meses, cuando nadie recuerde por qué la franja
es 0,38, estará escrito.

**Las pruebas de interfaz.** 211 comprobaciones, más una sonda de
desbordamiento y otra que verifica que ningún botón esté muerto.

---

## 3. Lo que falta

Ordenado por lo que más duele.

### 3.1 🔴 Nada está medido contra hardware real

Es el riesgo que domina a todos los demás. Hoy el simulador genera las
imágenes **y** el medidor las mide: es un lazo cerrado. Valida la geometría
del estimador, no la tubería contra imágenes reales. Compresión MJPEG, ruido
de disparo, aberración cromática y viñeteo reales no están representados.

**Y ahora hay una forma barata de romper ese lazo** — ver §4.

### 3.2 🔴 P-01 · La escala real del microscopio

Los 5,21 µm/px son el valor *anunciado*. Todo error en la escala entra
directo en las longitudes. La aguja de 22 G con 0,718 mm de diámetro externo
sirve de patrón de emergencia, pero hace falta un patrón de verdad.

### 3.3 🟠 P-06 · Los dos motores acaban de divergir

La física y la visión están implementadas dos veces, en Python y en
JavaScript. **El arreglo de P-05 entró solo en Python.** Ya pasó antes con el
sentido de la inclinación del ensayo B, que hubo que corregir dos veces por
separado. Esto sube de prioridad: hace falta una prueba que compare los
números de los dos motores y falle si se separan.

### 3.4 🟠 P-05b · El sesgo que queda por encima de 100°

De −0,4° a −0,5°, estable. Ya no es un peligro —un sesgo estable se
caracteriza— pero se come todo el presupuesto de error justo en el rango de
PTFE, que es el corpus de desarrollo.

### 3.5 🟡 Lo mecánico sin cerrar

- **No hay switch que confirme la aguja abajo.** El ensayo A solo puede
  exigir que `ES_SYR_UP` esté liberado. El enclavamiento no existe todavía.
- **Renombrar `ES_LIN_*` a `ES_EMB_*`.** Los nombres actuales suenan al carro
  manual, que es otro mecanismo: quien cablee guiándose por ellos pone los
  switches en el carro equivocado.
- El recorrido útil del émbolo sigue sin especificar.

### 3.6 🟡 Sin medir en la Pi

No hay un solo número de rendimiento tomado sobre la Pi 5: ni cuadros por
segundo, ni latencia de la interfaz, ni consumo. El plan de §4.2 de
`arquitectura.md` depende de medir antes de mover nada.

---

## 4. La oportunidad que apareció al revisar el estado del arte

Hay publicado desde hace días un **conjunto de 20 000 imágenes sintéticas de
gota sésil con ángulos de 20° a 160°**, cada una calculada por Young–Laplace,
así que la etiqueta es exacta por construcción. Incluye máscaras, etiquetas
en CSV, 100 secuencias de absorción y **el código que las genera**. Está bajo
CC BY 4.0, que permite usarlo citando.

Varía exactamente lo que nuestro simulador no varía: fondo, sustrato,
reflejo, aguja, punto de luz, **inclinación de la platina de hasta ±3°**, y
aplica desenfoque, ruido de sensor y **compresión JPEG** a todas.

**Esto rompe el lazo cerrado del §3.1 sin comprar nada y sin esperar al
hardware.** Pasar nuestro `medir()` por esas 20 000 imágenes da una
distribución de error contra verdad independiente, generada por otra gente
con otro código. Es, con diferencia, la acción de mayor valor por esfuerzo
que tiene el proyecto ahora mismo.

> `zenodo.org/records/25303637` — CC BY 4.0.
> En sesiones anteriores Zenodo estaba bloqueado desde el entorno de
> trabajo; esta vez se pudo leer la ficha, aunque no descargar los 2,5 GB.

---

## 5. Lo demás que no estaba en el estado del arte

Dos programas que se acercan más que los ya catalogados. **No pude leer sus
repositorios directamente** —el lector web tenía limitada la tasa de
peticiones a GitHub durante toda la revisión— así que esto sale de las
fichas de búsqueda y hay que confirmarlo:

- **DropIX** (`teeranann/DropIX`), sucesor de CASTA. Python, Tkinter, OpenCV,
  SciPy. Hace **ángulo de contacto, ángulo de deslizamiento y tensión
  superficial**, desde imagen y desde vídeo. Es decir, **los tres ensayos A,
  B y C en un solo programa**. Es la comparación más directa que existe.
- **LibreDrop** (`ohlincha/libredrop`). Ángulo de contacto sobre imágenes
  **retroiluminadas de vista lateral**, que es exactamente nuestra
  configuración óptica. Validado sobre gotas sintéticas de ángulo conocido y
  sobre grabaciones reales de un goniómetro Ossila entre 17° y 90°. En
  desarrollo temprano.

---

## 6. Qué haría, en orden

1. **Descargar el conjunto de Zenodo y pasar `medir()` por él.** Rompe el
   lazo cerrado. No cuesta dinero y no espera al hardware. (§4)
2. **Cerrar P-06**: la prueba que compara los dos motores. Ahora están
   divergentes y es cuestión de tiempo que alguien arregle uno y deje el otro.
3. **Prueba de la regla de dependencia** entre módulos. Treinta líneas, y es
   el paso que la literatura pone antes de cualquier troceo. (`arquitectura.md` §4.1)
4. **P-01**, en cuanto haya equipo: medir los µm/px reales.
5. **Renombrar `ES_LIN_*` → `ES_EMB_*`** antes de que alguien cablee.
6. **Perfilar en la Pi 5** antes de decidir nada sobre hilos o procesos.
7. P-05b, el sesgo por encima de 100°, con datos reales en la mano.
