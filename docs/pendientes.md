# Pendientes bloqueados

Lo que queda abierto, con lo que desbloquea cada cosa. Son de dos clases:

- **P-01 a P-04** no se pueden resolver escribiendo código: necesitan una
  medición con el equipo, conseguir una pieza o un dato del asesor.
- **P-05 y P-06** sí son trabajo de código, pero no bloquean nada y
  conviene tenerlos a la vista para no tocar esas partes sin recordarlos.

Las decisiones ya tomadas están en [`decisiones.md`](decisiones.md), y la
auditoría del código en [`auditoria.md`](auditoria.md).

---

## P-01 · Medir la escala real del microscopio USB 🔴

**Qué hacer:** fotografiar un patrón de escala micrométrico con el
MICRO600X-USB, al enfoque y la distancia de trabajo reales, y contar
cuántos píxeles ocupa una distancia conocida.

**Por qué está bloqueado:** hace falta el microscopio y el patrón
micrométrico. El patrón es uno de los tres "consumibles" que
probablemente no estén en el almacén de la universidad (contexto §15.2).

**Por qué importa.** Hay **tres escalas distintas** circulando en los
documentos y ninguna está medida:

| Fuente | Escala | Equivale a |
|---|---|---|
| §4.1, columna "px alto · USB" | 12,5 µm/px | 800 px |
| §4.4 | 15,6 µm/px | 640 px |
| §4.1, columna "px alto · HQ" | 4,2 µm/px | 2381 px |
| §4.3 y D-008 | 4,93 µm/px | 2028 px (IMX477 binned 2×2) |

El microscopio se anuncia como "1080p", que daría 5,2 µm/px. Los
15,6 µm/px asumen que el sensor real es de 640 px y que el 1080p es
interpolado — común en microscopios USB baratos, pero **no verificado**.
Es un factor 3.

**No hace falta el patrón para responder lo que importa.** Lo que decide
todo es si el número cae cerca de 5,2 o de 15,6 µm/px, y eso es un factor 3.
Una aguja roma 22G mide **0,718 mm de diámetro exterior** con una tolerancia
del 1,7 %: enfocarla, contar su ancho en píxeles y dividir ya separa los dos
mundos con margen de sobra. El patrón micrométrico sigue haciendo falta para
la calibración definitiva, pero no para tomar la decisión de compra.

El procedimiento completo está en [`porte-pi.md`](porte-pi.md).

**Qué desbloquea:**

1. El presupuesto de error óptico completo (D-008).
2. **Si la franja de ajuste de D-016 tiene altura suficiente.** Con el
   20–30% inferior de una gota de 5 µL a 10° sobre vidrio, la franja mide
   0,081 mm: son 5 px a 15,6 µm/px y 16 px a 4,93 µm/px. Decide si el
   método funciona con la cámara de desarrollo o solo con la HQ.
3. Las dos columnas de píxeles de §4.1, que hay que recalcular desde un
   único número.
4. Si el campo de visión de 10 mm es alcanzable.
5. **Si hace falta comprar la cámara HQ.** Ver D-018: medido en el banco,
   el microscopio a 5,21 µm/px empata con la HQ. Si el 1080p es real, los
   $642.091 de la óptica definitiva ya no se justifican por resolución.

> **Mientras esté sin medir:** el pipeline de visión se puede escribir,
> pero la escala va en configuración y **no se acepta ningún número
> teórico** (mismo principio que D-005 para µL/micropaso). Conviene medir
> antes de ajustar umbrales que dependan de la escala.

---

## P-02 · Conseguir la iluminación lateral por fuera de la orden 🟠

**Cambió el 12 de diciembre.** Ya no hay ventana para una orden nueva por
parte de la universidad, así que **esto deja de ser una decisión de compra
institucional**: la tira LED hay que conseguirla aparte. Deja de bloquear
nada del cronograma de la orden y pasa a ser un pendiente de montaje.

**Qué hace falta:** una tira o barra LED pequeña, difusa, para iluminar la
gota desde el lado.

