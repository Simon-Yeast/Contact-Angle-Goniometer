# Registro de decisiones

Cada entrada dice **qué** se decidió, **por qué**, y qué alternativa se
descartó. Las entradas no se borran: si una decisión cambia, se agrega
una nueva que la reemplaza y se marca la vieja como *reemplazada por*.

Este registro manda sobre [`contexto.md`](contexto.md) cuando difieren.

| ID | Tema | Estado |
|---|---|---|
| [D-001](#d-001) | Placa objetivo: Raspberry Pi 5 de 8 GB | vigente |
| [D-002](#d-002) | Incremento de medición en micropasos enteros | vigente |
| [D-003](#d-003) | Perfil de velocidad según el tipo de movimiento | vigente |
| [D-004](#d-004) | La posición es un modelo; α se mide con el IMU | vigente |
| [D-005](#d-005) | µL/micropaso solo desde calibración | vigente |
| [D-006](#d-006) | Drivers deshabilitados por defecto | vigente · sus dos puntos abiertos los resuelve [D-015](#d-015) |
| [D-007](#d-007) | ES_SYR_UP se cablea NO, no NC | vigente |
| [D-008](#d-008) | Metas de exactitud y repetibilidad | vigente · sujeta al asesor |
| [D-009](#d-009) | Referencias obsoletas en el contexto | vigente |
| [D-010](#d-010) | PWM del LED por hardware | vigente · falta verificar en hardware |
| [D-011](#d-011) | Chip GPIO detectado por etiqueta | vigente |
| [D-012](#d-012) | Comillas obligatorias en el cableado del YAML | vigente |
| [D-013](#d-013) | La estabilidad se mide por variación, no por magnitud | vigente |
| [D-014](#d-014) | El permiso de rotación se verifica en cada micropaso | vigente |
| [D-015](#d-015) | Pull-up de ENA desde el riel de 5 V · secuencia de apagado | vigente · falta medir la corriente del opto |
| [D-016](#d-016) | El círculo se ajusta a la franja inferior del perfil | vigente |

---

## D-001

**Placa objetivo: Raspberry Pi 5 de 8 GB** (SKU `RPI5-8GB`). · 2026-12-06

Todo el software, la documentación y las pruebas en hardware apuntan al
Pi 5. No es un detalle de nombre:

- El GPIO del Pi 5 pasa por el southbridge **RP1**. Por eso pigpio no
  corre ahí y se usa lgpio (contexto §9.2), y el número del chip GPIO no
  es el mismo que en modelos anteriores (ver D-011).
- La interfaz (Qt) con OpenCV procesando 1080p necesita la RAM y la CPU
  del Pi 5. Una placa con 1 GB no lo sostiene.

Una placa más vieja puede servir para probar cosas aisladas (que un pin
conmute, que el IMU responda por I²C), pero ningún resultado de
rendimiento o temporización obtenido en otra placa vale para el
instrumento.

## D-002

**El incremento de inclinación del ensayo B se define en micropasos
enteros: 7 micropasos = 0,2625°.** · 2026-12-06 · *Reemplaza "pasos de
0,25°" del contexto §3.2 y §8.1.*

Con 0,0375 °/micropaso, 0,25° son 6,67 micropasos. Mover 7 cada vez
acumularía +0,0125° por paso; mover 6, −0,025°. La solución es definir el
incremento en la unidad que el motor sí puede dar.

- La posición se acumula en **micropasos enteros** (`EjeRotacion.posicion`).
  Los grados se derivan de ahí, nunca al revés, así que no hay redondeo
  que se acumule.
- Los movimientos absolutos (`ir_a_angulo`) redondean al micropaso más
  cercano: error máximo ±0,019°, sin acumulación.
- Los 0,25° los eligió el equipo, no vienen de la literatura, así que son
  negociables. Alternativa con número redondo: 8 micropasos = 0,30°. Se
  cambia en `config/hardware.yaml` (`incremento_medicion_micropasos`).

## D-003

**El perfil de velocidad depende del tipo de movimiento.** · 2026-12-06
· *Reemplaza "rampas en cada paso de 0,25°" del contexto §8.4.*

| Movimiento | Tamaño | Perfil | Por qué |
|---|---|---|---|
| Incremento de medición (ensayo B) | 7 micropasos | velocidad constante baja (20 µpasos/s = 0,75 °/s), **sin rampa** | Una rampa sobre 7 micropasos no es una rampa. A esa velocidad el motor arranca y para sin perder pasos, y el movimiento dura 0,35 s. |
| Homing, regreso a 0° tras el ensayo B | ~1.600 micropasos (60°) | **rampa trapezoidal** 100 → 800 µpasos/s, 1.600 µpasos/s² | Arrancar 1.600 micropasos a velocidad plena desde reposo puede perder pasos. |
| Dosificación a 0,05 µL/s | ~9 µpasos/s | constante, sin rampa | Por debajo de la velocidad de arranque. |
| Retiro rápido a 2 µL/s | ~357 µpasos/s | rampa | Por encima de la velocidad de arranque. |

La nota original de "rampas obligatorias" venía de la práctica de CNC,
con movimientos de cientos o miles de pasos. Ahí aplica, pero no a un
incremento de 7.

El código lo hace cumplir: la configuración se niega a cargar si la
velocidad de medición supera la de arranque.

Los valores de velocidad y aceleración son iniciales. Se ajustan en el
equipo real midiendo si hay pérdida de pasos (D-004 da la forma de
detectarla).

## D-004

**La posición del eje es un modelo. El ángulo α se mide con el IMU.** ·
2026-12-06

Perder pasos **no corrompe la medición** del ensayo B, porque el ángulo
de deslizamiento α sale del acelerómetro, no del conteo de pasos.
Corrompe el **modelo de posición**, que se usa para los límites de
software, para regresar a cero y para el homing.

Esta separación es una propiedad buena del diseño y se mantiene a
propósito:

- `EjeRotacion.angulo_modelo_deg` sirve para posicionar, nunca para
  reportar.
- El ángulo reportado en los datos (`inclinacion_deg`, contexto §12.1)
  viene de `MonitorEstabilidad.inclinacion_deg()`.
- Consecuencia útil: comparar el modelo con el IMU detecta pasos
  perdidos. Si al terminar el ensayo B difieren más que un umbral, el
  software debe hacer home antes del siguiente ensayo. *(Pendiente de
  implementar en la secuencia del ensayo B.)*

## D-005

**El volumen por micropaso solo sale de la calibración medida.** ·
2026-12-06

El contexto §8.2 calcula 0,0056 µL/micropaso con el diámetro interno de
una jeringa de insulina (4,78 mm). La jeringa prevista es de vidrio con
émbolo de PTFE, y la de 1 mL suele estar más cerca de 4,6 mm: un ~7% de
diferencia en volumen.

- El código **no** tiene un valor teórico de µL/micropaso. Si no hay
  calibración, `EjeJeringa.dosificar()` lanza `NoCalibrado`. El émbolo se
  puede mover en micropasos, pero no se pueden pedir microlitros.
- La calibración es gravimétrica o de dos puntos (contexto §6.7, §10.6) y
  se guarda en `config/calibracion.yaml`. Ese archivo no se sube al
  repositorio porque es propio de cada equipo físico.
- Cada registro de ensayo guarda el valor de calibración con el que se
  midió (contexto §12.2).

Mismo principio para la escala µm/px: solo desde un patrón calibrado.

## D-006

**Los drivers quedan deshabilitados por defecto, y el software los
deshabilita al salir.** · 2026-12-06

Con el 2N2222 en ánodo común, GPIO alto en ENA = opto encendido = driver
**deshabilitado** (contexto §7.4.1).

En software:
- `TB6600.__init__` reclama ENA **en alto antes que DIR y PUL**. Hay una
  prueba que lo verifica.
- `Goniometro.cerrar()` deshabilita los dos drivers. Se llama al salir
  del `with`, ante una excepción, con Ctrl+C y con SIGTERM (vía `atexit`).

Hay dos correcciones al contexto §7.11, que se verifican con multímetro
en la primera puesta en marcha:

1. **El paso 4 no se puede hacer como está escrito.** El pull-up de 10 kΩ
   toma sus 3,3 V del propio Pi. Con el Pi apagado, ENA lee 0 V y los
   drivers quedan **habilitados** si hay 24 V. Al encender no importa,
   porque el buck levanta el 3,3 V del Pi en milisegundos. El caso sin
   verificar es **después de `sudo shutdown` con la alimentación todavía
   conectada**: hay que medir si el riel de 3,3 V del Pi 5 se mantiene en
   ese estado. Si no se mantiene, los motores quedan energizados hasta
   que se corte la alimentación.
2. **Los pull-down internos por defecto del Pi** (~50 kΩ en GPIO22 y
   GPIO25) compiten con el pull-up de 10 kΩ. El divisor deja la línea en
   ~2,75 V, que según el cálculo alcanza para saturar el 2N2222. Hay que
   confirmarlo midiendo.

## D-007

**ES_SYR_UP se cablea normalmente abierto (NO), no NC.** · 2026-12-06
· *Corrige el contexto §7.10 y §14 para ese final.*

El contexto pide NC en los cinco finales porque así un cable roto se lee
como "accionado", y en un final de **límite** eso detiene el movimiento,
que es el estado seguro.

ES_SYR_UP es distinto: confirma que la jeringa está **arriba**, y
"accionado" es lo que **habilita** la rotación. Con NC, un cable roto se
leería como "jeringa arriba" y permitiría rotar con la aguja dentro de
la gota.

Con NO:
- en reposo (jeringa abajo) el contacto está abierto y el pull-up lee 1
  → no confirmado → rotación bloqueada;
- jeringa arriba: el contacto cierra a GND y lee 0 → confirmado;
- **cable roto**: lee 1 → no confirmado → **bloqueado**.

Regla general: **el cableado se elige para que un cable roto lleve al
estado seguro**. En los límites el estado seguro es "accionado" (NC); en
un permiso es "no accionado" (NO).

El cableado de cada final se declara en `config/hardware.yaml`, y
`FinalDeCarrera.accionado()` lo traduce, así que ningún otro código
necesita saber qué nivel significa qué.

## D-008

**Metas de exactitud y repetibilidad.** · 2026-12-06 · *Las define el
equipo. Si el asesor fija otro número, ese manda y se actualiza aquí.*

La distinción de fondo es que **para tensión superficial se puede
reclamar exactitud absoluta, y para ángulo de contacto no**. Hay líquidos
patrón certificados, pero no existe una superficie patrón de ángulo de
contacto: un portaobjetos "limpio" puede dar 15° o 55° según la
contaminación (contexto §3.4).

| Magnitud | Meta | Cómo se verifica |
|---|---|---|
| **γ por gota pendiente** (exactitud) | dentro de **±1 mN/m** del valor tabulado | los 5 líquidos patrón a 20 °C: agua 72,8 · glicerol 63,4 · etilenglicol 47,7 · etanol 22,1 · isopropanol 21,7 mN/m |
| **Repetibilidad de θ** | **σ ≤ 0,5°** | 5 medidas consecutivas en el mismo punto |
| **Reproducibilidad de θ** | **σ ≤ 2°** | entre 5 puntos de la misma placa |
| **Concordancia con OpenDrop** | **≤ 0,5°** | mismas imágenes procesadas por los dos |

**N = 5 en todos los casos.**

**De dónde sale el ±0,5°.** Con la cámara HQ a 4,93 µm/px y borde subpíxel
a 0,1 px, un error de línea base de ±2 px (9,86 µm) produce un error de
ángulo dθ = δ/r (contexto §4.2):

| Gota | θ | r (mm) | Error por ±2 px de línea base |
|---|---|---|---|
| 10 µL | 10° | 4,17 | 0,14° |
| 5 µL | 10° | 3,31 | 0,17° |
| 10 µL | 30° | 2,85 | 0,20° |
| 3 µL | 10° | 2,79 | 0,20° |
| 5 µL | 30° | 2,27 | 0,25° |
| 3 µL | 30° | 1,91 | 0,30° |
| 5 µL | 90° | 1,34 | 0,42° |

Entre 0,14° y 0,42°, por debajo de 0,5° en todo el rango.

**Condiciones que van con las metas:**

1. **Suponen la cámara HQ.** Con el microscopio USB (15,6 µm/px) sobre
   vidrio, una gota de agua mide ~19 px de alto y estas metas no se
   cumplen. Está bien: el microscopio sirve para desarrollar el pipeline
   sobre PTFE, no para validar.
2. **El ±2° de reproducibilidad es una propiedad del vidrio, no del
   equipo.** Mide qué tan homogénea es la placa. Por eso el control con
   agua antes de cada ensayo (contexto §3.5) no es opcional: es lo que
   separa "el equipo dispersa" de "la placa está contaminada".

## D-009

**Referencias obsoletas en el contexto.** · 2026-12-06

Quedaron de diseños anteriores y no aplican al actual:

- §7.10 "Alimentación de los buffers desde el riel del buck" y
  "Condensador de 100 nF de cada integrado": ya no hay buffers (74HC125)
  ni integrados lógicos. Se usan 2N2222 discretos. El principio sí aplica
  a los ánodos comunes de los optoacopladores: van al 5 V del buck, no al
  5 V del header del Pi.
- §8.3 "A 90 pasos/s": era la velocidad de la mesa rotatoria importada
  que se descartó. Las velocidades actuales están en D-003.
- §8.4 rampas en cada incremento: reemplazado por D-003.
- §3.2 y §8.1 pasos de 0,25°: reemplazado por D-002.

## D-010

**El LED se atenúa con PWM por hardware (sysfs), no por software.** ·
2026-12-06

A 25 kHz el PWM por software no es estable, y el jitter aparece como
bandas en un sensor de obturador rodante (contexto §7.5). GPIO12 tiene
PWM0 por hardware.

**Por verificar en el Pi 5:** el overlay de `config.txt` que expone GPIO12
como PWM, y el `pwmchip` y canal que resultan en `/sys/class/pwm/`.
Están en `config/hardware.yaml` (`led.pwmchip`, `led.canal`) para
ajustarlos sin tocar código.

## D-011

**El chip GPIO se detecta por su etiqueta, no por número.** · 2026-12-06

En el Pi 5 el chip principal (RP1, etiqueta `pinctrl-rp1`) apareció como
`gpiochip4` en kernels tempranos y como `gpiochip0` desde mediados de
2024. Fijar el número rompe el software con una actualización del
sistema. Con `gpio.chip: auto`, `LgpioGpio` recorre los chips y elige el
de la etiqueta conocida.

## D-012

**Los valores de cableado van entre comillas en el YAML.** · 2026-12-06

YAML 1.1 (el que usa PyYAML) lee `NO` sin comillas como el booleano
`false`. Escribir `cableado: NO` haría que ES_SYR_UP se cargara mal.
Todos los valores van como `"NC"` / `"NO"`, y la carga falla con un
mensaje explícito si llega un booleano. Lo detectaron las pruebas del
primer commit.


## D-013

**La estabilidad se mide por variación, no por magnitud.** · 2026-12-10
· *Corrige `MonitorEstabilidad.giro_rms_dps`.*

`giro_rms_dps()` calculaba el **RMS del módulo** de la velocidad angular.
El zero-rate offset de fábrica del MPU9250/MPU6500 llega a **±5 °/s por
eje**, es una constante que promediar no elimina, y el umbral es
`umbral_giro_dps: 0.5`. Medido sobre la ventana de 50 muestras:

| Sesgo del giroscopio | RMS del módulo | ¿estable? |
|---|---|---|
| ideal, sin sesgo | 0,085 °/s | sí |
| optimista (~2,0 °/s) | 1,976 °/s | **no** |
| típico (~5,4 °/s) | 5,388 °/s | **no** |
| límite de spec (±5 por eje) | 8,666 °/s | **no** |

Con un sensor físico, `estable()` habría devuelto `False` siempre y el
instrumento se habría quedado esperando para capturar, indefinidamente.

**El método ahora es `giro_desv_dps()`:** desviación estándar por eje,
combinada en cuadratura. Es la misma métrica que ya usaba, y bien, el
canal de aceleración. Es inmune al sesgo y sigue detectando la vibración:

| | desviación por eje | ¿estable con umbral 0,5? |
|---|---|---|
| quieto, sesgo 8,7 °/s | 0,094 °/s | sí |
| vibrando 2 °/s, sesgo 5,4 °/s | 3,254 °/s | no |

El umbral de 0,5 °/s sigue sirviendo, así que no hubo que migrar la
configuración.

**Por qué las pruebas no lo atraparon, y qué se cambió para que no vuelva
a pasar.** `ImuSimulado` generaba el giroscopio con media exactamente
cero: el simulado era más perfecto que cualquier sensor real, justo en el
eje donde estaba el error, y `test_quieto_es_estable` pasaba por una
propiedad que el hardware no tiene. Ahora `ImuSimulado` tiene
`sesgo_giro_dps` con valor **por defecto distinto de cero** `(3, −4, 2)`,
y hay dos pruebas nuevas: una exige estabilidad con sesgo en el límite de
especificación, y otra exige que la vibración se detecte **con** sesgo
presente. Con la métrica vieja, las dos fallan — y también falla
`test_quieto_es_estable`.

## D-014

**El permiso de rotación se verifica en cada micropaso.** · 2026-12-10
· *Corrige `Eje._mover`.*

`_verificar_permiso()` se llamaba una sola vez, al entrar a `_mover`. El
final de carrera sí se leía en cada iteración; el permiso no.

El carro de la jeringa es **manual** (contexto §6.6): nada impide que
alguien lo baje mientras la plataforma gira. Soltando `ES_SYR_UP` en la
lectura 20 de un traslado de 30°, el movimiento ejecutaba **800
micropasos de 800** con la aguja dentro de la gota — exactamente la falla
que el enclavamiento existe para impedir.

Ahora el permiso se lee dentro del bucle, conservando también la
verificación previa (esa evita habilitar el driver para nada). Cuesta una
lectura de GPIO por micropaso: a 800 micropasos/s es irrelevante, y es la
misma lectura que ya se hacía para el final de carrera.

**Consecuencia:** como el permiso ahora se lee miles de veces por
movimiento, un rebote del microinterruptor abortaría un barrido en curso.
Por eso `entrada_pullup` aplica **antirrebote de 5 ms** por hardware
(`gpio_set_debounce_micros`), con degradación limpia si la versión de
lgpio no lo soporta.

## D-015

**El pull-up de ENA se toma del riel de 5 V del buck, no del 3,3 V del
Pi. Y la secuencia de apagado es pantalla → espera → switch del AC09.**
· 2026-12-10 · *Resuelve las dos preguntas que D-006 dejó abiertas.*

D-006 dejó dos cosas por medir: si el riel de 3,3 V del Pi 5 se mantiene
tras `shutdown`, y si el divisor contra el pull-down interno de ~50 kΩ
alcanza para saturar el 2N2222. Las dos existían porque **el pull-up se
alimentaba del propio Pi**, así que solo protegía mientras el Pi tuviera
alimentación.

El caso que importa: **`sudo shutdown` con el switch del AC09 todavía
encendido.** Si el riel de 3,3 V cae y el de 24 V sigue vivo, ENA se va a
0 V y los drivers quedan **habilitados**, con los dos motores energizados
a su corriente del DIP hasta que alguien accione el switch. Eso puede
durar segundos o toda la noche. No es peligroso para una persona —con
PUL flotando el transistor queda cortado y no hay pulsos, así que no hay
movimiento espurio— pero es calor, desgaste y ~10 W tirados.

**La solución es de una resistencia: pull-up de 15 kΩ al riel de +5 V del
buck en el nodo de base, y 470 Ω desde el GPIO** (antes 10 kΩ al 3,3 V y
1 kΩ). Verificado por cálculo en los cuatro estados:

| Estado | I de base | Ic disponible | Resultado |
|---|---|---|---|
| Pi apagado, ausente o arrancando | 0,290 mA | 21,8 mA (hacen falta 13) | **deshabilitado** |
| Pi encendido, programa sin correr | 0,277 mA | 20,8 mA | **deshabilitado** |
| Software pide deshabilitar | 5,93 mA | saturación profunda | deshabilitado |
| Software pide habilitar | nodo a 0,15 V | cortado | habilitado |

Margen del caso "habilitar": 0,43 V contra la tensión de base incluso a
60 °C (con 10 kΩ/1 kΩ era de 0,125 V, así que también mejora eso). El
GPIO entrega 5,6 mA por pin, límite 16 mA. Las resistencias las tiene la
universidad: costo cero.

**Queda por medir** la corriente real por el opto: se supone una
resistencia interna de ~270 Ω en el TB6600, y los clones varían. Con
470 Ω internos la corriente bajaría a 7,4 mA, por debajo del mínimo de
8 mA — eso afectaría igual al diseño anterior, y es razón para medirlo en
la puesta en marcha.

**Sobre el apagado.** El switch del AC09 **es** el corte real de
alimentación y está accesible con la caja cerrada; el botón físico del
Pi 5 queda dentro y no cuenta. Pero el switch **no sustituye al apagado
ordenado**: cortar en caliente es lo que arriesga el sistema de archivos.
La secuencia es **"Apagar" en pantalla → esperar a que el Pi se detenga →
switch del AC09**, y la interfaz debe indicar explícitamente cuándo es
seguro accionarlo. Lo que pasa en la ventana entre esos dos últimos pasos
es justamente lo que el pull-up al riel de 5 V resuelve.

## D-016

**El círculo se ajusta a la franja inferior del perfil, no al perfil
completo.** · 2026-12-10 · *Corrige el contexto §10.3.*

El contexto decía que el ajuste de círculo era *"el adecuado para
vidrio"* con el criterio θ < 30°. Está al revés: **el criterio es número
de Bond bajo, no ángulo bajo.** Sobre vidrio los ángulos son bajos, y
para un volumen dado un ángulo bajo da una gota ancha y plana — justo
donde la gravedad deforma más. La longitud capilar del agua es 2,72 mm y
el radio de contacto la supera: 3 µL a 10° → Bo = 1,05; 10 µL a 10° →
Bo = 2,34. Sobre PTFE a 110°, Bo = 0,12–0,26.

Integrando Young–Laplace para la gota sésil real (integrador validado:
con gravedad cero el sesgo sale 0,00° ± 0,014°) y ajustando un círculo
por mínimos cuadrados **al perfil completo**, el sesgo sistemático es:

| Gota | θ real | θ ajustado | Sesgo |
|---|---|---|---|
| 3 µL vidrio | 30° | 29,28° | −0,72° |
| 5 µL vidrio | 30° | 29,00° | −1,00° |
| 10 µL vidrio | 30° | 28,44° | −1,56° |
| 10 µL vidrio | 50° | 47,99° | −2,01° |
| 5 µL PTFE | 110° | 107,14° | −2,86° |

La meta de D-008 es ±0,5° y el presupuesto óptico completo es
0,14–0,42°: este sesgo es de 1 a 6 veces todo el presupuesto, y es
**sistemático**, así que N = 5 no lo quita.

**Ajustando solo la franja inferior el sesgo colapsa:**

| Gota | 100% | 50% | **30%** | 20% |
|---|---|---|---|---|
| 3 µL a 30° | −0,72° | −0,09° | **−0,03°** | −0,01° |
| 10 µL a 30° | −1,56° | −0,19° | **−0,06°** | −0,03° |
| 10 µL a 50° | −2,01° | −0,23° | **−0,06°** | −0,01° |
| 5 µL PTFE 110° | −2,86° | −0,48° | **−0,18°** | −0,09° |

Con el **20–30% inferior** el sesgo baja de 2° a menos de 0,2° en todo el
rango de trabajo, dentro del presupuesto. **No hace falta Young–Laplace
para la gota sésil**; sigue siendo obligatorio para la gota pendiente.

La fracción va en configuración, no como constante. Contrapartida: menos
píxeles en el ajuste, así que la franja necesita altura suficiente — lo
que **liga esta decisión a la escala real de la cámara**, todavía sin
medir (auditoría A-11).

**Decisión asociada sobre la extracción del borde.** Cerca del punto de
contacto el borde forma ángulo θ con el vidrio, así que con θ = 10–30° es
casi horizontal: un barrido del gradiente en x pasa casi tangente al
borde y degrada la interpolación justo en el punto crítico. Para ángulos
bajos el perfil se extrae como **y(x)**, buscando el borde a lo largo de
cada columna. Para ángulos altos y(x) no es unívoca y hay que buscar en
la dirección normal. Y la fórmula de interpolación parabólica necesita
dos guardas que el contexto no tenía: descartar el punto si
`g0 − 2·g1 + g2 = 0`, y acotar `|δ| ≤ 0,5`.

**Consecuencia práctica para §13 paso 4.** OpenDrop usa Young–Laplace.
Con un ajuste de círculo al perfil completo, la validación "coincidir
dentro de ~0,5°" es **inalcanzable**: se perderían días buscando un bug
que no existe, porque la diferencia sería el método. Ajustando la franja
inferior deberían coincidir dentro de 0,2°.

## D-017

**El borde de la gota se localiza con el centroide del gradiente, no con la
parábola por tres puntos.**

*Estado:* aceptada. Sustituye a la parte de D-016 que daba por buena la
interpolación parabólica para el borde de la gota.

**El problema.** La parábola por tres puntos degenera cuando el borde cae
cerca del centro de un píxel: los dos gradientes vecinos empatan, el vértice
queda indeterminado y la cota de media celda deja el punto corrido. Esto ya se
había visto para la **línea base** —es un escalón duro y el defecto salta
enseguida— y por eso ahí se usa el centroide desde hace rato. Lo que no se
había visto es que el **borde de la gota** tiene el mismo defecto. Tardó en
aparecer porque sólo se nota donde hay pocos píxeles, y el corpus de
validación estaba dominado por la cámara HQ.

**Lo medido.** Barrido de 12° a 115° más cuatro gotas asimétricas, contra
verdad de referencia sintética. Peor error en valor absoluto:

| cámara | parábola | centroide |
|---|---|---|
| HQ (4,93 µm/px) | 0,44° | 0,44° |
| microscopio USB (15,62 µm/px) | **2,81°** | **1,37°** |

Pero el peor caso no es lo que más dice. Con parábola, dos gotas separadas por
0,1° de ángulo real —18/48 y 17,9/48,2— daban −0,09° y +1,69°: un salto de
1,8° sin nada físico detrás. Con centroide dan −1,37° y −1,19°. Un sesgo
estable se puede caracterizar y corregir; un salto de 1,8° que depende de
dónde cayó el borde dentro del píxel, no.

**Dónde pega esto.** En el **ensayo B**, que inclina la platina y por lo tanto
mide gotas asimétricas a propósito. Con la parábola y el microscopio USB, una
gota de 25°/40° se medía 25,9°/42,3°: el lado empinado 2,3° arriba. El ángulo
de deslizamiento se habría leído mal y el error no habría sido obvio, porque
el lado tendido salía bien.

**Lo que no cambia.** La puerta de aceptación de cada columna sigue siendo de
gradiente. Se probó cambiarla a contraste de columna —que es lo que hizo falta
en el puerto a JavaScript, donde el desenfoque reparte el salto en tres
píxeles— y en Python **empeora**: acepta columnas de más en las gotas que
sobresalen y el error a 100° se va a +12°. El renderizador y el estimador no
son los mismos en los dos lados, así que la puerta tampoco tiene por qué
serlo.

**Y un arreglo de redacción que no es cosmético.** Cuando la gota es demasiado
baja, el ajuste del círculo puede fallar antes de que se llegue a mirar la
altura, y entonces el motivo que se reportaba era «el círculo del lado derecho
no corta la línea base». Eso manda a buscar el problema al ajuste cuando lo
que falta es óptica. Ahora, si la gota no llega al mínimo de píxeles, ésa es
la razón que se reporta, sea cual sea el síntoma.


---

## D-018 · El equipo mide con el microscopio USB, no con la cámara HQ

**Fecha:** diciembre de 2026 · **Estado:** vigente, condicionada a P-01

Hasta ahora todo el proyecto daba por sentado que el microscopio USB era la
cámara de desarrollo y que el instrumento terminado llevaría la cámara HQ
IMX477. La interfaz lo decía con esas palabras: ofrecía elegir entre
«Microscopio USB» y «Cámara HQ», y la nota al pie del microscopio terminaba en
«ésa es la razón de ser de la cámara buena».

**Eso estaba mal planteado, y el error venía de un supuesto, no de una
medición.** Los 15,62 µm/px del microscopio salen de suponer que su sensor
entrega 640 px sobre el campo de 10 mm. El aparato se anuncia como 1080p. Si
ese 1080p es real, son **5,21 µm/px**, que es prácticamente la escala de la
HQ (4,93). El supuesto de 640 px nunca se midió: es P-01, y es un factor 3.

**Medido en el banco** (barrido de 12° a 115°, gota de 3–10 µL, mismo campo
de 10 mm, mismo código de medición):

| Óptica | Peor error | Casos que miden | ms por cuadro |
|---|---|---|---|
| Microscopio a **5,21 µm/px** (1080p) | **0,48°** | 10 de 10 | 128 |
| Cámara HQ a 4,93 µm/px | 0,50° | 10 de 10 | 180 |
| Microscopio a 15,62 µm/px (640 px) | 1,01° | 8 de 10 | 28 |

Y los tres ensayos completos con el microscopio a 1080p: histéresis 15,99°
contra 16,00 de referencia, α de deslizamiento 26,78° contra 26,00, y
γ = 72,91 mN/m contra 72,80 tabulado (0,15 %).

**Las consecuencias:**

1. **La HQ no mejora la resolución.** Las dos escalas difieren en 5 %, y en el
   barrido eso son centésimas de grado. Lo que decidía el resultado nunca fue
   el modelo de cámara sino cuántos píxeles de alto tiene la gota, y a 5,21
   µm/px una gota de 10 µL a 12° sobre vidrio mide 72 px, por encima del
   mínimo de 45. A 15,62 medía 24 y se rechazaba.
2. **Es más rápida de procesar**, no más lenta: 1920×1080 son 2,07 Mpx contra
   3,08 de la HQ. Importa para el Pi 5, que es donde esto corre.
3. **Los $642.091 de la óptica definitiva** —cámara, lente 8–50 mm y cable
   CSI— dejan de justificarse por resolución. Su ventaja real y única es el
   bus: conectada por CSI libera los dos puertos USB3. Eso es una ventaja de
   integración, no de medición, y hay que decidirla como tal.
4. **P-01 pasa de bloquear el presupuesto de error a decidir una compra.** Si
   la escala medida sale cerca de 5 µm/px, el instrumento está completo con el
   microscopio. Si sale cerca de 15, vuelve a hacer falta óptica mejor.

**Lo que la interfaz muestra ahora.** Una sola cámara, el microscopio, y dos
escenarios de *escala* en vez de dos cámaras: 1080p (5,21 µm/px) por defecto y
640 px (15,62) como caso malo, para ver qué se pierde si la medición de P-01
sale por ahí. La barra de estado lleva la cámara y su escala calibrada, que es
lo que hace interpretable todo lo demás.

**Lo que no cambia.** `CAMARA_HQ` sigue en `vision/sintetica.py` y en el banco
de verificación, porque la decisión de compra está abierta y conviene poder
comparar. Y la escala sigue sin aceptar ningún número teórico: va en
configuración y se mide con patrón, igual que D-005 para los µL/micropaso.

---

## D-019 · Archivos con etiquetas, memoria USB, y los ensayos empiezan sin líquido

**Fecha:** diciembre de 2026 · **Estado:** vigente

Tres cambios de interfaz, y uno de ellos destapó un error de procedimiento.

### 1. El ensayo B se pedía a sí mismo algo imposible

Sus prerrequisitos eran «portaobjetos puesto» y **«aguja arriba y confirmada
por el final de carrera»**, y su primer paso era dosificar 10 µL. Con la aguja
arriba no se puede dosificar. El orden correcto es: portaobjetos y jeringa
**abajo** como prerrequisitos, depositar la gota, y entonces subir la jeringa.

Subirla es un paso del operador **a mitad del ensayo**, no antes, porque el
carro de la jeringa es manual (contexto §6.6) y el equipo se queda esperando a
ES_SYR_UP. Eso no cabía en el modelo de pasos, que solo distinguía «operador»
—lista de verificación previa— de «equipo». Se añadió un tercer valor,
`operador-en-curso`, que no entra en la lista previa pero sí se muestra en la
secuencia, marcado como tuyo.

**La gota se deposita por contacto, no se deja caer.** A 10 µL, un impacto
desde cualquier altura la extiende y la hace oscilar, y el θ de partida del que
cuelga todo el ensayo deja de ser el de equilibrio. La aguja baja, la gota toca
el vidrio, y la aguja sube despacio dejándola adherida.

### 2. El ensayo C recoge la gota en vez de dejarla caer dentro

Pedía **quitar** el portaobjetos, «la gota tiene que colgar libre». Pero la
gota pendiente acaba desprendiéndose, y sin nada debajo cae dentro del equipo.

No hace falta quitarlo: con la jeringa arriba la punta queda decenas de
milímetros por encima de la ranura, y el campo de la cámara mide **5,6 mm de
alto** (1080 px a 5,21 µm/px), así que el portaobjetos no entra en la imagen ni
la gota llega a tocarlo mientras cuelga. Ahora el prerrequisito es dejarlo
puesto **con un pañuelo encima**, de bandeja de recogida.

### 3. Los tres ensayos empiezan con la aguja puesta y sin líquido

Arrancaban con la gota ya formada, lo que escondía justo el tramo que más
condiciona la medida: cuánto líquido, a qué velocidad y cómo toca la
superficie. Ahora hay una fase de dosificación: tres cuadros de aguja sola y
luego el líquido saliendo.

Con la aguja a 0,3 mm del vidrio el contacto es casi inmediato —una gota
esférica de 0,359 mm de radio de base a 38° son 0,026 µL, menos de un cuadro—
así que no se simula el tramo colgante aparte: el casquete arranca en 0,05 µL,
el primer volumen cuya base ya cubre el diámetro de la aguja.

Medido después del cambio, los tres ensayos siguen dando lo mismo: histéresis
15,93° contra 16,00 de referencia, α de deslizamiento 26,51° contra 26,00, y
γ = 72,91 mN/m contra 72,80 (0,15 %).

### 4. Archivos: volúmenes, etiquetas y acciones

Una carpeta no resuelve lo que hace un grupo de estudiantes: un ensayo
pertenece a la vez a un líquido, a una superficie y a lo que cada quien quiera
añadir, y quien mide el mismo líquido quiere encontrar lo que midieron los
demás. Así que las etiquetas van **aparte** de las carpetas y se filtran varias
a la vez, con Y.

**Las etiquetas viven en el encabezado del CSV**, no en una base de datos
aparte. Misma razón que las calibraciones (D-010): un archivo copiado a una
memoria tiene que seguir siendo interpretable en otra máquina. En el Pi hay
además un índice SQLite, pero es un caché reconstruible: la fuente es el
archivo.

La pantalla pasa a tener árbol de volúmenes (microSD y memoria USB con su
nombre), carpetas propias, «Todos los ensayos», búsqueda por nombre o etiqueta,
chips de filtro, y por archivo duplicar, copiar, mover, pegar y borrar.

**Expulsar es parte de la interfaz, no del sistema operativo.** El núcleo
guarda la escritura en caché: tirar de la memoria justo después de guardar
pierde el archivo. Hay un botón, y hace `sync` y `udisksctl unmount`.

### Lo que se comprobó contra el Pi, y no de palabra

Esto se verificó ejecutando, no afirmando, porque el objetivo era no llegar al
porte y descubrir que algo no se puede.

**En Qt** (PySide6 6.12.1, plataforma `offscreen`):

| Qué | Resultado |
|---|---|
| Icono SVG dentro de un botón de texto (`QPushButton(QIcon(...), texto)`) | Funciona. QtSvg viene con PySide6 y es LGPL. |
| El canto y el hundido sin `transform` | Funciona: `border-bottom` para el canto y cambio de fondo para el hundido. Medido, 9599 de 9600 píxeles cambian entre los dos estados. |
| Fila de chips con desplazamiento horizontal | Funciona con `QScrollArea` + `QHBoxLayout`. |
| `transform`, `box-shadow`, `display`, `gap` | **Qt los rechaza explícitamente** («Unknown property»). Confirmado, no supuesto. |

Dos consecuencias de la última fila: el ajuste automático de los chips a varias
líneas no existe en QSS y hay que escribir un *flow layout* propio —el ejemplo
de Qt son unas sesenta líneas— o quedarse con la fila desplazable, que es lo
que hace la interfaz hoy. Y los iconos SVG no heredan el color del texto como
en HTML: hay que generarlos ya coloreados o llevar dos versiones, normal y
pulsado.

**En Python**, `src/goniometro/almacenamiento.py` con once pruebas
(`tests/test_almacenamiento.py`): detección de volúmenes desde `/proc/mounts`
filtrando por `/sys/block/<disco>/removable` —un respaldo fijo montado en
`/mnt` NO es una memoria del estudiante—, lectura de etiquetas del encabezado,
copiar, mover, duplicar sin pisar nada, nombres válidos en FAT32, el índice
SQLite con filtro por varias etiquetas, y expulsar.

`guardar()` hace `fsync`. No es paranoia: el equipo tiene un solo cable de
corriente, y lo que se queda en caché cuando se va la luz es el ensayo que se
acaba de medir.

**Lo que queda por comprobar en el aparato** y no se puede aquí: que una
memoria se monte sola. En Raspberry Pi OS con escritorio lo hace el gestor de
archivos; en un arranque en modo quiosco sin sesión de escritorio no hay quien
lo haga, y hace falta `udisks2` con un agente de montaje o una regla de udev.
Queda como P-07.

---

## D-020 · Una sola memoria USB a la vez, por corriente y no por puertos

**Fecha:** diciembre de 2026 · **Estado:** vigente

La interfaz llegó a ofrecer **dos memorias a la vez**, suponiendo que sobraban
puertos. Sobran, pero no es ésa la limitación.

**Los puertos.** El Pi 5 tiene cuatro USB-A: dos USB3 y dos USB2. El
microscopio ocupa un USB3 y el recorte de la carcasa expone el bloque
completo, así que físicamente quedan tres libres.

**La corriente, que es lo que manda.** El Pi se alimenta por su **USB-C**
desde el buck, sin negociación Power Delivery. Entonces el Pi declara la
fuente como «no identificada» y **limita el total de periféricos USB a
600 mA** (contexto §7.11). El presupuesto es:

| | |
|---|---|
| Microscopio | ~200 mA |
| Una memoria | ~200 mA |
| **Total** | **400 mA** de 600, con margen |

Dos memorias serían **600 mA justos**, sin margen para el pico de arranque, y
una memoria USB3 escribiendo puede pedir bastante más que 200 mA — la norma
USB3 permite hasta 900 mA por puerto. Así que una, y el equipo lo dice en vez
de dejar que falle a mitad de una copia.

**Lo que esto también cierra:** el USB-C **no** sirve para conectar un
teléfono o una tableta al equipo. Es la entrada de alimentación. Para que el
instrumento se presentara como almacenamiento a otro aparato haría falta modo
dispositivo en ese puerto, que aquí está ocupado alimentando.

**Si alguna vez hace falta más**, las salidas son pasar la alimentación al
header de 5 V —perdiendo el polyfuse y la protección de inversión, que fue
justo lo que se decidió no hacer— o un concentrador USB con alimentación
propia.

### Y el aviso no cambia de pantalla

Conectar la memoria **abría el explorador de archivos**. A mitad de un ensayo
eso es meterse en medio de una medición. Ahora sale una burbuja en una
esquina que se va sola a los tres segundos, se vea la pantalla que se vea.

## D-021 · Fórmulas estructurales dibujadas, no guardadas como imagen

Las moléculas de la base se dibujan con un motor de unas setenta líneas que
toma una lista de átomos y enlaces y emite SVG. La alternativa era guardar un
PNG por material.

Se dibujan porque:

- Un PNG legible de cada una pesaría más que todo `materiales.js` junto, y el
  equipo arranca de una SD.
- El SVG escala al tamaño del panel y hereda el color de la letra, así que
  funciona igual en tema claro y oscuro sin duplicar los archivos.
- La notación esquelética se puede ajustar: si mañana hay que marcar un grupo
  funcional, se cambia un dato, no se vuelve a dibujar una imagen.

Se usa la convención esquelética de orgánica: los carbonos de cadena son
vértices sin letra y sus hidrógenos no se escriben; sí se escribe lo que
cambia el comportamiento del líquido (los OH, el carbonilo, los halógenos),
que es justo lo que explica la tensión superficial.

**Dónde NO se dibuja nada.** El vidrio, el vidrio silanizado, el aluminio y el
Parafilm no tienen fórmula estructural: son sólidos amorfos o mezclas. Una
«molécula de vidrio» no existe, así que la ficha no enseña ninguna. Los tres
polímeros (PTFE, poliestireno, PMMA) sí, como unidad repetitiva entre
corchetes, que es como se representan de verdad.

**Trampa encontrada.** `dec()` formatea en español, con coma decimal. Un
`x1="20,0"` en un SVG es inválido y el navegador descarta el elemento entero
sin decir nada: las moléculas salían a medias. Las coordenadas van con
`toFixed()`. Hay una prueba que recorre todas las estructuras y falla si
aparece una coma dentro de un atributo numérico, porque el fallo es mudo y
volvería a pasar.

## D-022 · Grados de pureza solo donde cambian el resultado

La barra de composición sale en cuatro líquidos (agua, etanol, isopropanol,
glicerol) y no en los nueve. En los otros cinco el grado de laboratorio es el
único que se usa y la barra sería de un solo color, que no dice nada.

Donde sale, dice algo concreto: el isopropanol del botiquín al 70 % tiene casi
un tercio de agua y γ sube de 21,7 a ≈24 mN/m. Medir con ese en lugar del de
laboratorio no es la misma medida, y es un error fácil de cometer porque los
dos frascos dicen «isopropanol». La glicerina es higroscópica y se va acercando
sola al grado del 85 %. El etanol de 96 % es el azeótropo y es más barato, así
que aparece en los laboratorios sin que nadie lo haya pedido.

Los valores marcados con «≈» dependen del lote y la ficha lo dice.

## D-023 · La comparación empieza vacía

Antes la ficha de un material listaba sola todos los ensayos etiquetados con
él. Parecía cómodo y estaba mal: con la lista ya llena, el botón de añadir y
el de quitar no tenían sentido —se quitaba algo que nadie había puesto— y no
se distinguía lo que el equipo había supuesto de lo que alguien había decidido
comparar.

Ahora la comparación empieza vacía, con un hueco punteado y apagado que dice
dónde va a aparecer lo que falta. Un blanco a secas no se distingue de algo
que no cargó; el hueco sí. Lo que haya ahí es exactamente lo que alguien
eligió, se apila sin límite y se queda hasta que se quite, con una equis por
ficha y no un «quitar todo».

La lista es de CADA material, no una sola global: si se añade un ensayo
mirando el isopropanol y se pasa al agua, lo del isopropanol sigue ahí al
volver.

El recuento de «Ensayos tuyos» del recuadro de datos no cambia: eso sí es
información automática y no pretende ser una decisión de nadie.

## D-024 · A, B y C se enlazan, no se fusionan

La pregunta era si los tres ensayos de un mismo líquido podían guardarse como
un archivo. No: son tres medidas distintas, no tres columnas de una.

- Se hacen en momentos distintos, a veces con días de diferencia. Un archivo
  obliga a darles una sola fecha, que sería falsa para dos de los tres.
- Si el C sale mal hay que repetir el C. Con un archivo fusionado habría que
  repetir los tres o editar el archivo en su sitio, que destruye el registro
  de lo que de verdad se midió.
- No siempre se hacen los tres. El formato fusionado deja huecos que no se
  distinguen entre «todavía no» y «se intentó y falló».
- El CSV no sale: cada ensayo tiene columnas propias. Uno solo obligaría a
  tres tablas pegadas o a una unión con huecos, y las dos cosas son peores
  de analizar que tres archivos.

Lo que sí hace falta —verlos juntos y saber qué falta— se consigue
enlazándolos. La clave es el par líquido-superficie, porque eso es lo que
define una caracterización. El ensayo C se agrupa solo por líquido: la
tensión superficial es del líquido y no cambia según sobre qué se deje caer
la gota.

La ficha de cada ensayo muestra las tres casillas A/B/C con cuántos hay de
cada una, apagada la que falta y marcada la que se está mirando.

## D-025 · Los filtros, en un globo y con estructura

Dos cambios que van juntos.

**Globo en vez de banda.** El panel estaba dentro de la tarjeta y al abrirse
le robaba alto a la lista. Como las filas eran hijas de un flex en columna sin
`flex:none`, el reparto del alto que faltaba las dejaba más bajas que su texto
y las líneas se montaban unas sobre otras. Ahora flota anclado bajo su botón,
se abre y se cierra con ese mismo botón —una equis obligaría a apuntar a un
blanco de ocho píxeles para deshacer lo que se hizo tocando un botón grande—
y deja ver la lista detrás, que es sobre lo que se está filtrando.

**Filtros con estructura.** Antes era una lista plana de etiquetas y se
filtraba por «¿tiene esta etiqueta?». Eso impedía distinguir el líquido de la
superficie y no dejaba sitio a nada que no fuera una etiqueta. Ahora hay
líquido, superficie, ensayo y un intervalo de fechas, cada uno por su lado.

Las etiquetas van en **rejilla con buscador** y no en lista: la base está
hecha para crecer, y una lista de cuarenta líquidos obliga a desplazarse para
descubrir que debajo hay superficies.

Las fechas se eligen **entre los días que existen en la memoria**. Un
calendario libre deja elegir un día en que no se midió nada y devuelve una
lista vacía sin que se entienda por qué. Si el intervalo se cruza, el otro
extremo se mueve solo, porque un intervalo al revés tampoco devuelve nada.


## D-026 · El contorno es el único camino, y cada punto tiene que ser borde

Tres cambios en `vision/medicion.py` que cierran P-05. Los tres atacan la
misma enfermedad: **una decisión binaria tomada al filo, que acaba
decidiendo el ruido.**

**1. Contraste mínimo por punto.** El silueteado recorta la región en la
línea base y el borde inferior de la silueta es ese corte, no un borde de
gota. Medido: gradiente mediano 10 ahí contra 517 en el flanco real. Se
exige a cada punto un contraste de al menos 0,70 veces el mediano del propio
contorno. El umbral sale de barrer 80 casos: de 0,55 a 0,90 la curva es plana
—0,04° entre extremos— y en 1,00 hay un precipicio, con el peor caso saltando
a 3,7° y nueve rechazos de ochenta. 0,70 queda en mitad de la meseta.

**2. La banda junto a la base se ancla a la fila entera.** Comparar contra el
`y_base` fraccionario pone la frontera en mitad de una fila de píxeles: un
temblor de milésimas entre cuadros metía o sacaba cuatro puntos y movía la
medida medio grado, siempre en los mismos dos grupos. Anclada a la fila del
recorte, la pertenencia solo cambia cuando la línea base se mueve un píxel
entero, que es cuando debe cambiar.

**3. Fuera la elección de método.** El contorno pasa a ser el camino
principal para todos los ángulos. Antes se elegía entre contorno y barrido
por columnas según si la gota sobresalía, con un test sobre el propio perfil;
a 60°, donde apenas sobresale, el test se volteaba entre cuadros y la medida
saltaba 0,9°. Medido:

|                      | peor dispersión | peor sesgo |
|----------------------|-----------------|------------|
| eligiendo método     | 0,898°          | 0,511°     |
| siempre contorno     | 0,086°          | 0,511°     |

Diez veces mejor en estabilidad, ni un caso peor en sesgo, y los ángulos
bajos mejoran de paso: a 60° el sesgo baja de −0,77° a −0,04°. El barrido
por columnas se queda como respaldo porque no necesita OpenCV.

**Lo que se probó y NO sirvió.** Se sospechó del ajuste de círculo: usa el
método de Kasa, que está sesgado en arcos cortos, y aquí se ajusta solo el
38 % inferior. En una prueba aislada con ruido gaussiano, Taubin parecía
hasta 90 veces mejor a 20°. **Contra la tubería real no mejora nada**: da
entre 0,02° y 0,14° PEOR en los catorce casos probados, porque las gotas
reales dan cientos de puntos por franja y el ruido del detector de bordes no
es independiente entre columnas. La sospecha era razonable y la respuesta es
que no: queda Kasa.
