# Auditoría del código y de los documentos

> Auditoría del commit `cc9467f` ("Base del software"), hecha el 6 y el
> 10 de diciembre de 2026: los 28 archivos leídos línea por línea, las
> pruebas corridas, y la ingeniería de los documentos recalculada de
> forma independiente.
>
> **Veredicto: la base es buena.** Las pruebas pasan, la arquitectura es
> la correcta y la aritmética de la configuración está bien. Lo que
> apareció fueron tres bloqueantes —dos en caminos que usa toda
> medición— y un sesgo sistemático en el método de ajuste que es mayor
> que todo el presupuesto de error.

Cada hallazgo tiene un identificador (`A-01`…) y un estado. Lo que se
decidió a partir de ellos vive en [`decisiones.md`](decisiones.md), que
es lo que manda; esta auditoría explica **cómo se encontró** y deja
constancia de lo que falta.

| | Hallazgo | Estado |
|---|---|---|
| A-01 | La compuerta de estabilidad nunca daría "estable" | ✅ arreglado · D-013 |
| A-02 | El enclavamiento se verificaba una vez por movimiento | ✅ arreglado · D-014 |
| A-03 | `contexto.md` era la versión sin corregir | ✅ arreglado |
| A-04 | Carrera de udev y orden de escritura en el PWM del LED | ✅ arreglado |
| A-05 | Escalas del MPU heredadas del reset, sin retardo de arranque | ✅ arreglado |
| A-06 | La ventana de estabilidad no se limpiaba | ✅ arreglado |
| A-07 | `leer()` no devuelve instante de captura | ⏳ pendiente |
| A-08 | Orden lexicográfico del corpus de imágenes | ✅ arreglado |
| A-09 | El eje de la jeringa no tiene límite por software | ⏳ falta medir el recorrido |
| A-10 | Sin antirrebote en los finales de carrera | ✅ arreglado |
| A-11 | Tres escalas µm/px distintas en los documentos | ⏳ **falta medir** |
| A-12 | "30–60 rpm" contra 15 rpm de la configuración | ✅ corregido |
| A-13 | Margen de par 20× contra 4,6× sin declarar supuestos | ✅ corregido |
| A-14 | "34× en la jeringa" suponía corriente nominal | ✅ corregido |
| A-15 | Presupuesto de potencia a corriente nominal | ✅ aclarado |
| A-16 | SciPy declarado en el stack, ausente de las dependencias | ⏳ al llegar la visión |
| A-17 | Bocetos de §9.4 y §9.5 superados por el código | ✅ corregido |
| A-18 | *(retirado: §4.2 ya dice que `r` es el radio de base)* | — |
| A-19 | Sesgo sistemático del ajuste de círculo | ✅ resuelto · D-016 |
| A-20 | Dirección del gradiente y guardas del subpíxel | ✅ documentado · D-016 |
| A-21 | La lista de compras no tiene iluminación lateral | ⏳ **decisión de compra** |
| A-22 | Apagado: el switch del AC09 y la ventana de ENA | ✅ resuelto · D-015 |

---

## 1. Los tres bloqueantes

### A-01 · La compuerta de estabilidad nunca habría dado "estable" ✅

`MonitorEstabilidad.giro_rms_dps()` calculaba el **RMS del módulo** de la
velocidad angular, sin restar el sesgo. El zero-rate offset de fábrica
del MPU9250/6500 llega a ±5 °/s por eje y el umbral es 0,5 °/s. Con un
sensor físico, `estable()` habría devuelto `False` **siempre**, y el
instrumento se habría quedado esperando para capturar indefinidamente.

Lo más importante del hallazgo es **por qué las pruebas no lo
atrapaban**: `ImuSimulado` generaba el giroscopio con media exactamente
cero, justo en el eje donde estaba el error. El simulado era más perfecto
que cualquier sensor real y `test_quieto_es_estable` pasaba por una
propiedad que el hardware no tiene.

Arreglado en D-013: la métrica pasó a desviación estándar por eje, el
simulado tiene sesgo **por defecto distinto de cero**, y hay dos pruebas
nuevas que fallan con la métrica vieja.

### A-02 · El enclavamiento se verificaba una sola vez por movimiento ✅

`_verificar_permiso()` se llamaba al entrar a `_mover`, antes del bucle.
El final de carrera sí se leía en cada iteración; el permiso no. Como el
carro de la jeringa es manual, soltando `ES_SYR_UP` a mitad de un
traslado de 30° el movimiento ejecutaba **800 micropasos de 800** con la
aguja dentro de la gota.

Arreglado en D-014, con antirrebote como consecuencia (A-10).

### A-03 · `docs/contexto.md` era la versión sin corregir ✅