**Por qué vale la pena conseguirla.** §10.4 lista tres métodos para colocar
la línea base y llama al primero **"el más robusto"**:

1. **Reflejo especular** — con luz lateral tenue la gota se refleja en el
   vidrio; cuando gota y reflejo son simétricos, el eje óptico está en el
   plano de la superficie. **Necesita luz lateral.**
2. Calibración persistente — la placa va siempre en la misma ranura
   mecanizada, así que la línea base casi no cambia.
3. Ajuste manual táctil — dos puntos arrastrables sobre el video.

Sin luz lateral quedan el 2 y el 3, que la literatura considera menos
robustos, y el apartado abre diciendo que **la colocación automática falla
con frecuencia**. La línea base es la fuente de error dominante: con ±2 px
de error, entre 0,14° y 0,42° de error angular según la gota (§4.2).

**Lo que ya está resuelto y no hay que volver a comprar:**

- 4× MOSFET STP36NF06L, para atenuar una barra LED por PWM.
- GPIO13 libre, con **PWM1 por hardware** (§14).

O sea, falta **solo la tira**. El canal de atenuación está pagado y cableado
en el diseño.

**Qué sirve.** Cualquier tira LED de 12 V o 5 V de densidad alta, blanca,
cortada a unos 3–4 cm y con un difusor por delante (basta acrílico opal o
papel vegetal). Lo que importa es que sea **difusa y tenue**: una fuente
puntual da un reflejo con brillos que confunde la detección en vez de
ayudarla. Si es de 12 V se cuelga del mismo riel de la fuente; si es de 5 V,
del buck, y en los dos casos el MOSFET va igual.

**Mientras no esté:** el método 2 funciona y es el que usa el código hoy. La
luz lateral es una mejora de robustez, no un requisito para medir.

---

## P-03 · Datos del proyecto que faltan 🟡

De contexto §18.3, todavía sin definir:

| Dato | Para qué hace falta |
|---|---|
| Fechas: hitos de la tesis, entrega del prototipo, presentación | Priorizar qué se termina primero |
| Exactitud y repetibilidad objetivo **del asesor** | D-008 las fijó el equipo; si el asesor fija otras, mandan las suyas |
| Qué líquidos y qué superficies para validar | Define el corpus de desarrollo y los patrones a conseguir |
| Requisitos del asesor más allá de la mantenibilidad | Pueden cambiar decisiones ya tomadas |

---

## P-04 · Verificaciones que necesitan el equipo armado 🟡

| Qué | Decisión asociada |
|---|---|
| Corriente por el opto de ENA en los cuatro estados (≥ 8 mA) | D-015 · se supuso 270 Ω internos en el TB6600 y los clones varían |
| Overlay y número de `pwmchip` del PWM en GPIO12 | D-010 |
| Que el GY-91 reporte MPU9250 o MPU6500 (`Gy91.chip`) | — |
| Polaridad real de los módulos ENDSTOP-1 | [`pines.md`](pines.md) |
| Recorrido útil del émbolo, para el límite por software | auditoría A-09 |
| Husillo: una sola cresta de rosca vista de frente | §18.2 · si son cuatro, avanza 8 mm/vuelta y hay que devolverlo |
| Distancia entre centros de la correa: 58,6 mm en CAD | §18.2 · si no alcanza, pedir la de 280 mm |
| Temperatura de la carcasa de la fuente tras una hora | §18.2 · si pasa de 60 °C, revisar ventilación |

## P-05 · La extracción del perfil se cae con ángulos altos ✅ RESUELTO

**Resuelto el 22-12-2026.** Ver D-026. Resumen de la causa y la cura:

La causa no era sensibilidad al ruido. `extraer_contorno` recorta la región
en la línea base, y el **borde inferior de la silueta es ese corte**, no un
borde de gota: ahí dentro es líquido contra líquido y no hay salto de luz.
Medido, el gradiente mediano en esos puntos es 10 frente a 517 en el flanco
real, un factor de cincuenta. La línea base se mueve milésimas de píxel entre
cuadros, el umbral de Otsu cambia de fila, y la guarda por altura metía o
sacaba **de golpe unos 550 puntos apoyados en una recta horizontal**. El
círculo se ajustaba a ellos y devolvía entre 134° y 147° fuera cual fuera el
ángulo real.

