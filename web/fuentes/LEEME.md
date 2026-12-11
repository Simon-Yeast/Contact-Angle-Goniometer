# Las fuentes

Las tres van **incrustadas** en `goniometro.html` y hay que poder empaquetarlas
también para la Raspberry, que no tiene internet. Las tres son de licencia
abierta (SIL Open Font License 1.1).

| archivo | familia | para qué | tamaño |
|---|---|---|---|
| `lexend.woff2` | Lexend, variable 100–900 | todo el texto | 39,7 kB |
| `plexmono-400.woff2`, `plexmono-600.woff2` | IBM Plex Mono | los números medidos | 4,8 kB cada una |
| `plexgriego-400.woff2`, `plexgriego-600.woff2` | IBM Plex Sans (griego) | θ, α, γ, Δ, λ, ρ, σ, π, Ω | 1,4 kB cada una |

## Por qué los números llevan otra familia

**Lexend no tiene cifras tabulares.** Se midió: `font-variant-numeric:tabular-nums`
no le hace absolutamente nada, y el dígito «1» es 5,7 px más angosto que el «0»
a 48 px, un 20 %. En una ficha estática da igual; en esta pantalla los valores
se refrescan unas ocho veces por segundo y un número que pasa de 10,00 a 11,00
cambia de ancho y hace bailar toda la línea. En un instrumento de medición eso
se lee como ruido.

IBM Plex Mono es tabular por construcción. Y que los números tengan su propia
letra comunica algo: eso es una medición, no texto.

## Por qué hay una cara griega aparte

Lexend tampoco trae θ, α ni γ, que son el centro de casi todas las etiquetas de
este equipo. Sin la cara griega caerían a la fuente del sistema —DejaVu en la
Raspberry, Roboto o Noto en una tablet— y se verían distintas en cada aparato,
que es justo lo que se evita incrustando la letra. Se declaran bajo el mismo
nombre de familia con `unicode-range: U+0370-03FF`, así en el CSS es
transparente.

## Cómo se regeneran

Las de IBM Plex están subconjuntadas: la mono pasó de 14,6 kB a 4,8 kB y la
griega de ~20 kB a 1,4 kB.

```sh
npm pack @fontsource/ibm-plex-mono  @fontsource/ibm-plex-sans
pip install fonttools brotli

python3 -m fontTools.subset ibm-plex-mono-latin-400-normal.woff2 \
  --unicodes="U+0020-007E,U+00B0,U+00B5,U+00B1,U+00D7,U+2212,U+2013,U+2014,U+00A0" \
  --layout-features="" --no-hinting --desubroutinize \
  --flavor=woff2 --output-file=plexmono-400.woff2

python3 -m fontTools.subset ibm-plex-sans-greek-400-normal.woff2 \
  --text="θαγΔρσλπΣμΩ" --layout-features="" --no-hinting --desubroutinize \
  --flavor=woff2 --output-file=plexgriego-400.woff2
```

`LICENSE-IBMPlex.txt` es la OFL de IBM Plex. La de Lexend es la misma licencia;
su copia está en el repositorio de Google Fonts.
