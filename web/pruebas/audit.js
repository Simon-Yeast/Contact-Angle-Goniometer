const R=[];
function auditar(etiqueta){
  const malos=[];
  document.querySelectorAll('#pantalla *').forEach(el=>{
    const cs=getComputedStyle(el);
    if(cs.display==='none') return;
    // ignorar lo que vive dentro de una capa cerrada
    const capa=el.closest('.capa,.ayuda-capa,#ayuda');
    if(capa && !capa.classList.contains('on')) return;
    if(!el.getClientRects().length) return;
    // un globo en position:absolute cuenta en el scrollHeight del padre sin
    // empujar nada: no es aplastamiento
    if(el.querySelector('.pop-filtro.on')) return;
    if(el.scrollHeight>el.clientHeight+2 && !/auto|scroll/.test(cs.overflowY) && el.clientHeight>0)
      malos.push((el.id||el.className||el.tagName).toString().slice(0,42)+
        ` ${el.clientHeight}<${el.scrollHeight}`);
    if(el.scrollWidth>el.clientWidth+2 && !/auto|scroll/.test(cs.overflowX) &&
       cs.textOverflow!=='ellipsis' && cs.overflow!=='hidden' && el.clientWidth>0)
      malos.push((el.id||el.className||el.tagName).toString().slice(0,42)+
        ` ANCHO ${el.clientWidth}<${el.scrollWidth}`);
  });
  if(malos.length) { R.push('  '+etiqueta+': '+malos.length);
    [...new Set(malos)].slice(0,6).forEach(m=>R.push('      '+m)); }
  else R.push('  '+etiqueta+': ok');
}
try{
localStorage.clear(); ejemplosCargar();
R.push('— inicio y ensayos —');
montarInicio(); auditar('inicio');
for(const e of ['A','B','C']){
  ACCIONES.elegir({dataset:{k:e}}); auditar('preparación '+e);
}
ACCIONES.elegir({dataset:{k:'A'}}); ACCIONES.prepIniciar();
for(let i=0;i<40;i++) if(app.tic) {} ; auditar('en curso');
if(typeof terminar==='function') terminar(true); auditar('fin de ensayo');
R.push('— guardar —');
app.ensayo=ENSAYOS.A; guardarAbrir(); auditar('guardar');
ACCIONES.gdEje({dataset:{e:'liquido'}}); auditar('selector de liquido');
ACCIONES.selCerrar();
R.push('— explorador —');
archivosAbrir(); auditar('raiz');
ACCIONES.axIr({dataset:{v:'interno',c:'Otros líquidos'}}); auditar('carpeta');
ACCIONES.axSel({dataset:{i:'0'}}); auditar('con ficha abierta');
ACCIONES.axFiltro(); auditar('filtros');
ACCIONES.axFEtq({dataset:{e:'liq',v:'Agua destilada'}}); auditar('filtro puesto');
ACCIONES.axFEns({dataset:{v:'A'}}); auditar('filtro de ensayo');
ACCIONES.axLimpiar(); ACCIONES.axCerrar();
R.push('— materiales —');
materialesAbrir();
for(const n of ['Agua destilada','Isopropanol','n-Hexadecano']){
  ACCIONES.mtIr({dataset:{e:'liquido',n}}); auditar('ficha '+n);
}
ACCIONES.mtPestana({dataset:{e:'superficie'}});
for(const n of ['Vidrio limpio','PTFE','Acrílico (PMMA)']){
  ACCIONES.mtIr({dataset:{e:'superficie',n}}); auditar('ficha '+n);
}
ACCIONES.mtPestana({dataset:{e:'liquido'}});
ACCIONES.mtIr({dataset:{e:'liquido',n:'Agua destilada'}});
ACCIONES.mtComparar(); auditar('comparar');
ACCIONES.axSel({dataset:{i:'0'}}); auditar('comparacion con una ficha');
ACCIONES.axCerrar();
R.push('— ayuda —');
for(const k of ['que_es','que_es_angulo','mide_a','mide_b','mide_c']){
  if(typeof abrirAyuda==='function'){ abrirAyuda([k],0); auditar('ayuda '+k); }
}
}catch(e){R.push('EXCEPCION '+e.message+' | '+(e.stack||'').split('\n')[1]);}
const pre=document.createElement('pre'); pre.id='P'; pre.textContent=R.join('\n');
document.documentElement.appendChild(pre);
