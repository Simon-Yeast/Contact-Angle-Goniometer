# Pendientes bloqueados

Cosas que **no se pueden resolver escribiendo código**: necesitan una
medición con el equipo, una decisión de compra o un dato del asesor.
Están aquí para que no se pierdan y para que se vea qué desbloquea cada
una.

Lo que sí es trabajo de código está en [`auditoria.md`](auditoria.md)
sección 6, y las decisiones ya tomadas en
[`decisiones.md`](decisiones.md).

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

**Qué desbloquea:**

1. El presupuesto de error óptico completo (D-008).
2. **Si la franja de ajuste de D-016 tiene altura suficiente.** Con el
   20–30% inferior de una gota de 5 µL a 10° sobre vidrio, la franja mide
   0,081 mm: son 5 px a 15,6 µm/px y 16 px a 4,93 µm/px. Decide si el
   método funciona con la cámara de desarrollo o solo con la HQ.
3. Las dos columnas de píxeles de §4.1, que hay que recalcular desde un
   único número.
4. Si el campo de visión de 10 mm es alcanzable.

> **Mientras esté sin medir:** el pipeline de visión se puede escribir,
> pero la escala va en configuración y **no se acepta ningún número
> teórico** (mismo principio que D-005 para µL/micropaso). Conviene medir
> antes de ajustar umbrales que dependan de la escala.

---

## P-02 · Decidir si entra iluminación lateral 🟠

**Qué hacer:** decidir si se agrega una tira LED pequeña como luz
lateral, y pedirla **antes de cerrar la orden a i+D**.

**Por qué está bloqueado:** es una decisión de compra, y la orden todavía
no se ha cerrado.

**Por qué importa.** §10.4 lista tres métodos para colocar la línea base
y llama al primero **"el más robusto"**:

1. **Reflejo especular** — con luz lateral tenue la gota se refleja en el
   vidrio; cuando gota y reflejo son simétricos, el eje óptico está en el
   plano de la superficie. **Necesita luz lateral, que no está en la
   lista de compras.**
2. Calibración persistente — la placa va siempre en la misma ranura
   mecanizada, así que la línea base casi no cambia.
3. Ajuste manual táctil — dos puntos arrastrables sobre el video.

Sin luz lateral quedan solo el 2 y el 3, que son los dos que la
literatura considera menos robustos, y el apartado abre diciendo que **la
colocación automática falla con frecuencia**. La línea base es la fuente
de error dominante del presupuesto: con ±2 px de error, entre 0,14° y
0,42° de error angular según la gota (§4.2).

**Lo que lo hace fácil:** el canal de atenuación **ya está pagado**.

- 4× MOSFET STP36NF06L comprados, para una sola barra LED.
- GPIO13 libre, con **PWM1 por hardware** (§14).
- Queda dentro del presupuesto: la orden va al 45%.

**Lo único a definir:** qué tira LED, y si va fija o movible (las
instrucciones del proyecto la contemplaban como *"optional movable side
lighting if beneficial"*).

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

## P-05 · Sesgo del lado empinado con poca resolución 🟠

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

