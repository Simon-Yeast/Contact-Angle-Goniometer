# Goniómetro de ángulo de contacto automatizado

Instrumento de bajo costo para caracterizar líquidos por visión por
computador: ángulo de avance y retroceso (aguja en gota), ángulo de
deslizamiento (plataforma inclinable) y tensión superficial (gota
pendiente). Trabajo de investigación, Universidad EIA.

**Placa objetivo: Raspberry Pi 5 de 8 GB** (D-001).

## Estado

| Parte | Estado |
|---|---|
| Configuración de hardware y mapa de pines | ✅ |
| Interfaces de hardware (GPIO, TB6600, finales, IMU, LED, cámara) | ✅ real + simulado |
| Movimiento: homing, incrementos de medición, traslados con rampa, dosificación | ✅ probado en simulación |
| Enclavamiento de rotación con la jeringa arriba | ✅ verificado en cada micropaso (D-014) |
| Compuerta de estabilidad por IMU | ✅ inmune al sesgo del giroscopio (D-013) |
| Pipeline de visión (borde subpíxel, línea base, ajuste, θ) | ⏳ siguiente · **leer D-016 antes de empezar** |
| Secuencias de los ensayos A, B y C | ⏳ |
| Interfaz táctil (PySide6, 1024×600) | 🔨 primera pantalla: ensayo B contra el simulador |
| Verificación en hardware real | ⏳ falta el equipo armado |

## Documentación

- [`docs/contexto.md`](docs/contexto.md): el razonamiento completo del
  proyecto (física, mecánica, electrónica, plan de software). Lleva
  aplicadas las correcciones de D-002 a D-016.
- [`docs/decisiones.md`](docs/decisiones.md): decisiones y correcciones,
  **incluidas las metas de exactitud**. Manda sobre el contexto.
- [`docs/pines.md`](docs/pines.md): mapa de pines, polaridades y la etapa
  de ENA. **Es la referencia para cablear.**
- [`docs/auditoria.md`](docs/auditoria.md): auditoría del código y de los
  documentos, con lo verificado y lo que falta.
- [`docs/pendientes.md`](docs/pendientes.md): lo que **no se puede
  resolver escribiendo código** — mediciones, decisiones de compra y
  datos del asesor.

## Estructura

```
config/
  hardware.yaml            pines, relaciones, velocidades, límites (todo número físico)
  calibracion.ejemplo.yaml plantilla; la real (calibracion.yaml) no se sube
src/goniometro/
  config.py                carga y valida la configuración
  sistema.py               arma el instrumento real o simulado; apagado seguro
  hw/                      gpio, tb6600, finales, imu, led, camara, sim
  movimiento/              perfiles de velocidad y ejes
tests/                     pruebas contra el hardware simulado
docs/
```

Regla del código: ningún número físico escrito a mano. Relaciones y pines
salen de `config/hardware.yaml`; µL/micropaso y µm/px salen de la
calibración medida (D-005).

## Desarrollo en el PC (sin hardware)

Requiere Python 3.11 o superior.

```bash
git clone https://github.com/Simon-Yeast/contact-angle-goniometer.git
cd contact-angle-goniometer
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -e ".[dev]"
pytest
```

El hardware simulado modela la máquina: los pulsos mueven una posición
física, los finales de carrera se accionan según esa posición, y se
pueden inyectar cables rotos, pasos perdidos y vibración.

```python
from goniometro.sistema import Goniometro

with Goniometro.simulado() as g:
    g.rotacion.home()
    for _ in range(10):
        g.rotacion.paso_medicion()          # 7 micropasos = 0,2625°
    print(g.rotacion.angulo_modelo_deg)     # 2.625
    g.rotacion.regresar_a_cero()            # con rampa
```

## Interfaz sin hardware ni escritorio

La primera pantalla (`goniometro.ui.ensayo_b`) corre contra
`Goniometro.simulado()`, así que no necesita nada conectado:

```bash
pip install -e ".[dev,ui]"
python -m goniometro.ui.ensayo_b          # ventana normal
```

En una máquina sin escritorio —un Codespace, un servidor— se captura a
PNG sin servidor X:

```bash
QT_QPA_PLATFORM=offscreen python tools/captura.py salida.png 40
```

El segundo argumento son los incrementos de medición que avanza el
ensayo simulado antes de capturar. Sirve para revisar la interfaz desde
cualquier dispositivo sin gastar batería en el PC.

## Raspberry Pi 5

### Sistema

1. Con **Raspberry Pi Imager**, grabar **Raspberry Pi OS (64-bit), Bookworm**
   en la microSD (ADATA 32 GB A1). En la configuración del Imager:
   hostname `gonio`, usuario y contraseña, SSH activado y la red Wi-Fi.
2. Arrancar y conectarse: `ssh <usuario>@gonio.local`.
3. Activar I²C: `sudo raspi-config` → *Interface Options* → *I2C*.
4. Dependencias del sistema:
   ```bash
   sudo apt update
   sudo apt install -y python3-lgpio python3-picamera2 python3-venv i2c-tools git
   ```
5. Entorno con acceso a los paquetes de apt (lgpio y picamera2 vienen de ahí):
   ```bash
   git clone https://github.com/Simon-Yeast/contact-angle-goniometer.git
   cd contact-angle-goniometer
   python3 -m venv --system-site-packages .venv
   source .venv/bin/activate
   pip install -e ".[dev,pi]"
   pytest
   ```

### Antes de conectar los motores

Seguir la puesta en marcha del contexto §7.11, con las correcciones de
**D-006**. Comprobaciones mínimas:

```bash
i2cdetect -y 1           # GY-91: 0x68 (MPU) y 0x76 (BMP280)
vcgencmd get_throttled   # 0x0; repetir después de un barrido con motores y cámara
```

Con multímetro: ENA (GPIO22 y GPIO25) debe dejar el optoacoplador
energizado —driver deshabilitado— con el Pi encendido y el programa sin
correr, con el Pi apagado, y después de `sudo shutdown` con el switch del
AC09 todavía encendido. Con el pull-up de 15 kΩ al riel de 5 V del buck
(D-015) eso se cumple por diseño; **lo que hay que medir es la corriente
por el opto: debe ser ≥ 8 mA.**

### Apagado

**"Apagar" en pantalla → esperar a que el Pi se detenga → switch del
AC09.** El switch del AC09 es el corte real de alimentación y está
accesible con la caja cerrada; el botón físico del Pi 5 queda dentro. El
switch no sustituye al apagado ordenado: cortar en caliente es lo que
arriesga el sistema de archivos.

### Pendientes de verificar en el Pi 5

- Overlay y número de `pwmchip` del PWM por hardware en GPIO12 (D-010).
- Corriente por el opto de ENA en los cuatro estados (D-015): se supuso
  270 Ω de resistencia interna en el TB6600 y los clones varían.
- Que el GY-91 reporte MPU9250 o MPU6500 (`Gy91.chip`).
- Polaridad real de los módulos ENDSTOP-1 ([`docs/pines.md`](docs/pines.md)).
