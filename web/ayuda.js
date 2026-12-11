/* Las ilustraciones de la ayuda, dibujadas en SVG por código.
 *
 * El modelo es el de las impresoras: un signo de interrogación en un círculo
 * que no estorba, y detrás un paso a paso con dibujo. Quien ya sabe no lo
 * abre nunca; quien no sabe no tiene que ir a buscar un manual.
 *
 * Son esquemas, no bonitos: lo que tiene que quedar claro es qué toca el
 * operador, en qué orden y cuál es el error que se está evitando. Cada dibujo
 * usa los mismos colores que el resto de la interfaz, y el naranja de
 * ATENCION marca siempre lo que hay que mirar.
 */

const SVG_W = 420, SVG_H = 250;

function svg(cuerpo) {
  return '<svg viewBox="0 0 ' + SVG_W + ' ' + SVG_H + '" width="100%" height="100%" ' +
         'xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + cuerpo + '</svg>';
}

/* ---- piezas sueltas ------------------------------------------------------ */
function vidrio(cx, cy, semi, grueso) {
  grueso = grueso || 7;
  return '<rect x="' + (cx - semi) + '" y="' + cy + '" width="' + (2 * semi) +
         '" height="' + grueso + '" fill="#4a5260" stroke="#6c7686" stroke-width="1"/>';
}

function gota(cx, cy, semibase, alto, color) {
  /* casquete esférico: el arco que pasa por los dos puntos de contacto */
  const r = (semibase * semibase + alto * alto) / (2 * alto);
  const d = 'M ' + (cx - semibase) + ' ' + cy +
            ' A ' + r + ' ' + r + ' 0 0 1 ' + (cx + semibase) + ' ' + cy + ' Z';
  return '<path d="' + d + '" fill="' + (color || '#7cc5ff') + '" fill-opacity="0.30" stroke="' +
         (color || '#7cc5ff') + '" stroke-width="2"/>';
}

function gotaColgante(cx, cyTop, ancho, alto, color) {
  const c = color || '#7cc5ff';
  const d = 'M ' + (cx - ancho * 0.22) + ' ' + cyTop +
            ' C ' + (cx - ancho * 0.62) + ' ' + (cyTop + alto * 0.30) +
            ' ' + (cx - ancho * 0.52) + ' ' + (cyTop + alto * 0.92) +
            ' ' + cx + ' ' + (cyTop + alto) +
            ' C ' + (cx + ancho * 0.52) + ' ' + (cyTop + alto * 0.92) +
            ' ' + (cx + ancho * 0.62) + ' ' + (cyTop + alto * 0.30) +
            ' ' + (cx + ancho * 0.22) + ' ' + cyTop + ' Z';
  return '<path d="' + d + '" fill="' + c + '" fill-opacity="0.30" stroke="' + c + '" stroke-width="2"/>';
}

function aguja(cx, yTop, yBot, semi) {
  semi = semi || 5;
  return '<rect x="' + (cx - semi) + '" y="' + yTop + '" width="' + (2 * semi) +
         '" height="' + (yBot - yTop) + '" fill="#8d97a6" stroke="#aab3c0" stroke-width="1"/>';
}

function flecha(x0, y0, x1, y1, color) {
  const c = color || '#e3b341';
  const a = Math.atan2(y1 - y0, x1 - x0), L = 9;
  const p1 = [x1 - L * Math.cos(a - 0.4), y1 - L * Math.sin(a - 0.4)];
  const p2 = [x1 - L * Math.cos(a + 0.4), y1 - L * Math.sin(a + 0.4)];
  return '<line x1="' + x0 + '" y1="' + y0 + '" x2="' + x1 + '" y2="' + y1 +
         '" stroke="' + c + '" stroke-width="2.4"/>' +
         '<path d="M ' + x1 + ' ' + y1 + ' L ' + p1[0] + ' ' + p1[1] + ' L ' + p2[0] + ' ' + p2[1] +
         ' Z" fill="' + c + '"/>';
}

function texto(x, y, t, color, tam, ancla) {
  return '<text x="' + x + '" y="' + y + '" fill="' + (color || '#a8b0bd') +
         '" font-size="' + (tam || 13) + '" font-family="system-ui,sans-serif" text-anchor="' +
         (ancla || 'middle') + '">' + t + '</text>';
}

