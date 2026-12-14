> **Documento de traspaso, congelado al 30-nov-2026.** No se edita: las correcciones posteriores viven en [`decisiones.md`](decisiones.md), que manda sobre este documento cuando difieren.

# Goniómetro de ángulo de contacto — Contexto completo del proyecto

> **Este documento lleva aplicadas las correcciones de [`decisiones.md`](decisiones.md)
> (D-002 a D-016) y los hallazgos de
> [`auditoria.md`](auditoria.md).** Donde difieran, manda el registro de decisiones.
> Para cablear, la referencia es [`pines.md`](pines.md); para el código,
> [`config/hardware.yaml`](../config/hardware.yaml).

**Universidad EIA · Envigado, Colombia**
**Documento de traspaso. Estado al 30 de noviembre de 2026.**

---

## 0. Cómo usar este documento

Este archivo contiene **todo** lo que se ha razonado sobre el proyecto hasta hoy: el fundamento físico de la medición, por qué se eligió cada componente sobre sus alternativas, cómo se resolvieron los problemas geométricos, la arquitectura eléctrica completa y el plan de software.

No es un resumen. Donde hay un número, está el cálculo que lo produjo. Donde hay una decisión, está la alternativa que se descartó y por qué. Eso es deliberado: quien retome el proyecto necesita poder revisar el razonamiento, no solo heredar conclusiones.

**Secciones más relevantes para programar:** 8 (matemática del movimiento), 9 (arquitectura de software), 10 (pipeline de visión), 11 (interfaz), 12 (datos), 13 (orden de trabajo), 14 (pines).

**Advertencia importante sobre la sección 17 (literatura):** las fuentes citadas son las que sustentan el razonamiento, pero **no han sido verificadas una por una en su forma bibliográfica exacta**. Antes de citarlas en la tesis hay que confirmar cada una. Está señalado en esa sección.

---

## 1. Qué es el proyecto y bajo qué restricciones

### 1.1 Objetivo

Diseñar, construir y validar un goniómetro de ángulo de contacto automatizado de bajo costo, capaz de caracterizar líquidos mediante visión por computador.

### 1.2 Restricciones duras

| Restricción | Detalle |
|---|---|
| **Presupuesto** | COP $5.500.000. Compromiso actual: $2.460.527 (45%), más $662.091 pendientes de stock. |
| **No se puede importar** | Todo mecanismo de precisión debe conseguirse localmente. Esto mató la opción de mesas rotatorias y actuadores lineales importados. |
| **No se puede usar MercadoLibre** | Regla institucional. |
| **Proveedor principal: i+D / Didácticas Electrónicas** | Empresa con contrato vigente, ya registrada. Se reabastece anualmente. Casi toda la lista sale de ahí. |
| **Un solo cable de entrada** | Resuelto con toma IEC (la misma de un PC). |
| **Equipo sellado** | Debe verse como un producto terminado. Reprogramarlo exige abrir la caja. |
| **Un puerto USB accesible** | Para exportar CSV e imágenes a memoria, con explorador de archivos simple en la interfaz. |
| **Solo pantalla táctil** | Sin botones físicos. 7", preferencia del profesor, presupuestada en ~$500k. |
| **Duración: décadas** | Requisito explícito del profesor: el equipo debe durar décadas con solo mantenimiento. Esto gobierna decisiones como "fuente al 54% de carga en vez de al 80%" o "sin ventiladores extra". |

### 1.3 Restricción de tiempo

Hay un viaje que no se puede perder antes de vacaciones. Esto llevó a la estrategia de **desarrollar todo el software contra un corpus grabado**, de modo que la óptica definitiva (agotada en el proveedor) no bloquee el avance.

---

## 2. Fundamento de la medición

### 2.1 El punto de partida que lo cambia todo

> **El ángulo de contacto no es una propiedad del líquido.** Es una propiedad del par líquido–sólido.

Esto tiene una consecuencia directa para el proyecto: si el objetivo es *caracterizar líquidos*, hace falta al menos una medición que no dependa de la superficie. Esa medición es la **gota pendiente** (ensayo C), que da tensión superficial absoluta sin tocar el vidrio.

### 2.2 Por qué una gota simplemente depositada no sirve

Una gota depositada sobre una superficie puede quedarse en **cualquier** ángulo dentro de un rango, y se queda ahí de forma metaestable. Ese rango está acotado por dos valores reproducibles:

- **θ_A (ángulo de avance):** el ángulo máximo que alcanza la línea de contacto justo antes de empezar a moverse hacia afuera.
- **θ_R (ángulo de retroceso):** el ángulo mínimo antes de que la línea de contacto se mueva hacia adentro.
- **Histéresis = θ_A − θ_R.** Es propiedad de la superficie (rugosidad y heterogeneidad química).

```
ángulo
  │
θ_A├─────●━━━━━━━━━━━━━┓                     ← meseta de avance
  │    ╱               ┃
  │   ╱    [ banda de  ┃ histéresis ]
  │  ╱                 ┗━━━●───────────────  ← meseta de retroceso
θ_R├─ ●                      
  │  (gota recién depositada: cae en cualquier punto de la banda)
  └──────────────────────────────────────────→ volumen
     añadiendo líquido    │    retirando líquido
                   se invierte el caudal
```

**Lo que se mide son las mesetas, no el ángulo instantáneo.** Por eso el protocolo es dinámico, no estático.

### 2.3 Relación entre las tres mediciones

```
┌──────────────────┐   ┌───────────────────┐   ┌──────────────────┐
│ ENSAYO C         │   │ ENSAYO A          │   │ ENSAYO B         │
│ Gota pendiente   │   │ Aguja en gota     │   │ Inclinación      │
│                  │   │                   │   │                  │
│ Tensión γ        │   │ θ_A, θ_R          │   │ Ángulo desliz. α │
│ NO toca vidrio   │   │ histéresis        │   │ depende volumen  │
│ ─────────────    │   │ ───────────────   │   │ ──────────────   │
│ propiedad del    │   │ propiedad del     │   │ adherencia       │
│ LÍQUIDO          │   │ PAR líquido-vidrio│   │ práctica         │
└────────┬─────────┘   └─────────┬─────────┘   └────────┬─────────┘
         │                       │                      │
         └───────────┬───────────┘                      ▼
                     ▼                           ┌──────────────┐
          ┌────────────────────────┐             │ Escurrimiento│
          │ Trabajo de adhesión    │             │ a qué ángulo │
          │ W = γ (1 + cos θ)      │             │ se suelta    │
          └───────────┬────────────┘             └──────────────┘
                      ▼
          ┌────────────────────────┐
          │ Gráfica de Zisman      │
          │ cos θ vs γ → γ_crítica │
          └────────────────────────┘
```

Solo el ensayo C entrega una propiedad del líquido por sí solo. El trabajo de adhesión combina γ (del C) con θ (del A). El ensayo B es una rama independiente.

### 2.4 Fórmulas derivadas que salen gratis

| Magnitud | Fórmula | Requiere |
|---|---|---|
| Histéresis | θ_A − θ_R | Ensayo A |
| Trabajo de adhesión | W = γ(1 + cos θ) | A + C |
| Coeficiente de esparcimiento | S = γ(cos θ − 1) | A + C |
| Tensión superficial crítica | extrapolar cos θ = 1 en Zisman | A + C, varios líquidos |

---

## 3. Los tres ensayos

### 3.1 Ensayo A — Ángulos de avance y retroceso (needle-in-drop)

**Es el estándar reproducible.** La aguja permanece dentro de la gota durante todo el ensayo; se mide abajo, en la línea de contacto, que la aguja no toca.

```
Paso 1: depositar        Paso 2: el ángulo sube,    Paso 3: avance
                                 la base NO se mueve
      │ aguja                   │                        │
     ╭┴╮                       ╭┴╮                     ╭─┴─╮
    ╱   ╲  45°                ╱   ╲ 62°              ╱       ╲  θ_A
───●─────●───             ───●─────●───          ──●─────────●──
   ↑anclada                 ↑ANCLADA               ←  crece  →

Paso 4: retroceso
       │
   ╭───┴───╮  θ_R
──●─────────●──
   →encoge ←
```

**Procedimiento completo:**

1. Portaobjetos nuevo en la ranura, nivel verificado por el IMU, líquido seleccionado, jeringa purgada sin burbujas.
2. **Bajar la aguja manualmente** hasta ~0,3–1 mm sobre el vidrio. El motor solo dosifica; la altura la pone el operador.
3. Depositar 2 µL y crecer a 3 µL a 0,05 µL/s. Esperar 30 s.
4. **Grabar y añadir 8 µL a 0,05 µL/s.** La línea de contacto avanza y el ángulo se estabiliza en θ_A. Dura ~2,7 minutos.
5. Seguir añadiendo hasta ~15 µL, para superar el volumen de arranque del retroceso.
6. Retirar rápido a 2 µL/s hasta 13 µL, luego 2 µL a 0,05 µL/s. Esperar 30 s.
7. **Grabar y retirar a 0,05 µL/s** hasta que la gota desaparezca. El ángulo se estabiliza en θ_R.
8. Repetir en 5 puntos distintos de la placa. Reportar media y desviación estándar de ambos ángulos.

| Parámetro | Valor |
|---|---|
| Por punto | 15–20 min |
| Protocolo completo | 1–2 h |
| Volumen máximo | ~15 µL |

**Riesgo específico en vidrio:** en superficies hidrofílicas la aguja puede **desprenderse de la gota** antes de alcanzar el ángulo de retroceso. Los datos solo valen hasta el desprendimiento. **El software debe detectarlo y marcarlo.**

**Chequeo automático de validez:** el ancho de la base debe crecer de forma monótona durante el avance y decrecer durante el retroceso. Si no lo hace, la medición es inválida. Esto se programa y evita reportar datos malos.

### 3.2 Ensayo B — Ángulo de deslizamiento

```
                                            ↓ g
                          ╭────╮
                     ╭────╯    ╰──╮  θ alto
    ← se desliza    ╱               ╲
         ╭─────────●─────────────────●
        ╱  θ bajo  ╱ ╱ ╱ ╱ ╱ ╱ ╱ ╱ ╱
       ╱          ╱ (sustrato inclinado α)
      ╱──────────╱
   horizontal  α
```

**Procedimiento:**

1. Preparación igual que el ensayo A, con la plataforma a 0°.
2. **Depositar un volumen fijo y documentado** — típicamente 10 µL. El volumen es parte del resultado, no un detalle.
3. **Retirar la aguja** completamente del campo. La interfaz confirma esto antes de permitir la rotación.
4. **Inclinar en incrementos de 7 micropasos = 0,2625°** (D-002: el incremento se define en micropasos enteros, no en grados, para que el redondeo no se acumule). En cada incremento: detener el motor, esperar a que el IMU confirme estabilidad, capturar, medir θ_bajo, θ_alto y el ancho de la base.
5. **Detectar el movimiento de la línea de contacto.** Cuando el centroide de la base se desplaza más de un umbral, esa inclinación es α.
6. Terminar y regresar a 0° automáticamente.

**Reportar siempre el volumen junto con α.** Dos laboratorios que midan el mismo líquido con volúmenes distintos obtendrán ángulos de deslizamiento distintos, y ninguno estará equivocado.

### 3.3 Ensayo C — Gota pendiente (tensiometría)

Mide tensión superficial absoluta en mN/m. El hardware ya lo hace sin agregar nada: aguja retroiluminada, cámara y jeringa.

```
   22G (0,72 mm)              16G (1,65 mm)
      ╷                          ╻╻
      ╷                          ╻╻
     ╭─╮                        ╱  ╲      ← cuello
    ╱   ╲                      │    │
   │     │                    ╱      ╲
   │     │   ← ds ≈ de       │   ds   │ ─ ─ ─ ─
    ╲   ╱                    │        │
     ╰─╯                      ╲  de  ╱  ─────
                               ╰────╯
   casi esférica               deformada por gravedad
   S → 1                       S = ds/de ≈ 0,82
   poca información            ajuste bien condicionado
```

- **de** = diámetro ecuatorial (el máximo).
- **ds** = diámetro medido a una altura igual a *de* por encima del ápice.
- **S = ds/de** = factor de forma.

**Por qué necesita aguja gruesa:** la gravedad es lo que deforma la gota, y solo lo logra si la gota es grande comparada con la **longitud capilar** (~2,7 mm para el agua). Con 22G la gota colgante máxima antes de desprenderse mide ~3,2 mm; con 16G llega a ~4,2 mm. El número de Bond sube de 0,34 a 0,59.

Cuando S se acerca a 1 la gota es casi esférica y el ajuste queda **mal condicionado**: pequeños errores de borde producen grandes errores de γ. Por eso el ensayo C usa **16G o 18G** mientras A y B usan 22G. **Son agujas distintas y hay que cambiarlas entre modos.**

**Procedimiento:**

1. Montar aguja roma de 16G o 18G y purgar la jeringa.
2. Subir la aguja hasta la altura del eje óptico, sin placa debajo. La gota cuelga en el aire.
3. Formar la gota a caudal lento hasta que esté cerca del desprendimiento, sin desprenderse. **El software avisa cuando S entra en el rango útil.**
4. Capturar el perfil y ajustar Young–Laplace integrando el contorno.
5. Promediar varias gotas del mismo líquido.