Era la fusión de las partes 1–5 **anteriores** a las correcciones, sin
una sola referencia a `decisiones.md`, y contradecía a `pines.md` en lo
más peligroso: la tabla de pines daba `ES_SYR_UP` como **NC**. El README
decía que `decisiones.md` manda, pero una tabla de pines con el cableado
equivocado no se arregla con una nota de precedencia — quien cablea abre
el documento grande, busca la tabla y suelda.

Corregido en 27 puntos: la tabla de pines, el paso 4 de la puesta en
marcha, el cableado de los finales, el incremento de medición, el perfil
de velocidad, los µL/micropaso, los márgenes de par, las rpm, el método
de ajuste, la extracción del borde, el apagado y los bocetos obsoletos.
El documento ahora cita las decisiones y lleva aviso de precedencia.

---

## 2. Lo más consecuente: A-19, el sesgo del ajuste de círculo ✅

§10.3 decía que el ajuste de círculo era *"el adecuado para vidrio"* con
el criterio θ < 30°. **Está al revés**, y se midió.

Toda la geometría del proyecto usa la fórmula del casquete esférico, que
supone gravedad despreciable. Pero la longitud capilar del agua es
2,72 mm y el radio de contacto de estas gotas la supera. El criterio no
es ángulo bajo sino **número de Bond bajo**, y sobre vidrio los dos van
en direcciones opuestas: para un volumen dado, un ángulo bajo da una gota
ancha y plana, que es justo donde la gravedad deforma más.

| Gota | Radio de contacto | Bond |
|---|---|---|
| 3 µL a 30° | 1,91 mm | 0,49 |
| 5 µL a 10° | 3,31 mm | 1,47 |
| 10 µL a 10° | 4,17 mm | **2,34** |
| 5 µL a 110° (PTFE) | 1,10 mm | 0,16 |

Integrando Young–Laplace para la gota sésil real y ajustando un círculo
por mínimos cuadrados al perfil completo, el sesgo va de **−0,5° a
−2,9°** — entre 1 y 6 veces todo el presupuesto de error de D-008, y
**sistemático**, así que N = 5 no lo quita.

**El integrador se validó antes de creerle:** con gravedad cero el sesgo
sale 0,00° ± 0,014°, que es ruido numérico.

Y la solución resultó barata: ajustando solo el **20–30% inferior** del
perfil, el sesgo baja a menos de 0,2° en todo el rango. No hace falta
Young–Laplace para la gota sésil; sigue siendo obligatorio para la gota
pendiente. Los números están en D-016.

**La consecuencia práctica que más tiempo ahorra:** §13 paso 4 propone
validar contra OpenDrop con el criterio "coincidir dentro de ~0,5°".
OpenDrop usa Young–Laplace, así que con un ajuste al perfil completo ese
criterio es **inalcanzable** y se perderían días buscando un bug que no
existe.

---

## 3. Lo que falta

### A-11 · Tres escalas µm/px distintas, y ninguna medida ⏳

**Esto es lo primero que hay que resolver**, porque el presupuesto de
error del pipeline de visión cuelga de ese número — y ahora también la
elección de la franja de ajuste de D-016.

Las siete filas de la tabla de geometría de §4.1 se verificaron contra un
cálculo independiente y la base, la altura y la sensibilidad **coinciden
hasta el último decimal**. Pero las dos columnas de píxeles salieron a
escalas que no aparecen en ningún otro lado:

| Fuente | Escala | Equivale a |
|---|---|---|
| §4.1, columna "px alto · USB" | 12,5 µm/px | 800 px |
| §4.4 | 15,6 µm/px | 640 px |
| §4.1, columna "px alto · HQ" | 4,2 µm/px | 2381 px |
| §4.3 y D-008 | 4,93 µm/px | 2028 px (IMX477 binned 2×2) |

El par famoso "19 px sobre vidrio contra 107 px sobre PTFE" **mezcla dos
escalas**: los 19 px salen de 15,6 µm/px y los 107 px de 12,5 µm/px. Con
una sola escala serían 19 contra 86, o 23 contra 107.

Y el supuesto de 640 px, que sí está documentado en §4.4, **no está
medido**: el microscopio se anuncia como "1080p", y 1920 px darían
5,2 µm/px. Es un factor 3.

> **Se resuelve con una medición:** fotografiar el patrón micrométrico con
> el microscopio y contar píxeles. Eso fija la escala real, dice si el
> campo de 10 mm es alcanzable, decide si la franja de ajuste de D-016
> tiene altura suficiente, y permite recalcular las dos columnas de §4.1
> desde un único número.

Nota aparte: los 19 px son el **peor caso**, no el típico. θ = 10°
corresponde a vidrio muy limpio; vidrio de laboratorio normal da 25–40°,
donde la misma gota mide 34–47 px a 15,6 µm/px. La conclusión
—desarrollar sobre PTFE— no cambia.

