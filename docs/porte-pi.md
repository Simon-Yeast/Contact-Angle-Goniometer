# Primera sesión con el Raspberry Pi delante

Guion para el día que haya hardware. Está ordenado por valor, no por
comodidad: lo primero no es el software.

Todo lo que se mida aquí se anota donde corresponda —`docs/pendientes.md` si
cierra un pendiente, `docs/decisiones.md` si cambia una decisión— y se sube.
Un número medido que se queda en la cabeza o en una conversación no existe.

---

## 1. Medir la escala del microscopio · P-01

**Esto antes que cualquier otra cosa**, aunque sea lo menos vistoso. De ese
número cuelgan el presupuesto de error completo, la franja de ajuste de D-016,
y desde D-018 también una compra de **$662.091**. Es la única medición que
puede ahorrar esa plata, y no necesita que el equipo esté armado: basta el
microscopio y algo de tamaño conocido.

Lo que hay que averiguar no es un número fino, es **cuál de dos mundos**:

| Si sale cerca de… | Entonces |
|---|---|
| **5,2 µm/px** | El microscopio entrega sus 1920 px de verdad. El instrumento está completo con él y la cámara HQ no hace falta por resolución |
| **15,6 µm/px** | El 1080p es interpolado desde 640 px. Vuelve a hacer falta óptica mejor y P-01 pasa a bloquear el presupuesto de error |

Son un **factor 3**. No hace falta precisión para distinguirlos, lo que vuelve
esto muy fácil de hacer bien.

**Con patrón micrométrico**, si la universidad lo tiene: fotografiar el patrón
en el plano focal, contar píxeles entre dos marcas de separación conocida,
dividir. Es lo correcto y lo que queda como calibración definitiva.

**Sin patrón**, y esto sirve para responder hoy: **usar la propia aguja**. Una
aguja roma **22G tiene 0,718 mm de diámetro exterior**, con tolerancia de unas
12 µm, o sea 1,7 %. Se enfoca la aguja, se cuenta su ancho en píxeles y se
divide. Un 1,7 % de incertidumbre es ruido comparado con un factor 3, así que
basta y sobra para decidir. Ventaja adicional: la aguja ya está en el encuadre
de todos los ensayos, así que la comprobación se puede repetir siempre.

**Ojo con una trampa:** medir a la distancia de trabajo real y con el enfoque
real. Un microscopio de este tipo cambia de aumento al enfocar, así que la
escala solo vale para la distancia a la que se va a medir. Fijar esa distancia
antes y no moverla.

**Comprobación de que el número es creíble:** a la escala que salga, el campo
de 10 mm debe caber en el ancho de la imagen. Si no cabe, la escala está mal
o el aumento no es el que se usará.

---

## 2. Poner el repositorio en el Pi

```bash
sudo apt update && sudo apt install -y git python3-pip python3-venv
git clone https://github.com/Simon-Yeast/contact-angle-goniometer
cd contact-angle-goniometer
python3 -m pytest -q          # deben pasar las 71
```

Si las pruebas pasan, el Pi puede correr toda la física y toda la visión. Eso
ya es información: lo que falte después es de interfaz o de hardware, no del
núcleo.

---

## 3. La interfaz en el panel real, sin instalar nada

El diseño entero está en **milímetros** y dimensionado para el panel de 7"
(154,21 × 85,92 mm, 1024 × 600, píxeles no cuadrados). Hasta ahora solo se ha
visto en una tablet simulando ese tamaño. **Esta es la primera vez que se ve a
tamaño físico real**, y es barato comprobarlo:

```bash
python3 web/construir.py
chromium-browser --kiosk --app=file://$PWD/web/goniometro.html
```

Qué mirar, en este orden:

1. **¿Se puede dar al botón con el dedo sin apuntar?** El mínimo son 9,2 mm.
   Los chips de filtro del explorador van por debajo a propósito, a unos
   7 mm: son los primeros candidatos a quedar incómodos.
2. **¿Se lee de pie, a medio metro?** Las cifras grandes están pensadas para
   eso.
3. **¿Algo se corta?** Las pantallas que más han dado problema son el
   resultado del ensayo B y el paso 2 de guardar.
4. **El contraste bajo el LED verde encendido**, que es la luz real del banco.

Lo que se vea mal aquí se arregla en `web/` antes de portar, que es muchísimo
más barato que arreglarlo en Qt.

---

## 4. Qt: qué versión te va a tocar

**Primero esto, antes de instalar nada:**

```bash
ldd --version | head -1
```