**Datos que hay que tener:**

| Dato | Cómo se obtiene |
|---|---|
| Densidad del líquido | pesar volumen conocido |
| Diámetro externo de la aguja | micrómetro, **no catálogo** |
| Escala de la imagen | µm/px calibrados |
| Temperatura | BMP280 del IMU |

**Patrones de calibración a 20 °C:**

| Líquido | γ (mN/m) |
|---|---|
| Agua | 72,8 |
| Glicerol | 63,4 |
| Etilenglicol | 47,7 |
| Etanol | 22,1 |
| Isopropanol | 21,7 |

El etanol y el isopropanol se evaporan rápido: la gota cambia durante la medición. Capturar rápido y promediar varias gotas en vez de una sola larga.

### 3.4 Por qué el ensayo C debería ser la medición principal

El objetivo declarado es caracterizar líquidos, con el vidrio como superficie fija. Pero **en vidrio limpio la contaminación superficial domina el ángulo de contacto**: una placa aparentemente idéntica puede dar 15° o 55°. El vidrio estéril no está limpio a nivel molecular — adsorbe carbono del aire en minutos.

La gota pendiente nunca toca el vidrio, así que entrega una propiedad del líquido, absoluta y defendible. El ángulo de contacto queda como medida complementaria de mojabilidad.

### 3.5 Control de calidad obligatorio

Medir agua sobre cada portaobjetos **antes** de cada ensayo. Si no cae en la banda esperada, se descarta la placa. Esto convierte la contaminación de error sistemático oculto en error detectado y rechazado. **Debería ser obligatorio en el flujo, no opcional.**

### 3.6 Extensiones posibles

- **Gráfica de Zisman:** medir γ por gota pendiente **y** θ sobre vidrio para una serie de líquidos, graficar cos θ contra γ y extrapolar a cos θ = 1. La intersección es la tensión superficial crítica del vidrio. Es la caracterización que mejor encaja con este instrumento.
- **Evaporación:** depositar una gota y registrar volumen, base y ángulo contra el tiempo. Distingue los dos modos clásicos (base constante con ángulo decreciente, o ángulo constante con base decreciente). Solo requiere dejar corriendo la captura.

---

## 4. Geometría de la gota y requisitos ópticos

### 4.1 Tabla de geometría (casquete esférico)

V = (π/3)R³(2 − 3cos θ + cos³θ) · base = 2R sin θ · altura = R(1 − cos θ)

> **⚠ Las dos columnas de píxeles están pendientes de recalcular (A-11).** La base, la altura y la sensibilidad están verificadas y son exactas. Las columnas de píxeles, en cambio, salieron a **12,5 µm/px** (USB) y **4,2 µm/px** (HQ), escalas que no aparecen en ningún otro lado: §4.4 usa 15,6 µm/px y §4.3 y D-008 usan 4,93 µm/px. Hay que medir la escala real con el patrón micrométrico y recalcular ambas columnas desde ese único número.

| Volumen | θ | Base | Altura | Sensib. | px alto · USB | px alto · HQ |
|---|---|---|---|---|---|---|
| 3 µL | 10° | 5,58 mm | 0,244 mm | 20,5 °/mm | 20 | 58 |
| 3 µL | 30° | 3,82 mm | 0,512 mm | 30,0 °/mm | 41 | 122 |
| 5 µL | 10° | 6,62 mm | 0,290 mm | 17,3 °/mm | 23 | 69 |
| 5 µL | 30° | 4,53 mm | 0,607 mm | 25,3 °/mm | 49 | 144 |
| 5 µL | 90° | 2,67 mm | 1,337 mm | 42,9 °/mm | 107 | 318 |
| 10 µL | 10° | 8,34 mm | 0,365 mm | 13,7 °/mm | 29 | 87 |
| 10 µL | 30° | 5,70 mm | 0,764 mm | 20,1 °/mm | 61 | 182 |

### 4.2 Sensibilidad al error de línea base

**dθ/dδ = 1/(R·sin θ) = 1/r**, donde r es el radio de la base.

Resultado contraintuitivo pero importante: **las gotas más grandes son menos sensibles al error de colocación de la línea base.** Esto es parte de por qué se subió el volumen de 1–2 µL a 3–10 µL.

### 4.3 Campo de visión

Una gota de 10 µL a 10° mide **8,34 mm de base** — se sale de los 8 mm que se habían fijado inicialmente. Con margen para la aguja, el objetivo correcto es **10 mm**.

| Parámetro (con IMX477 binned + lente 8–50 mm) | Valor |
|---|---|
| Magnificación | 0,63× |
| Resolución | 4,93 µm/px |
| Extensión con lente de 50 mm | 31,4 mm |
| Distancia al objeto | 129 mm |

### 4.4 El problema de la cámara de desarrollo

El microscopio USB (MICRO600X-USB) a 10 mm de campo con 640 px da **15,6 µm/px**. Una gota de agua de 5 µL sobre vidrio muy limpio (θ ≈ 10°) tiene apenas **0,29 mm de altura**, o sea **19 píxeles**.

> **El supuesto de 640 px hay que verificarlo, y es un factor 3.** El microscopio se anuncia como "1080p"; 1920 px darían 5,2 µm/px y la misma gota mediría 56 px. Los 15,6 µm/px asumen que el sensor real es de 640 px y que el "1080p" es interpolado, lo cual es común en microscopios USB baratos — pero **no está medido**. Se resuelve fotografiando el patrón micrométrico y contando píxeles, y conviene hacerlo **antes** de escribir el pipeline de visión: ese número decide también si la franja de ajuste de §10.3 tiene altura suficiente.
>
> **Y los 19 px son el peor caso, no el típico.** θ = 10° corresponde a vidrio muy limpio. Vidrio de laboratorio normal da 25–40°, donde la misma gota mide 34–47 px a 15,6 µm/px. La conclusión (desarrollar sobre PTFE, donde la gota es 4–5× más alta) no cambia.

> **Ajustar una curva a un arco de 19 px no da resultados defendibles.**

**Estrategia de desarrollo:** usar una superficie hidrofóbica — **cinta de PTFE o Parafilm**, que dan ángulos de 90–110°, donde la gota mide 107 px de alto. Así se valida todo el pipeline con geometría fácil, y después se pasa al vidrio con la cámara buena.

> **Esto quedó revisado por D-018 y ahora depende de P-01.** Los 19 px y los 107 px de arriba salen de suponer 15,62 µm/px, es decir que el sensor del microscopio entrega 640 px. Si su 1080p es real, la escala es 5,21 µm/px, la misma gota sobre vidrio mide 72 px y mide bien: en el barrido de banco el microscopio a esa escala empata con la HQ (0,48° contra 0,50° de peor error, 10 de 10 casos). La estrategia de desarrollar sobre PTFE sigue siendo la correcta mientras la escala no esté medida, pero **la cámara HQ ya no se justifica por resolución**; su ventaja es el bus CSI, que libera los dos puertos USB3. Está presupuestada ($642.091 con el lente) y agotada en el proveedor, y la compra queda abierta hasta medir la escala.

### 4.5 Difracción y borde subpíxel

A magnificación, N_eff = N(1+M); el disco de Airy es 2,44·λ·N_eff.

**El desenfoque por difracción no es enemigo.** Un borde perfectamente nítido daría cuantización de 1 px; un borde suavizado simétricamente permite interpolar y llegar a ~0,1 px. Ver sección 10.

---

## 5. Arquitectura mecánica y por qué

### 5.1 Vista general

```
                     ┌─ plataforma giratoria (perfil 2040) ─┐
                     │  cámara ── gota ── difusor+LED       │
                     └──────────────┬───────────────────────┘
                                    │ eje Ø8 mm
                  ╔═════════════════╪═════════════════╗
       chumacera  ║                 ●                 ║  chumacera
       KFL08      ║            polea 60T              ║  KFL08
                  ║                 │ correa 2GT 3:1  ║
                  ║            polea 20T              ║
                  ║            NEMA 17 (rotación)     ║
                  ╚═══════════════════════════════════╝
                         marco de perfil 2020

       ┌──────────── columna 2040 (jeringa) ────────────┐
       │  NEMA 17 ─ acople ─ husillo Tr8×1              │
       │     │                   │                      │
       │     └── carro de ruedas en V ── camisa T8       │
       │              │                                  │
       │          jeringa 1 mL ── aguja                  │
       └──────────────────────────────────────────────────┘
```

### 5.2 Eje de rotación

| Componente | Elección | Por qué |
|---|---|---|
| Eje | Varilla lisa Ø8 mm **comprada**, no torneada | La chumacera necesita superficie rectificada y redonda. Un eje torneado en taller queda con marcas de herramienta y ovalización de centésimas → desgaste y juego creciente. |
| Rodamientos | 2× **KFL08** (brida) | El KP08 (pedestal) está agotado. Ambos sostienen un eje **horizontal**: la palabra "vertical" en el catálogo describe cómo se para el bloque, no hacia dónde apunta el eje. La brida se atornilla a la cara vertical de un montante, que es natural con perfilería. **Rodamiento autoalineante** → los dos soportes no necesitan quedar perfectamente alineados entre sí. |
| Reducción | Correa 2GT, 20T → 60T = **3:1** | Sin reducción el motor giraría la plataforma a 1,8°/paso. Con 3:1 y 1/16 de micropaso: **0,0375°/micropaso**. El incremento de medición es de **7 micropasos = 0,2625°** (D-002): 0,25° serían 6,67 micropasos, y un incremento no entero acumula redondeo a lo largo del barrido. |
| Motor | 17HS8401B42 (1,7 A, 5,2 kg·cm) | Sobra ampliamente. |
| Posición axial | 2× anillo limitador Ø8 | Fija la plataforma sin depender del prisionero de la chumacera, que marca el eje. |

**Alerta geométrica pendiente de verificar en CAD:**

Con poleas de 20T (Ø primitivo 12,73 mm) y 60T (38,20 mm) y correa cerrada de 200 mm:

```
L = 2C + π(D₁+D₂)/2 + (D₂−D₁)²/(4C)
200 = 2C + 79,99 + 162,1/C
→ C = 58,6 mm
```

El eje del motor queda a **58,6 mm** del eje de rotación. El NEMA 17 mide 42 mm de lado, así que su borde queda a ~37 mm del eje y la brida de la KFL08 ocupa ~15 mm de radio: entran, con ~22 mm de margen. **Si al modelar aprieta, la correa de 280 mm lleva los centros a 99 mm** y cuesta $2.304.

### 5.3 Eje lineal (jeringa)

| Componente | Elección | Por qué |
|---|---|---|
| Guía | **Ruedas en V sobre perfil 2040** | Se descartó MGN12: no está en catálogo del proveedor, y la precisión que importa aquí es la **axial**, que la da el husillo. El riel solo impide que el carro gire. |
| Carro | OPENBUILDS-C-77X77 (placa de aluminio 6 mm) | Resuelve la "placa maquinada" sin pasar por el taller. |
| Ruedas | 4 kits, 2 con separador **concéntrico** + 2 con **excéntrico** | Los excéntricos tienen el agujero descentrado 2 mm: al girarlos, la rueda se acerca o se aleja del perfil. **Así se quita el juego.** Sin ellos el carro queda suelto o trabado y no hay forma de corregirlo. |
| Husillo | **Tr8×1** (THSL-300-8D-1MM-1H): 1 mm de avance, 1 entrada | El T8 común es de 4 entradas y avanza 8 mm/vuelta — 8× menos resolución. Una entrada además lo hace **autobloqueante**: el émbolo no se devuelve cuando el motor deja de recibir corriente. |
| Tuerca | TU-T8-L1MM-1H (debe coincidir en paso **y** entradas) | |
| Alojamiento tuerca | CAMISA-T8-A | |
| Extremo libre | SOP-Z-T8 | Evita latigueo. Cuerpo plástico, aceptable ahí porque no carga. |
| Acople | ACOPLE-5X8X25, helicoidal, **4 prisioneros** | Cero juego torsional + tolera desalineación. Dos prisioneros por lado evitan que patine: **si patinara, el conteo de pasos dejaría de corresponder al volumen sin que nada suene ni se rompa** — falla silenciosa, la peor clase. |

### 5.4 Por qué el eje lineal NO lleva reducción por correa

Esta pregunta se hizo explícitamente y la respuesta tiene varias capas:

**El husillo ya ES la reducción.** Un Tr8×1 convierte una vuelta completa del motor en 1 mm de avance. Como la circunferencia es de ~23 mm, equivale a una reducción de **~23:1** — siete veces más que la correa 3:1 del eje de rotación. En el eje de rotación no hay tornillo, por eso ahí la correa es la única opción.

**Los números con acople directo:**

| | Valor |
|---|---|
| Velocidad del émbolo a 0,05 µL/s | 0,0028 mm/s |
| Velocidad del motor | 0,167 rpm → **8,9 pasos/s** a 1/16 |
| Resolución | 0,31 µm = **~0,0056 µL por paso** (provisional, ver D-005) |
| Par necesario | ~9,6 mN·m de los 275 nominales (**3,5%**); con el DIP en 0,5 A, ~17× de margen |