Tres arreglos, todos contra la misma enfermedad —una decisión al filo que
decide el ruido:

1. Cada punto del contorno tiene que estar sobre un borde real: se exige
   contraste de al menos 0,70 veces el contraste mediano del propio contorno.
2. La banda excluida junto a la base se ancla a la **fila entera** del
   recorte, no al `y_base` fraccionario. Comparando contra el fraccionario,
   la frontera caía en mitad de una fila y un temblor de milésimas metía o
   sacaba cuatro puntos que movían la medida medio grado.
3. **Se elimina la elección de método.** El contorno pasa a ser el camino
   principal para todos los ángulos; el barrido por columnas queda de
   respaldo sin OpenCV. Elegir según si la gota «sobresale» era otro test
   binario que el ruido volteaba a 60°.

Resultado sobre 12°–115°, ocho sorteos de ruido por ángulo, sin un solo
rechazo:

|                  | peor dispersión | peor sesgo |
|------------------|-----------------|------------|
| microscopio USB  | 0,149°          | 0,464°     |
| cámara HQ        | 0,086°          | 0,511°     |

Es la primera vez que se cumple la meta de 0,5° de D-008 en todo el rango y
con las dos ópticas. Las ocho pruebas que estaban marcadas como fallo
conocido pasan; no queda ninguna.

**Lo que NO arregla:** el sesgo de −0,4° a −0,5° por encima de 100°, que es
estable y es P-05b. Y deja el motor de JavaScript **divergente**: el arreglo
está solo en Python. Ver P-06, que acaba de subir de prioridad.

---

## P-05b · Sesgo del lado empinado con poca resolución 🟠

**Qué pasa.** Después de D-017 queda un sesgo de hasta −1,4° en el lado
**empinado** de una gota asimétrica medida con el microscopio USB. Con la
cámara HQ no aparece: el peor caso se queda en 0,44°. Es un problema de
cuántos píxeles tiene la franja de ajuste de ese lado, no del estimador.

**Por qué pasa.** Cerca del punto de contacto, el lado empinado avanza más en
y que en x, así que el barrido por columnas le deja pocos puntos y mal
repartidos. El lado tendido, en la misma gota, queda perfecto. Una sola
decisión de barrido para los dos lados tiene que equivocarse en uno.

**Lo que se intentó y no sirvió.** Elegir el barrido **por lado**, quedándose
en cada lado con el conjunto de puntos que más caigan en su propia franja. En
el puerto a JavaScript esto funciona y lleva el lado empinado de −9,2° a
−0,2°, porque allí el conjunto alternativo es un barrido por filas que da
puntos del flanco. En Python el conjunto alternativo es `extraer_contorno`,
que traza la **silueta completa** e incluye el tramo horizontal pegado a la
base; ajustar un círculo a eso da +119°. Para usarlo por lado habría que
filtrar primero ese tramo basal, y eso no está hecho.

**Qué haría falta.** O bien un barrido por filas propio en Python —el
equivalente del que ya funciona en JavaScript—, o filtrar la silueta para
quedarse sólo con el flanco. Lo segundo es menos código pero más frágil.

**Cuánto corre.** No bloquea: con la cámara HQ, que es la que va en el equipo,
el error está dentro del presupuesto. Pega sólo si en algún momento se decide
medir en serio con el microscopio USB, y en el ensayo B, que es el único que
produce gotas asimétricas.

---

## P-06 · La física está implementada dos veces 🟡

**Qué pasa:** el motor de Young–Laplace, la cámara sintética, la medición y
las tres secuencias existen en **Python** (`src/goniometro/`, lo que corre en
la Raspberry) y en **JavaScript** (`web/`, para que la interfaz funcione en
una tablet sin red). Son dos implementaciones de lo mismo.

