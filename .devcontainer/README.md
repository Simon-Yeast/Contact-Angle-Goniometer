# Trabajar desde una tablet, sin PC

El objetivo es poder desarrollar y **ver la interfaz** sin encender el
computador. Todo corre en la nube; la tablet solo pone la pantalla.

## Abrir

En el repositorio en GitHub: botón verde **Code → Codespaces → Create
codespace on main**. Tarda unos minutos la primera vez; después arranca
en segundos. Funciona en el navegador de la tablet.

Las cuentas personales de GitHub Free incluyen 120 core-hours al mes, que
en una máquina de 2 núcleos son **60 horas de uso**. Conviene **parar el
codespace** al terminar (no solo cerrar la pestaña): el tiempo se cuenta
mientras está activo.

## Correr las pruebas

Ya se corren solas al crear el codespace. Después:

```bash
pytest -q
```

## Ver la interfaz

Hay **dos** interfaces en este repositorio y no se abren igual. Si buscas la
de las tarjetas, el logo y el guardado en CSV, es la primera.

### La interfaz de hoy: HTML, en `web/`

**No necesita el escritorio, ni noVNC, ni el puerto 6080.** Lo más rápido ni
siquiera necesita el codespace: `web/goniometro.html` es un solo archivo y se
abre en el navegador de la tablet, incluso sin red.

Para editarla y verla desde el codespace:

```bash
python3 web/construir.py            # arma web/goniometro.html
python3 -m http.server 8000 --directory web
```

Pestaña **Ports** → la fila **«8000 · Interfaz HTML»** → icono del globo →
abrir, y entrar a `/goniometro.html`. Tras cada cambio: volver a construir y
recargar.

### La interfaz Qt, en `src/goniometro/ui/`

Es la que va a correr en la Raspberry, pero **todavía tiene el diseño viejo**:
no se ha portado el lenguaje visual nuevo. Abrirla esperando ver lo de las
tarjetas lleva a confusión.

**Opción A — capturar a PNG.** No necesita escritorio ni servidor X:

```bash
QT_QPA_PLATFORM=offscreen python tools/captura.py salida.png 40
```

**Opción B — en vivo y táctil, por el escritorio del navegador:**

1. Pestaña **Ports** (panel de abajo).
2. La fila **«6080 · Escritorio (noVNC…)»** — el devcontainer la muestra por
   su etiqueta y no por el número, así que buscando «6080» no aparece.
   Icono del globo → **Open in Browser**.
   > En un Codespace **no** sirve abrir `localhost:6080`: hay que pasar por
   > la pestaña Ports, que es la que hace el reenvío.
3. Contraseña: `gonio`.
4. En la terminal de VS Code:
   ```bash
   DISPLAY=:1 python -m goniometro.ui.ensayo_b
   ```

## Qué se puede hacer sin hardware

Todo menos lo que necesita el equipo físico. La capa de hardware está
abstraída y `Goniometro.simulado()` modela la máquina: los pulsos mueven
una posición real, los finales se accionan según esa posición, y se
pueden inyectar cables rotos, pasos perdidos, vibración y sesgo de
giroscopio.

> **Emular el Raspberry Pi 5 no sirve y no hace falta.** QEMU no lo
> soporta: el BCM2712 y el RP1 no están modelados, y los forks que
> existen son para desarrollo bare-metal. Además sería el objetivo
> equivocado — lo específico del Pi (lgpio sobre RP1, picamera2) es justo
> lo que ningún emulador reproduce. Un Linux x86 normal prueba lo mismo y
> más rápido.