Ese ~0,0056 µL por paso es el 0,19% de una gota de 3 µL: el instrumento no puede ver un escalón tan pequeño. **Pero es un valor para dimensionar, no para medir** — sale del diámetro de una jeringa de insulina y la jeringa prevista es otra (D-005).

**Una reducción no arreglaría el problema real.** Las bajas velocidades aquí no vienen del motor sino del émbolo: se mueve a 2,8 µm/s, y eso no cambia con ninguna reducción. Engranar el motor lo hace girar más rápido *a él*, no al émbolo. El *stick-slip* del sello sigue igual — por eso la solución a ese problema fue la jeringa de vidrio con émbolo de PTFE, no la mecánica.

**Y hay un argumento en contra.** Una correa estira. En un eje de dosificación quieres que la posición del émbolo siga exactamente al conteo de pasos; si metes un elemento elástico entre motor y husillo, cuando la fricción estática del émbolo cede de golpe la energía acumulada se libera como un salto. Es justamente el artefacto que se está tratando de eliminar.

**El TB6600 tampoco tiene problema con 8,9 pasos/s:** un driver step/dir no tiene velocidad mínima, solo mantiene posición entre pulsos. Como los pulsos llegan cada 112 ms, nunca alcanza a entrar en reposo de media corriente.

### 5.5 Juego (backlash) — se compensa por software

Las tuercas anti-backlash de fábrica están agotadas, y ningún resorte del catálogo pasa sobre un eje de 8 mm.

No es grave: **el juego solo cuesta al invertir**, y el protocolo invierte una sola vez (del avance al retroceso). Se compensa con una **toma de holgura calibrada**: al invertir el sentido, mover una distancia extra medida una vez durante la calibración, antes de contar pasos útiles. Es práctica estándar en CNC.

### 5.6 Estructura

- Marco y montantes en **perfil 2020** (2 m).
- Columna de la jeringa y travesaño de la plataforma en **perfil 2040** (1 m) — más rígido donde importa.
- Uniones en ángulo 90° para 2020 (12) + tapas.
- **Platos de unión en T 2040** (2) para unir cada montante vertical de las chumaceras a la base. Mucho más rígidos que una escuadra pequeña, que es exactamente lo que pide el eje de rotación: cualquier flexión ahí se traduce en vibración durante la captura.
- **Cartelas a 45°** (2) para las esquinas más cargadas.
- Anclajes de esquina con saliente M6 (4) → reciben las patas niveladoras.

**Normalización de tornillería — tres diámetros, no se puede bajar de ahí:**

| Diámetro | Dónde | Por qué no es negociable |
|---|---|---|
| **M5** | toda la estructura | El perfil OB2020 V-slot es M5. |
| **M3** | motores y mecanismos | Los NEMA 17 son M3 por norma NEMA; la brida de la tuerca T8 y el carro también. |
| **M2.5** | electrónica | Pi y pantalla. |
| M6 | solo las patas niveladoras | Saliente del UNP-90. Una rosca distinta ahí evita que alguien monte una pata donde no va. |

### 5.7 Carcasa

- **Impresa en 3D.** No contradice la preferencia por aluminio: esa regla es para partes estructurales, y la carcasa no carga nada.
- **Dos condiciones:**
  1. **La caja no puede sostener la óptica ni el portaobjetos.** Cámara, lente, soporte de jeringa, trunnion y ranura de la placa van todos al marco de aluminio. Si la cámara se monta a plástico impreso, la escala en µm/px se corre con la temperatura y toda la calibración queda inválida.
  2. **PETG o ASA, no PLA.** Adentro van dos TB6600, el buck y el Pi 5, y el PLA se ablanda a ~60 °C. "Sellada" para que se vea terminada no tiene que significar hermética: dejar camino de ventilación con laberinto, fuera del eje óptico para que no entre luz parásita.
- Los soportes de los finales de carrera sí pueden ir impresos, siempre que el interruptor tope contra una referencia metálica.
- El puerto USB se resuelve con **recorte en la carcasa** (expone el bloque completo de puertos del Pi).

### 5.8 Difusor

Acrílico **opal o blanco translúcido**, cortado a láser (lo da la universidad). **No transparente:** lijarlo da difusión desigual, y eso aparece como gradiente de fondo en la imagen — justo lo que arruina la detección de borde subpíxel. Si solo hay transparente, grabar un patrón de hatch denso con el láser funciona mejor que lijar; papel vegetal entre dos láminas funciona aún mejor aunque se vea menos elegante.

---

## 6. El resultado geométrico que simplificó el diseño

Este es el hallazgo más importante del proyecto hasta ahora, porque eliminó un eje motorizado completo.

### 6.1 El problema

¿Cómo se evita que la plataforma, al inclinarse, choque contra la aguja? La respuesta obvia era un **eje Z motorizado para la jeringa**: subirla antes de rotar. Eso significa +1 motor, +1 driver, +2 finales de carrera, homing, y complejidad de software.

### 6.2 El resultado

Si el vidrio está a distancia **R por debajo** del eje de giro, y la punta de la aguja llega hasta **R − 1 mm** del eje:

```
     Plataforma a 0°              Plataforma a 25°
                                       
      ┌─ eje de giro                    ┌─ eje de giro
      ●                                 ●
      │ aguja                           │ aguja (fija al marco)
      │   ╭─ ─ ─ ─ ─ ─╮                 │  ╭─ ─ ─ ─ ─╮
      │  ╱  círculo de ╲                │ ╱           ╲
      ▼ │   radio R     │               ▼│   se separó │
  ════╧══════════════   │           ════╧═╗            │
   vidrio (tangente)    │              ╱   ╚═══         │
       ╲               ╱             ╱  vidrio (sigue   ╱
        ╰─ ─ ─ ─ ─ ─ ─╯            ╱    siendo tangente)
```

**El plano del vidrio es siempre tangente al círculo de radio R, en cualquier ángulo.** Un plano tangente nunca entra al círculo que toca. Si la aguja vive dentro de ese círculo, **no hay choque posible, ni a 5° ni a 60°.**

La separación crece como:

```
separación(α) = R(1 − cos α) + d·cos α     donde d = separación inicial

con R = 60 mm, d = 1 mm:
   α = 0°  →  1,0 mm
   α = 10° →  1,9 mm
   α = 20° →  4,5 mm
   α = 30° →  8,9 mm
```

### 6.3 Por qué la gota no necesita estar en el eje

**La cámara, la luz y el vidrio giran juntos como un solo cuerpo rígido.** En el cuadro de la cámara la gota no se mueve nunca; lo único que se mueve es la aguja, que está fija al marco.

En coordenadas de la plataforma, la punta de la aguja aparece desplazada lateralmente **(R−1)·sin α**. Con R = 60 mm, la aguja sale del campo de visión de 10 mm después de solo **~5° de giro**.

### 6.4 La condición de diseño que esto impone

> **Nada montado en la plataforma puede sobresalir del plano del vidrio cerca del eje.**

Las pinzas del portaobjetos, los tornillos de nivelación, el marco del difusor — todos tienen que quedar por fuera del radio de la aguja. Como van en los extremos del portaobjetos y la aguja va al centro, sale solo.

### 6.5 Pero la aguja SÍ tiene que separarse antes de girar

Al empezar a girar, la gota se aleja de la aguja **lentamente** (R·α²/2) pero se corre lateralmente **rápido** (R·α). Con R = 60 mm, a 5° la gota ya se corrió 5 mm de lado pero solo bajó 0,23 mm. O sea: **la aguja arrastra la gota de lado antes de soltarla**, y eso arruina el ensayo B.

### 6.6 La solución: carro manual de dos posiciones

> **Carro de jeringa deslizante con dos topes mecánicos y un final de carrera.**
>
> - **Posición abajo:** tope duro, la aguja queda a ~0,3 mm del vidrio para el ensayo A.
> - **Posición arriba:** tope duro + final de carrera.
> - **El software no habilita la rotación hasta que ese switch esté cerrado.**

Un switch, cero motores, cero drivers, cero homing. Ya hay 6 finales de carrera en la lista; uno de los repuestos cubre esto.

**Lo que NO funciona:** usar los tornillos de nivelación de la placa para subir y bajar. Son de rango ~1 mm y ajuste fino; usarlos para 5 mm los descalibra cada vez. Déjalos solo para nivelar.

### 6.7 Calibración de dos puntos del émbolo (idea validada)

El motor no sabe dónde está el émbolo. Solución por software:

1. El usuario lleva el émbolo a una posición y reporta la marca de la jeringa.
2. Lo lleva a otra posición y vuelve a reportar.
3. De ahí sale **µL por paso real**, medido, no calculado.

Esto además blinda contra cambios de jeringa: si alguien cambia a otra jeringa con otro diámetro, se recalibra en dos clics.

---

## 7. Arquitectura eléctrica

### 7.1 Diagrama de potencia

```
  Toma de pared
       │ cable IEC (CA-PODER)
       ▼
  ┌─────────────┐
  │    AC09     │  toma IEC + switch + portafusible + polo a tierra
  │  (entrada   │  ← fusible cerámico 3 A (va aparte, el AC09 viene vacío)
  │   única)    │
  └──┬───────┬──┘
     │       └──── tierra ──→ MARCO DE ALUMINIO (obligatorio)
     │ 120 VAC
     ▼
  ┌──────────────┐
  │  S-72-24-S   │  única fuente AC/DC. 24 V 3 A 72 W
  │  110×78×36   │  carga estimada 39 W = 54%
  └──┬────────┬──┘
     │ 24 V   │ 24 V
     ▼        ▼
  ┌──────┐  ┌──────────────────┐
  │TB6600│  │ CONV-DC-300W-9A  │  buck 24→5 V, 65×47×24 mm
  │  ×2  │  │  a 4,3 A de 9 A  │  queda al 48%
  └──┬───┘  └────────┬─────────┘
     │               │ 5 V
     ▼               ├──→ Raspberry Pi 5 8 GB   (12 W)
  motores            ├──→ pantalla 7"           (5 W)
  NEMA 17 ×2         └──→ barra LED COB verde   (4,5 W máx)
```

### 7.2 Presupuesto de potencia

| Consumidor | Potencia |
|---|---|
| Pi 5 bajo carga | 12 W |
| Pantalla 7" | 5 W |
| LED COB (máximo) | 4,5 W |
| **Subtotal riel 5 V** | **21,5 W** → 24 W desde 24 V (buck al 90%) |
| Motor corriendo (2·I²R a 1,7 A nominal) | 10,4 W · conservador: con el DIP en 1,0 A son 3,6 W |
| Motor en reposo a media corriente | ~2 W |
| Pérdidas de drivers | ~3 W |
| **Total** | **~39 W de 72 W = 54%** |

**Los dos motores nunca corren al tiempo:** el de rotación trabaja en el ensayo B, el de la jeringa en A y C.

### 7.3 Decisiones eléctricas y su razón

**Por qué entrada IEC y no brick externo de 24 V.** Se evaluaron las dos. El brick evita meter 120 V en la caja, pero el cable IEC es más estándar y el AC09 integra switch, portafusible y tierra en una sola pieza. Se eligió IEC. **Consecuencia no negociable: la tierra del AC09 va atornillada al marco de aluminio.** Con mains adentro, el marco tiene que estar al potencial de tierra o es una superficie flotante que alguien va a tocar.

**Por qué una sola AC/DC + buck y no dos AC/DC.** Dos fuentes de 110×78×36 mm ocupaban demasiado. El buck mide 65×47×24 mm.

**Por qué el buck de 9 A y no uno de 5 A.** Trabajando a 4,3 A queda al 48%. Un convertidor al 48% corre frío, y la temperatura es lo único que determina si un condensador electrolítico dura cinco años o veinte.

> **⚠ El buck tiene DOS trimpots: voltaje y límite de corriente constante (0,2–9 A).** Hay que ajustar el voltaje a 5,0 V exactos y el límite a ~6 A, y **sellar los dos con esmalte o epóxico**. Si alguien roza el de voltaje en un mantenimiento dentro de diez años y sube a 7 V, mata el Pi en segundos. Si el límite de corriente queda bajo, el módulo recorta tensión cuando el Pi pide un pico y el sistema se reinicia solo de forma intermitente — la falla más difícil de diagnosticar que existe.

**Por qué fusible cerámico de 3 A y no de vidrio de 2 A.** Cerámico porque es un circuito de red dentro de una caja plástica: mayor poder de corte, y contiene el arco ante un corto franco. 3 A y no 2 A porque el disponible es de **fundido rápido**, y un rápido de 2 A puede abrirse con la corriente de arranque de la fuente conmutada — falla intermitente al encender. El equipo consume 0,42 A y el cable de 18 AWG aguanta 14 A, así que 3 A protege de sobra. Si aparece un **2 A retardado (tipo T)**, ese sería el ideal.

**Sin ventilador extra.** Un ventilador es el componente con la vida útil más corta de todo el equipo (rodamiento de manguito: 5–10 años). La fuente sin ventilador no tiene nada que se desgaste. Agregar uno para "alargar la vida" introduce un punto de falla nuevo que además falla en silencio. **Ventilación pasiva** (ranuras abajo y arriba, tiro de chimenea) y verificar por medición: una hora encendido, medir la carcasa de la fuente. Si pasa de ~60 °C, entonces sí — pero uno grande y lento.

