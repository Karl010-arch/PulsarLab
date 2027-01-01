const slider=$('shift')
function tune(v){
 slider.value=v;adjust(+slider.value)
 $('alignment').value=100*Math.max(0,1-Math.abs(+slider.value)/1.5)
 put('status',Math.abs(v)<=.03?'Aligned · pulses stack together':v>0?'Period too long · move left':'Period too short · move right')
 put('found','')
}
slider.oninput=()=>tune(+slider.value)
const controls=document.querySelectorAll('header button')
controls[0].onclick=()=>tune(.5)
controls[1].onclick=()=>tune(0)
$('challenge').onclick=()=>tune((Math.random()>.5?1:-1)*(.45+Math.random()))
$('minus').onclick=()=>tune(+slider.value-.01)
$('plus').onclick=()=>tune(+slider.value+.01)
let scan=$('scan').onclick
$('scan').onclick=()=>{scan();const msg=$('found').textContent;tune(+slider.value);put('found',msg)}
tune(0)
let dragging=false
$('plot').onpointerdown=e=>{dragging=true;e.target.setPointerCapture(e.pointerId);e.target.onpointermove(e)}
$('plot').onpointermove=e=>{if(dragging)tune(3*(e.offsetX/e.target.clientWidth-.5))}
$('plot').onlostpointercapture=()=>dragging=false
let chosen,trees,examples
function preview(){
 if(!trees)return
 const values=[...$('fields').querySelectorAll('input')]
 if(values.some(i=>!i.value||!i.validity.valid)){put('ver','Enter valid numbers in all eight fields.');$('meter').value=0;return}
 let s=score(values.map(i=>+i.value),trees)
 $('meter').value=s
 put('ver',s.toFixed(4)+' · '+(s>=cut?'Review this candidate':'Below cutoff'))
}
function preset(i){
 chosen=i
 const row=examples[i].split(',')
 $('fields').innerHTML=examples[0].split(',').map((name,j)=>'<label>'+name.replace('_',' ')+'<input type="number" step="any" '+(j%4===1?'min="0"':'')+' value="'+row[j]+'"></label>').join('')
 preview()
}
data.then(([t,s])=>{trees=t;examples=s.trim().split(/\r?\n/);preset(1)}).catch(()=>put('ver','Model unavailable. Reload the page.'))
$('fields').oninput=preview
$('strong').onclick=()=>preset(1)
$('weak').onclick=()=>preset(7)
$('reset').onclick=()=>preset(chosen)
function updateCut(c){
 cut=c;put('cutval',c.toFixed(4));preview();rank(libraryCsv||$('csv').files[0])
}
$('cut').oninput=e=>updateCut(+e.target.value)
$('default').onclick=()=>{$('cut').value=d.models['Random forest'].threshold;updateCut(d.models['Random forest'].threshold)}
let seed=42
function simulate(){
 let a=+$('amp').value,n=+$('noise').value,p=+$('spacing').value
 let state=seed,rand=()=>((state=(1664525*state+1013904223)>>>0)/4294967296)
 const samples=Array.from({length:2048},(_,i)=>a*Math.exp(-.5*((i%p-p/2)/(p*.025))**2)+n*(rand()+rand()+rand()-1.5)*2)
 let folded=Array.from({length:p},(_,j)=>{let total=0,k=0;for(let i=j;i<samples.length;i+=p){total+=samples[i];k++}return total/k})
 let c=$('wave').getContext('2d');c.clearRect(0,0,1000,330)
 for(let [series,y,color] of [[samples,104,'#91acf9'],[folded,270,'#80efcb']]){
 c.strokeStyle=color;c.lineWidth=series===samples?1.4:3;c.beginPath();series.forEach((v,i)=>c.lineTo(i*999/(series.length-1),y-Math.max(-50,Math.min(88,v*17))));c.stroke()
 }
 put('settings',p+' ms period · '+a.toFixed(1)+' amplitude · '+n.toFixed(1)+' noise')
 put('summary','The lower plot averages '+Math.floor(2048/p)+' full rotations and the remaining samples. '+(a===0?'Only noise remains. Any peaks are accidental.':'Look for the pulse near the middle of the lower plot.'))
}
$('simulator').oninput=simulate
$('again').onclick=()=>{seed++;simulate()}
$('quiet').onclick=()=>{$('amp').value=0;simulate()}
$('restore').onclick=()=>{seed=42;$('amp').value=2;$('noise').value=1;$('spacing').value=160;simulate()}
simulate()
