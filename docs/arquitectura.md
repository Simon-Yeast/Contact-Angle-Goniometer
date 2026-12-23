# Arquitectura del software

Diciembre de 2026. Responde a una recomendación concreta que recibió el
proyecto: **«dockerizar con microservicios»**. La respuesta corta es que
no, y que la parte buena de esa recomendación ya está hecha de otra forma.
Lo largo es este documento.

---

## 1. El veredicto

| Propuesta | Veredicto | Por qué |
|---|---|---|
| Partir el software en microservicios | **No** | Resuelve un problema de organización que este proyecto no tiene, y rompe lo único que hoy lo hace comprobable |
| Docker en la Raspberry, para el instrumento | **No** | Pelea contra el hardware: cámara, GPIO, I²C y el montaje del USB necesitan atravesar el contenedor |
| Docker para desarrollo e integración continua | **Sí, y ya está** | `.devcontainer/` existe. Ahí sí paga: reproducir el entorno sin tocar el PC de nadie |
| Fronteras internas estrictas entre módulos | **Sí, y falta formalizarlo** | Es el paso que la literatura pone ANTES de cualquier troceo, y es útil aunque el troceo no llegue nunca |
| `systemd` como primitiva de despliegue | **Sí** | Es como se entregan los instrumentos: arranque, reinicio ante fallo, perro guardián |

---

## 2. Por qué no microservicios

### 2.1 Resuelven un problema que no tenemos

Los microservicios son, antes que nada, **una estrategia de escalado
organizativo**: existen para que equipos distintos desplieguen sin
coordinarse. Fowler lo dice sin rodeos — hay una *prima* que se paga por
gestionar un conjunto de servicios (despliegue automatizado, monitorización,
tratamiento de fallos, consistencia eventual), y esa prima **frena a un
equipo pequeño**, lo que es un argumento fuerte a favor del monolito en
aplicaciones simples.

Aquí hay **una persona**, **una máquina**, **un usuario a la vez** y **un
despliegue**. No hay nada que desacoplar organizativamente. Se pagaría la
prima entera y no se compraría nada.

El consejo repetido de la literatura es además el contrario del que se
recibió: empezar por el monolito, descubrir dónde están las fronteras de
verdad, y trocear después si aparece la necesidad. Y el matiz honesto, que
también está publicado: *si eres capaz de construir un monolito bien
estructurado, probablemente no necesitas microservicios, y eso está bien.*

### 2.2 El troceo cortaría por donde no hay junta

Las fronteras naturales del proyecto ya están dibujadas y son limpias:
`hw/`, `movimiento/`, `vision/`, `fisica/`, `ui/`, `ensayos`. Pero son
fronteras **de biblioteca**, no **de servicio**. La diferencia importa: por
una frontera de biblioteca pasa una referencia a un array; por una de
servicio pasan bytes por un socket.

Y el camino crítico las cruza todas en cada iteración:

```
cámara → visión → física → interfaz → decisión de capturar → cámara
```

### 2.3 El coste concreto, en números de este proyecto

Un cuadro de 1920×1080 en gris son **2,07 MB**. El lazo medido va a
**128 ms por cuadro**. Meter un salto de red —aunque sea *localhost*— entre
visión e interfaz obliga a serializar esos 2 MB por iteración. En una Pi 5
eso es una fracción nada despreciable del presupuesto, a cambio de cero
beneficio funcional.

Hay un caso peor, y es de corrección, no de velocidad: **el IMU tiene que
vetar la captura**. «No captures si está vibrando» es una decisión que debe
tomarse *síncrona* con el disparo. Repartida entre dos servicios se
convierte en un problema de consistencia distribuida para resolver algo que
hoy es una llamada a función.

### 2.4 Rompería lo mejor que tiene el proyecto

Lo más valioso del diseño actual es esto:

```python
with Goniometro.simulado() as g:   # en el PC, sin hardware
with Goniometro.real() as g:       # en la Pi 5
```

Una capa de hardware con implementación real y simulada, inyectada por
constructor. Eso es lo que permite que **75 pruebas de Python corran en
cualquier portátil sin un solo cable conectado**, y es lo que ha permitido
encontrar los fallos de física y de visión sin tener el equipo delante.

Con microservicios, elegir entre real y simulado deja de ser un argumento de
constructor y pasa a ser una topología de despliegue. Se cambia algo que una
prueba controla en una línea por algo que hay que orquestar.