### 7.4 Adaptación de niveles lógicos (3,3 V → optoacopladores)

El Pi 5 entrega 3,3 V. Los TB6600 tienen entradas opto-aisladas diseñadas para 5 V.

**Lo que NO se hace:** conectar el Pi directo. Con 3,3 V el LED del optoacoplador recibe (3,3 − 1,2)/270 ≈ **7,8 mA**, por debajo de los 8–15 mA que piden los datasheets. Funciona a veces, a 20 °C, con viento a favor. La falla aparece una vez cada cien pasos.

**Lo que se descartó:** el 74HCT125. i+D solo tiene el **74HC**125, que con alimentación de 5 V exige ~3,5 V para leer un "1" lógico. El HCT (umbral 2,0 V) no está disponible.

**La solución adoptada: 2N2222 por señal.**

```
            +5 V
             │
             ├──────── PUL+ / DIR+ / ENA+  (común a los tres)
             │
         [opto LED + R interna del TB6600]
             │
             └──────── PUL− / DIR− / ENA−
                            │
                            │ colector
   GPIO ──[1 kΩ]──┤ base   2N2222
                            │ emisor
                           GND
```

**Importante — no queda lógica invertida.** El LED del optoacoplador va entre +5 V y el colector:

- GPIO en **alto** (3,3 V) → base recibe ~2,6 mA → transistor saturado → colector a ~0,2 V → corriente por el LED = (5 − 1,2 − 0,2)/270 ≈ **13 mA** → **opto ENCENDIDO**.
- GPIO en **bajo** → transistor cortado → sin corriente → **opto APAGADO**.

Misma polaridad que el conexionado directo, pero con 13 mA en vez de 7,8 mA. **No hay que invertir nada en software.**

Se necesitan **6** (STEP, DIR, EN × 2 drivers). Resistencias de 1 kΩ. Ambos los tiene la universidad; se compraron 10 de repuesto a $95 c/u.

#### 7.4.1 Pull-up de arranque en ENA — crítico para la seguridad

> **Durante los ~25 segundos de arranque del Pi, los GPIO quedan en alta impedancia (flotando).** Hay que decidir qué pasa con los motores en ese intervalo, y la respuesta por defecto es la mala.

En el TB6600, **energizar el optoacoplador de ENA DESHABILITA el driver**; dejarlo sin energizar lo deja habilitado. Combinado con el 2N2222:

| Estado del GPIO | Transistor | Opto ENA | Driver | Motores |
|---|---|---|---|---|
| Flotando (arranque) | cortado | apagado | **habilitado** | **energizados** ⚠ |
| Bajo | cortado | apagado | habilitado | energizados |
| Alto | saturado | encendido | **deshabilitado** | libres |

Sin intervención, **los motores quedan energizados durante todo el arranque**, en el estado que hubiera quedado DIR/STEP. Eso es ruido, calor y un posible movimiento espurio con la jeringa dentro de la gota.

**Solución: pull-up de 15 kΩ al riel de +5 V del buck en el nodo de base de cada 2N2222 de ENA, con 470 Ω desde el GPIO (D-015).** El pull-up satura el transistor mientras el GPIO flota → el opto se energiza → el driver arranca deshabilitado, y queda así hasta que el software lo habilite poniendo el GPIO en bajo.

**Por qué al riel de 5 V y no al 3,3 V del Pi.** Un pull-up alimentado por el propio Pi solo protege mientras el Pi tiene alimentación. No cubre el Pi apagado, ni el Pi ausente, ni —el caso que importa— **después de `sudo shutdown` con el switch del AC09 todavía encendido**: si el riel de 3,3 V cae y el de 24 V sigue vivo, ENA se va a 0 V y **los drivers quedan habilitados** con los motores energizados hasta que alguien accione el switch. Tomando el pull-up del riel de 5 V del buck, ENA queda asegurado en todos esos casos sin depender del Pi. Verificado por cálculo:

| Estado | I de base | Ic disponible | Resultado |
|---|---|---|---|
| Pi apagado, ausente o arrancando | 0,290 mA | 21,8 mA (hacen falta 13) | **deshabilitado** |
| Pi encendido, programa sin correr | 0,277 mA | 20,8 mA | **deshabilitado** |
| Software pide deshabilitar (GPIO alto) | 5,93 mA | saturación profunda | deshabilitado |
| Software pide habilitar (GPIO bajo) | nodo a 0,15 V | cortado | habilitado |

El margen del caso "habilitar" es de 0,43 V contra la tensión de base incluso a 60 °C, y el GPIO entrega 5,6 mA por pin (límite 16 mA). **Hay que confirmarlo con multímetro** en la puesta en marcha: el valor de la resistencia interna del opto del TB6600 (~270 Ω supuesto) varía entre clones, y con 470 Ω la corriente del opto bajaría a 7,4 mA, por debajo del mínimo — eso afectaría igual al diseño anterior y es otra razón para medir.

> **Nota de corrección:** en la guía HTML anterior esta misma idea estaba escrita con la polaridad opuesta, porque allí la adaptación de niveles era con buffers 74HCT125 (no inversores, pero con la entrada del opto conectada en cátodo común). Con el 2N2222 en ánodo común la conclusión es la misma —pull-up a 3,3 V— pero el razonamiento es distinto. Vale la pena verificarlo con multímetro en la primera puesta en marcha, antes de conectar los motores.

### 7.5 Atenuación del LED

**STP36NF06L** — MOSFET canal N **logic-level** (la `L` final de la referencia ST lo indica). Conduce del todo con 3,3 V en la compuerta.

> **⚠ Trampa:** el IRF**Z**44 (sin L) NO sirve: está especificado a 10 V en la compuerta y con 3,3 V queda a medio encender — disipa calor y el PWM sale sucio. Las dos referencias se ven idénticas y cuestan lo mismo. **Regla: cualquier referencia con IRL en vez de IRF, o terminada en L.**

PWM a **>20 kHz** para evitar banding con el obturador rodante del sensor. A 20 kHz con exposiciones de 1–10 ms hay 20–200 ciclos de PWM por fila de lectura, así que el banding es despreciable.

Conmutar 900 mA con R_DS(on) de 0,032 Ω disipa 26 mW. El transistor nunca se entibia.

### 7.6 Ajuste de los drivers TB6600

> **⚠ Los escalones del DIP de corriente no caen en los valores nominales de los motores.**

| Motor | Nominal | Poner el DIP en | Por qué |
|---|---|---|---|
| 17HS8401B42 (rotación) | 1,7 A | **1,0 A** | Ver abajo: hay 20× de margen de par, y bajar corriente reduce calor, cogging y ruido. |
| 42HB34F08AB (jeringa) | 0,84 A | **0,5 A** | El mínimo del DIP. NO 1,0 A: pasarse un 19% sobre la nominal lo calienta sin ganar nada. El par necesario es el 6% del disponible. |

Micropasos: **1/16** en ambos.

**Por qué corriente baja y no la nominal.** Con el DIP elegido hay entre **4,6× y 18× de margen de par en rotación** según cómo quede balanceada la plataforma (4,6× con el centro de masa a 20 mm del eje, 18× a 5 mm), y **~17× en la jeringa** a 0,5 A. Los números de "20×" y "34×" que circulaban suponían, respectivamente, una plataforma bien balanceada y corriente nominal. Bajar la corriente reduce calor, reduce cogging a baja velocidad —que es justo donde trabajamos— y alarga la vida de todo. Para un equipo que debe durar décadas, correr los motores tibios es gratis y vale.

Verificación de margen con 1,0 A en el motor de rotación: el par cae a 0,51 × (1,0/1,7) ≈ 0,30 N·m, que a través de la reducción 3:1 son 0,90 N·m en la plataforma. La plataforma pesa ~1 kg; aun mal balanceada con el centro de masa a 20 mm del eje, la gravedad pide 0,196 N·m. Quedan **4,6× de margen**.

> **⚠ Usa la tabla DIP serigrafiada en la carcasa de TU unidad, no una genérica de internet.** Los valores varían entre fabricantes de TB6600, y hay muchos clones. Además, la capacidad RMS real de un TB6600 típico está por debajo de la corriente nominal del motor de 1,7 A, así que correrlo a nominal no era opción de todos modos.

### 7.7 Datos de los motores

| | 17HS8401B42 (rotación) | 42HB34F08AB (jeringa) |
|---|---|---|
| Pasos/rev | 200 (1,8°) | 200 (1,8°) |
| Corriente/fase | 1,7 A | 0,84 A |
| Resistencia/fase | 1,8 Ω | 5,75 Ω |
| Inductancia/fase | 3,2 mH | 9,3 mH |
| Par | 5,2 kg·cm (0,51 N·m) | 2,8 kg·cm (0,275 N·m) |
| Largo / peso | 48 mm / 400 g | — |
| Cable | 4 hilos sueltos: **Rojo A+, Verde A−, Amarillo B+, Azul B−** | con conector de 4 pines |

### 7.8 Sensores

- **GY-91** (MPU9250 + BMP280): inclinación para el ensayo B, detección de vibración antes de capturar, y temperatura ambiente para el registro. Conexión I²C por cable JST-XH de 4 vías (VCC, GND, SDA, SCL).
- **6× ENDSTOP-1**: 5 en uso (mín/máx de rotación, mín/máx del carro lineal, confirmación de jeringa arriba) + 1 de repuesto.

### 7.9 Sobre la microSD

Se exageró inicialmente el riesgo de corrupción. **"Apagar por el enchufe corrompe la tarjeta" es folclore de Raspberry Pi**, no realidad técnica: lo que protege el sistema de archivos es el **journaling de ext4**, igual en todos los modelos, y se recupera de la mayoría de cortes abruptos. Lo que el Pi 5 sí agrega es el **botón físico de apagado**.

El riesgo real que queda es específico: las tarjetas baratas tienen controladores sin protección ante pérdida de energía y pueden corromper su propia tabla de mapeo interna — eso sí es irrecuperable y el journaling no ayuda.

**Por eso:** tarjeta de marca **clase A1 mínimo**, overlay de solo lectura para el sistema, y partición aparte para datos. Dos unidades: una en uso y una clonada de respaldo.

### 7.10 Buenas prácticas de cableado

Estas no son opcionales; cada una resuelve un modo de falla concreto.

**Tierra en estrella.** Todas las tierras se unen en **un solo punto** de la PCB: GND de la fuente de 24 V, GND de salida del buck, GND del Pi, GND de los emisores de los 2N2222 y GND de ambos TB6600. Tierras separadas o en cadena generan lazos que meten ruido de conmutación de los motores en el I²C del IMU y en la referencia del Pi.

> **Distinguir dos tierras:** el punto estrella es la **tierra de señal/potencia DC**. La **tierra de protección** (el conductor verde del AC09) va al marco de aluminio, y es un circuito aparte con otra función: seguridad eléctrica. No confundirlas ni usar una como la otra.

**Cableado de los finales de carrera — NO todos van igual (D-007).** La regla que decide cada uno es una sola: **se elige para que un cable roto lleve al estado seguro.** Lo que cambia entre un final y otro es cuál es el estado seguro.

| Final | Cableado | Estado seguro | Si se rompe el cable |
|---|---|---|---|
| `ES_ROT_MIN` (0°) | **NC** | accionado = detener | lee "límite alcanzado" → se detiene |
| `ES_ROT_MAX` | **NC** | accionado = detener | igual |
| `ES_LIN_HOME` | **NC** | accionado = detener | igual |
| `ES_LIN_MAX` | **NC** | accionado = detener | igual |
| `ES_SYR_UP` | **NO** | **no** accionado = no rotar | lee "no confirmado" → rotación **bloqueada** |

**Los cuatro límites van en normalmente cerrado (NC).** Sin accionar, el contacto está cerrado y la señal lee bajo. Accionado **o con el cable roto**, lee alto. Una falla de cableado se manifiesta como "límite alcanzado" en vez de pasar desapercibida y dejar que el carro siga contra un tope.

**`ES_SYR_UP` va en normalmente abierto (NO), al contrario que los otros cuatro.** No es un límite: es un **permiso**. Confirma que la jeringa está arriba, y "accionado" es lo que *habilita* la rotación. Con NC, un cable roto se leería como "jeringa arriba" y permitiría rotar con la aguja dentro de la gota — justo la falla que el enclavamiento existe para impedir.

> **Regla general:** en un **límite** el estado seguro es "accionado" → **NC**. En un **permiso** es "no accionado" → **NO**.

Pull-up interno del Pi activado por software en los cinco pines. El cableado de cada final se declara en `config/hardware.yaml` y `FinalDeCarrera.accionado()` lo traduce. **En el YAML, `NO` va entre comillas** (`"NO"`): sin ellas YAML 1.1 lo lee como el booleano `false` (D-012).

> **El permiso se verifica en cada micropaso, no al empezar el movimiento (D-014).** El carro de la jeringa es manual: nada impide que alguien lo baje mientras la plataforma gira.

**Topes mecánicos duros además de los switches.** Son capas distintas: el switch avisa al software, el tope detiene de verdad. Van los dos.