**Por qué están las dos.** El puerto a JavaScript no fue un capricho: es lo
que permite ver y tocar la interfaz sin PC y sin conexión. Y de rebote
encontró dos defectos reales del Python, D-017 entre ellos, porque
reimplementar algo obliga a entenderlo.

**Lo que cuesta:** el sentido de la inclinación del ensayo B estaba al revés
y **hubo que corregirlo dos veces, por separado**. La próxima vez puede
corregirse en una sola y quedar la otra mal sin que nadie se entere.

**Qué haría falta:** una prueba que corra el JavaScript en un Chromium sin
ventana y **compare sus números contra los de la suite de Python**, no contra
valores escritos a mano. `web/verificar.py` ya corre el JavaScript e imprime
los resultados, pero la comparación hoy es a ojo.

**Cuánto corre:** no bloquea nada. Pero conviene antes de tocar la física
otra vez.

---

## P-07 🟠 Que la memoria USB se monte sola en el equipo

**Qué falta:** comprobar en el Pi que al enchufar una memoria aparezca montada
bajo `/media`, y arreglarlo si no.

**Por qué no está resuelto:** en Raspberry Pi OS con escritorio, quien monta
automáticamente es el gestor de archivos. El equipo va a arrancar **en modo
quiosco**, con la interfaz a pantalla completa y sin sesión de escritorio, y
entonces no hay nadie que lo haga: el volumen existe para el núcleo pero no
tiene punto de montaje, y `/proc/mounts` no lo muestra.

**Qué hay que hacer**, por orden de preferencia:

1. Instalar `udisks2` y un agente de montaje de usuario (`udiskie` es lo
   habitual) lanzado junto con la interfaz. Es lo más parecido a lo que pasa
   con escritorio y no pide reglas a medida.
2. Si eso no cuaja en quiosco, una regla de udev que monte en
   `/media/gonio/<etiqueta>` con `systemd-mount --no-block --automount=yes`.

**Lo que ya está hecho y no depende de esto:** `almacenamiento.volumenes_de()`
lee `/proc/mounts` y filtra por `/sys/block/<disco>/removable`, con pruebas.
En cuanto algo monte, la interfaz ve la memoria sin cambios. Y `expulsar()`
usa `udisksctl unmount`, que necesita `udisks2` de todas formas, así que la
opción 1 cubre las dos cosas.

**Cuánto corre:** no bloquea el porte de la interfaz. Sí bloquea que un
estudiante pueda llevarse sus ensayos, que es la razón de haber hecho todo
esto.

---

## P-08 · La reja de RMS es ciega a los errores de geometría 🟠

**Descubierto al probar el arnés de validación de Zenodo**, con un conjunto
falso construido a propósito mal: se redimensionaron las imágenes de forma
**anisótropa**, aplastándolas en vertical.

El resultado es la parte que importa:

| θ real | θ medido | error | RMS |
|---|---|---|---|
| 45° | 36,6° | −8,4° | **0,03 px** |
| 130° | 141,8° | +11,8° | **0,04 px** |

**Catorce grados de error con un ajuste perfecto.** La reja los deja pasar
todos, y es correcto que lo haga: `RMS_MAXIMO_PX` mide **lo bien que el
perfil se ajusta a un círculo**, no si el círculo responde la pregunta. Un
perfil cortado por una línea base equivocada, o una imagen con la relación de
aspecto alterada, sigue siendo un arco perfectamente circular. La reja no
puede verlo ni podría.

Dicho de otra forma: la reja protege contra **extracciones malas**, no contra
**geometrías malas**. Son dos familias de fallo y hoy solo una está cubierta.

En el mismo caso, `detectar_linea_base` devolvió 280 px cuando la verdad
estaba en 395, sin quejarse. Busca el gradiente más fuerte por debajo de un
tercio de la altura y se queda con el que encuentre; si el sustrato no está
ahí, devuelve otra cosa con total confianza.

**Qué haría falta**, en orden de lo que más protege por lo que menos cuesta:

