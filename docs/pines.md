# Mapa de pines · Raspberry Pi 5

La fuente de verdad para el código es [`config/hardware.yaml`](../config/hardware.yaml).
Esta tabla es para cablear. Si difieren, manda el YAML; corrige esta tabla.

| Función | GPIO | Pin físico | Dirección | Notas |
|---|---|---|---|---|
| I²C SDA (GY-91) | 2 | 3 | — | I2C1 por hardware, pull-up interno de 1,8 kΩ. Sin pull-ups externos. |
| I²C SCL (GY-91) | 3 | 5 | — | |
| ROT_PUL | 17 | 11 | salida | vía 2N2222 + 1 kΩ |
| ROT_DIR | 27 | 13 | salida | vía 2N2222 + 1 kΩ |
| ROT_ENA | 22 | 15 | salida | vía 2N2222 + 1 kΩ · **pull-up 10 kΩ a 3,3 V** (D-006) |
| SYR_PUL | 23 | 16 | salida | vía 2N2222 + 1 kΩ |
| SYR_DIR | 24 | 18 | salida | vía 2N2222 + 1 kΩ |
| SYR_ENA | 25 | 22 | salida | vía 2N2222 + 1 kΩ · **pull-up 10 kΩ a 3,3 V** (D-006) |
| LED_PWM | 12 | 32 | salida | PWM0 por hardware → compuerta del STP36NF06L (D-010) |
| ES_ROT_MIN (0°) | 5 | 29 | entrada | **NC**, pull-up interno |
| ES_ROT_MAX | 6 | 31 | entrada | **NC**, pull-up interno |
| ES_LIN_HOME | 16 | 36 | entrada | **NC**, pull-up interno |
| ES_LIN_MAX | 26 | 37 | entrada | **NC**, pull-up interno |
| ES_SYR_UP | 20 | 38 | entrada | **NO**, pull-up interno · bloquea la rotación (D-007) |
| +3,3 V | — | 1 | — | GY-91 y pull-ups de ENA |
| GND | — | 6, 9, 14, 20, 25, 30, 34, 39 | — | al punto estrella |

**Libres:** GPIO 4, 7, 8, 9, 10, 11, 13, 14, 15, 18, 19, 21. GPIO13 tiene PWM1 por hardware.

## Polaridades

| Señal | GPIO alto | GPIO bajo |
|---|---|---|
| PUL / DIR | opto encendido | opto apagado |
| ENA | opto encendido → **driver deshabilitado** | driver habilitado |
| Final NC | accionado **o cable roto** | en reposo |
| Final NO (ES_SYR_UP) | en reposo **o cable roto** | accionado (jeringa arriba) |

Lógica **no invertida** en los 2N2222: no hay que invertir nada en software (contexto §7.4).

## Cableado de un final de carrera

```
NC (límites)                          NO (ES_SYR_UP)
GPIO ──┬── pull-up interno            GPIO ──┬── pull-up interno
       └── contacto NC ── GND                └── contacto NO ── GND
reposo: 0 · accionado/roto: 1         reposo/roto: 1 · accionado: 0
```

**Por verificar al recibir los ENDSTOP-1:** si son módulos de impresora 3D
con placa, LED y cable de 3 hilos, la placa ya decide qué contacto del
microinterruptor se usa y puede traer su propio pull-up. En ese caso hay
que medir qué nivel entrega en reposo y accionado, y para ES_SYR_UP
probablemente cablear directo a los terminales C y NO del
microinterruptor. Lo que importa es que se cumpla la tabla de
polaridades de arriba, y se ajusta `cableado` en el YAML según lo medido.