**Sin pull-ups externos en I²C.** El Pi ya trae 1,8 kΩ internos en GPIO2 y GPIO3. Agregar más solo baja la impedancia sin beneficio.

**Alimentación de los buffers desde el riel del buck, no desde los pines de 5 V del Pi.** Así la corriente de los optoacopladores no carga el rail del Pi.

**Condensador de 100 nF** entre VCC y GND de cada integrado, lo más pegado posible a los pines.

**Cable trenzado o apantallado** en el tramo del IMU que pasa junto a los drivers. A 50 cm y 100 kHz de I²C funciona sin problema.

**Ignorar el magnetómetro del GY-91.** Con dos motores paso a paso al lado, el campo local no tiene ninguna relación con el terrestre. Se usan solo acelerómetro (inclinación), giroscopio (vibración) y BMP280 (temperatura).

**El IMU va atornillado rígido** a la placa de aluminio de la plataforma, cerca del portaobjetos, con un eje alineado al de rotación.

**Registrar siempre la temperatura.** La tensión superficial del agua cambia ~0,15 mN/m por cada °C. Sin ese dato, las mediciones de γ no son comparables entre días.

### 7.11 Puesta en marcha y diagnóstico

#### Orden de encendido la primera vez

1. **Con todo desconectado:** verificar continuidad de todas las tierras DC al punto estrella, y continuidad de la tierra de protección del AC09 al marco de aluminio.
2. **Verificar ausencia de corto** entre 24 V y GND, y entre 5 V y GND.
3. **Energizar solo la fuente**, sin el Pi conectado: medir 24 V en el riel y ajustar el buck a **5,0–5,1 V** en su salida. Ajustar también el límite de corriente a ~6 A. **Sellar los dos trimpots.**
4. **Verificar el pull-up de ENA con multímetro**, con el Pi **encendido** y los motores todavía desconectados. Con el pull-up de 15 kΩ al riel de 5 V del buck (D-015), el nodo de base debe estar en ~0,65 V y el optoacoplador de ENA energizado → driver deshabilitado.
   > **Este paso no se puede hacer "con el Pi apagado"**, como decía una versión anterior de este documento, si el pull-up se toma del 3,3 V del Pi: sin Pi no hay 3,3 V, ENA lee 0 V y el driver queda **habilitado**. Con el pull-up tomado del riel de 5 V el problema desaparece: ENA queda asegurado mientras el switch del AC09 esté encendido, con o sin Pi (D-015).
5. **Verificar los cuatro estados de ENA** con los motores aún desconectados, midiendo la corriente por el opto (≥ 8 mA): Pi apagado, Pi arrancando, Pi encendido con el programa sin correr, y programa pidiendo habilitar. Los tres primeros deben dar driver **deshabilitado**.
6. **Medir el caso de apagado con alimentación presente:** `sudo shutdown` con el switch del AC09 todavía encendido. Con el pull-up al riel de 5 V, ENA debe seguir asegurado. Es el caso que D-006 dejó abierto y que D-015 resuelve por diseño en vez de por medición.
7. **Conectar el Pi.** Verificar arranque y que los motores quedan sin energizar durante los ~25 s de boot.
8. **Conectar un motor a la vez** y probar movimiento a baja velocidad.
9. **Probar cada final de carrera antes de confiar en cualquier movimiento automático:** accionarlo a mano y comprobar la lectura, y **desconectarle el cable** y comprobar que el sistema va al estado seguro de la tabla de §7.10 — detención en los cuatro límites, rotación bloqueada en `ES_SYR_UP`.

#### Comandos de diagnóstico

```bash
vcgencmd get_throttled      # debe dar 0x0
vcgencmd pmic_read_adc      # tensiones y corrientes internas del Pi 5
i2cdetect -y 1              # GY-91 en 0x68 o 0x69, BMP280 en 0x76 o 0x77
dmesg | grep -i voltage
```

> **`get_throttled` tiene un detalle que importa:** el **bit 16** delata subtensiones *pasadas* aunque en este momento todo esté bien. Por eso hay que correrlo **después de un barrido completo con los dos motores y la cámara activos**, no en reposo. Una subtensión momentánea durante el pico de corriente de un motor no se ve de otra forma.

#### Monitoreo permanente

La interfaz debe leer `get_throttled` **cada minuto** y mostrar alerta si algún bit se enciende. Es la única forma de enterarse de que la alimentación se está degradando antes de que empiece a corromper datos.

#### Alimentación del Pi: USB-C o header

El Pi se alimenta por su **puerto USB-C**, no por los pines de 5 V del header. Meterle 5 V por el header salta la protección de entrada (polyfuse y protección de inversión).

> **Contrapartida que hay que conocer:** alimentado por USB-C desde un buck sin negociación Power Delivery, el Pi 5 detecta una fuente "no identificada" y **limita el presupuesto de periféricos USB a 600 mA**, además de mostrar un aviso. Nuestra carga USB es el microscopio (~200 mA) más la memoria de exportación (~200 mA) = 400 mA, así que cabe. Si en el futuro se agrega un periférico USB hambriento, habría que reconsiderar y pasar al header asumiendo la pérdida de protección.

---

## 8. Matemática del movimiento (crítica para el software)

### 8.1 Eje de rotación

```
Motor:          200 pasos/rev (1,8°/paso)
Micropasos:     1/16  →  3200 micropasos/rev
Reducción:      3:1 (20T → 60T)
─────────────────────────────────────────────
Resolución:     1,8° / 3 / 16 = 0,0375° por micropaso
Incremento:     7 micropasos = 0,2625°   (D-002)
Rango útil:     0° a ~60°  =  1600 micropasos exactos
```

> **Por qué 7 micropasos y no 0,25° (D-002).** 0,25° son 6,67 micropasos, que no es entero: cualquier redondeo se acumula a lo largo del barrido. El incremento se define en **micropasos enteros**, la posición se acumula en esa unidad, y los grados se derivan de la posición, nunca al contrario. Los 0,25° originales fueron una elección del equipo, no un valor de la literatura, así que el número es ajustable — lo que no es ajustable es que sea entero.

### 8.2 Eje lineal (jeringa)

> **⚠ El volumen por micropaso NO es un dato de este documento: sale de la calibración medida (D-005).** El cálculo de abajo usa el diámetro interno de una **jeringa de insulina** (4,78 mm). La jeringa prevista es de **vidrio con émbolo de PTFE**, y la de 1 mL suele estar más cerca de 4,6 mm: **~7% de diferencia en volumen**. Sirve para dimensionar la temporización, no para medir.
>
> En consecuencia el software **no** lleva un valor teórico: si no hay calibración, `EjeJeringa.dosificar()` lanza `NoCalibrado`. El émbolo se mueve en micropasos, pero no se pueden pedir microlitros. La calibración es gravimétrica o de dos puntos (§6.7, §10.6), se guarda en `config/calibracion.yaml` —que no se sube al repositorio— y cada registro de ensayo guarda el valor con el que se midió (§12.2). **Mismo principio para la escala µm/px:** solo desde un patrón calibrado.

```
Husillo Tr8×1:             1 mm de avance por vuelta
Micropasos:                1/16 → 3200 micropasos/rev
─────────────────────────────────────────────────────
Avance lineal/paso:  1 mm / 3200 = 0,3125 µm   ← exacto, geométrico

Provisional, solo para dimensionar (NO para medir):
Jeringa de insulina 1 mL:  Ø interno ≈ 4,78 mm → área 17,95 mm²
Volumen/paso:        0,3125e-3 mm × 17,95 mm² ≈ 0,0056 µL

Caudal 0,05 µL/s  →  0,0028 mm/s  →  8,9 pasos/s
Caudal 2 µL/s     →  0,111 mm/s   →  356 pasos/s
15 µL de recorrido total = 0,84 mm de émbolo
```

**Implicación para el software:** el ensayo completo mueve el émbolo menos de 1 mm. La precisión viene del conteo de pasos, no de ningún encoder.

### 8.3 Notas de temporización

- **lgpio** en el Pi 5 da ±50 µs de jitter. A 90 pasos/s eso es 0,45% de ripple en el intervalo. Irrelevante.
- A 8,9 pasos/s los pulsos llegan cada **112 ms**, así que el TB6600 nunca entra en reposo de media corriente.
- Constante de tiempo eléctrica de los motores: 1,78 ms (rotación), 1,6 ms (jeringa). Irrelevante a estas velocidades.

### 8.4 Perfil de movimiento del eje de rotación

**Paso y espera, no movimiento continuo:**

```
girar 7 micropasos (0,2625°) → esperar a que el IMU confirme estabilidad → capturar → repetir
```

Con la configuración actual el traslado va a 800 micropasos/s = 50 pasos/s = **15 rpm en el motor**, 5 rpm en la plataforma, 30 °/s. (Una versión anterior decía 30–60 rpm; el número salía de otra relación. La conclusión no cambia: a ese régimen el cogging es irrelevante.) El problema no es la velocidad de crucero sino los **flancos**.

> **Las rampas NO van en todos los movimientos (D-003).** Una versión anterior pedía rampa en cada incremento. Eso viene de práctica de control numérico, donde los desplazamientos son de cientos o miles de pasos, y **no aplica a un incremento de 7 micropasos**: una rampa sobre 7 micropasos no es una rampa.

| Movimiento | Tamaño | Perfil | Por qué |
|---|---|---|---|
| Incremento de medición del ensayo B | 7 micropasos (0,2625°) | **velocidad constante baja, sin rampa** | Demasiado corto para rampar. Lo que importa es que no haya tirón, y a velocidad baja constante no lo hay. |
| Homing y regreso a 0° | ~1.600 micropasos (60°) | **rampa trapezoidal** 100 → 800 µpasos/s a 1.600 µpasos/s² | Arrancar 1.600 micropasos a velocidad plena desde reposo puede perder pasos. |

**Lo que sigue siendo cierto del razonamiento original:** un tirón de aceleración puede desprender la gota antes de su ángulo real de deslizamiento, y el ensayo B quedaría midiendo la brusquedad del motor en vez de la adherencia del líquido. La conclusión correcta de eso no es "rampa en cada paso" sino **velocidad baja y constante en los incrementos de medición**.

> **La pérdida de pasos no corrompe la medición (D-004).** El ángulo que se reporta viene del **acelerómetro**, no del conteo de pasos. El conteo es un modelo de posición que sirve para los límites de software, el homing y el regreso a cero. La discrepancia entre modelo e IMU es además un **detector de pasos perdidos**.

### 8.5 Compensación de holgura al invertir

El protocolo del ensayo A invierte el sentido una vez (del avance al retroceso). La holgura del conjunto husillo-tuerca se compensa así:

1. Durante la calibración, medir una vez cuántos pasos hay que dar al invertir antes de que el émbolo empiece a moverse de verdad (observando el borde de la gota o pesando).
2. Guardar ese número como `backlash_pasos`.
3. Al invertir el sentido en un ensayo, dar esos pasos **sin contarlos** como volumen dosificado, y empezar a contar después.

Es práctica estándar en CNC y cuesta tres líneas de código.

---

## 9. Arquitectura de software

### 9.1 Stack

| Capa | Elección |
|---|---|
| Sistema | Raspberry Pi OS **Bookworm 64-bit** |
| Lenguaje | **Python 3.11** |
| Visión | **OpenCV 4** + SciPy + NumPy |
| Cámara USB | `cv2.VideoCapture` / V4L2 |
| Cámara CSI | `picamera2` |
| Interfaz | **PySide6** + pyqtgraph |
| GPIO | **lgpio** |
| Datos | SQLite + exportación CSV |

### 9.2 Decisiones de stack y su razón

**lgpio, NO pigpio.** pigpio tuvo su última versión en 2021, fue removido de Bookworm/Trixie, y está **codificado para rehusarse a correr en Pi 5** (por el southbridge RP1). Cualquier tutorial que use pigpio es obsoleto para este hardware.

**PySide6 y no PyQt6.** PySide6 es **LGPL**; PyQt6 es GPL o licencia comercial. Qt es lo que usan los instrumentos industriales: video en vivo con `QLabel` + `QPixmap` es directo y rápido, las tablas y gráficas son maduras, y el soporte táctil es nativo.

**No Kivy.** Está pensado para táctil, pero es OpenGL puro (se complica en la Pi) y sus controles no se ven nativos. Para una interfaz con tablas, números y gráficas en tiempo real, Qt es mejor herramienta.

**No web app.** Flask + navegador en modo quiosco es fácil de desarrollar, pero el video en vivo agrega latencia y dependes del navegador arrancando bien en cada boot. Más piezas móviles en un equipo sellado.

**Pi 5 de 8 GB.** La RAM va soldada: es la única decisión no reversible del equipo. Con 2 GB el sistema corre (≈1,0 GB de uso real: 400 MB de sistema sin escritorio completo, 400 MB de Python+OpenCV+Qt, 200 MB de búferes), pero cierra la puerta a segmentación por aprendizaje automático y obliga al swap sobre microSD.

### 9.3 OpenDrop como referencia

**OpenDrop** (GPL-3.0, Python + OpenCV, corre en Linux) hace exactamente esto: tensiometría de gota pendiente y ángulo de contacto, con detección de bordes por aprendizaje automático, procesamiento por lotes y captura directa desde cámaras USB.

