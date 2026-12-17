const R=[], ok=(c,m)=>R.push((c?'ok   ':'FALLA')+' '+m);
try{
localStorage.clear(); ejemplosCargar();
archivosAbrir();
const todos=()=>$('axLista').querySelectorAll('.item').length;

// --- el globo de filtros
ok(!$('axPanelFiltro').classList.contains('on'),'el globo empieza cerrado');
ACCIONES.axFiltro();
ok($('axPanelFiltro').classList.contains('on'),'el boton lo abre');
ACCIONES.axFiltro();
ok(!$('axPanelFiltro').classList.contains('on'),'y el MISMO boton lo cierra');
ACCIONES.axFiltro();
ok(getComputedStyle($('axPanelFiltro')).position==='absolute',
   'flota: no le roba alto a la lista');
const cuerpo=$('axPanelFiltro').querySelector('.pop-cuerpo');
ok(/auto|scroll/.test(getComputedStyle(cuerpo).overflowY),'y se desplaza por dentro');

// --- filtro por liquido, en rejilla
ACCIONES.axIr({dataset:{v:'*',c:''}});
const n0=todos();
ACCIONES.axFEtq({dataset:{e:'liq',v:'Glicerol'}});
ok(todos()===2,'filtrar por glicerol deja 2: '+todos());
ok($('axFiltroN').textContent==='1','la insignia cuenta 1');
ACCIONES.axFEtq({dataset:{e:'liq',v:'Formamida'}});
ok(todos()===3,'dos liquidos suman, no restan: '+todos());
ok($('axFiltroN').textContent==='2','la insignia cuenta 2');

// --- cruzar ejes
ACCIONES.axFEtq({dataset:{e:'sup',v:'PTFE'}});
ok(todos()===2,'cruzar con superficie PTFE deja 2: '+todos());
ok($('axPanelFiltro').querySelector('.loseta.on')!=null,'lo elegido queda marcado');

// --- por ensayo
ACCIONES.axLimpiar();
ACCIONES.axFEns({dataset:{v:'C'}});
ok(todos()===2,'solo ensayos C: '+todos());
ACCIONES.axFEns({dataset:{v:'C'}});
ok(todos()===n0,'quitarlo lo devuelve todo');

// --- por fecha
const dias=axDiasDe(fsLeer());
ok(dias.length>0 && dias[0][0]>dias[dias.length-1][0],'los dias salen del mas nuevo al mas viejo');
axF.desde=dias[dias.length-1][0]; archivosPintar();
ok(todos()===n0,'desde el dia mas antiguo cabe todo');
axF.desde=dias[0][0]; archivosPintar();
ok(todos()<n0 && todos()>0,'desde el mas reciente recorta: '+todos());
// intervalo al reves: se corrige solo
axF.desde=''; axF.hasta=''; archivosPintar();
ACCIONES.axFFecha({dataset:{k:'desde'}});
ok($('selCapa').classList.contains('on'),'elegir fecha abre el selector');
ok(getComputedStyle($('selCapa')).zIndex==='7','por encima del explorador');
ACCIONES.selCerrar();
ACCIONES.axLimpiar();
ok($('axFiltroN').textContent==='','limpiar deja la insignia vacia');

// --- comparar abre en Todos
ACCIONES.axIr({dataset:{v:'interno',c:'Agua · PTFE'}});
ACCIONES.axCerrar();
materialesAbrir(); ACCIONES.mtIr({dataset:{e:'liquido',n:'Diyodometano'}});
ACCIONES.mtComparar();
ok(axVol==='*','comparar abre en Todos, no en la carpeta donde se quedo');
ok($('axLista').querySelector('.item.casa')!=null,'y el ensayo del material se ve marcado');
ACCIONES.axCerrar();

// --- teclado por encima
archivosAbrir(); ACCIONES.axBuscar();
ok($('tecCapa').classList.contains('on'),'el buscador abre el teclado');
ok(+getComputedStyle($('tecCapa')).zIndex > +getComputedStyle($('axCapa')).zIndex,
   'y el teclado queda POR ENCIMA del explorador');
ACCIONES.tecCerrar ? ACCIONES.tecCerrar() : $('tecCapa').classList.remove('on');

// --- caracterizacion A/B/C
ACCIONES.axIr({dataset:{v:'interno',c:'Agua · PTFE'}});
ACCIONES.axSel({dataset:{i:'0'}});
const cel=$('axDetalle').querySelectorAll('.ens-cel');
ok(cel.length===3,'la ficha enseña las tres casillas A/B/C');
ok([...cel].every(c=>c.classList.contains('hay')),
   'agua sobre PTFE esta completa: '+[...cel].map(c=>c.textContent.slice(0,1)).join(''));
ok($('axDetalle').querySelector('.ens-cel.este')!=null,'y marca cual es el abierto');
const g=campanaMiembros(fsLeer(), {etiquetas:{liquido:'Formamida',superficie:'PTFE'},ensayo:'A'});
ok((g.A||[]).length===1 && !(g.B||[]).length,'la formamida solo tiene A');
ok(campanaDe({etiquetas:{liquido:'Agua destilada',superficie:'PTFE'},ensayo:'C'})==='Agua destilada|',
   'el ensayo C agrupa por liquido: la tension no depende de la superficie');
}catch(e){R.push('EXCEPCION '+e.message+' | '+(e.stack||'').split('\n')[1]);}
const pre=document.createElement('pre'); pre.id='P'; pre.textContent=R.join('\n');
document.documentElement.appendChild(pre);
