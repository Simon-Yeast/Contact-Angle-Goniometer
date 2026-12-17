const R=[], ok=(c,m)=>R.push((c?'ok   ':'FALLA')+' '+m);
function reg(n,liq){return {nombre:n,ensayo:'A',fecha:'2026-12-14 10:05',cuadros:136,
  camara:'Microscopio USB',umPx:5.21,an:1920,al:1080,
  etiquetas:{liquido:liq,superficie:'Vidrio limpio',otras:[]},
  resumen:[['θ','24,10°']],serie:[10,18,24],valor:{n:24.1,u:'°'},csv:'c\n0\n'};}
try{
localStorage.clear();
fsGuardar({vol:{interno:{nombre:'Principal',tipo:'interno',raiz:[
  reg('A_01','Agua destilada'),reg('A_02','Agua destilada'),reg('A_03','Glicerol'),
  reg('A_04','Acetona')],carpetas:{}}}});

// --- la lista del selector
app.ensayo=ENSAYOS.A; app.muestras=[]; guardarAbrir();
ACCIONES.gdEje({dataset:{e:'liquido'}});
const pri=$('selLista').querySelector('.item');
ok(pri.classList.contains('otro') && pri.querySelector('b').textContent==='Otro',
   '«Otro» encabeza y se llama solo Otro');
ok(pri.querySelector('svg.glifo')!=null,'y lleva el simbolo +');
const f1=$('selLista').querySelectorAll('.item')[1];
ok(f1.querySelector('.cuenta').textContent==='2 ensayos','el recuento dice de que es');
ok(f1.children.length===3 && f1.children[0].tagName==='B',
   'nombre y descripcion van en la misma linea');
const una=[...$('selLista').querySelectorAll('.cuenta')].map(e=>e.textContent);
ok(una.includes('1 ensayo'),'y pone el singular cuando toca');
ACCIONES.selCerrar();

// --- pestañas de la base
materialesAbrir();
ok(mtEje==='liquido','la base abre por liquidos');
ok($('mtPest').querySelector('.pest.sel').textContent==='Líquidos','con su pestaña marcada');
ok(![...$('mtLista').querySelectorAll('.nodo span')].some(e=>e.textContent==='PTFE'),
   'y las superficies no estorban en la lista');
ACCIONES.mtPestana({dataset:{e:'superficie'}});
ok([...$('mtLista').querySelectorAll('.nodo span')].some(e=>e.textContent==='PTFE'),
   'la pestaña de superficies las trae');
ok(mtSel==='Vidrio limpio','y selecciona la primera sola');
ACCIONES.mtPestana({dataset:{e:'liquido'}});

// --- estructuras: ni una coma decimal en un atributo
let malas=[], vacias=[];
for (const k of Object.keys(MOLECULAS)) {
  const s=molecula(k);
  if(!s){vacias.push(k);continue;}
  // coma dentro de un valor de atributo numerico
  if(/(?:x|y|x1|y1|x2|y2|cx|cy|r|d)="[^"]*\d,\d/.test(s)) malas.push(k);
}
ok(malas.length===0,'ninguna estructura usa coma decimal: '+(malas.join(', ')||'ninguna'));
ok(vacias.length===0,'todas las de la tabla se dibujan');
ok(molecula('Vidrio limpio')==='','el vidrio no se inventa una molecula');
ok((molecula('PTFE').match(/<path/g)||[]).length>=2,'los polimeros llevan corchetes');

// --- grados
ACCIONES.mtIr({dataset:{e:'liquido',n:'Isopropanol'}});
ok($('mtFicha').textContent.includes('21,7 mN/m'),'el grado de laboratorio da su gamma');
ACCIONES.mtGradoIr({dataset:{i:'1'}});
ok($('mtFicha').textContent.includes('24,0 mN/m'),'cambiar de grado cambia la gamma');
const anchos=[...$('mtFicha').querySelectorAll('.barra-comp .tramo')]
  .map(e=>parseFloat(e.style.width));
ok(Math.abs(anchos.reduce((a,b)=>a+b,0)-100)<0.01,'los tramos suman 100 %: '+anchos.join('+'));
ok(!GRADOS['Acetona'],'no se pone barra donde el grado no cambia nada');

// --- comparar
ACCIONES.mtIr({dataset:{e:'liquido',n:'Agua destilada'}});
ACCIONES.mtComparar();
ok(axModo==='comparar' && $('axCapa').classList.contains('on'),'comparar abre el explorador');
ok(getComputedStyle($('axCapa')).zIndex==='5','y por encima de la ficha de materiales');
const filas=[...$('axLista').querySelectorAll('.item')];
ok(filas[0].classList.contains('casa') && filas[1].classList.contains('casa'),
   'los del material van primero y marcados');
ok(filas.length===4,'y los demas siguen ahi, no se filtran');
ACCIONES.axSel({dataset:{i:'3'}});   // Acetona: uno que NO lleva el material
ok(!$('axCapa').classList.contains('on'),'elegir cierra de un toque');
ok((mtExtra[mtEje+'|'+mtSel]||[]).length===1,'y queda añadido, bajo su material');
ok($('mtFicha').querySelectorAll('.comp').length===1,'la ficha lo enseña');
const qq=$('mtFicha').querySelector('.comp .quitar');
ACCIONES.mtQuitarExtra({dataset:{k:qq.dataset.k}});
ok((mtExtra[mtEje+'|'+mtSel]||[]).length===0,'y se pueden quitar uno a uno');
}catch(e){R.push('EXCEPCION '+e.message+' | '+(e.stack||'').split('\n')[1]);}
const pre=document.createElement('pre'); pre.id='P'; pre.textContent=R.join('\n');
document.documentElement.appendChild(pre);
