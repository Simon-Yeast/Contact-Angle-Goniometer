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

**Opción A — capturar a PNG.** No necesita escritorio ni servidor X, y es
lo más rápido:

```bash
QT_QPA_PLATFORM=offscreen python tools/captura.py salida.png 40
```

El segundo argumento son los incrementos de medición que avanza el ensayo
simulado antes de capturar. El PNG se abre desde el explorador de
archivos de VS Code.

**Opción B — la aplicación en vivo, táctil.** El contenedor trae un
escritorio ligero con noVNC:

1. Pestaña **Ports** (panel de abajo).
2. Buscar el puerto **6080**, icono del globo → **Open in Browser**.
   > En un Codespace **no** sirve abrir `localhost:6080`: hay que pasar
   > por la pestaña Ports, que es la que hace el reenvío.
3. Contraseña: `gonio`.
4. En la terminal de VS Code:
   ```bash
   DISPLAY=:1 python -m goniometro.ui.ensayo_b
   ```

La ventana aparece en el escritorio del navegador y responde al toque.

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