### A-21 · El método de línea base más robusto no tiene hardware ⏳

§10.4 llama al reflejo especular *"el método más robusto"* y dice que es
para lo que sirve la luz lateral. Pero la lista de compras solo tiene la
barra COB de retroiluminación. Sin luz lateral quedan el método 2
(calibración persistente) y el 3 (ajuste manual), que son los dos que la
literatura considera menos robustos — y el apartado abre diciendo que la
colocación automática falla con frecuencia.

Agregar una tira LED pequeña es barato y **el canal de atenuación ya está
pagado**: hay 4 MOSFET STP36NF06L comprados para una sola barra, y
GPIO13 tiene PWM1 por hardware libre. Como la línea base es la fuente de
error dominante del presupuesto, conviene decidirlo **antes de cerrar la
orden**.

### A-07 · `leer()` no devuelve instante de captura ⏳

§12.1 pide atar cada cuadro a la ventana del IMU y al ángulo de
inclinación; sin marca de tiempo no se puede correlacionar. Conviene
cambiar la firma a `(cuadro, t)` **ahora**, mientras no hay consumidores:
después hay que tocar tres implementaciones y sus pruebas.

### A-09 · El eje de la jeringa no tiene límite por software ⏳

`dosificar()` no exige `referenciado` y el eje solo lo protegen los
switches físicos. Falta un `recorrido_max_micropasos` en el YAML, y para
eso falta el dato: **el recorrido útil del émbolo no está en ningún
documento**. El simulador usa 60.000 micropasos (18,75 mm), que es un
número inventado para la prueba.

### A-16 · SciPy ⏳

Declarado en el stack de §9.1, ausente de `pyproject.toml`. Hará falta
para el ajuste de curva y la integración de Young–Laplace; PySide6 y
pyqtgraph cuando empiece la interfaz.

---

## 4. Aclaración de arquitectura

Hay **dos** grados de libertad lineales en el subsistema de la jeringa y
los documentos los mezclaban:

- **Husillo Tr8×1 motorizado** (NEMA 17 + acople + carro de ruedas en V +
  camisa T8) → empuja el **émbolo**. Es el eje `jeringa` del código, y
  `ES_LIN_HOME` / `ES_LIN_MAX` son sus topes de recorrido.
- **Carro deslizante manual de dos posiciones** → sube y baja la
  **jeringa entera** para meter y sacar la aguja. Sin motor, sin driver,
  con un solo switch: `ES_SYR_UP`.

El diagrama de §5.1 dibuja el carro de ruedas en V cargando la jeringa,
lo que sugiere que son el mismo mecanismo, y los nombres `ES_LIN_*`
suenan al "carro lineal", que es precisamente el manual. **Si quien
cablea se guía por los nombres, pone los switches en el carro
equivocado.** Vale la pena renombrarlos (`ES_EMB_MIN` / `ES_EMB_MAX`).

Dos consecuencias para el software:

1. **No hay switch que confirme la aguja ABAJO.** El ensayo A no puede
   verificar que la aguja esté en posición; solo puede exigir que
   `ES_SYR_UP` esté **liberado** antes de empezar. Es el espejo del
   enclavamiento de rotación y **todavía no existe**.
2. El recorrido útil del émbolo no está especificado (A-09).

---

## 5. Lo que se verificó y está correcto

Para no repetir trabajo. Todo esto se recalculó de forma independiente y
cuadra.

**Aritmética de la configuración.** 200 pasos × 16 micropasos × 3 / 360 =
26,667 micropasos/° · 0,0375 °/micropaso · 7 micropasos = 0,2625° exacto
· 60° = 1600 micropasos exactos · 1/3200 mm = 0,3125 µm por micropaso ·
la rampa alcanza crucero con margen (197 de 1600 micropasos acelerando) ·
`velocidad_medicion` (20) por debajo de `velocidad_inicio` (100), que es
lo que exige D-003 y lo valida `cargar_hardware`.

**Lógica NC/NO.** `nivel_accionado` devuelve 1 para NC y 0 para NO, y eso
es lo correcto con pull-up interno, incluido el caso del cable roto en
ambos cableados. El simulador lo modela bien y hay pruebas de los dos
casos.

**Arranque y apagado seguros.** ENA se reclama en alto antes que DIR y
PUL, con una prueba que verifica el orden en el historial de GPIO, y
`cerrar()` deshabilita los dos drivers por `with`, excepción, Ctrl+C,
SIGTERM y `atexit`. `gpio_claim_output(h, pin, 1)` fija el nivel en la
misma petición de línea, así que no hay ventana de pin flotante.

**Contabilidad de holgura.** `antes = self.posicion` se captura después
del movimiento de toma de holgura, así que esos micropasos cuentan en la
posición del motor pero no como volumen dosificado.