1. **Comprobar la relación de aspecto contra la configuración.** Si la imagen
   que llega no tiene las proporciones que declara la óptica configurada,
   negarse a medir. Son cuatro líneas y mata toda esta familia de errores.
2. **Un cordura sobre la línea base**: que caiga dentro del tercio inferior y
   que el contraste a ambos lados sea el esperado de un sustrato. Hoy puede
   devolver cualquier fila sin avisar.
3. **Una segunda medida independiente como testigo.** La altura y la base de
   la gota dan θ por geometría del casquete, sin ajustar nada. Si ese número
   y el del ajuste no concuerdan, algo está mal aunque las dos cosas por
   separado parezcan sanas.

Lo 1 y 2 protegen contra lo que ya se vio. Lo 3 protege contra lo que no se
ha visto todavía, que es lo que de verdad hace falta cuando el equipo esté
midiendo líquidos de verdad y nadie tenga la verdad de referencia al lado.

---

## P-09 · La línea base se rompe con la platina inclinada 🔴

**El hallazgo de la primera validación independiente.** Hasta ahora el
simulador generaba las imágenes y el medidor las medía, así que esto no
podía aparecer. Medido sobre 100 imágenes reales del conjunto de Zenodo,
de las que la mitad llevan inclinación de platina de hasta 3°:

| | aceptadas | \|Δ\| mediana de la línea base |
|---|---|---|
| sin inclinar (48) | 95,8 % | **0,63 px** |
| inclinadas (52) | **17,3 %** | **145,58 px** |

No se degrada: **encuentra otra cosa.** Y si se le da la línea base exacta,
las inclinadas pasan a 0,363° de error medio, el mejor de todos los grupos.
**El estimador de ángulo aguanta la inclinación perfectamente; lo que falla
es solo el detector del sustrato.**

**Por qué importa aquí más que en cualquier otro goniómetro: el ensayo B
inclina la platina a propósito.** Medir el ángulo de deslizamiento es
producir exactamente las imágenes que rompen al detector.

**El mecanismo, medido.** Con 2,58° de inclinación el sustrato se desplaza
±13 px entre el centro y el margen. `detectar_linea_base` promedia los 40
píxeles de cada margen, así que el escalón se emborrona sobre 26 px y su
gradiente cae a **1,9**. El relleno que deja la rotación en las esquinas de
la imagen tiene gradiente **15,2**. Gana el falso, y se devuelve sin la
menor señal de duda.

### Lo que se probó, con sus números

Un detector por **bandas a lo ancho** con ajuste de recta por mediana de
pendientes (Theil–Sen), usando el gradiente **con signo** —el sustrato
oscurece hacia abajo, el relleno de la esquina aclara, así que el signo los
distingue:

| | nuestro simulador | Zenodo, inclinadas |
|---|---|---|
| método actual (márgenes) | **< 0,05 px** | 145,58 px |
| método por bandas | **21,98 px** | **1,10 px** |

Cada uno gana donde el otro pierde, y la razón es clara: en nuestras
imágenes la gota es ancha y tapa **más de la mitad** de las bandas, así que
la mediana vota con las bandas equivocadas. En las de Zenodo la gota ocupa
del 35 % al 75 % del ancho y quedan bandas limpias de sobra.

Una banda que pilla la gota no se equivoca por ruido: ahí abajo es gota
oscura sobre sustrato oscuro, **no hay escalón que encontrar**, y la banda
devuelve el borde superior de la gota. Por eso no basta con votar: hay que
excluirlas, y no se sabe cuáles son sin saber antes dónde está la gota.

**Se revirtió.** Un arreglo que gana en un corpus y pierde en el otro no es
un arreglo.

### Lo que sí funcionó y conviene conservar

La **reja sobre el residuo del ajuste**: si las bandas no se ponen de
acuerdo con la recta que votaron, el resultado no es de fiar. Sobre las 100
imágenes cazó **las 27 líneas base malas sin que se colara ni una**, a
cambio de rechazar 10 buenas. Ese intercambio es el correcto —rechazar una
buena cuesta tiempo, aceptar una mala cuesta credibilidad— y es la respuesta
directa a P-08.