function cota(x0, x1, y, t) {
  return '<line x1="' + x0 + '" y1="' + y + '" x2="' + x1 + '" y2="' + y +
         '" stroke="#e3b341" stroke-width="1.6"/>' +
         '<line x1="' + x0 + '" y1="' + (y - 5) + '" x2="' + x0 + '" y2="' + (y + 5) +
         '" stroke="#e3b341" stroke-width="1.6"/>' +
         '<line x1="' + x1 + '" y1="' + (y - 5) + '" x2="' + x1 + '" y2="' + (y + 5) +
         '" stroke="#e3b341" stroke-width="1.6"/>' +
         texto(0.5 * (x0 + x1), y - 9, t, '#e3b341', 13);
}

function mano(x, y) {
  /* un dedo, para marcar lo que toca el operador y no el equipo */
  return '<g transform="translate(' + x + ',' + y + ')">' +
    '<path d="M 0 0 L 0 -22 A 5 5 0 0 1 10 -22 L 10 -6 L 16 -6 A 6 6 0 0 1 22 0 L 22 12 ' +
    'A 10 10 0 0 1 12 22 L 6 22 A 8 8 0 0 1 -2 14 Z" fill="#eceef2" fill-opacity="0.92"/>' +
    '</g>';
}

/* ---- las ilustraciones --------------------------------------------------- */
const ILUSTRACIONES = {

  porta: () => svg(
    '<rect x="70" y="150" width="280" height="14" fill="#2e333d" stroke="#5a6372" stroke-width="1.5"/>' +
    '<rect x="78" y="136" width="120" height="14" fill="#4a5260" stroke="#6c7686" stroke-width="1.5"/>' +
    flecha(250, 110, 205, 140) +
    texto(210, 190, 'la ranura mecanizada define la posición', '#a8b0bd', 13) +
    texto(210, 208, 'el portaobjetos entra hasta el tope', '#79828f', 12) +
    texto(295, 100, 'hasta el fondo', '#e3b341', 13) +
    mano(258, 78)
  ),

  control: () => svg(
    vidrio(120, 150, 80) +
    gota(120, 150, 44, 22) +
    texto(120, 196, 'agua destilada', '#a8b0bd', 13) +
    texto(300, 86, 'banda conocida', '#a8b0bd', 13) +
    '<rect x="238" y="96" width="124" height="34" fill="#9aa3b0" fill-opacity="0.18" stroke="#9aa3b0" stroke-width="1.5" rx="3"/>' +
    texto(300, 118, '20° a 35°', '#eceef2', 15) +
    texto(300, 152, 'si θ se sale,', '#f0776c', 13) +
    texto(300, 170, 'la placa está sucia', '#f0776c', 13) +
    texto(300, 196, 'no sigue', '#79828f', 12)
  ),

  aguja_abajo: () => svg(
    vidrio(210, 165, 110) +
    aguja(210, 30, 150, 6) +
    gota(210, 165, 34, 16) +
    flecha(285, 70, 285, 140) +
    cota(196, 224, 196, '0,3 mm') +
    '<line x1="150" y1="150" x2="270" y2="150" stroke="#e3b341" stroke-width="1" stroke-dasharray="4 3"/>' +
    texto(340, 110, 'bajar', '#e3b341', 14) +
    texto(210, 230, 'contra el tope duro, sin forzar', '#79828f', 12)
  ),

  gota_inicial: () => svg(
    vidrio(210, 160, 110) +
    aguja(210, 30, 146, 6) +
    gota(210, 160, 30, 14) +
    texto(210, 205, '3 µL', '#eceef2', 18) +
    texto(210, 226, 'por debajo de eso la aguja', '#79828f', 12) +
    texto(210, 242, 'deforma la gota y θ no vale', '#79828f', 12)
  ),

  avance: () => svg(
    vidrio(210, 160, 130) +
    gota(210, 160, 40, 20, '#79828f') +
    gota(210, 160, 70, 35) +
    flecha(150, 172, 128, 172) + flecha(270, 172, 292, 172) +
    '<path d="M 140 160 A 40 40 0 0 1 162 142" fill="none" stroke="#f0776c" stroke-width="2.2"/>' +
    texto(176, 136, 'θ constante', '#f0776c', 13, 'start') +
    texto(210, 215, 'la base crece, el ángulo se queda', '#a8b0bd', 13) +
    texto(210, 234, 'ése es θ de avance', '#eceef2', 13)
  ),

  anclaje: () => svg(
    vidrio(210, 160, 130) +
    gota(210, 160, 70, 35, '#79828f') +
    gota(210, 160, 70, 18) +
    '<line x1="140" y1="160" x2="140" y2="120" stroke="#e3b341" stroke-width="2" stroke-dasharray="4 3"/>' +
    '<line x1="280" y1="160" x2="280" y2="120" stroke="#e3b341" stroke-width="2" stroke-dasharray="4 3"/>' +
    flecha(210, 108, 210, 136) +
    texto(210, 100, 'se retira líquido', '#e3b341', 13) +
    texto(210, 196, 'la base NO se mueve: queda anclada', '#eceef2', 13) +
    texto(210, 216, 'y θ baja sola', '#a8b0bd', 13) +
    texto(210, 240, 'esto es lo que no se ve en una foto suelta', '#79828f', 12)
  ),

  retroceso: () => svg(
    vidrio(210, 160, 130) +
    gota(210, 160, 70, 18, '#79828f') +
    gota(210, 160, 52, 13) +
    flecha(140, 148, 158, 148) + flecha(280, 148, 262, 148) +
    '<path d="M 158 160 A 26 26 0 0 1 172 150" fill="none" stroke="#f0776c" stroke-width="2.2"/>' +
    texto(210, 196, 'cuando θ llega a θ de retroceso,', '#eceef2', 13) +
    texto(210, 215, 'la base cede y se encoge', '#a8b0bd', 13) +
    texto(210, 240, 'θ avance − θ retroceso = histéresis', '#7cc5ff', 13)
  ),

  volumen_fijo: () => svg(
    vidrio(210, 170, 110) +
    gota(210, 170, 58, 29) +
    texto(210, 110, '10,0 µL', '#eceef2', 22) +
    texto(210, 215, 'el ángulo de deslizamiento depende', '#a8b0bd', 13) +
    texto(210, 234, 'del volumen: es parte del resultado,', '#a8b0bd', 13) +
    texto(210, 252 - 10, 'no un detalle de montaje', '#a8b0bd', 13)
  ),

  aguja_arriba: () => svg(
    vidrio(210, 185, 110) +
    gota(210, 185, 52, 26) +
    aguja(210, 20, 92, 6) +
    flecha(285, 110, 285, 46) +
    '<circle cx="210" cy="92" r="9" fill="none" stroke="#1a7f37" stroke-width="2.4"/>' +
    '<path d="M 205 92 l 4 5 l 7 -10" fill="none" stroke="#3fb950" stroke-width="2.4"/>' +
    texto(320, 84, 'final de carrera', '#a8b0bd', 13) +
    texto(320, 102, 'confirma', '#3fb950', 13) +
    texto(210, 235, 'si la aguja queda dentro del campo,', '#f0776c', 13) +
    texto(210, 253 - 10, 'el contorno que se mide no es la gota', '#f0776c', 13)
  ),

  inclinar: () => svg(
    '<g transform="rotate(-14 210 160)">' + vidrio(210, 160, 110) + gota(210, 160, 52, 26) + '</g>' +
    '<line x1="100" y1="160" x2="320" y2="160" stroke="#454c59" stroke-width="1.5" stroke-dasharray="5 4"/>' +
    '<path d="M 300 160 A 90 90 0 0 0 297 138" fill="none" stroke="#e3b341" stroke-width="2.4"/>' +
    texto(330, 152, 'α', '#e3b341', 18) +
    texto(210, 212, '7 micropasos por incremento = 0,2625°', '#eceef2', 13) +
    texto(210, 232, 'esperar a que la IMU diga que está quieto,', '#a8b0bd', 13) +
    texto(210, 250 - 8, 'capturar, y sólo entonces el siguiente', '#a8b0bd', 13)
  ),

  desliza: () => svg(
    '<g transform="rotate(-20 210 160)">' + vidrio(210, 160, 110) +
      gota(210, 160, 50, 25, '#79828f') + gota(238, 160, 50, 25) +
      flecha(210, 130, 246, 143) + '</g>' +
    texto(210, 212, 'el centroide de la base se movió', '#eceef2', 13) +
    texto(210, 231, 'más que el umbral: ése es el α que se busca', '#a8b0bd', 13) +
    texto(210, 250 - 8, 'el equipo para ahí, no sigue inclinando', '#79828f', 12)
  ),

  home: () => svg(
    '<g transform="rotate(-8 210 150)">' + vidrio(210, 150, 100) + '</g>' +
    '<line x1="110" y1="150" x2="310" y2="150" stroke="#454c59" stroke-width="1.5" stroke-dasharray="5 4"/>' +
    flecha(300, 128, 300, 146) +
    texto(210, 196, 'volver a cero con rampa', '#eceef2', 13) +
    texto(210, 215, 'el movimiento largo sí se acelera y frena:', '#a8b0bd', 13) +
    texto(210, 233, 'a paso fijo el motor pierde el paso', '#a8b0bd', 13)
  ),

  sin_porta: () => svg(
    aguja(210, 24, 96, 7) +
    gotaColgante(210, 96, 76, 78) +
    '<g opacity="0.30">' + vidrio(210, 215, 110) + '</g>' +
    flecha(300, 215, 360, 215) +
    texto(210, 245, 'la gota tiene que colgar libre', '#eceef2', 13) +
    texto(366, 206, 'fuera', '#e3b341', 13, 'start')
  ),

  colgar: () => svg(
    aguja(120, 24, 80, 7) + gotaColgante(120, 80, 52, 54) +
    aguja(300, 24, 80, 7) + gotaColgante(300, 80, 80, 86) +
    flecha(190, 110, 230, 110) +
    texto(120, 170, '4 µL', '#79828f', 13) +
    texto(300, 188, '12 µL', '#eceef2', 14) +
    texto(210, 222, 'crecer despacio hasta cerca del desprendimiento:', '#a8b0bd', 12) +
    texto(210, 240, 'el método necesita que sea al menos tan alta como ancha', '#a8b0bd', 12)
  ),

  de_ds: () => svg(
    aguja(210, 14, 62, 7) +
    gotaColgante(210, 62, 92, 104) +
    '<line x1="150" y1="104" x2="270" y2="104" stroke="#e3b341" stroke-width="1.4" stroke-dasharray="4 3"/>' +
    cota(164, 256, 100, 'de') +
    '<line x1="176" y1="62" x2="244" y2="62" stroke="#7cc5ff" stroke-width="1.4" stroke-dasharray="4 3"/>' +
    cota(182, 238, 58, 'ds') +
    '<line x1="276" y1="166" x2="276" y2="62" stroke="#79828f" stroke-width="1.2"/>' +
    texto(300, 118, 'de', '#79828f', 13, 'start') +
    texto(210, 196, 'de: el diámetro más ancho', '#a8b0bd', 13) +
    texto(210, 215, 'ds: el diámetro a una distancia de del ápice', '#a8b0bd', 13) +
    texto(210, 238, 'S = ds / de  determina la forma', '#7cc5ff', 14)
  ),

  ajuste_yl: () => svg(
    gotaColgante(140, 60, 80, 92) +
    texto(140, 182, 'forma medida', '#7cc5ff', 13) +
    flecha(206, 100, 250, 100) +
    texto(330, 72, 'S → número de Bond', '#a8b0bd', 13) +
    texto(330, 98, 'Bo = Δρ g de² / γ', '#eceef2', 15) +
    texto(330, 128, 'de ahí sale γ', '#a8b0bd', 13) +
    texto(330, 160, 'sin tabla de nadie:', '#79828f', 12) +
    texto(330, 176, 'se integra Young–Laplace', '#79828f', 12) +
    texto(330, 192, 'y se busca el γ que da', '#79828f', 12) +
    texto(330, 208, 'esa misma forma', '#79828f', 12)
  ),

  verificar: () => svg(
    '<rect x="60" y="70" width="300" height="56" fill="#9aa3b0" fill-opacity="0.14" stroke="#9aa3b0" stroke-width="1.5" rx="4"/>' +
    texto(210, 94, 'agua a 20 °C', '#a8b0bd', 13) +
    texto(210, 118, '72,8 mN/m', '#eceef2', 20) +
    texto(210, 160, 'si no sale esto, el problema no está', '#e3b341', 13) +
    texto(210, 179, 'en el cálculo: está antes', '#e3b341', 13) +
    texto(210, 208, 'escala de la cámara · enfoque · limpieza', '#79828f', 12) +
    texto(210, 226, 'de la aguja · temperatura del líquido', '#79828f', 12)
  ),

  /* ayuda general, desde la pantalla de inicio */
  general: () => svg(
    '<rect x="40" y="36" width="150" height="64" fill="#2e333d" stroke="#5a6372" stroke-width="1.6" rx="7"/>' +
    texto(115, 74, 'botón', '#eceef2', 16) +
    texto(115, 120, 'con relleno: se toca', '#a8b0bd', 12) +
    texto(300, 60, 'ÁNGULO', '#79828f', 11) +
    texto(300, 84, '38,02°', '#eceef2', 20) +
    texto(300, 120, 'sin recuadro: sólo informa', '#a8b0bd', 12) +
    '<line x1="40" y1="150" x2="380" y2="150" stroke="#454c59" stroke-width="1"/>' +
    texto(210, 180, 'una sola regla, sin excepciones:', '#eceef2', 13) +
    texto(210, 202, 'si tiene contenedor relleno, es accionable', '#a8b0bd', 13) +
    texto(210, 224, 'si no lo tiene, es un dato', '#a8b0bd', 13)
  )
};

function ilustracion(clave) {
  const f = ILUSTRACIONES[clave] || ILUSTRACIONES.general;
  return f();
}