**Recomendación: instalarlo primero y correrlo contra las imágenes propias.** Da un resultado de referencia contra el cual validar el código propio, y muestra cómo se ve una medición bien hecha.

**Pero escribir el pipeline propio.** OpenDrop no controla motores, no tiene interfaz táctil ni integra el IMU, y su arquitectura no está pensada para empotrarse. Además el proyecto es la caracterización **y el instrumento**: usar software ajeno completo le quita sustancia al trabajo.

**Nota de licencia:** si alguna vez se distribuye el instrumento con código derivado de OpenDrop, el código completo tendría que publicarse bajo GPL-3.0. Para un equipo interno de la universidad no hay problema.

### 9.4 Capa de abstracción de cámara

```python
class CameraSource(ABC):
    @abstractmethod
    def open(self) -> None: ...
    @abstractmethod
    def read(self) -> np.ndarray: ...   # devuelve frame BGR o mono
    @abstractmethod
    def close(self) -> None: ...
    @property
    @abstractmethod
    def um_per_px(self) -> float: ...
```

Tres implementaciones: **USB V4L2**, **picamera2**, y **archivo** (reproduce un corpus grabado). Todo lo demás solo ve la interfaz, así que cuando llegue la cámara HQ se cambia una línea.

> **El boceto de arriba está superado por el código.** En `src/goniometro/hw/camara.py`, `um_por_px` es un **atributo de calibración** que se pasa desde fuera, no una propiedad abstracta de la cámara: depende de lente, extensión y enfoque, no del sensor. Para lo que se va a implementar, la referencia es el código.
>
> **Pendiente (A-07):** `leer()` devuelve solo el arreglo, sin instante de captura. §12.1 pide atar cada cuadro a la ventana del IMU y al ángulo, y sin marca de tiempo no se puede correlacionar. Conviene cambiar la firma **antes** de que haya consumidores.

**Esta es la pieza que permite desarrollar sin hardware.**

### 9.5 Capa de movimiento

Igual patrón: implementación real (lgpio) y simulada. **El simulador acabó siendo más que un registrador de comandos:** modela la máquina física —los pulsos mueven una posición real, los finales se accionan según esa posición— y permite inyectar cables rotos, pasos perdidos, vibración y **sesgo de giroscopio**. Que el IMU simulado siga la posición *física* y no el modelo de pasos es lo que hace demostrable D-004, y lo que delató el error de D-015.

---

## 10. Pipeline de visión

### 10.1 Flujo

```
Captura → Corrección de distorsión → Canal verde → ROI
        → Borde subpíxel → Línea base → Ajuste de curva
        → Pendiente en el punto de contacto → θ
```

**Por qué canal verde:** el LED es verde (~525 nm). Usar solo el canal verde del Bayer aprovecha que hay el doble de fotositos verdes, evita aberración cromática y mejora la relación señal-ruido.

### 10.2 Detección de borde subpíxel — el núcleo

El borde retroiluminado es una transición de intensidad. Se busca el máximo del gradiente y se interpola. La primera versión usaba **una parábola** sobre tres píxeles:

```python
g0, g1, g2 = grad[i-1], grad[i], grad[i+1]
delta = 0.5*(g0 - g2) / (g0 - 2*g1 + g2)
borde_x = i + delta
```

La fórmula es el vértice de la parábola que pasa por los tres puntos y está verificada algebraicamente, pero **ya no se usa** (D-017): degenera cuando el borde cae cerca del centro de un píxel, y en su lugar se toma el **centroide del gradiente** en una ventana de ±3 píxeles, tanto para la línea base como para el borde de la gota. Precisión típica **~0,1 px**, diez veces mejor que la cuantización.

> **Dos guardas que el fragmento no tiene.** Si `g0 − 2·g1 + g2 = 0` hay división por cero (pasa en rampas lineales y en zonas saturadas): hay que detectarlo y descartar el punto. Y conviene acotar `|δ| ≤ 0,5`: si el ajuste degenera, δ puede salirse de la ventana de tres píxeles y poner el borde donde no está.

> **En qué dirección se busca el gradiente (D-016).** Cerca del punto de contacto —que es donde se mide θ— el borde forma ángulo θ con el vidrio. **Con θ = 10–30° el borde es casi horizontal ahí**, así que un barrido del gradiente en x pasa casi tangente al borde y la interpolación se degrada justo en el punto crítico.
>
> Para ángulos bajos (vidrio) el perfil se extrae como **y(x)**, buscando el borde **a lo largo de cada columna**. Eso además da muchos puntos: la franja del 30% inferior de una gota de 5 µL a 10° mide 0,081 mm de alto pero se extiende 0,46 mm en horizontal — unas 29 columnas, cada una con precisión vertical de 0,1 px.
>
> Para ángulos altos (PTFE, gota pendiente) y(x) no es unívoca, porque el perfil sobresale: ahí hay que buscar en la dirección **normal** al borde, o en radios desde el centroide.

**Por eso el desenfoque por difracción no es enemigo:** un borde perfectamente nítido daría cuantización de 1 px, mientras que un borde suavizado simétricamente permite interpolar.

### 10.3 Ajuste del perfil

| Método | Cuándo |
|---|---|
| **Círculo sobre la franja inferior** | gota sésil (ensayos A y B) · ver la advertencia de abajo |
| Elipse | ángulos medios |
| Polinomio local | general, sensible al orden |
| **Young–Laplace** | el bueno · **obligatorio en gota pendiente** |

**El ángulo es la pendiente de la curva ajustada en su intersección con la línea base**, no un ángulo medido entre píxeles.

Para gota pendiente no hay opción: se integra Young–Laplace y se ajusta el número de Bond.

> **⚠ El criterio NO es "θ < 30°" sino número de Bond bajo (D-016).** Una versión anterior decía que el círculo era "el adecuado para vidrio". Es al revés: sobre vidrio los ángulos son bajos, y para un volumen dado un ángulo bajo da una gota **ancha y plana**, que es justo donde la gravedad deforma más. La longitud capilar del agua es 2,72 mm y el radio de contacto de estas gotas la supera: 3 µL a 10° → Bo = 1,05; 10 µL a 10° → **Bo = 2,34**. Sobre PTFE a 110°, en cambio, Bo = 0,12–0,26.
>
> Integrando Young–Laplace y ajustando un círculo **al perfil completo** —validado contra el caso sin gravedad, donde el sesgo sale 0,00°— el sesgo sistemático es:
>
> | Gota | θ real | θ ajustado | Sesgo |
> |---|---|---|---|
> | 3 µL vidrio | 30° | 29,28° | −0,72° |
> | 5 µL vidrio | 30° | 29,00° | −1,00° |
> | 10 µL vidrio | 30° | 28,44° | −1,56° |
> | 10 µL vidrio | 50° | 47,99° | −2,01° |
> | 5 µL PTFE | 110° | 107,14° | −2,86° |
>
> La meta de D-008 es ±0,5° y el presupuesto óptico completo es 0,14–0,42°: este sesgo es de 1 a 6 veces todo el presupuesto, y es **sistemático**, así que N = 5 no lo quita.
>
> **La solución es barata: ajustar solo la franja inferior del perfil**, desde la línea de contacto hacia arriba.
>
> | Gota | 100% del perfil | 50% | **30%** | 20% |
> |---|---|---|---|---|
> | 3 µL a 30° | −0,72° | −0,09° | **−0,03°** | −0,01° |
> | 10 µL a 30° | −1,56° | −0,19° | **−0,06°** | −0,03° |
> | 10 µL a 50° | −2,01° | −0,23° | **−0,06°** | −0,01° |
> | 5 µL PTFE 110° | −2,86° | −0,48° | **−0,18°** | −0,09° |
>
> Con el **20–30% inferior** el sesgo por gravedad baja de 2° a menos de 0,2° en todo el rango. La fracción va en configuración, no como constante. Contrapartida: menos píxeles en el ajuste, así que la franja tiene que tener altura suficiente — lo que **liga esta decisión a la escala real de la cámara** (§4.4).
>
> **Consecuencia práctica para §13 paso 4:** OpenDrop usa Young–Laplace. Con un ajuste de círculo al perfil completo, la validación "coincidir dentro de ~0,5°" es **inalcanzable**, y se perderían días buscando un bug que no existe: la diferencia sería el método. Ajustando la franja inferior deberían coincidir dentro de 0,2°.

### 10.4 La línea base es el problema difícil

La literatura es clara: **la colocación automática falla con frecuencia** y se recomienda hacerla manual. En este instrumento hay tres vías, y conviene tenerlas las tres:

1. **Reflejo especular.** Con iluminación lateral tenue la gota se refleja en el vidrio. Cuando la gota y su reflejo son simétricos, el eje óptico está en el plano de la superficie y la línea base es el eje de simetría. **Es el método más robusto**, y es para lo que sirve la luz lateral.
   > **⚠ Pendiente de compra: la lista no tiene iluminación lateral**, solo la barra COB de retroiluminación. Sin ella queda únicamente el método 2 (calibración persistente) y el 3 (ajuste manual), que son los dos que la literatura considera menos robustos, y este apartado empieza diciendo que la colocación automática falla con frecuencia. Agregar una tira LED pequeña es barato y **el canal de atenuación ya está pagado**: hay 4 MOSFET STP36NF06L comprados para una sola barra, y GPIO13 tiene PWM1 por hardware libre. Dado que la línea base es la fuente de error dominante del presupuesto, conviene decidirlo antes de cerrar la orden.
2. **Calibración persistente.** La placa siempre va en la misma ranura mecanizada, así que la línea base casi no cambia entre ensayos. Se calibra una vez, se guarda y se reutiliza.
3. **Ajuste manual táctil.** Dos puntos arrastrables sobre el video. Siempre disponible como corrección.

### 10.5 Chequeos de validez programables

| Chequeo | Criterio | Qué detecta |
|---|---|---|
| Base monótona | crece en avance, decrece en retroceso | medición inválida |
| Asimetría izq/der | < ~2° | gota no axisimétrica o eje óptico desalineado |
| Enfoque | varianza del laplaciano sobre umbral | desenfoque |
| Estabilidad | IMU por debajo de umbral de vibración | movimiento durante captura |
| RMS del ajuste | en píxeles | mal ajuste |
| Desprendimiento de aguja | discontinuidad en el perfil | fin de datos válidos (ensayo A) |

### 10.6 Calibraciones que se guardan en disco

| Calibración | Cómo |
|---|---|
| **Escala (µm/px)** | retículo o patrón calibrado en el plano focal. **Nunca desde la hoja de datos.** |
| **Distorsión** | `cv2.calibrateCamera` con patrón de ajedrez. Corregir cada cuadro antes de ajustar. |
| **Volumen (µL/paso)** | gravimétrica: dosificar N pasos a una balanza y pesar. Da µL/paso real. |

---

## 11. Interfaz de usuario

### 11.1 Las siete pantallas

1. **Inicio** — elegir ensayo, ver últimas mediciones
2. **Preparación** — asistente con bloqueos de seguridad
3. **Vista en vivo** — enfoque, exposición, nivel, línea base
4. **Ensayo en curso** — video, números, progreso
5. **Resultados** — resumen, validez, guardar o descartar
6. **Historial** — lista, filtros, exportar a USB
7. **Calibración** — escala, distorsión, volumen, cero

### 11.2 Pantalla de preparación (con bloqueos)

```
┌─ Ensayo A · paso 2 de 5 ──────────────────────────┐
│ ☑  Portaobjetos nuevo en la ranura                │
│ ☑  Nivel verificado — IMU 0,03°                   │
│ ☐  Aguja roma montada y purgada                   │
│ ☐  Líquido seleccionado                           │
│ ☐  Control de agua dentro de banda                │
│ ┌───────────────────────────────────────────────┐ │
│ │ No introduzca las manos mientras la plataforma│ │
│ │ esté en movimiento. Verifique que la aguja    │ │
│ │ esté retirada antes de rotar.                 │ │
│ └───────────────────────────────────────────────┘ │
│ [Atrás]  [Siguiente]              [Cancelar]      │
└───────────────────────────────────────────────────┘
```

Cada casilla se marca sola cuando el sistema la verifica: el nivel lo confirma el IMU, el control de agua lo confirma la medición. Las que dependen del operador se marcan a mano. **El botón de iniciar no se habilita hasta que todas estén marcadas.**

### 11.3 Pantalla de ensayo en curso

```
┌─ Ensayo A · avance · 4:12 de ~15 min ─────────────────────┐
│                                   │ θ izquierda   49,5°   │
│      ╭─────┬─────╮                │ θ derecha     49,8°   │
│     ╱      │      ╲               │ Asimetría      0,3°   │
│   ╱     aguja      ╲              │ Base       4,12 mm    │
│ ─●───────────────────●─           │ Volumen     6,8 µL    │
│  49,5°          49,8°             │ Caudal   0,050 µL/s   │
│                                   │ Temperatura  22,4 °C  │
│                                   │ Vibración   estable   │
│                                   │ ───────────────────   │
│                                   │ Base monótona    sí   │
│                                   │ Enfoque        0,91   │
│ [Pausar] [Ajustar línea base] [Abortar]      [θ en vivo ▾]│
└───────────────────────────────────────────────────────────┘
```

### 11.4 Reglas de la interfaz