### Qué haría falta

1. **Localizar la gota primero** (por el contorno, que ya se traza) y
   **excluir sus bandas** antes de ajustar la recta. Rompe el círculo de
   «no sé qué bandas valen hasta que sé dónde está la gota».
2. Conservar la reja sobre el residuo. Es lo único de esta tanda que vale en
   los dos corpus.
3. Enderezar la imagen por la pendiente antes de medir. El ángulo de
   contacto se define **contra la superficie**, no contra la horizontal de
   la imagen.

---

## P-10 · El sesgo depende del ángulo, y no se arregla con más píxeles 🟠

Medido sobre las **20 000 máscaras exactas** de Zenodo —silueta perfecta, sin
óptica, sin ruido y con la línea base dada— para aislar el algoritmo de todo
lo demás. Solo las no inclinadas, 2 811 casos aceptados:

| θ | sesgo |
|---|---|
| 20–40° | **+2,31°** |
| 40–70° | **+1,90°** |
| 70–100° | +0,43° |
| 100–130° | +0,30° |
| 130–160° | −0,91° |

Es un sesgo del **método**, no de la cámara: aquí no hay cámara.

### Dos hipótesis, las dos descartadas con datos

**1. ¿Es la gravedad?** El ajuste es a un círculo y una gota aplastada por la
gravedad no es un círculo, así que el sesgo debería crecer con el número de
Bond. **No crece.** Dentro del tramo de 20–40° el sesgo va de +2,42° a +2,13°
entre el Bond más bajo y el más alto: plano. La correlación global es −0,128.
Solo por encima de 130° aparece la dependencia esperada (−0,16° a −1,54°),
que es donde la gota es más alta y la gravedad sí la deforma.

**2. ¿Son pocos píxeles?** Sobre las máscaras parecía que sí, y con fuerza:
en 40–70° el sesgo cae de +2,58° con 45–90 px de alto a +0,35° con 140–200
px, correlación −0,703. Eso apuntaba a subir `ALTO_MINIMO_PX` de 45 a ~140,
con consecuencias de óptica y de presupuesto.

**Sobre imágenes reales en gris, la dependencia se invierte**: correlación
**+0,240**, y los peores casos son los de 220–400 px, con −0,96° de sesgo.
Exigir 140 px no mejora nada —el error medio pasa de 0,661° a 0,761°— porque
descarta casos buenos sin tocar los malos.

Lo de las máscaras era en buena parte **la cuantización del binario**: sin
niveles de gris no hay nada que interpolar, y en una gota baja medio píxel
son grados. **No se toca `ALTO_MINIMO_PX`.**

### Lo que queda en pie

Lo que sobrevive en los dos corpus, el nuestro y el de Zenodo, es que el
sesgo es **función del ángulo**: positivo por debajo de 70°, casi nulo entre
70° y 130°, negativo por encima. Es estable y por tanto caracterizable, que
es lo que lo hace tolerable mientras tanto.

Es la misma familia que P-05b, que registraba −0,4° a −0,5° por encima de
100° con nuestro propio simulador. Zenodo confirma el signo y lo extiende:
hay un sesgo positivo simétrico en el extremo bajo que nuestro simulador no
enseñaba porque sus gotas no llegaban ahí.

**El sospechoso que queda es `FRANJA = 0,38`**, la fracción inferior del
perfil que entra en el ajuste. Está medida contra nuestro propio simulador y
puede no generalizar. Antes de tocarla hay que barrerla contra Zenodo, igual
que se barrió contra el nuestro, y ver si existe un valor bueno para los dos
o si tiene que depender del ángulo. Esa es la siguiente medida, y el arnés
ya está hecho.

**Aviso sobre estos números:** 55 imágenes reales aceptadas. Suficiente para
descartar una hipótesis, corto para fijar una constante. La tirada de las
20 000 lo resuelve.

