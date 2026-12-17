const R=[];
try{
localStorage.clear(); ejemplosCargar();
// 1. toda accion declarada en el HTML tiene que existir en ACCIONES
const decl=new Set([...document.querySelectorAll('[data-accion]')].map(e=>e.dataset.accion));
// y tambien las que se generan al vuelo
const fuentes=[];
archivosAbrir(); ACCIONES.axFiltro(); fuentes.push(document.getElementById('axCapa').innerHTML);
materialesAbrir(); fuentes.push(document.getElementById('mtCapa').innerHTML);
app.ensayo=ENSAYOS.A; app.muestras=[]; guardarAbrir();
fuentes.push(document.getElementById('gdCapa').innerHTML);
ACCIONES.gdEje({dataset:{e:'liquido'}}); fuentes.push(document.getElementById('selCapa').innerHTML);
ACCIONES.selCerrar();
montarInicio(); fuentes.push(document.getElementById('pantalla').innerHTML);
for(const k of ['A','B','C']){ ACCIONES.elegir({dataset:{k}});
  fuentes.push(document.getElementById('pantalla').innerHTML); }
for(const h of fuentes)
  for(const m of h.matchAll(/data-accion="([^"]+)"/g)) decl.add(m[1]);

const faltan=[...decl].filter(a=>typeof ACCIONES[a]!=='function');
R.push(faltan.length? 'FALLA acciones sin funcion: '+faltan.join(', ')
                    : 'ok    las '+decl.size+' acciones declaradas existen');

// 2. acciones definidas que nadie invoca (botones huerfanos o codigo muerto)
const sobran=Object.keys(ACCIONES).filter(a=>!decl.has(a));
R.push(sobran.length? 'aviso acciones nunca invocadas desde el HTML: '+sobran.join(', ')
                    : 'ok    ninguna accion sobra');

// 3. ningun boton visible sin accion ni tipo submit
const mudos=[...document.querySelectorAll('#pantalla button')]
  .filter(b=>!b.dataset.accion && !b.id && !b.closest('[data-accion]'));
R.push(mudos.length? 'FALLA botones sin accion: '+mudos.length : 'ok    ningun boton mudo');
}catch(e){R.push('EXCEPCION '+e.message+' | '+(e.stack||'').split('\n')[1]);}
const pre=document.createElement('pre'); pre.id='P'; pre.textContent=R.join('\n');
document.documentElement.appendChild(pre);
