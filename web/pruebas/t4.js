const R=[], ok=(c,m)=>R.push((c?'ok   ':'FALLA')+' '+m);
function reg(n,liq,sup){return {nombre:n,ensayo:'A',fecha:'2026-12-14 10:05',cuadros:136,
  camara:'Microscopio USB',umPx:5.21,an:1920,al:1080,
  etiquetas:{liquido:liq,superficie:sup,otras:[]},resumen:[['θ','37°']],
  serie:[20,30,37],valor:{n:37.8,u:'°'},csv:'# liquido='+liq+'\ncaptura\n0\n'};}
try{
localStorage.clear();
const m=[]; for(let i=1;i<=8;i++) m.push(reg('A_'+i,'Glicerol','PTFE'));
fsGuardar({vol:{interno:{nombre:'Principal',tipo:'interno',
  raiz:[reg('suelto','Agua destilada','Vidrio limpio')],
  carpetas:{'Grupo 3':m,'Simón':[reg('C_1','Diyodometano','')]}}}});
axVol='interno'; axCar='Grupo 3'; archivosAbrir();

ok($('axArbol').querySelectorAll('.nodo.nieto:not(.mas)').length===5,'el arbol asoma 5 archivos');
ok($('axArbol').textContent.includes('y 3 más'),'y dice cuantos faltan');
ok($('axArbol').querySelector('.nodo.hijo .cuenta').textContent==='8','las carpetas llevan su recuento');
const fila=$('axLista').querySelector('.item');
ok(fila.querySelector('.etq-liq').textContent==='Glicerol','la fila lleva el liquido');
ok(fila.querySelector('.etq-sup').textContent==='PTFE','y la superficie');
ok(!$('axCapa').classList.contains('con-sel'),'sin seleccion la ficha va encogida');
ok($('axDuplicar')===null,'el boton Duplicar ya no existe');

ACCIONES.axAsoma({dataset:{v:'interno',c:'Simón',i:'0'}});
ok(axCar==='Simón' && axSel===0,'tocar un archivo del arbol lleva a su sitio y lo elige');
ok($('axCapa').classList.contains('con-sel'),'y la ficha se abre');

// modo elegir
ACCIONES.axCerrar();
app.ensayo=ENSAYOS.A; app.muestras=[]; guardarAbrir();
ACCIONES.gdCarpetaElegir();
ok($('axCapa').classList.contains('modo-elegir'),'elegir destino abre el explorador en modo elegir');
ok($('axTitulo').textContent==='Elegir dónde guardar','con su titulo');
ok(getComputedStyle($('axBorrar')).display==='none','sin los botones de borrar y mover');
ok(getComputedStyle($('axNueva')).display!=='none','pero con el de carpeta nueva');
ACCIONES.axIr({dataset:{v:'interno',c:'Grupo 3'}});
ok($('axLista').querySelectorAll('.item').length===8,'se ve que hay dentro antes de decidir');
ok($('axDestino').textContent==='Principal/Grupo 3/','y la ruta de destino: '+$('axDestino').textContent);
ACCIONES.axAceptarDestino();
ok(!$('axCapa').classList.contains('on'),'aceptar cierra');
ok($('gdRuta').textContent.startsWith('Principal/Grupo 3/'),'y el guardado recibe la ruta');
ACCIONES.gdConfirmar();
ok(fsLeer().vol.interno.carpetas['Grupo 3'].length===9,'guarda ahi');
}catch(e){R.push('EXCEPCION '+e.message+' | '+(e.stack||'').split('\n')[1]);}
const pre=document.createElement('pre'); pre.id='P'; pre.textContent=R.join('\n');
document.documentElement.appendChild(pre);
