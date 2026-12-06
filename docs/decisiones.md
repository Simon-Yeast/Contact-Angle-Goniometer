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
| [D-006](#d-006) | Drivers deshabilitados por defecto | vigente · falta verificar en hardware |
| [D-007](#d-007) | ES_SYR_UP se cablea NO, no NC | vigente |
| [D-008](#d-008) | Metas de exactitud y repetibilidad | vigente · sujeta al asesor |
| [D-009](#d-009) | Referencias obsoletas en el contexto | vigente |
| [D-010](#d-010) | PWM del LED por hardware | vigente · falta verificar en hardware |
| [D-011](#d-011) | Chip GPIO detectado por etiqueta | vigente |
| [D-012](#d-012) | Comillas obligatorias en el cableado del YAML | vigente |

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
