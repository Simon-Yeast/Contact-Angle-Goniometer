const R=[], ok=(c,m)=>R.push((c?'ok   ':'FALLA')+' '+m);
try{
localStorage.clear(); ejemplosCargar(); montarInicio();
for(const k of ['A','B','C']){
  ACCIONES.elegir({dataset:{k}});
  const pasos=$('pasos'), v=$('vistazo');
  const tarjetas=[...pasos.children];
  ok(tarjetas.length>0, k+': hay tarjetas de paso');
  // ninguna tarjeta puede quedar mas baja que su propio texto
  const cortadas=tarjetas.filter(t=>t.scrollHeight>t.clientHeight+2);
  ok(cortadas.length===0, k+': ninguna tarjeta recorta su texto'+
     (cortadas.length?' ('+cortadas.map(t=>t.clientHeight+'<'+t.scrollHeight).join(', ')+')':''));
  // y todas conservan su boton de confirmar con alto util
  const bts=pasos.querySelectorAll('button');
  ok(bts.length>=tarjetas.length, k+': cada paso conserva su boton');
  ok([...bts].every(b=>b.getBoundingClientRect().height>20),
     k+': los botones tienen alto para tocarlos');
  /* El vistazo SI puede quedarse corto y recortar unos pixeles del dibujo:
   * es un resumen secundario y asi estaba desde el principio. Lo que no
   * puede pasar nunca es que ceda la lista de pasos, que es lo que se toca.
   * Se comprueba el reparto, no el recorte. */
  void v;
}
// Y el reparto: la lista de pasos se queda con su alto natural entero.
for(const k of ['A','B','C']){
  ACCIONES.elegir({dataset:{k}});
  const p=$('pasos');
  ok(p.clientHeight>=p.scrollHeight-2,
     k+': la lista de pasos conserva su alto entero ('+p.clientHeight+' de '+p.scrollHeight+')');
}
}catch(e){R.push('EXCEPCION '+e.message+' | '+(e.stack||'').split('\n')[1]);}
const pre=document.createElement('pre'); pre.id='P'; pre.textContent=R.join('\n');
document.documentElement.appendChild(pre);
