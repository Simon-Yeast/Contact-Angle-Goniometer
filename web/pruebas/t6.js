const R=[], ok=(c,m)=>R.push((c?'ok   ':'FALLA')+' '+m);
try{
// --- estructuras corregidas
const eg=MOLECULAS['Etilenglicol'];
const ys=[eg.at[2][2], eg.at[0][2], eg.at[1][2], eg.at[3][2]];
ok(eg.en.length===3,'el etilenglicol tiene los tres enlaces');
ok((ys[1]-ys[0])>0 && (ys[2]-ys[1])<0 && (ys[3]-ys[2])>0,
   'y zigzaguea de verdad: '+ys.join(' '));
ok(!MOLECULAS['Diyodometano'].at.some(a=>/^CH/.test(a[0])),
   'el diyodometano ya no escribe el carbono');
ok(MOLECULAS['Diyodometano'].at.filter(a=>a[0]==='I').length===2,'y deja sus dos yodos');

// el corchete no abarca el dibujo entero: el anillo le queda por debajo
const ps=molecula('Poliestireno');
const alto=+ps.match(/viewBox="0 0 [\d.]+ ([\d.]+)"/)[1];
const vs=[...ps.matchAll(/<path d="M[\d.]+ ([\d.]+)h-?\d+v([\d.]+)/g)]
  .map(m=>+m[1]+ +m[2]);
ok(vs.length===2,'el poliestireno lleva sus dos corchetes');
ok(Math.max(...vs) < alto-20,'y no llegan al fondo, el anillo queda fuera: '+
   Math.max(...vs).toFixed(0)+' de '+alto);

// --- ejemplos
localStorage.clear(); ejemplosCargar();
const fs=fsLeer(), v=fs.vol.interno;
const total=todasLasListas(v).reduce((a,l)=>a+l.length,0);
ok(total===EJEMPLOS.length,'se cargan los '+EJEMPLOS.length+' ejemplos: '+total);
ok(Object.keys(v.carpetas).length===3,'repartidos en tres carpetas y la raiz');
const nombres=new Set(); todasLasListas(v).forEach(l=>l.forEach(r=>nombres.add(r.nombre)));
ok(nombres.size===total,'sin nombres repetidos');
const liqs=new Set(); todasLasListas(v).forEach(l=>l.forEach(r=>liqs.add(r.etiquetas.liquido)));
ok(liqs.size>=6,'con varios liquidos: '+liqs.size);
ok([...liqs].includes(''),'y alguno sin etiquetar, para ver que pasa');

// --- la ficha empieza al principio al cambiar de material
materialesAbrir();
ACCIONES.mtIr({dataset:{e:'liquido',n:'Agua destilada'}});
$('mtFicha').scrollTop=300;
const antes=$('mtFicha').scrollTop;
ACCIONES.mtIr({dataset:{e:'liquido',n:'Agua destilada'}});
ok($('mtFicha').scrollTop===antes,'tocar el mismo material no mueve nada');
ACCIONES.mtIr({dataset:{e:'liquido',n:'Glicerol'}});
ok($('mtFicha').scrollTop===0,'cambiar de material vuelve al principio');

// --- comparacion vacia por defecto
ACCIONES.mtIr({dataset:{e:'liquido',n:'Agua destilada'}});
ok($('mtFicha').querySelector('.hueco-comp')!=null,'la comparacion empieza vacia');
ok($('mtFicha').querySelectorAll('.comp').length===0,'sin ensayos puestos solos');
ok($('mtFicha').textContent.includes('Elegir un ensayo'),'y el boton invita a empezar');

ACCIONES.mtComparar();
const i=[...$('axLista').querySelectorAll('.item')].findIndex(e=>e.classList.contains('casa'));
ACCIONES.axSel({dataset:{i:String(i)}});
ok($('mtFicha').querySelectorAll('.comp').length===1,'añadir uno lo pone');
ok($('mtFicha').querySelector('.hueco-comp')==null,'y el hueco desaparece');
ok($('mtFicha').textContent.includes('Añadir otro'),'el boton cambia de texto');

// se queda al ir y volver
ACCIONES.mtIr({dataset:{e:'liquido',n:'Glicerol'}});
ok($('mtFicha').querySelector('.hueco-comp')!=null,'cada material tiene la suya');
ACCIONES.mtIr({dataset:{e:'liquido',n:'Agua destilada'}});
ok($('mtFicha').querySelectorAll('.comp').length===1,'y la del agua sigue ahi al volver');

const q=$('mtFicha').querySelector('.comp .quitar');
ok(q!=null,'cada ficha trae su propia equis');
ACCIONES.mtQuitarExtra({dataset:{k:q.dataset.k}});
ok($('mtFicha').querySelectorAll('.comp').length===0,'quitar deja solo la que se quita');
ok($('mtFicha').querySelector('.hueco-comp')!=null,'y vuelve el hueco');
}catch(e){R.push('EXCEPCION '+e.message+' | '+(e.stack||'').split('\n')[1]);}
const pre=document.createElement('pre'); pre.id='P'; pre.textContent=R.join('\n');
document.documentElement.appendChild(pre);