- **Sin teclado físico.** Los nombres de líquidos y operadores salen de listas desplegables, no de texto libre. Eso además mantiene consistentes los datos registrados.
- **Botones de 48 px mínimo.** Se operan con dedo, a veces con guante.
- **Nada destructivo sin confirmación** dentro de la propia pantalla: el visor no muestra diálogos del sistema.
- **Botón de apagado** visible en pantalla. El botón físico del Pi 5 queda **dentro** de la carcasa sellada, así que no cuenta: la pantalla es el único acceso al apagado ordenado (D-015).
  > **La secuencia completa es: "Apagar" en pantalla → esperar a que el Pi se detenga → switch del AC09.** El switch del AC09 es el corte real de alimentación y está accesible con la caja cerrada, pero **no sustituye al apagado ordenado**: cortar en caliente es lo que arriesga el sistema de archivos. La interfaz debe indicar explícitamente cuándo es seguro accionar el switch. Lo que pasa en la ventana entre "el Pi se detuvo" y "alguien acciona el switch" es lo que resuelve D-015: con el pull-up de ENA tomado del riel de 5 V, los drivers quedan deshabilitados en esa ventana sin depender del Pi.
- **Alerta de subtensión** leyendo `get_throttled` cada minuto.
- **Resolución objetivo: 1024 × 600.**

---

## 12. Esquema de datos

### 12.1 Una fila por cuadro

```
timestamp_iso
ensayo_id, tipo, repeticion
tiempo_s
inclinacion_deg        # IMU, relativa al cero
theta_izq_deg
theta_der_deg
base_ancho_mm
base_centroide_mm
volumen_uL             # desde conteo de pasos
altura_gota_mm
temperatura_C          # BMP280
estable_bool           # compuerta del IMU
enfoque_score
ajuste_rms_px
valido_bool
```

### 12.2 Una fila por ensayo

```
ensayo_id, fecha, operador
liquido, lote_portaobjetos
tipo_ensayo
theta_avance_deg, sd
theta_retroceso_deg, sd
histeresis_deg
angulo_deslizamiento_deg
volumen_gota_uL
tension_superficial_mNm
densidad_kg_m3
temperatura_media_C
escala_um_px           # calibración usada
volumen_uL_paso        # calibración usada
control_agua_deg       # verificación de limpieza
notas
```

> **Guardar las calibraciones usadas dentro de cada registro**, no solo en un archivo aparte. Si en dos años alguien recalibra, los datos viejos siguen siendo interpretables.

---

## 13. Orden de trabajo recomendado

1. **Capa de abstracción de cámara.** Una interfaz `CameraSource` con tres implementaciones: USB V4L2, picamera2 y archivo.
2. **Grabar el corpus de desarrollo.** Apenas llegue el microscopio: agua, glicerol e isopropanol sobre cinta de PTFE (ángulos altos, fácil) y sobre vidrio (ángulos bajos, difícil). Estáticas, inflando, desinflando e inclinando.
3. **Pipeline de visión contra archivos.** Todo el desarrollo en el PC con el corpus grabado. Es trabajo iterativo que sobre SSH en la Pi sería miserable.
4. **Validar contra OpenDrop** con las mismas imágenes. Si los ángulos coinciden dentro de ~0,5°, la implementación es correcta.
5. **Interfaz con datos simulados.** También en el PC, sin hardware conectado.
6. **Capa de movimiento** con implementación real y simulada.
7. **Integración en la Pi.** Lo último, cuando todo lo demás ya funciona.

> Con este orden, **la óptica es lo único que se necesita presente físicamente**, y se puede tener toda la mecánica, la electrónica y el software terminados antes del viaje.

---

## 14. Asignación de pines propuesta

**Esta asignación está verificada contra el header físico del Pi 5**, pero no está construida todavía.

| Función | GPIO | Pin | Notas |
|---|---|---|---|
| **I²C SDA** (GY-91) | GPIO2 | 3 | I2C1 por hardware, pull-ups internos de 1,8 kΩ |
| **I²C SCL** (GY-91) | GPIO3 | 5 | |
| **ROT_PUL** | GPIO17 | 11 | vía 2N2222 |
| **ROT_DIR** | GPIO27 | 13 | vía 2N2222 |
| **ROT_ENA** | GPIO22 | 15 | vía 2N2222 + 470 Ω · **pull-up 15 kΩ al +5 V del buck** (D-015) |
| **SYR_PUL** | GPIO23 | 16 | vía 2N2222 |
| **SYR_DIR** | GPIO24 | 18 | vía 2N2222 |
| **SYR_ENA** | GPIO25 | 22 | vía 2N2222 + 470 Ω · **pull-up 15 kΩ al +5 V del buck** (D-015) |
| **LED_PWM** | GPIO12 | 32 | PWM0 por hardware (RP1) |
| **ES_ROT_MIN** (0°) | GPIO5 | 29 | NC, pull-up interno |
| **ES_ROT_MAX** | GPIO6 | 31 | NC, pull-up interno |
| **ES_LIN_HOME** | GPIO16 | 36 | NC, pull-up interno |
| **ES_LIN_MAX** | GPIO26 | 37 | NC, pull-up interno |
| **ES_SYR_UP** | GPIO20 | 38 | **NO** — normalmente abierto, no NC · pull-up interno · **bloquea la rotación** · D-007 |
| +3,3 V | — | 1 | GY-91 y los cinco finales de carrera (los pull-ups de ENA van al +5 V del buck — D-015) |
| GND | — | 6, 9, 14, 20, 25, 30, 34, 39 | |

**Pines libres:** GPIO4, 7, 8, 9, 10, 11, 13, 14, 15, 18, 19, 21. Doce de reserva, incluido **GPIO13 (PWM1)** por si algún día hace falta una segunda salida PWM por hardware.

**Razones de la distribución:**
- Las señales de paso (GPIO17–25) quedan agrupadas en el centro del header; los finales de carrera al final, lejos, para reducir acoplamiento capacitivo del flanco de STEP.
- GPIO13 y GPIO18/19 quedan libres para PWM adicional.
- Todas las señales a drivers pasan por 2N2222 (sección 7.4): **lógica no invertida**, GPIO alto = opto encendido.

### 14.1 Conectores dedicados del Pi 5

Además del header de 40 pines, el Pi 5 tiene conectores propios que ya están asignados:

| Conector | Uso |
|---|---|
| **USB-C** | entrada de 5 V desde el buck (ver 7.11 sobre el límite de 600 mA) |
| **JST-SH 2 pines (RTC)** | batería SC1163, se carga sola |
| **JST 4 pines (FAN)** | disipador SC1148, PWM y lectura de RPM por firmware |
| **USB3 #1** | cámara USB (interno) |
| **USB3 #2** | exportación de datos (accesible por el recorte de la carcasa) |
| **USB2 #1** | táctil de la pantalla |
| **micro-HDMI #1** | video de la pantalla |
| **MIPI CSI** | futura cámara HQ · requiere el cable adaptador de 22 pines RPI5-CAMARA-MINIL-700 |

> Conectar la cámara HQ por CSI **libera los dos puertos USB3**, que es una de las razones por las que vale la pena la óptica definitiva más allá de la resolución.

### 14.2 Cableado de los TB6600 — ánodo común

```
                    +5 V (del buck)
                      │
      ┌───────────────┼───────────────┐
      │               │               │
    PUL+            DIR+            ENA+        ← los tres al mismo +5 V
   [opto]          [opto]          [opto]       ← internos del TB6600
    PUL−            DIR−            ENA−
      │               │               │
      │ colector      │ colector      │ colector
   2N2222          2N2222          2N2222
      │ emisor        │ emisor        │ emisor
     GND             GND             GND

  base ←[1 kΩ]← GPIO17    base ←[1 kΩ]← GPIO27    base ←[1 kΩ]← GPIO22
                                                   (+ pull-up 10 kΩ a 3,3 V)
```

**Lado potencia de cada TB6600:**

| Terminal | Va a |
|---|---|
| VCC | +24 V |
| GND | punto estrella |
| A+ / A− | una bobina |
| B+ / B− | la otra bobina |

**Colores del 17HS8401B42 (rotación):** Rojo A+, Verde A−, Amarillo B+, Azul B−.
**El 42HB34F08AB (jeringa)** trae conector de 4 pines; si hiciera falta identificar los pares con multímetro, los dos cables de una misma bobina tienen continuidad entre sí (~5,75 Ω) y ninguna con el otro par.

---

## 15. Lista de materiales

**Estado:** orden lista por **$2.460.527** (45% del presupuesto), más **$662.091** pendientes de stock. 59 ítems de compra.

**La lista completa está en [`docs/compras.md`](compras.md)**, con SKU, precio, proveedor, enlace y el razonamiento de cada ítem. Se trajo al repositorio desde la hoja «Lista de compras · Goniómetro» (revisión 71) para que no hubiera una fuente de verdad fuera de aquí. La hoja sigue sirviendo para precios y disponibilidad al momento de pedir.

### 15.1 Resumen por subsistema

| Subsistema | Componentes clave |
|---|---|
| **Cómputo** | Raspberry Pi 5 8 GB (RPI5-8GB), pantalla 7" táctil (LCD-IPSTOUCH-R7-AT), disipador activo (SC1148), batería RTC (SC1163), 2× microSD A1 |
| **Movimiento** | 2× NEMA 17 (17HS8401B42, 42HB34F08AB), 2× TB6600, husillo Tr8×1 (THSL-300-8D-1MM-1H), tuerca T8 1 mm (TU-T8-L1MM-1H), camisa (CAMISA-T8-A), soporte extremo (SOP-Z-T8), acople (ACOPLE-5X8X25), poleas 20T/60T, correa 2GT-6-200, tensor |
| **Rotación** | 2× chumacera KFL08, varilla lisa Ø8 (VARILLA-8MM-50CM, **pendiente**), 10× anillo limitador |
| **Carro lineal** | Placa OPENBUILDS-C-77X77, 4× kit rueda V (KIT-RUE-V-625ZZ-CL2), 2× separador excéntrico (SEP-EXCN-6MM-A) |
| **Estructura** | Perfil 2020 ×2 m, perfil 2040 ×1 m, 80× tuerca en T M5, tornillería M5/M3/M2.5/M4, 12× unión 90°, 2× plato en T 2040, 2× cartela 45°, 4× anclaje M6 |
| **Óptica** | MICRO600X-USB (desarrollo) · **pendiente:** cámara HQ IMX477 (WS-18038) + lente 8–50 mm (WS-18245) + cable CSI |
| **Iluminación** | Barra LED COB verde 5 V (LED-COB5V-VE-12X10), 4× MOSFET STP36NF06L |
| **Potencia** | AC09, CA-PODER, CAE-3X18, S-72-24-S, CONV-DC-300W-9A, 2× fusible CEF-520-3A |
| **Sensores** | GY-91, 6× ENDSTOP-1, conector JST-XH 4 vías |
| **Lógica** | 10× 2N2222 (+ resistencias 1 kΩ de la universidad) |

### 15.2 Lo que NO se compra

| Origen | Ítems |
|---|---|
| **Universidad** | Portaobjetos, líquidos patrón (glicerol, etilenglicol, isopropanol 99%, etanol absoluto), cinta PTFE/Parafilm, acrílico para difusor, resistencias 1 kΩ, borneras |
| **Taller** | Placa porta-portaobjetos (ranura mecanizada → posición repetible → línea base reutilizable), soporte de jeringa ajustable |
| **Impresión 3D** | Carcasa, recorte para el puerto USB |
| **Por confirmar que existan** | Jeringa de vidrio 1 mL con émbolo PTFE, agujas romas 22G y 16/18G, patrón de escala micrométrico |
| **Ferretería** | Patas niveladoras M6 (tornillo M6×30 + tuerca + tapón de caucho) |

> **Tres "consumibles" que probablemente NO estén en el almacén:**
> 1. **Jeringa de vidrio con émbolo de PTFE** — es la pieza que más afecta la calidad de medición. A 0,05 µL/s el émbolo de caucho avanza a 0,0029 mm/s y se mueve a tirones.
> 2. **Agujas romas.** Lo que suele haber es aguja hipodérmica biselada, que no sirve: el bisel rompe la simetría de la gota.
> 3. **Patrón de escala micrométrico.** Sin él no hay conversión px→µm y no hay medición absoluta de nada.

---

## 16. Errores cometidos y corregidos (para no repetirlos)

Esta sección existe porque varios de estos errores son fáciles de volver a cometer.