Decide qué PySide6 se puede usar, y no es un detalle:

| glibc | Sistema | Rueda más nueva de PyPI |
|---|---|---|
| 2.36 | Raspberry Pi OS **Bookworm** | **6.8.0.2** · las posteriores piden glibc 2.39 y pip las rechaza |
| 2.41 | Raspberry Pi OS **Trixie** | 6.12.1, la última |

Verificado contra PyPI: desde 6.8.1 las ruedas aarch64 son
`manylinux_2_39_aarch64`. En Bookworm pip elegirá 6.8.0.2 solo, sin error, y
funciona — pero conviene saber que estás en una versión distinta de aquella
sobre la que se comprobaron los hallazgos de Qt de D-019, que fue **6.12.1**.

```bash
python3 -m venv --system-site-packages .venv
.venv/bin/pip install "PySide6-Essentials"
.venv/bin/python -c "import PySide6; print(PySide6.__version__)"
```

El venv con `--system-site-packages` no es manía: Pi OS marca el Python del
sistema como *externally managed* y un `pip install` pelado falla; y la
bandera deja ver `lgpio` y `picamera2`, que van por apt y no por pip.

También existe `apt install python3-pyside6.qtwidgets`, que da la compilación
empaquetada de Debian. Si el venv da guerra, esa es la salida.

---

## 5. La sonda de Qt: una sola pantalla

**No portar la interfaz entera.** Portar **solo la pantalla de inicio**, y no
por tenerla, sino para comprobar las tres cosas de las que depende todo lo
demás:

1. Que **`web/tokens.py` genera una hoja QSS usable**. Hoy genera CSS; el
   mismo diccionario de tokens en milímetros tiene que poder escupir QSS.
2. Que **el canto y el hundido se comportan igual** con `border-bottom` y
   cambio de fondo, que es como hay que hacerlo porque QSS **no tiene**
   `transform`, `box-shadow`, `display` ni `gap`. Esto ya se midió en
   PySide6 6.12.1: los dos estados difieren en 9599 de 9600 píxeles. Falta
   ver si **se siente** igual, que es otra cosa.
3. Que **el modelo de pulsación de `QPushButton`** —hundir al presionar,
   disparar al soltar dentro, cancelar al salir deslizando— coincide con el
   del HTML. En teoría sí, de fábrica.

Si las tres salen bien, el resto del porte es trabajo mecánico. Si alguna
falla, es mejor saberlo con una pantalla hecha que con siete.

Los iconos SVG sí funcionan dentro de un botón de texto
(`QPushButton(QIcon(ruta), texto)`), pero **no heredan el color del texto**
como en HTML: hay que generarlos ya coloreados, o llevar dos versiones,
normal y pulsado.

---

## 6. La memoria USB · P-07

Con el Pi arrancado **como va a arrancar el equipo**, no desde el escritorio:

```bash
cat /proc/mounts | grep -E '/media|/mnt'
```

Si al enchufar una memoria no aparece nada, es P-07 y hay dos salidas, en
orden de preferencia: `udisks2` más un agente de montaje (`udiskie`) lanzado
junto con la interfaz, o una regla de udev con `systemd-mount`. La primera
además hace falta igual, porque `expulsar()` usa `udisksctl`.

Lo que ya está resuelto y no depende de esto: `almacenamiento.volumenes_de()`
lee `/proc/mounts` y filtra por `/sys/block/<disco>/removable`, con once
pruebas. En cuanto algo monte, la interfaz ve la memoria sin tocar código.

---

## 7. Lo demás que solo se puede hacer con hardware

Está en `docs/pendientes.md` como **P-04**, y conviene aprovechar la sesión:

- El overlay de `config.txt` que expone GPIO12 como PWM por hardware, y qué
  `pwmchip` y canal resultan en `/sys/class/pwm/` (D-010). Van a
  `config/hardware.yaml`.
- Qué `gpiochip` trae la etiqueta `pinctrl-rp1` (D-011). El código lo detecta
  solo, pero conviene confirmarlo.
- La polaridad real de los módulos ENDSTOP-1 cuando lleguen (D-007, D-012).

---

## Lo que no hay que concluir

Si la prueba se hace en un Pi **3** y no en el 5, sirve para saber si las
cosas **instalan y se ven**, y para nada más: cualquier medida de rendimiento
—cuadros por segundo, tiempo por medición, fluidez al tocar— no transfiere.
El Pi 5 tiene otra CPU, otro bus y otro controlador de pantalla.
