const R=[], ok=(c,m)=>R.push((c?'ok   ':'FALLA')+' '+m);
function reg(n,liq,sup,ens,val){return {nombre:n,ensayo:ens,fecha:'2026-12-15 10:00',cuadros:136,
  camara:'Microscopio USB',umPx:5.21,an:1920,al:1080,
  etiquetas:{liquido:liq,superficie:sup,otras:[]},resumen:[['θ','x']],
  serie:[val,val],valor:{n:val,u:ens==='C'?'mN/m':'°'},csv:'# liquido='+liq+'\ncaptura\n0\n'};}
try{
localStorage.clear();
fsGuardar({vol:{interno:{nombre:'Principal',tipo:'interno',raiz:[
  reg('dentro','Agua destilada','Vidrio limpio','A',21.4),
  reg('fuera','Agua destilada','PTFE','A',96.8),
  reg('gamma','Agua destilada','','C',72.91)],carpetas:{}}}});
montarInicio();
ACCIONES.barMateriales();
ok($('mtCapa').classList.contains('on'),'la pantalla abre desde el menu');
ok($('mtLista').querySelectorAll('.nodo').length===LIQUIDOS.length,'abre con los 9 liquidos: '+$('mtLista').querySelectorAll('.nodo').length);
ok($('mtPest').textContent.includes('Líquidos')&&$('mtPest').textContent.includes('Superficies'),'y las dos pestañas estan');
ok($('mtLista').querySelector('.cuenta').textContent==='3','con el recuento de ensayos propios');
const f=$('mtFicha');
ok(f.textContent.includes('72,8 mN/m'),'la ficha trae la tension de referencia');
ok(f.querySelectorAll('.tabla-ref tr').length===5,'y la tabla de angulos tipicos');
// La comparacion ya no se rellena sola: empieza vacia y se llena a mano.
ok(f.querySelector('.hueco-comp')!=null,'la comparacion espera a que elijas');
// Se meten los tres a mano y se comprueba que cada barra dice lo suyo.
for (let k=0;k<3;k++){
  ACCIONES.mtComparar();
  ACCIONES.axSel({dataset:{i:String(k)}});
}
const comps=$('mtFicha').querySelectorAll('.comp');
ok(comps.length===3,'se apilan los tres que se eligen: '+comps.length);
ok($('mtFicha').querySelector('.barra-ref.dentro')!==null,'21,4 sobre vidrio: dentro');
ok($('mtFicha').querySelector('.barra-ref.fuera')!==null,'96,8 sobre PTFE: fuera (banda 105-115)');
ok($('mtFicha').textContent.includes('72,91'),'y el ensayo C compara gamma');

ACCIONES.mtIr({dataset:{e:'superficie',n:'PTFE'}});
ok($('mtFicha').textContent.includes('(C₂F₄)ₙ'),'cambiar a una superficie muestra su ficha');
ok($('mtFicha').querySelectorAll('.tabla-ref tr').length>=4,'con los liquidos que la base conoce sobre ella');
ok($('mtFicha').querySelectorAll('.comp').length===0,'y su comparacion empieza limpia');

ACCIONES.mtIr({dataset:{e:'liquido',n:'Formamida'}});
ok($('mtFicha').querySelector('.hueco-comp')!=null,'un material sin tocar enseña el hueco punteado');

// «otro» primero y redondo
app.ensayo=ENSAYOS.A; app.muestras=[]; guardarAbrir();
ACCIONES.gdEje({dataset:{e:'liquido'}});
const prim=$('selLista').querySelector('.item');
ok(prim.classList.contains('otro'),'«Escribir otro» es la primera opcion');
ok(getComputedStyle(prim).borderRadius!=='0px','y sigue siendo redondo: '+getComputedStyle(prim).borderRadius);
}catch(e){R.push('EXCEPCION '+e.message+' | '+(e.stack||'').split('\n')[1]);}
const pre=document.createElement('pre'); pre.id='P'; pre.textContent=R.join('\n');
document.documentElement.appendChild(pre);