| # | Error | Corrección |
|---|---|---|
| 1 | Se afirmó que el ensayo de inclinación daba θ_A y θ_R | **Falso.** Los ángulos de los dos lados de una gota inclinada **no son independientes**, y el ángulo de deslizamiento **depende del volumen**. El ensayo mide ángulo de deslizamiento, no histéresis. |
| 2 | Gotas de 1–2 µL | **Por debajo de 3 µL la aguja distorsiona la gota.** Regla: diámetro de gota ≥ 5× diámetro de aguja. Corregido a 3–10 µL, lo que subió el campo de visión de 8 a 10 mm. |
| 3 | Caudal de 0,5–1 µL/s | El protocolo publicado usa **0,05 µL/s**, 10–20× más lento. Esto agrava el stick-slip y es lo que hace casi necesaria la jeringa de vidrio. |
| 4 | "Apagar por el enchufe corrompe la microSD" | Folclore. El journaling de ext4 recupera la mayoría de cortes. El riesgo real son los controladores baratos que corrompen su propia FTL. |
| 5 | Recomendar **pigpio** | Última versión 2021, removido de Bookworm, **codificado para rehusarse en Pi 5**. Usar **lgpio**. |
| 6 | "Un driver puede controlar los dos motores" | Los drivers step/dir industriales son de **un solo eje**. Siempre hacen falta dos. |
| 7 | 2 finales de carrera | Hacen falta mínimo 4 (mín/máx de cada eje), y con el de jeringa-arriba son 5. Se compraron 6. |
| 8 | 74HC125 en vez de 74HCT125 | El **HC** con 5 V de alimentación exige ~3,5 V para leer un "1"; el Pi da 3,3 V. El HCT no está disponible → se usa 2N2222. |
| 9 | "La lógica con 2N2222 queda invertida" | **No queda invertida.** El LED del opto va entre +5 V y el colector: GPIO alto → transistor saturado → opto encendido. Misma polaridad. |
| 10 | Sobredimensionar el riel de 5 V a 5,4 A | Recálculo realista: **3,5 A en uso, 4,5 A en pico**. |
| 11 | Carga de la fuente "69%" | Ese número era de cuando había dos AC/DC. Con la arquitectura actual: **39 W de 72 W = 54%**. |
| 12 | Elegir fusible de 2 A | El disponible es de **fundido rápido**, y puede abrirse con la corriente de arranque. Corregido a 3 A cerámico. |
| 13 | Proponer SCS8UU o SK10 para el eje de rotación | El **SCS8UU es un rodamiento lineal** (bolas en ranuras axiales): girar en él lo destruye. El **SK10 es una abrazadera**, sujeta el eje rígido. Para giro: chumacera KFL08. |
| 14 | Creer que KFL08 "es vertical" | "Vertical" describe cómo se para el bloque KP08, no hacia dónde apunta el eje. **Ambos sostienen ejes horizontales.** |
| 15 | Dejar el eje Ø8 "para tornear en el taller" | La chumacera necesita superficie **rectificada**. Un eje torneado tiene marcas y ovalización. Se compra. |
| 16 | Plato de unión de la serie 4040 | Agujeros de 8,5 mm (M8) y patrón de 4040. La serie correcta es **2040 con agujeros de 5,5 mm**. |
| 17 | Elegir IRFZ44 como MOSFET | La **F** indica umbral alto (10 V). Hace falta la **L**: IRLZ44N, STP36NF06L, etc. |
| 18 | Recomendar DIP de **1,5 A** para el motor de rotación | Mejor **1,0 A**. Hay 20× de margen de par; bajar corriente reduce calor y cogging, y el TB6600 real no alcanza la nominal de 1,7 A de todos modos. |
| 19 | No considerar qué pasa con ENA durante el arranque | Los GPIO flotan ~25 s. Sin pull-up, el driver arranca **habilitado** y los motores quedan energizados. Hace falta **10 kΩ a 3,3 V** en GPIO22 y GPIO25. |
| 20 | Campo de visión de 4 mm (6,25 µm/px) en la guía de cableado | Obsoleto. Una gota de 10 µL a 10° tiene 8,34 mm de base → el campo correcto es **10 mm**, que con el microscopio USB da 15,6 µm/px. |

### 16.2 Estado de las guías HTML anteriores

Durante el proyecto se produjeron dos guías en HTML. Su estado al 30 de noviembre de 2026:

| Guía | Estado | Qué hacer |
|---|---|---|
| `software.html` — protocolo y arquitectura de software | **Mayormente correcta.** Le faltan los hallazgos posteriores: el resultado del plano tangente (§6), el carro de dos posiciones, el mapa de pines y la compensación de holgura. | Usable; conviene actualizarla. |
| `goniometro.html` — cableado y costos | **Obsoleta y peligrosa si se usa para construir.** Describe brick de 24 V con jack de barril, buffers 74HCT125, TB6600 en cátodo común, 4 finales de carrera, MGN12, 608ZZ, husillo de 2 mm de avance y Pi 5 de 4 GB. Nada de eso está en el diseño actual. | **No construir a partir de ella.** Todo su contenido válido está incorporado a este documento. |

**Lo que se rescató de `goniometro.html` y está ahora en las secciones 7.10, 7.11, 8.4, 8.5 y 14:** tierra en estrella, cableado de los finales de carrera (NC en los cuatro límites, **NO** en `ES_SYR_UP` — D-007), pull-up de ENA (ahora desde el riel de 5 V — D-015), ausencia de pull-ups externos de I²C, ignorar el magnetómetro, PWM >20 kHz, perfil de paso y espera con rampas, comandos de diagnóstico, el detalle del bit 16 de `get_throttled`, la secuencia de encendido, los conectores dedicados del Pi 5 y el mapa de pines verificado contra el header físico.

### 16.1 Trampas del catálogo del proveedor

- **Las viñetas de las fichas son plantilla compartida entre variantes.** Comprobado: las páginas de `THSL-500-8D-2MM-1H` y `-2MM-4H` llevan la **misma** viñeta "Paso: 2mm por vuelta", que es falsa para la de 4 entradas. Por eso la viñeta "Número de hilos: 4" en el `THSL-300-8D-1MM-1H` no tiene peso: **solo el SKU y el título se editan por producto.**
- **Los precios de ítems agotados están congelados** en el valor del último lote. Por eso en Bigtronica el Pi 5 de 8 GB aparecía más barato que el de 4 GB.
- **Los conteos de stock de 5 o más unidades son confiables**; solo los de 1 unidad han estado mal alguna vez.

---

## 17. Literatura

> **⚠ ADVERTENCIA IMPORTANTE**
>
> Las fuentes de abajo son las que sustentan el razonamiento de este documento, pero **no fueron verificadas bibliográficamente una por una durante el trabajo**. Antes de citar cualquiera de ellas en la tesis **hay que confirmar autor, título, año y contenido exacto**. Algunas se recuerdan de forma general y podrían tener el autor o el año imprecisos.
>
> Lo que sí está verificado es el **razonamiento físico**, que se puede reproducir desde primeros principios con las fórmulas de este documento.

### 17.1 Sobre el protocolo de medición

- **Guía de medición de ángulo de contacto del grupo de Robin Ras, Aalto University.** Es la fuente de dos puntos centrales: (a) el ensayo de plato inclinado **no** da ángulos de avance y retroceso independientes, y (b) el método needle-in-drop con caudal lento es el estándar reproducible. **Verificar la referencia exacta.**
- **Protocolo publicado con caudal de 0,05 µL/s** en la fase de medición, con 2 µL/s solo para ajustes preliminares. **Localizar la publicación exacta.**
- **Regla del diámetro de gota ≥ 5× diámetro de aguja** para evitar distorsión. Aparece en varias guías de buenas prácticas.

### 17.2 Sobre gota pendiente

- **Ecuación de Young–Laplace** y su integración numérica para ajuste de perfil. Fundamento clásico; cualquier texto de fenómenos interfaciales lo cubre.
- **Número de Bond y factor de forma S = ds/de.** El método clásico de Andreas–Hauser–Tucker para tensión superficial por gota pendiente usa exactamente esta relación. **Verificar la referencia original.**
- **Longitud capilar** κ⁻¹ = √(γ/ρg) ≈ 2,7 mm para agua a 20 °C. Calculable directamente.

### 17.3 Sobre caracterización de superficies

- **Gráfica de Zisman:** cos θ vs γ extrapolado a cos θ = 1 da la tensión superficial crítica. Método clásico de W. A. Zisman. **Verificar referencia.**
- **Trabajo de adhesión:** ecuación de Young–Dupré, W = γ(1 + cos θ).

### 17.4 Software

- **OpenDrop** — paquete de código abierto para tensiometría de gota pendiente y ángulo de contacto. Licencia GPL-3.0. Desarrollado en Australia (Monash / Swinburne). **Verificar la cita del paper que lo acompaña.**

### 17.5 Lo que hay que buscar todavía

- Valores de referencia de tensión superficial con incertidumbre declarada para los líquidos patrón.
- Datos publicados de ángulo de contacto de agua sobre vidrio de portaobjetos, con la dispersión típica entre placas — para poder justificar la banda del control de calidad.
- Literatura sobre precisión alcanzable con goniómetros de bajo costo, para contextualizar el resultado.

---

## 18. Decisiones abiertas y datos que faltan

### 18.1 Pendientes de compra

| Ítem | Estado |
|---|---|
| **Varilla lisa Ø8 mm 50 cm** (VARILLA-8MM-50CM) | No figura en la página del proveedor. Consultar con el asesor. |
| **Cámara HQ IMX477** (WS-18038) | Agotada. $387.464 |
| **Lente zoom 8–50 mm** (WS-18245) | Agotada. $254.562 |
| **Cable CSI Pi 5** | Se pide junto con la cámara. $20.065 |
| **Patas niveladoras M6** | Ferretería. |

### 18.2 Verificaciones al recibir

1. **Husillo:** mirar la punta de frente. Debe verse **una sola cresta de rosca**. Si se ven cuatro, es de 4 entradas y avanza 8 mm/vuelta — devolver.
2. **Correa:** verificar en CAD que 58,6 mm de distancia entre centros alcancen. Si no, pedir la de 280 mm.
3. **Buck:** ajustar a 5,0 V exactos y límite de corriente a 6 A, **sellar ambos trimpots**.
4. **Fuente:** una hora encendida, medir temperatura de carcasa. Si > 60 °C, revisar ventilación.

### 18.3 Datos del proyecto que aún no están definidos

Estos faltan y son necesarios para enfocar bien el trabajo:

- **Fechas:** hitos de la tesis, fecha de entrega del prototipo, presentación final.
- **Exactitud y repetibilidad objetivo.** Por ejemplo: ±1°, y cuántas mediciones repetidas.
- **Qué líquidos y qué superficies** se usarán para validar.
- **Requisitos del asesor** más allá de la mantenibilidad a largo plazo.
- **Nombre del repositorio** y estructura.

### 18.4 Decisiones de diseño todavía abiertas

- **Posición exacta de R** (distancia del vidrio al eje de giro). Afecta la separación aguja-gota al inclinar y el tamaño de la plataforma. Depende del CAD.
- **Dimensiones de la carcasa.** Dentro van: Pi 5 + disipador, pantalla 7", 2× TB6600, fuente de 110×78×36 mm, buck de 65×47×24 mm, PCB y cableado de red.
- **PCB:** diseño y fabricación (va por fuera de la lista de i+D).
- **Si se usa la rueda de mano** del husillo para el ajuste fino de altura manual, o solo topes mecánicos.

---

## 19. Resumen de una página

**Qué se está construyendo:** un goniómetro de ángulo de contacto con plataforma giratoria, donde cámara, iluminación y muestra giran juntas como un cuerpo rígido.

**Los tres ensayos:** (A) avance/retroceso con aguja en gota, (B) ángulo de deslizamiento por inclinación, (C) gota pendiente para tensión superficial absoluta. El C es el que da una propiedad del líquido; los otros dos caracterizan el par líquido-vidrio.

**El hallazgo que simplificó el diseño:** poniendo el vidrio por debajo del eje de giro, el plano del vidrio queda siempre tangente a un círculo, y una aguja que viva dentro de ese círculo nunca puede chocar. Eso eliminó el eje Z motorizado; queda un carro manual de dos posiciones con un final de carrera que bloquea la rotación.

**La mecánica:** perfilería de aluminio 2020/2040, eje de rotación sobre chumaceras KFL08 con reducción por correa 3:1, carro de jeringa sobre ruedas en V con husillo Tr8×1 acoplado directo (el husillo ya es una reducción de 23:1).

**La electrónica:** una sola entrada IEC con switch y fusible, una fuente de 24 V al 54% de carga, un buck a 5 V al 48%, dos TB6600, adaptación de niveles con 2N2222 (no invertida), LED verde COB atenuado por PWM con MOSFET logic-level.

**Los números que gobiernan el software:** 0,0375° por micropaso en rotación (incremento de medición: 7 micropasos = 0,2625°); 0,3125 µm de avance por micropaso en dosificación, con los µL/micropaso **solo desde calibración medida** (D-005); campo de visión de 10 mm.

**El plan de software:** Python + OpenCV + PySide6 + lgpio sobre Bookworm. Abstracción de cámara con implementación de archivo para desarrollar contra un corpus grabado sin hardware. Detección de borde subpíxel por centroide del gradiente (~0,1 px, D-017). Validación contra OpenDrop.

**El riesgo principal:** la escala del microscopio no está medida (P-01), y es un factor 3. Si entrega 1920 px sobre el campo de 10 mm —los 5,21 µm/px que anuncia— el instrumento está completo con él y una gota de agua sobre vidrio mide 72 px. Si su 1080p es interpolado desde 640 px, la misma gota mide 19 y hace falta óptica mejor, que está agotada en el proveedor. Por eso se desarrolla sobre PTFE, donde la gota mide holgado en los dos casos, y por eso medir la escala es lo primero (D-018).