### 2.5 El riesgo real: el monolito distribuido

El fracaso típico de trocear pronto no es terminar con microservicios malos:
es terminar con un **monolito distribuido**, servicios separados físicamente
pero acoplados de modo que hay que redesplegarlos todos para cambiar
cualquier cosa. Se pagan todos los costes de lo distribuido y no se cobra
ninguna de sus ventajas. Con un camino crítico tan trenzado como este, es el
resultado más probable.

---

## 3. Por qué Docker tampoco, *en el instrumento*

Esto es independiente de lo anterior: se puede querer Docker sin querer
microservicios. Aquí tampoco encaja, y por razones medidas.

**Los contenedores no ven el hardware por defecto.** Cámara, GPIO
(`/dev/gpiomem`), I²C (`/dev/i2c-1`) y los dispositivos USB necesitan
pasarse explícitamente. El atajo que circula por todas partes es
`--privileged`, que **anula el aislamiento**, que es justamente lo único que
el contenedor aportaba. Este proyecto usa las cuatro cosas.

**La degradación cae justo donde duele.** La caracterización publicada de
contenedores en el borde, medida sobre Raspberry Pi con sensores y cámara,
encuentra que CPU y memoria quedan dentro de un pequeño porcentaje del
nativo, pero que **la E/S y la latencia se degradan con fuerza**, y nombra
explícitamente el manejo ineficiente de E/S al hablar con periféricos
embebidos. Esta carga es exactamente eso: cámara, GPIO, I²C y USB.

**El arranque empeora.** El objetivo es encender y tener la interfaz en
pantalla en segundos. Docker suma del orden de 50–100 ms de arranque en frío
por contenedor, más el demonio, más el paso del display al contenedor para
que Qt pinte en el táctil.

**Y choca con un pendiente ya abierto.** P-07 es que la memoria USB se monte
sola. Dentro de un contenedor, el montaje ocurre en el anfitrión y hay que
propagarlo; es trabajo extra para una función que ya cuesta.

### Dónde Docker sí paga, y ya se está usando

En **desarrollo e integración continua**. El repositorio ya tiene
`.devcontainer/`: ahí el contenedor reproduce el entorno sin ensuciar el PC
de nadie y sin tocar ningún periférico. Esa es la parte sensata de la
recomendación recibida, y estaba hecha antes de recibirla.

---

## 4. Lo que sí hay que hacer

### 4.1 Formalizar las fronteras que ya existen

La literatura es consistente: antes de separar infraestructura hay que
desacoplar la lógica con **interfaces estrictas** — el monolito modular. Ese
paso es útil aunque el troceo no llegue nunca, porque es el que de verdad
mejora el código.

Regla de dependencia, de fuera hacia dentro, **y nunca al revés**:

```
ui  →  ensayos  →  movimiento, vision  →  hw  →  (hardware)
                        ↘  fisica  ↙
```

`fisica` no depende de nada del proyecto: es matemática pura y debe poder
usarse sola. `hw` no sabe que existe `vision`. `vision` no sabe que existe
`ui`.

**Acción:** una prueba que lea los `import` de cada módulo y falle si alguno
va hacia afuera. Treinta líneas, y convierte una convención en un hecho.

### 4.2 El único límite de proceso que puede hacer falta

La interfaz Qt **no puede bloquearse** esperando a la visión. Pero la
herramienta correcta es un hilo con una cola, no un servicio:

1. **Primero**: `QThread` con cola de cuadros. Es lo que hace cualquier
   aplicación de instrumentación.
2. **Solo si el perfilado en la Pi demuestra que el GIL es el cuello**: un
   único proceso trabajador con `multiprocessing.shared_memory` para los
   cuadros. Sigue sin ser un servicio de red y **no serializa píxeles**.

Medir antes de mover. Hoy no hay ninguna medida en la Pi que justifique ni
siquiera el paso 2.

### 4.3 `systemd`, no Docker, como primitiva de despliegue

Es como se entregan los instrumentos:

- unidad con `Restart=on-failure` y `WatchdogSec`
- raíz de solo lectura y partición de datos escribible, para que un corte de
  luz no corrompa el sistema
- arranque en modo quiosco, sin escritorio

### 4.4 Cerrar P-06 antes que nada, que acaba de subir de prioridad

