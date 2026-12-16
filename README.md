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
| Movimiento: homing, incrementos, traslados con rampa, dosificación | ✅ probado en simulación |
| Enclavamiento de rotación con la jeringa arriba | ✅ verificado en cada micropaso (D-014) |
| Compuerta de estabilidad por IMU | ✅ inmune al sesgo del giroscopio (D-013) |
| Integrador de Young–Laplace | ✅ en C, validado con gravedad cero |
| Cámara sintética y pipeline de visión | ✅ lazo cerrado, ±0,5° de 12° a 115° (D-016, D-017) |
| Secuencias de los ensayos A, B y C | ✅ de punta a punta contra imagen sintética |
| Interfaz táctil · **diseño** | ✅ en `web/`, a tamaño físico del panel |
| Interfaz táctil · **puerto a PySide6** | ⏳ siguiente · leer la tabla de abajo |
| Guardado en CSV, carpetas y teclado en pantalla | ✅ diseñado en `web/`, falta portarlo |
| Verificación en hardware real | ⏳ falta el equipo armado |

## Qué está vigente y qué no

Hay partes del repositorio que quedaron **superadas** por trabajo posterior.
No se borran porque todavía sirven de referencia, pero abrirlas creyendo que
son lo actual lleva a confusión. Esta tabla manda.

| Qué | Vigente | Superado |
|---|---|---|
| Interfaz: diseño y apariencia | `web/` | `src/goniometro/ui/` |
| Tokens de color, letra y tamaños | `web/tokens.py` | `src/goniometro/ui/estilo.py` |
| Ilustraciones de la ayuda | `web/dibujos.js` | `src/goniometro/ui/ayuda.py` |
| Capturas de pantalla | — | `tools/capturas_app.py` |
| Física, medición y ensayos | `src/goniometro/` **y** `web/*.js` | — |

**La interfaz Qt de `src/goniometro/ui/` no está muerta**: es el único código
que corre en la Raspberry y la integración con el hardware simulado sigue
siendo válida. Lo superado es su **apariencia**: es el diseño gris anterior,
antes del rediseño de diciembre. El porte está pendiente y `web/README.md`
lleva la tabla de qué sobrevive a Qt y qué no.

**Archivos generados**, que no se editan a mano ni se suben: `web/tokens.css`,
`web/goniometro.html` y `web/artefacto.html` salen de `python3 web/construir.py`.

### La física está dos veces, y eso cuesta

El motor y los ensayos existen en Python (para el equipo) y en JavaScript
(para que la interfaz corra en una tablet sin red). Los dos están verificados
contra la misma verdad de referencia, pero **son dos copias**: el sentido de
la inclinación del ensayo B hubo que corregirlo en las dos por separado. Está
anotado como P-06.

## Documentación

- [`docs/contexto.md`](docs/contexto.md): el razonamiento completo del
  proyecto (física, mecánica, electrónica, plan de software). Lleva
  aplicadas las correcciones de D-002 a D-016.
- [`docs/decisiones.md`](docs/decisiones.md): decisiones y correcciones,
  **incluidas las metas de exactitud**. Manda sobre el contexto.
- [`docs/pines.md`](docs/pines.md): mapa de pines, polaridades y la etapa
  de ENA. **Es la referencia para cablear.**
- [`docs/compras.md`](docs/compras.md): los 59 ítems con SKU, precio,
  enlace y por qué cada pieza es esa y no otra.
- [`docs/porte-pi.md`](docs/porte-pi.md): **guion para la primera sesión con
  el Raspberry delante.** Qué medir primero y en qué orden.
- [`docs/estado-del-arte.md`](docs/estado-del-arte.md): qué hacen los
  programas libres que ya resuelven esto, qué conjuntos de imágenes hay, y
  si hace falta aprendizaje automático.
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
  fisica/                  integrador de Young–Laplace (C + envoltura ctypes)
  vision/                  cámara sintética y medición del ángulo
  ensayos.py               las secuencias A, B y C
  ui/                      interfaz PySide6 — SUPERADA EN APARIENCIA, ver arriba
web/                       la interfaz vigente, en HTML; se abre sin red
tools/                     capturas de la interfaz Qt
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

## Ver la interfaz

### La vigente: `web/`, en HTML

Es un solo archivo y **no necesita red, ni servidor, ni escritorio**. Se abre
en el navegador de cualquier dispositivo, incluso de una tablet sin conexión.

```bash
python3 web/construir.py        # escribe web/goniometro.html
```

Para verla desde un Codespace, `python3 -m http.server 8000 --directory web`
y abrir el puerto 8000 desde la pestaña Ports. Los detalles, en
[`.devcontainer/README.md`](.devcontainer/README.md).

Trae los tres ensayos corriendo contra la cámara sintética, con la medición
hecha sobre la imagen; la pantalla sale al **tamaño físico** del panel del
equipo, con sus píxeles no cuadrados.

### La de PySide6: `src/goniometro/ui/` — apariencia superada

Corre contra `Goniometro.simulado()`, así que no necesita nada conectado,
pero **tiene el diseño anterior al rediseño de diciembre**.

```bash
pip install -e ".[dev,ui]"
python -m goniometro.ui.ensayo_b          # ventana normal
QT_QPA_PLATFORM=offscreen python tools/captura.py salida.png 40   # sin escritorio
```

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