**Redondeo no acumulado.** El objetivo se acumula en µL y se convierte a
micropasos absolutos: 200 incrementos dan 1400 micropasos exactos, 100
dosis de 0,05 µL dan 5,0 µL.

**`perfiles.trapezoidal`.** v² = v₀² + 2as con la distancia en micropasos
es dimensionalmente consistente. La rampa es simétrica, degenera bien a
triangular en movimientos cortos, y `desacelerar=False` deja la velocidad
de búsqueda plana para el homing.

**El resultado de la tangente (§6).** separación(α) = R(1−cos α) +
d·cos α se derivó desde cero y da exactamente los valores publicados:
1,0 / 1,9 / 4,5 / 8,9 mm a 0° / 10° / 20° / 30° con R = 60 mm y d = 1 mm.
El desplazamiento lateral (R−1)·sin α y la aproximación R·α²/2 también.

**Óptica.** La base de una gota de 10 µL a 10° es 8,34 mm, exacto: el
campo de visión de 10 mm está bien justificado. Las siete filas de §4.1
coinciden hasta el último decimal en base, altura y sensibilidad (solo
las columnas de píxeles están mal, A-11). Los 4,93 µm/px de la cámara HQ
corresponden a 2028 px, que es el `tamano` por defecto de `CamaraPi`:
coherente.

**Presupuesto de error de D-008.** Reproduce exactamente. La `r` de esa
tabla es el **radio de contacto** (R·sin θ), como dice §4.2; conviene
repetirlo en la tabla para que nadie lo lea como radio de curvatura.

**Electrónica.** Las corrientes del 2N2222: 13 mA por el optoacoplador
con el transistor saturado, 7,8 mA en conexión directa (de ahí la
necesidad del transistor), 2,6 mA de base. La polaridad **no** queda
invertida. Presupuesto de potencia: 21,5 W en el riel de 5 V → 24 W desde
24 V con el buck al 90%, total 39 W de 72 W = 54%, buck a 4,3 A de 9 A =
48%.

**Sensores.** El mapa de registros del MPU desde 0x3B y el desempaquetado
`>7h` de 14 bytes son correctos. Los registros del BMP280, el ensamblado
del ADC de 20 bits y la fórmula de compensación de Bosch son correctos, y
leer 6 bytes de calibración basta porque solo se usa temperatura.
`atan2(ay, az)` es la inclinación correcta para rotación alrededor de X.

**Cámara.** El comentario de que `"RGB888"` de picamera2 entrega los
bytes en orden **BGR** es correcto, y está bien que esté documentado: es
justo la confusión que arruinaría el canal verde.
`CAP_PROP_AUTO_EXPOSURE = 1` es manual en V4L2, correcto.

**Pines.** Sin repetidos, sin tocar GPIO2/GPIO3, y `hardware.yaml`
coincide con `pines.md` y con §14. Hay una prueba que lo verifica.

**Diseño del simulador.** Que `ImuSimulado` siga la posición **física**
del eje y no el modelo de pasos es lo que hace demostrable D-004, y es lo
que delató el error de D-013. Conviene conservar ese patrón al
extenderlo.

**Detalles menores anotados, de bajo impacto:** `notas: null` en
`calibracion.yaml` deja `notas = None` en vez de `{}`; una clave extra en
ese archivo da un `TypeError` ilegible; `volumen_ul` lanza `NoCalibrado`
al leerse, lo que incomoda si se enlaza a la interfaz; `RAIZ` por
`parents[2]` se rompe con `pip install .` sin `-e`; la espera activa de
`RelojReal` ocupa un núcleo hasta 1,5 ms por paso, a tener en cuenta
cuando la interfaz Qt comparta el proceso.

---

## 6. Orden sugerido de lo que queda

| Prioridad | Qué | Por qué |
|---|---|---|
| 1 | **Medir la escala del microscopio** (A-11) | Decide el presupuesto de error, la franja de ajuste de D-016 y las columnas de §4.1. Tres cosas con una medición, y bloquea el pipeline de visión. |
| 2 | **Decidir la luz lateral** (A-21) | Afecta la lista de compras, que todavía no se ha cerrado. |
| 3 | **Marca de tiempo del cuadro** (A-07) | Más barato ahora que cuando haya consumidores. |
| 4 | Enclavamiento espejo del ensayo A (§4) | `ES_SYR_UP` liberado antes de dosificar. No existe. |
| 5 | Recorrido del émbolo y límite por software (A-09) | Falta el dato físico. |
| 6 | SciPy y dependencias de interfaz (A-16) | Cuando se llegue a esa parte. |
| 7 | Renombrar `ES_LIN_*` → `ES_EMB_*` (§4) | Evita cablear el carro equivocado. |
