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

## P-05 · La extracción del perfil se cae con ángulos altos 🔴

> **Subido a rojo el 16-dic-2026.** Era «un sesgo con poca resolución». Con
> ruido independiente por cuadro resultó ser algo peor: **falla del todo en
> cinco de cada ocho sorteos de ruido**, y con la cámara HQ, que es la buena.

**Qué pasa.** Con θ ≥ 70°, el mismo caso o mide bien a menos de 0,55°, o da
**entre 134° y 147° sea cual sea el ángulo real**. Es bimodal, no es
sensibilidad al ruido.

| θ real | Sorteos malos | Qué devuelve cuando falla |
|---|---|---|
| 75° | 5 de 8 | ~134° |
| 90° | 5 de 8 | ~138° |
| 110° | 5 de 8 | ~145° |
| 115° | 5 de 8 | ~147° |

**Dónde NO está.** La línea base sale idéntica en el caso bueno y en el malo
(1185,00 px las dos veces), y el alto de la gota también. No es la detección
de base ni el ajuste del círculo en sí.

**Dónde sí está.** En la extracción del perfil. El caso bueno saca **759
puntos** con RMS de 0,11 px; el malo saca **1314** con RMS de **22,45 px**.
Son unos 550 puntos que no pertenecen al flanco de la gota, y el círculo se
ajusta a ellos. Hay que mirar qué región admite de más —el tramo basal
horizontal, la aguja, o el borde del sustrato— y por qué una diferencia de
ruido de unos pocos niveles de gris la mete o la deja fuera.

**Por qué no se había visto.** La semilla del ruido era **fija**: `12345` en
el JavaScript y `opt.semilla` en el Python. Todos los cuadros de todos los
ensayos llevaban exactamente el mismo ruido, así que un caso que caía en la
rama buena caía siempre en la rama buena. El barrido salía limpio y el
promedio de N cuadros no bajaba nada, porque no había nada que promediar.

**Está anotado en las pruebas**, no escondido: los casos de θ ≥ 70 en
`test_mide_dentro_de_la_meta` van marcados como fallo conocido, y
`test_el_perfil_se_cae_con_ciertos_ruidos` falla a propósito con el
diagnóstico escrito. El día que se arregle, pasarán solas.

**Red de seguridad, ya puesta.** El residuo del ajuste ahora invalida la
medición por encima de 0,5 px. No arregla la causa, pero convierte un número
falso en un «no puedo medir esto»: atrapa 53 de 59 fallos sin rechazar
ninguna medición buena, y el peor error que se cuela baja de 47° a 1,12°.

**Pista fuerte para arreglarlo.** El mismo barrido en el motor de JavaScript
da 0,48° y mide 10 de 10 con ruido independiente: **el fallo es solo del
Python.** El JavaScript calcula dos barridos, por columnas y por filas, y se
queda con el que más puntos consigue en la franja; el Python hace una sola
extracción. Portar esa selección es el camino corto, pero antes hay que
sacar el contorno conectado y cortarlo por la línea base, porque el intento
anterior se revirtió justo por el tramo basal horizontal. Ver
[`estado-del-arte.md`](estado-del-arte.md) §2.

**Qué bloquea.** Medir sobre PTFE, que es toda la estrategia de desarrollo
mientras no se mida la escala (P-01): PTFE da 90–110°, que es justo el rango
roto. Es lo primero que hay que arreglar en código.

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
