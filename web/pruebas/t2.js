const R=[], ok=(c,m)=>R.push((c?'ok   ':'FALLA')+' '+m);
try{
localStorage.clear();
fsGuardar({vol:{interno:{nombre:'Principal',tipo:'interno',raiz:[
 {nombre:'a',ensayo:'A',fecha:'2026-12-14 10:00',cuadros:1,etiquetas:{liquido:'Glicerol',superficie:'PTFE',otras:[]},resumen:[],csv:''},
 {nombre:'b',ensayo:'A',fecha:'2026-12-14 11:00',cuadros:1,etiquetas:{liquido:'Glicerol',superficie:'PTFE',otras:[]},resumen:[],csv:''}],
 carpetas:{'Grupo 3':[]}}}});
app.ensayo=ENSAYOS.A; app.muestras=[]; app.optica='usb';
guardarAbrir();
ok($('gdRuta').textContent.startsWith('Principal/'),'la ruta sale como ruta: '+$('gdRuta').textContent);
ok($('gdRef').textContent.includes('10–30'),'y la referencia de la base: '+$('gdRef').textContent);

ACCIONES.gdEje({dataset:{e:'liquido'}});
ok($('selCapa').classList.contains('on'),'el selector abre');
const items=[...$('selLista').querySelectorAll('.item b')].map(e=>e.textContent);
ok(items[0]==='Otro','«Otro» encabeza la lista');
ok(items[1]==='Glicerol','y despues lo mas usado: '+items.slice(1,4).join(', '));
ok($('selLista').querySelector('.cuenta').textContent==='2 ensayos','con su recuento');
ok(items.length>=9,'estan los 9 liquidos de la base: '+items.length);
ok($('selLista').textContent.includes('C₃H₈O₃'),'con su formula');
ok($('selLista').querySelector('.item.otro')!==null,'y la opcion de escribir otro');

selBusca='etilen'; selectorPintar(null);
ok($('selLista').querySelectorAll('.item b').length===2,'la busqueda filtra (incluye «otro»)');
selBusca=''; selectorPintar(null);

ACCIONES.selElegir({dataset:{v:'Diyodometano'}});
ok(gdEtiq.liquido==='Diyodometano','elegir aplica');
ok($('gdRef').textContent.includes(referencia('Diyodometano',gdEtiq.superficie).join('–')),
   'y la referencia cambia con el liquido: '+$('gdRef').textContent);

ACCIONES.gdEje({dataset:{e:'liquido'}}); ACCIONES.selOtro();
tecValor='Aceite de oliva'; ACCIONES.tecAceptar();
ok(gdEtiq.liquido==='Aceite de oliva','se puede escribir uno que no esta');

// Elegir destino abre el explorador entero, no una lista de rutas sueltas
ACCIONES.gdCarpetaElegir();
ok($('axCapa').classList.contains('modo-elegir'),'elegir destino abre el explorador');
ACCIONES.axIr({dataset:{v:'interno',c:'Grupo 3'}});
ACCIONES.axAceptarDestino();
ok($('gdRuta').textContent.startsWith('Principal/Grupo 3/'),'elegir carpeta cambia la ruta');
ACCIONES.gdConfirmar();
ok(fsLeer().vol.interno.carpetas['Grupo 3'].length===1,'y guarda ahi');

// USB: burbuja, no cambio de pantalla
ver('vInicio');
ACCIONES.usbConectar();
ok($('burbuja').className.includes('on'),'conectar muestra la burbuja');
ok(!$('axCapa').classList.contains('on'),'y NO abre el explorador');
ok($('vInicio').classList.contains('on'),'seguimos en la misma pantalla');
ACCIONES.usbConectar();
ok(Object.keys(fsLeer().vol).length===2,'una segunda memoria no entra');
}catch(e){R.push('EXCEPCION '+e.message+' | '+(e.stack||'').split('\n')[1]);}
const pre=document.createElement('pre'); pre.id='P'; pre.textContent=R.join('\n');
document.documentElement.appendChild(pre);