La física y la visión están implementadas **dos veces**, en Python y en
JavaScript. El arreglo de P-05 del 22-12-2026 entró solo en Python: **los
dos motores están ahora divergentes.** Esto ya pasó antes con el sentido de
la inclinación del ensayo B, que hubo que corregir dos veces por separado.

Lo que hace falta no es unificarlos —el puerto a JavaScript gana algo real,
que es poder enseñar y tocar la interfaz sin PC ni red, y de rebote ha
encontrado defectos del Python— sino **una prueba que compare los números de
los dos** sobre los mismos casos y falle si se separan. `web/verificar.py`
ya corre el JavaScript; hoy la comparación es a ojo.

---

## 5. El esquema

```mermaid
flowchart TB
    subgraph PI["Raspberry Pi 5 · un proceso, systemd"]
        direction TB
        UI["ui/ · Qt<br/>pantalla 7″, quiosco"]
        ENS["ensayos.py<br/>secuencias A, B, C"]
        subgraph NUCLEO["núcleo de medición"]
            direction LR
            VIS["vision/<br/>medición θ"]
            FIS["fisica/<br/>Young–Laplace (C)"]
        end
        MOV["movimiento/<br/>ejes jeringa y rotación"]
        ALM["almacenamiento.py<br/>SQLite + CSV + USB"]
        subgraph HW["hw/ · capa de abstracción"]
            direction LR
            REAL["real: lgpio, picamera2"]
            SIM["simulado: sim.py"]
        end
    end

    CAM(["microscopio USB"]) --> HW
    IMU(["IMU · I²C"]) --> HW
    HW --> TB(["TB6600 → NEMA 17"])
    HW --> LED(["LED difusor"])
    USB(["memoria USB"]) --> ALM

    UI --> ENS
    ENS --> NUCLEO
    ENS --> MOV
    ENS --> ALM
    NUCLEO --> HW
    MOV --> HW
    VIS -.->|usa| FIS

    subgraph PC["PC · desarrollo, sin hardware"]
        PRUEBAS["75 pruebas Python<br/>211 de navegador"]
        WEB["web/ · interfaz en un archivo<br/>motor JS espejo"]
    end
    PRUEBAS -->|Goniometro.simulado| SIM
    WEB -.->|P-06: hay que<br/>comparar números| NUCLEO

    classDef nope fill:#fee,stroke:#c33,stroke-dasharray:4
    classDef ok fill:#efe,stroke:#3a3
    class HW ok
```

**Lo que el esquema quiere dejar claro:** todas las flechas de dentro de la
Pi son **llamadas a función**. Ninguna es un socket. La única frontera dura
del sistema es `hw/`, y es una frontera de *interfaz*, no de proceso: es la
que permite cambiar hardware real por simulado sin que nada por encima se
entere.

---

## 6. Cuándo habría que revisar esta decisión

Sin señales, no se toca. Con cualquiera de estas, se vuelve a abrir:

| Señal | Qué justificaría |
|---|---|
| Se quiere operar el equipo en remoto desde otro PC | **Una** API en el instrumento. Una, no un enjambre |
| Varios equipos reportan a un servidor común | Ese servidor sí es un servicio aparte, legítimamente |
| Otra persona pasa a ser dueña de la visión | Entonces sí hay una frontera organizativa real |
| El perfilado en la Pi demuestra que el GIL ahoga la interfaz | Un proceso trabajador con memoria compartida (§4.2) |

Ninguna se cumple hoy.

---

## 7. Fuentes

- Martin Fowler, *MonolithFirst* y *Microservice Premium* — la prima de los
  microservicios y el argumento de empezar por el monolito.
- Stefan Tilkov, *Don't start with a monolith* — la postura contraria, que
  concede que un monolito bien estructurado puede ser el destino y no una
  etapa.
- Gupta et al., *Performance Characterization of Containers in Edge
  Computing*, arXiv:2505.02082 — medición sobre Raspberry Pi con sensores y
  cámara: CPU y memoria cerca del nativo, E/S y latencia degradadas, y
  manejo ineficiente de E/S con periféricos embebidos.
- Documentación y práctica corriente sobre acceso a GPIO, I²C, cámara y USB
  desde contenedores en Raspberry Pi, incluida la advertencia explícita
  contra `--privileged`.
