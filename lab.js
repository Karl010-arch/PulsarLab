(()=>{
const g=id=>$(id).getContext('2d'),tau=2*Math.PI,cos=Math.cos,sin=Math.sin,pi=Math.PI
let current=0,paused=matchMedia('(prefers-reduced-motion: reduce)').matches,source=null,name='',catalog=[],selected,run,seed=57,history=[],angle=.4,tilt=.75,pts=[],frame=0
try{history=JSON.parse(localStorage.pulsarRuns||'[]')}catch{}
function toggle(h){$('side').hidden=h;document.body.classList.toggle('fold',h)}
let firstRoute=true;
const pageNames=['Observatory','Pulse explorer','AI classifier','Experiments','Pulsar atlas','Saved runs','Data centre','Research lab','Learning centre','Discovery mode','Telescope images','Individual pulsar simulation','Compare pulsars','Research notebook','AI Research Assistant','Space Science Lab','Model Training Lab','Deep Learning Lab'];
function go(i){
 if(!firstRoute&&i!==current)window.pulsarFlight?.jump(pageNames[i]);firstRoute=false;
 onboarding(i);current=i;$('individual').hidden=i!==11;document.body.classList.toggle('atlas-open',i===4||i===11);put('pageTitle',i===10?'Explore the universe':pageNames[i]);$('gallery').hidden=i!==10;renderModules(i);show([8,0,1,2,8,8][i]??8);['lab','atlas','log'].forEach((id,k)=>$(id).hidden=i!==[0,4,5][k])
 Array.from($('links').children).forEach((e,j)=>{let active=j===(i===10?0:i===11?5:i>=12?i-1:i+1);e.classList.toggle('on',active);if(active)e.setAttribute('aria-current','page');else e.removeAttribute('aria-current')})
 if(i===4)map();else{if(orbiting)stopOrbit();if(document.body.classList.contains('atlas-full'))expandAtlas(false)}if(i===5)logs();if(i===12)renderComparison();if(i===13)renderNotebook();if(i===8)renderMissions();if(i===14)renderAI();if(i===15)selectScience(activeScience)
 if(innerWidth<901)toggle(true);scrollTo(0,0)
}
;['Observatory','Pulse explorer','AI classifier','Experiments','Pulsar atlas','Saved runs'].forEach((title,i)=>{let b=document.createElement('button');b.textContent=title;b.onclick=()=>go(i);$('links').append(b)})
$('menu').onclick=()=>toggle(!$('side').hidden);$('closeNav').onclick=()=>toggle(true)
try{document.body.classList.toggle('light',localStorage.pulsarTheme==='light')}catch{};put('theme',document.body.classList.contains('light')?'Dark mode':'Light mode');$('theme').onclick=()=>{let light=document.body.classList.toggle('light');put('theme',light?'Dark mode':'Light mode');try{localStorage.pulsarTheme=light?'light':'dark'}catch{}}
function motion(){put('motion',paused?'Resume motion':'Pause motion');window.pulsarFlight?.setPaused(paused)}
$('motion').onclick=()=>{paused=!paused;motion()};motion()
const cfg={dish:['Dish diameter (m)',10,100,50,5],distance:['Distance (kpc)',.5,8,2,.5],period:['Period (ms)',30,500,200,1],duration:['Duration (s)',2,16,4,2],rate:['Sample rate (Hz)',500,4000,1000,500],noise:['Noise',0,6,1,.1],dm:['Source DM',0,250,80,1],trial:['Trial DM',0,500,80,1],spin:['Spin tilt (°)',0,90,22,1],mag:['Magnetic tilt (°)',0,90,36,1]}
const settings=()=>Object.fromEntries(Object.keys(cfg).map(k=>[k,+$('lab'+k).value]))
for(let [k,[label,min,max,v,step]] of Object.entries(cfg))$('params').insertAdjacentHTML('beforeend','<label>'+label+'<output id=o'+k+'></output><input type=range id=lab'+k+' min='+min+' max='+max+' step='+step+' value='+v+'></label>')
$('params').insertAdjacentHTML('beforeend','<label><input id=filter type=checkbox checked> Suppress noisy channels</label><button id=align>Match simulated DM</button><button id=defaults>Reset controls</button>')
function synth(s,initial=seed){
 let nt=s.rate*s.duration,state=initial,random=()=>((state=(1664525*state+1013904223)>>>0)/4294967296)
 let rows=Array.from({length:32},(_,j)=>{
 let freq=1500-j*700/31,delay=4148.808*s.dm*(freq**-2-1500**-2)
 let y=Float32Array.from({length:nt},(_,i)=>{
 let phase=(i/s.rate-delay)*1000/s.period
 return 2*(s.dish/50*2/s.distance)**2*Math.exp(-.5*((phase-Math.floor(phase)-.5)/.055)**2)+s.noise*((random()+random()+random()-1.5)*2+(j===9?12*sin(tau*50*i/s.rate):0))
 });return {freq,y}})
 return {rows,nt,rate:s.rate}
}
function heat(id,rows,n,correct){
 let c=g(id),im=c.createImageData(500,210)
 for(let j=0;j<210;j++){
 let r=rows[Math.floor(j*rows.length/210)]
 for(let i=0;i<500;i++){
 let z=correct&&r.bad?0:Math.min(1,Math.max(0,.15+.22*(r.y[Math.floor(i*n/500)+(correct?r.offset:0)]-r.m)/r.std)),p=4*(500*j+i)
 im.data.set([12+200*z*z,23+221*z,55+188*Math.sqrt(z),255],p)
 }}c.putImageData(im,0,0)
}
function line(id,power,df,col='#73f5d1',clear=true){
 let c=g(id),w=c.canvas.width,h=c.canvas.height
 if(clear){c.fillStyle='#071426';c.fillRect(0,0,w,h);c.fillStyle='#bad1ee';c.font='17px system-ui';for(let j=0;j<=4;j++)c.fillText((j*power.length*df/4).toFixed(1)+' Hz',10+j*(w-116)/4,h-8)}
 let max=power.reduce((a,b)=>Math.max(a,b),1e-18)
 c.beginPath();c.strokeStyle=col;c.lineWidth=2
 for(let i=0;i<w;i++){let z=0;for(let j=Math.floor(i*power.length/w);j<(i+1)*power.length/w;j++)z=Math.max(z,power[j]||0);c.lineTo(i,h-38-(h-55)*Math.sqrt(z/max))}c.stroke()
}
function zoom(){if(run)inspect(run.hz/run.df)}
$('zoom').oninput=zoom
function update(){
 const s=settings();run=null;put('saved','')
 for(let k in s){put('o'+k,s[k]);$('lab'+k).disabled=!!source&&k!=='trial'}
 $('align').disabled=$('reroll').disabled=!!source
 $('orb').hidden=!!source
 put('origin',source?'TELESCOPE FILE · '+name:'SIMULATION · '+seed)
 let {rows,nt,rate}=source||synth(s),maxoff=0
 for(let r of rows){
 r.offset=Math.round(4148.808*s.trial*(r.freq**-2-rows[0].freq**-2)*rate);maxoff=Math.max(maxoff,r.offset)
 if(r.m===undefined){r.m=r.y.reduce((a,b)=>a+b,0)/nt;r.std=Math.sqrt(r.y.reduce((a,b)=>a+(b-r.m)**2,0)/nt)||1e-9}
 }
 let med=rows.map(r=>r.std).sort((a,b)=>a-b)[rows.length>>1],n=nt-maxoff
 if(n<128){feedback();put("readout","");put('stats','Insufficient overlap. Lower trial DM.');['before','after','fft'].forEach(k=>g(k).clearRect(0,0,1000,500));for(let k of ['match','hyp','band','caption'])put(k,'');return}
 let y=new Float64Array(n),count=0
 for(let r of rows){r.bad=$('filter').checked&&r.std>3*med;if(r.bad)continue;count++;for(let i=0;i<n;i++)y[i]+=r.y[i+r.offset]-r.m}
 y=y.map(a=>a/count)
 heat('before',rows,n,false);heat('after',rows,n,true)
 run={...s,...spectrum(y,rate),y,rate,seed,name,filtered:$('filter').checked}
 run.ms=run.hz?1000/run.hz:0;run.db=10*Math.log10(run.ratio||1)
 $('stats').innerHTML=[['Peak period',run.ms?run.ms.toFixed(2)+' ms':'None'],['Peak frequency',run.hz.toFixed(2)+' Hz'],['Spectral S/N',run.db.toFixed(1)+' dB']].map(([l,v])=>'<span><small>'+l+'</small>'+v+'</span>').join('')
 put('caption',source?'Imported data · '+rate.toFixed(1)+' Hz sampling':'Illustrative slow motion · '+(1000/s.period).toFixed(2)+' rotations/s simulated · '+(s.trial===s.dm?'Dispersion aligned':'Try matching the two DM values'))
 put('band',rows.at(-1).freq.toFixed(1)+'–'+rows[0].freq.toFixed(1)+' MHz · '+(n/rate).toFixed(3)+' s · '+count+'/'+rows.length+' channels retained')
 put('hyp','White-noise screening test · approximate p = '+run.pval.toPrecision(3)+' · '+(run.pval<.01?'Unusually strong spectral line':'No strong evidence at 1%')+'. Exponential power approximation with a trials correction. Windowing, interference and correlated noise can invalidate this estimate.')
 zoom();nearest();draw();feedback()
}
function nearest(){if(!run||!catalog.length)return;selected=catalog.reduce((a,b)=>Math.abs(a[1]-run.ms)<Math.abs(b[1]-run.ms)?a:b);put('match',run.ms?'Nearest catalogue period · '+selected[0]+' at '+selected[1]+' ms. Period similarity alone cannot identify a source.':'No measurable peak.')}
$('params').oninput=e=>{if(e.target.type!=='file')update()}
$('align').onclick=()=>{$('labtrial').value=$('labdm').value;update()}
$('defaults').onclick=()=>{guide=-1;for(let k in cfg)$('lab'+k).value=cfg[k][3];$('filter').checked=true;seed=57;update()}
$('reroll').onclick=()=>{seed++;update()}
$('upload').onchange=async e=>{let f=e.target.files[0];if(!f)return;try{if(f.size>64000000)throw Error('File exceeds 64 MB');source=readRadio(await f.arrayBuffer(),f.name);name=f.name;put('filemsg',name);update()}catch(err){put('filemsg',err.message+' Previous data retained.')}}
$('clearFile').onclick=()=>{source=null;name='';$('upload').value='';put('filemsg','');update()}
function dot(c,x,y,r,color){c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=color;c.fill()}
function draw(){
 let c=g('orb'),s=settings(),a=s.spin*pi/180,b=s.mag*pi/180,t=frame*200/s.period
 c.clearRect(0,0,960,290)
 c.save();c.translate(480,145);c.rotate(a)
 for(let j=1;j<=6;j++){c.beginPath();c.ellipse(0,0,82+j*37,16+j*9,0,0,tau);c.strokeStyle='#3f729c77';c.stroke()}
 c.fillStyle='#c6f9ff';c.fillRect(-1,-150,2,300)
 let dx=sin(b)*cos(t),dy=-cos(b),z=sin(b)*sin(t)
 function beam(sign){let grad=c.createLinearGradient(0,0,sign*dx*240,sign*dy*240);grad.addColorStop(0,'#efffff');grad.addColorStop(1,'#50baff00');c.fillStyle=grad;c.beginPath();c.moveTo(0,0);for(let i=0;i<=64;i++){let u=i*tau/64;c.lineTo(sign*240*dx+37*(cos(b)*cos(t)*cos(u)-sin(t)*sin(u)),sign*240*dy+37*sin(b)*cos(u))}c.fill()}
 beam(z>0?-1:1)
 let grad=c.createRadialGradient(-18,-24,2,0,0,60);['#ffffff','#78f9ff','#287ccc','#142964'].forEach((v,i)=>grad.addColorStop(i/3,v));c.shadowColor='#47bfff';c.shadowBlur=38;dot(c,0,0,59,grad);c.shadowBlur=0;beam(z>0?1:-1);c.restore()
}
function animate(){if(!paused){frame+=.035;if(!current&&!source)draw()}requestAnimationFrame(animate)}
let center=[0,0,0],pan=[0,0],orbiting=false,orbitTime=0,focusName='',selectedAt=undefined,dragStart,hoverStar=null
const W=1080,H=650,baseline=17,distModel=r=>Math.hypot(...r.slice(3))
const atlasBackground=document.createElement('canvas');atlasBackground.width=W;atlasBackground.height=H
{
 let c=atlasBackground.getContext('2d'),rand=(()=>{let n=23451;return()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)})()
 c.fillStyle='#050815';c.fillRect(0,0,W,H)
 for(let i=0;i<7;i++){let x=rand()*W,y=rand()*H,r=180+rand()*220,g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,i%2?'#39265b48':'#123c5a40');g.addColorStop(1,'#05081500');c.fillStyle=g;c.fillRect(0,0,W,H)}
 for(let i=0;i<700;i++){let x=rand()*W,y=rand()*H,r=.28+Math.pow(rand(),4)*1.35;c.globalAlpha=.15+rand()*.55;dot(c,x,y,r,i%9===0?'#dfc7ff':'#b5d8ff')}
 c.globalAlpha=1
}
function map(){
 let c=g('map'),z=+$('scaleMap').value;pts=[];c.drawImage(atlasBackground,0,0)
 let ca=cos(angle),sa=sin(angle),ct=cos(tilt),st=sin(tilt),filter=$('atlasFilter').value
 function project(x,y,h){
  x-=center[0];y-=center[1];h-=center[2]
  let a=x*ca-y*sa,b=x*sa+y*ca,depth=b*st+h*ct,p=88/(88+depth)
  return [W/2+pan[0]+z*a*p,H/2+pan[1]+z*(b*ct-h*st)*p,p,depth]
 }
 // A schematic reference plane, positioned in the same coordinates as the data.
 if($('atlasGrid').checked){
  c.lineWidth=1
  for(let d=5;d<=30;d+=5){
   c.beginPath();for(let i=0;i<=128;i++){let u=i*tau/128,q=project(d*cos(u),d*sin(u),0);if(!i)c.moveTo(q[0],q[1]);else c.lineTo(q[0],q[1])}
   c.strokeStyle=d%10?'#637baf25':'#8299c94d';c.stroke()
   if(d%10===0){let q=project(d,0,0);c.fillStyle='#a6b3ca';c.font='12px system-ui';c.fillText(d+' kpc',q[0]+3,q[1]-4)}
  }
  for(let t=0;t<8;t++){let u=t*tau/8,a=project(0,0,0),b=project(30*cos(u),30*sin(u),0);c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.strokeStyle='#8299c921';c.stroke()}
 }
 for(let r of catalog){
  if((filter==='fast'&&r[1]>=30)||(filter==='usual'&&r[1]<30))continue
  let q=project(...r.slice(3));if(q[0]<-10||q[0]>W+10||q[1]<-10||q[1]>H+10)continue
  pts.push([q[0],q[1],r,q[2],q[3]])
 }
 pts.sort((a,b)=>b[4]-a[4])
 for(let [x,y,r,s] of pts){
  let color=r[1]<30?'#c7adff':'#78dce9',rr=Math.min(2.8,Math.max(.8,s*1.45))
  c.globalAlpha=.105;dot(c,x,y,rr*3,color);c.globalAlpha=.78;dot(c,x,y,rr,color);c.globalAlpha=1
 }
 let sun=project(0,0,0),sg=c.createRadialGradient(sun[0],sun[1],0,sun[0],sun[1],20)
 sg.addColorStop(0,'#fff0b8');sg.addColorStop(.22,'#ffcf72');sg.addColorStop(1,'#ffb03000');dot(c,sun[0],sun[1],20,sg);dot(c,sun[0],sun[1],4,'#fff6d7');c.font='bold 13px system-ui';c.fillStyle='#ffda83';c.fillText('SUN',sun[0]+13,sun[1]-10)
 let pt=pts.find(t=>t[2]===selected)
 if(pt){
  let [x,y]=pt;let halo=c.createRadialGradient(x,y,1,x,y,28);halo.addColorStop(0,'#fff');halo.addColorStop(.19,'#ffb9a0dd');halo.addColorStop(1,'#ff9c7b00');dot(c,x,y,28,halo)
  dot(c,x,y,3.5,'#fff7ed');c.strokeStyle='#ffae94';c.lineWidth=1.5;c.beginPath();c.arc(x,y,14,0,tau);c.stroke()
  let title=selected[0],lx=Math.max(8,Math.min(x+19,W-165)),ly=Math.max(64,Math.min(y-24,H-85))
  c.fillStyle='#0e1728e8';c.fillRect(lx,ly-18,150,51);c.strokeStyle='#ffae9490';c.strokeRect(lx,ly-18,150,51);c.font='bold 15px system-ui';c.fillStyle='#fff1e9';c.fillText(title,lx+7,ly+1);c.font='12px system-ui';c.fillStyle='#aac3dc';c.fillText(distModel(selected).toFixed(2)+' kpc from Sun',lx+7,ly+19)
 }
 if(hoverStar&&hoverStar!==selected){let q=pts.find(t=>t[2]===hoverStar);if(q){c.strokeStyle='#e6f7ff';c.beginPath();c.arc(q[0],q[1],7,0,tau);c.stroke();c.fillStyle='#d8f0ff';c.font='13px system-ui';c.fillText(hoverStar[0],Math.min(q[0]+11,W-135),Math.max(45,q[1]-8))}}
 put('atlasZoom',(z/baseline).toFixed(1)+'×');put('viewName',focusName?'Focused on '+focusName:'Sun-centred view')
 let count=filter==='all'?catalog.length:catalog.filter(r=>filter==='fast'?r[1]<30:r[1]>=30).length
 put('atlasCount',count.toLocaleString()+' catalogue pulsars')
 if(selected!==selectedAt){selectedAt=selected;atlasDetail()}
}
function atlasDetail(){
 let r=selected,p=r?r[1]:0
 put('atlasObject',r?r[0]:'Select a pulsar')
 put('starinfo',r?'Catalogue record · model distance from the Sun':'Pick a point or search by name.')
 put('atlasPeriod',r?p.toFixed(2)+' ms':'—');put('atlasHz',r?(1000/p).toFixed(2)+' Hz':'—');put('atlasDistance',r?distModel(r).toFixed(2)+' kpc':'—');put('atlasDM',r?Number(r[2]).toFixed(2):'—')
 $('atlasFocus').disabled=$('atlasSim').disabled=!r;if($('atlasCompare'))$('atlasCompare').disabled=!r
 $('atlasPhoto').hidden=!r||!['J0534+2200','J0835-4510','J0205+6449','J1513-5908'].includes(r[0])
}
function focusAtlas(){
 if(!selected)return;center=selected.slice(3);pan=[0,0];focusName=selected[0];$('scaleMap').value=Math.max(45,+$('scaleMap').value);map()
}
function findStar(value,focus=true){
 let q=value.trim().toUpperCase().replace(/−/g,'-'),alias={'CRAB':'J0534+2200','VELA':'J0835-4510','3C 58':'J0205+6449','B1509-58':'J1513-5908','PSR B1509-58':'J1513-5908'}
 q=alias[q]||q
 if(!q){put('starinfo','Enter a pulsar name or catalogue ID.');return}
 let r=catalog.find(r=>r[0].toUpperCase()===q)||catalog.find(r=>r[0].toUpperCase().includes(q))
 if(!r){put('starinfo',catalog.length?'No catalogue match. Try Crab, Vela or a J designation.':'Catalogue is loading. Try again shortly.');return}
 selected=r;$('lookup').value=r[0];$('atlasFilter').value='all';if(focus)focusAtlas();else map()
}
function zoomAtlas(f){$('scaleMap').value=Math.max(+$('scaleMap').min,Math.min(+$('scaleMap').max,Math.round(+$('scaleMap').value*f)));map()}
function stopOrbit(){orbiting=false;$('atlasOrbit').setAttribute('aria-pressed','false');put('atlasOrbit','Auto orbit')}
$('scaleMap').oninput=map;$('atlasFilter').onchange=map;$('atlasGrid').onchange=map
$('atlasFind').onclick=()=>findStar($('lookup').value)
$('lookup').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();findStar(e.target.value)}}
document.querySelectorAll('[data-star]').forEach(b=>b.onclick=()=>findStar(b.dataset.star))
$('atlasRandom').onclick=()=>{if(catalog.length)findStar(catalog[Math.floor(Math.random()*catalog.length)][0])}
$('target').onclick=()=>{nearest();if(selected)findStar(selected[0])}
$('atlasFocus').onclick=focusAtlas
$('atlasSim').onclick=()=>{if(selected)openPulsarSim(selected)}
$('atlasPhoto').onclick=()=>{let i=['J0534+2200','J0835-4510','J0205+6449','J1513-5908'].indexOf(selected?.[0]);if(i>=0){go(10);photoAt(i);$('gallery').scrollIntoView()}}
$('atlasPlus').onclick=()=>zoomAtlas(1.25);$('atlasMinus').onclick=()=>zoomAtlas(.8)
$('atlasReset').onclick=()=>{stopOrbit();center=[0,0,0];pan=[0,0];focusName='';angle=.4;tilt=.62;$('scaleMap').value=baseline;$('atlasFilter').value='all';map()}
$('atlasOrbit').onclick=()=>{orbiting=!orbiting;$('atlasOrbit').setAttribute('aria-pressed',String(orbiting));put('atlasOrbit',orbiting?'Pause orbit':'Auto orbit');if(orbiting){orbitTime=performance.now();requestAnimationFrame(orbitStep)}}
function orbitStep(t){if(!orbiting||current!==4){if(orbiting)stopOrbit();return}if(t-orbitTime>32){angle+=Math.min(t-orbitTime,100)*.00022;orbitTime=t;map()}requestAnimationFrame(orbitStep)}
function expandAtlas(on){document.body.classList.toggle('atlas-full',on);$('atlasExpand').setAttribute('aria-pressed',String(on));put('atlasExpand',on?'Exit full screen':'Full screen ⛶');if(!on)$('atlasExpand').focus()}
$('atlasExpand').onclick=()=>expandAtlas(!document.body.classList.contains('atlas-full'));document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('atlas-full'))expandAtlas(false)})
let canvas=$('map')
function cursor(e){let b=canvas.getBoundingClientRect();return [(e.clientX-b.left)*W/b.width,(e.clientY-b.top)*H/b.height]}
function hit(x,y){let best=null,d=14;for(let t of pts){let n=Math.hypot(t[0]-x,t[1]-y);if(n<d){d=n;best=t[2]}}return best}
canvas.onpointerdown=e=>{stopOrbit();let [x,y]=cursor(e);dragStart={x,y,angle,tilt,pan:[...pan],shift:e.shiftKey};canvas.setPointerCapture(e.pointerId)}
canvas.onpointermove=e=>{let [x,y]=cursor(e);if(dragStart){if(dragStart.shift){pan=[dragStart.pan[0]+x-dragStart.x,dragStart.pan[1]+y-dragStart.y]}else{angle=dragStart.angle+(x-dragStart.x)/190;tilt=Math.max(-1.45,Math.min(1.45,dragStart.tilt+(y-dragStart.y)/200))}hoverStar=null;map()}else{let r=hit(x,y);if(r!==hoverStar){hoverStar=r;canvas.style.cursor=r?'pointer':'grab';map()}}}
canvas.onpointerup=e=>{if(dragStart){let [x,y]=cursor(e);if(Math.hypot(x-dragStart.x,y-dragStart.y)<7){let r=hit(x,y);if(r){selected=r;$('lookup').value=r[0];map()}}}dragStart=null}
canvas.onpointercancel=()=>{dragStart=null};canvas.onpointerleave=()=>{if(!dragStart&&hoverStar){hoverStar=null;map()}}
canvas.addEventListener('wheel',e=>{e.preventDefault();zoomAtlas(e.deltaY<0?1.12:.89)},{passive:false})
canvas.onkeydown=e=>{let k=e.key;if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-'].includes(k))return;e.preventDefault();stopOrbit();if(k==='+'||k==='=')zoomAtlas(1.25);else if(k==='-')zoomAtlas(.8);else{angle+=(k==='ArrowLeft'?-.13:k==='ArrowRight'?.13:0);tilt=Math.max(-1.45,Math.min(1.45,tilt+(k==='ArrowUp'?-.13:k==='ArrowDown'?.13:0)));map()}}
fetch('stars.json').then(r=>{if(!r.ok)throw Error('catalogue');return r.json()}).then(a=>{catalog=a;nearest();selected=null;map();if(current===9)discovery();if(current===14)renderAI()}).catch(()=>put('atlasCount','Catalogue unavailable'))
function save(text,file){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'application/octet-stream'}));a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
$('csvout').onclick=()=>{if(run)save('time_s,intensity\n'+Array.from(run.y,(v,i)=>i/run.rate+','+v).join('\n'),'corrected.csv')}
$('jsonout').onclick=()=>save(JSON.stringify(history,null,2),'experiments.json')
$('record').onclick=()=>{
 if(!run)return
 let {power,y,...meta}=run,bin=Math.ceil(power.length/400)
 meta.trace=Array.from({length:Math.ceil(power.length/bin)},(_,i)=>power.slice(i*bin,(i+1)*bin).reduce((a,b)=>Math.max(a,b),0))
 meta.step=bin*run.df;meta.date=new Date().toISOString()
 pair=[0,1];history.unshift(meta);history=history.slice(0,50)
 try{localStorage.pulsarRuns=JSON.stringify(history);put('saved',' Saved · '+history.length+'/50')}catch{put('saved',' Saved for this session')}
}
function logs(){compare();
 $('entries').replaceChildren();$('overlay').hidden=!history.length
 if(!history.length)put('entries','Save a run in Observatory to begin.')
 let width=Math.max(...pair.filter(i=>history[i]).map(i=>history[i].step*history[i].trace.length))
 history.map((r,j)=>[r,j]).sort((a,b)=>(pair.includes(a[1])?pair.indexOf(a[1]):2)-(pair.includes(b[1])?pair.indexOf(b[1]):2)).forEach(([r,j])=>{let i=pair.includes(j)?pair.indexOf(j):2;
 let box=document.createElement('div');box.className='entry'
 if(i<2){let arr=r.trace.concat(Array(Math.max(0,Math.ceil(width/r.step)-r.trace.length)).fill(0));line('overlay',arr,r.step,i?'#ff9d83':'#80ffdc',!i)}
 box.textContent=(i<2?(i?'Coral · ':'Mint · '):'')+(r.name||'Simulation '+r.seed)+' · '+r.ms.toFixed(2)+' ms · '+r.db.toFixed(1)+' dB · DM '+r.trial+' · '+new Date(r.date).toLocaleString()+' '
 let b=document.createElement('button');b.textContent='Restore';b.onclick=()=>{if(r.name&&name!==r.name){b.textContent='Load '+r.name+' first';return}guide=-1;if(!r.name)$('clearFile').click();for(let k in cfg)$('lab'+k).value=r[k];seed=r.seed;$('filter').checked=r.filtered;update();go(0)};box.append(b);$('entries').append(box)
 })
}
$('ask').onclick=()=>{$('guide').hidden=!$('guide').hidden};$('dismiss').onclick=()=>$('guide').hidden=true
function answer(q){
 let msg='Try asking about noise, dispersion, the FFT peak, candidate scores or model performance.'
 if(/model|best|cnn|svm/i.test(q))msg='The CNN obtained 93.47% test average precision. The SVM had the highest test F1 at 88.72%. The live classifier runs the random forest.'
 else if(/class|why|score|predict|forest/i.test(q)){
 let row=Array.from($('fields').querySelectorAll('input'),i=>+i.value)
 if(trees&&row.length===8){
 let v=score(row,trees),base=examples[7].split(',').map(Number)
 let changes=row.map((_,i)=>{let a=row.slice();a[i]=base[i];return [examples[0].split(',')[i],score(a,trees)-v]}).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]))
 msg='Forest score '+v.toFixed(4)+' is '+(v>=cut?'at or above':'below')+' cutoff '+cut.toFixed(4)+'. Replacing '+changes[0][0]+' with its low-example value changes the score by '+changes[0][1].toFixed(4)+'. This one-feature comparison is descriptive, not causal.'
 }}
 else if(/noise|interfer/i.test(q))msg='Increasing noise can hide a periodic peak. Compare saved runs at two noise settings with the same seed. The filter removes channels above three times the median channel standard deviation.'
 else if(/dm|dispersion/i.test(q))msg='Lower radio frequencies arrive later. Trial DM '+settings().trial+' shifts those channels earlier. '+(source?'Look for a vertical stripe.':'Try '+settings().dm+' for the simulated source.')
 else if(/peak|fft|period|signal/i.test(q)&&run)msg='The strongest interpolated FFT peak is '+run.hz.toFixed(2)+' Hz, or '+run.ms.toFixed(2)+' ms. Inspect harmonics and the waterfall before interpreting it.'
 put('reply',msg)
}
for(let q of ['Why this score?','Best model?','Noise','Dispersion','FFT peak']){let b=document.createElement('button');b.textContent=q;b.onclick=()=>answer(q);$('prompts').append(b)}
$('chat').onsubmit=e=>{e.preventDefault();answer($('question').value)}
fetch('cnn.json').then(r=>r.json()).then(c=>{
 table('results',['Model','Val. AP','Test AP','Precision','Recall','F1'],Object.entries({...d.models,'1D CNN':c}).map(([name,s])=>[name,...[s.validation_ap,s.test_ap,s.precision,s.recall,s.f1].map(t=>(100*t).toFixed(2)+'%')]))
 put('verdict','The original three-model comparison selected the random forest. A later 1D CNN over paired profile and dispersion statistics flagged 289 of 328 positives and 36 false alarms. It used the same split. Live scores use the original forest.')
})
let guide=-1,base=null,pair=[0,1]
const lessons=[
 ['Align the pulses','Move Trial DM from 0 toward 120. Watch the bright streaks straighten in the corrected waterfall.',{dm:120,trial:0},s=>s.trial===s.dm,'The correction now matches the simulated delay.'],
 ['Recover a weak signal','Increase the dish diameter from 15 to at least 75 m. Watch the peak move toward the injected 200 ms period.',{dish:15,noise:3},s=>s.dish>=75&&Math.abs(run.ms-200)<5,'The measured period is within 5 ms of the injected period.'],
 ['Remove interference','Enable Suppress noisy channels to reject the contaminated frequency channel.',{noise:2,dish:35},s=>run.filtered,'The filter now screens channels with unusually high variance.']
]
$('layout').insertAdjacentHTML('beforebegin','<div id="lessons"><small>GUIDED EXPERIMENTS</small><div id="choices"></div><div id="task" role="status"></div></div>')
lessons.forEach(([label],i)=>{
 let b=document.createElement('button');b.textContent=label
 b.onclick=()=>{if(source)return;guide=i;base=null;seed=57
 for(let k in cfg)$('lab'+k).value=lessons[i][2][k]??cfg[k][3]
 $('filter').checked=i!==2;update();base=run;feedback()}
 $('choices').append(b)
})
let exit=document.createElement('button');exit.textContent='Free exploration';exit.onclick=()=>{guide=-1;feedback()};$('choices').append(exit)
function feedback(){
 if(source)guide=-1
 Array.from($('choices').children).forEach((b,i)=>{b.disabled=!!source;b.classList.toggle('selected',i===(guide<0?3:guide))})
 if(source||guide<0){put('task',source?'Switch to simulation to start a lesson.':'Choose a lesson to load its starting settings, or adjust the controls below.');return}
 let lesson=lessons[guide]
 put('task',(run&&lesson[3](settings())?'✓ '+lesson[4]:lesson[1])+(base&&run?'  •  Spectral S/N '+base.db.toFixed(1)+' → '+run.db.toFixed(1)+' dB':''))
}
$('fft').insertAdjacentHTML('afterend','<div id="readout" aria-live="polite"></div><label>Inspect a frequency bin<input type="range" min="1" value="1" id="cursor"></label><button id="peak">Jump to strongest peak</button> <button id="spectrumCSV">Export spectrum</button>')
function inspect(pos){
 if(!run)return
 let n=Math.max(4,Math.floor(run.power.length/+$('zoom').value)),slider=$('cursor')
 slider.max=n-1;let k=Math.max(1,Math.min(n-1,Math.round(pos)));slider.value=k
 line('fft',run.power.slice(0,n),run.df)
 const c=g('fft');c.strokeStyle='#ffb38c';c.beginPath();c.moveTo(k*900/n,0);c.lineTo(k*900/n,202);c.stroke()
 let f=k*run.df,peak=run.power[Math.round(run.hz/run.df)]
 put('readout',f.toFixed(3)+' Hz  ·  '+(1000/f).toFixed(2)+' ms  ·  '+(peak?100*run.power[k]/peak:0).toFixed(2)+'% of peak power')
}
$('fft').onpointermove=$('fft').onpointerdown=e=>inspect(e.offsetX/e.target.clientWidth*(+$('cursor').max+1))
$('cursor').oninput=e=>inspect(+e.target.value)
$('peak').onclick=()=>{if(run){$('zoom').value=1;inspect(run.hz/run.df)}}
$('spectrumCSV').onclick=()=>{if(run)save('frequency_hz,power\n'+Array.from(run.power,(v,i)=>i*run.df+','+v).join('\n'),'spectrum.csv')}
$('overlay').insertAdjacentHTML('beforebegin','<div id="pickers"></div><div id="differences"></div>')
function compare(){
 $('pickers').replaceChildren();$('differences').replaceChildren()
 if(history.length<2)return
 pair.forEach((index,i)=>{
 let label=document.createElement('label'),sel=document.createElement('select')
 label.textContent=(i?' Coral B ':' Mint A ')
 history.forEach((r,j)=>{let o=document.createElement('option');o.textContent='#'+(j+1)+' · '+(r.name||'Seed '+r.seed)+' · '+r.ms.toFixed(2)+' ms';o.value=j;o.selected=index===j;sel.append(o)})
 sel.onchange=()=>{let j=+sel.value;if(j===pair[1-i])pair[1-i]=index;pair[i]=j;logs()}
 label.append(sel);$('pickers').append(label)
 })
 let [a,b]=pair.map(i=>history[i])
 table('differences',['Measurement','Mint A','Coral B','B − A'],[['Peak period (ms)','ms'],['Spectral S/N (dB)','db'],['Trial DM','trial'],['Peak (Hz)','hz'],['Sampling (Hz)','rate']].map(([label,k])=>[label,a[k].toFixed(2),b[k].toFixed(2),(Number(b[k].toFixed(2))-Number(a[k].toFixed(2))).toFixed(2)]))
}

function renderModules(i){
 ;['library','research','learn','discover'].forEach((id,k)=>$(id).hidden=i!==k+6)
 if(i===9)discovery();$('catalogCompare').hidden=i!==12;$('notebook').hidden=i!==13;$('aiWorkspace').hidden=i!==14;$('spaceScience').hidden=i!==15;$('modelWorkshop').hidden=i!==16;$('deepWorkshop').hidden=i!==17
}
$('lab').insertAdjacentHTML('afterbegin','<div id=routes></div>')
function btn(parent,text,handler){let b=document.createElement('button');b.textContent=text;b.onclick=handler;parent.append(b);return b}
const modules=['Data centre','Research lab','Learning centre','Discovery mode']
modules.forEach((title,i)=>{btn($('links'),title,()=>go(i+6));btn($('routes'),title,()=>go(i+6))})
$('green').onclick=()=>go(1);$('choose').onclick=()=>go(6);$('revise').onclick=()=>go(0)
let db
function request(req){return new Promise((ok,fail)=>{req.onsuccess=()=>ok(req.result);req.onerror=()=>fail(req.error)})}
async function store(){
 if(!db){let req=indexedDB.open('PulsarLabLibrary',1);req.onupgradeneeded=()=>req.result.createObjectStore('files',{keyPath:'id'});db=await request(req)}
 return db.transaction('files','readwrite').objectStore('files')
}
async function loadList(){
 let all=await request((await store()).getAll());$('files').replaceChildren()
 for(let item of all.reverse()){
 let row=document.createElement('div');row.className='row';row.textContent=item.file.name+' · '+item.info
 let actions=document.createElement('div')
 btn(actions,item.csv?'Classify':'Analyse',async()=>{try{
 if(item.csv){go(2);$('csv').value='';libraryCsv=item.file;await rank(item.file)}
 else{let obs=readRadio(await item.file.arrayBuffer(),item.file.name);source=obs;name=item.file.name;guide=-1;$('labtrial').value=0;put('filemsg',name);update();go(0)}
 }catch(e){put('msg',e.message)}})
 btn(actions,'Remove',async()=>{if(confirm('Remove this local copy of '+item.file.name+'?')){await request((await store()).delete(item.id));loadList()}})
 row.append(actions);$('files').append(row)
 }
}
async function ingest(files){
 let messages=[]
 for(let file of files)try{
 let csv=/\.csv$/i.test(file.name),info
 if(file.size>(csv?2e6:64e6))throw Error('Too large')
 if(csv){
 let [head,...rows]=(await file.text()).trim().split(/\r?\n/)
 if(head!==(await data)[1].split(/\r?\n/)[0]||!rows.length||rows.length>10000)throw Error('Check CSV template and row count')
 rows.forEach((line,i)=>{let a=line.split(',');if(a.length!==8||a.some(x=>!x.trim()||!Number.isFinite(+x))||a[1]<0||a[5]<0)throw Error('Invalid features in row '+(i+1))})
 info=rows.length+' candidates'
 }else{let obs=readRadio(await file.arrayBuffer(),file.name);info=obs.rows.length+' channels · '+(obs.nt/obs.rate).toFixed(3)+' s'}
 await request((await store()).put({id:Date.now()+'-'+Math.random(),file,info,csv}));messages.push(file.name+' saved')
 }catch(e){messages.push(file.name+' · '+e.message)}
 put('msg',messages.join(' / '));await loadList()
}
$('multi').onchange=e=>ingest(Array.from(e.target.files))
for(let [k,file] of [['samplePark','parkes.fil'],['sampleRows','example.csv']])$(k).onclick=async()=>{try{let r=await fetch(file);if(!r.ok)throw Error('Sample unavailable');await ingest([new File([await r.blob()],file)])}catch(e){put('msg',e.message)}}
loadList().catch(()=>put('msg','Enable local browser storage to keep datasets.'))
let matches=[]
function discovery(){
 $('review').replaceChildren();$('shortlist').disabled=true
 if(!run?.hz||!catalog.length){put('review','No peak or catalogue available yet. Check the Observatory and try again.');return}
 let h=document.createElement('p');h.textContent=(name||'Simulated observation')+' · '+run.ms.toFixed(3)+' ms · '+run.hz.toFixed(3)+' Hz · trial DM '+run.trial+' · '+run.db.toFixed(1)+' dB'
 $('review').append(h)
 matches=catalog.map(r=>[r[0],r[1],r[2],Math.abs(r[1]-run.ms),Math.abs(1000/r[1]-run.hz)/run.df]).sort((a,b)=>a[3]-b[3]).slice(0,5)
 let tip=document.createElement('p');tip.textContent=(!name?'Practice only. ':run.pval>=.01?'Weak spectral evidence. ':'Inspect this peak for interference. ')+(matches[0][4]<1?'The closest period falls within one FFT bin.':'The closest period is more than one FFT bin away.')+' Bin width '+run.df.toFixed(3)+' Hz. The ranking uses period only.'
 $('review').append(tip)
 let panel=document.createElement('div');panel.id='matchtable';$('review').append(panel)
 table('matchtable',['PSR','Period (ms)','DM','Gap (ms)','Gap (bins)'],matches.map(([id,p,dm,d,f])=>[id,p,dm,d.toFixed(4),f.toFixed(3)]))
 btn($('review'),'View closest on atlas',()=>{selected=catalog.find(r=>r[0]===matches[0][0]);$('lookup').value=selected[0];$('scaleMap').value=7;go(4)})
 $('shortlist').disabled=false
}
$('shortlist').onclick=()=>save('PSR,period_ms,DM,gap_ms,gap_bins\n'+matches.map(r=>r.join(',')).join('\n'),'matches.csv')
const options={dish:['Dish diameter (m)',[10,20,30,40,50,60]],noise:['Noise level',[.5,1,2,3,4,6]],distance:['Distance (kpc)',[1,2,3,4,5,6]]}
$('factor').onchange=()=>putQuestion()
function putQuestion(){$('rq').value='How does '+options[$('factor').value][0].toLowerCase()+' affect recovery of a 200 ms pulse?'}
function trial(key,v,j){
 let s={dish:40,noise:3,distance:2,dm:80,period:200,duration:4,rate:1000,[key]:v}
 let {rows}=synth(s,100+j),n=3600,y=new Float64Array(n)
 for(let [i,row] of rows.entries()){
 if(i===9)continue
 let off=Math.round(4148.808*80*(row.freq**-2-1500**-2)*1000)
 for(let k=0;k<n;k++)y[k]+=row.y[k+off]
 }
 let r=spectrum(y,1000),ms=1000/r.hz
 return [v,100+j,ms,10*Math.log10(r.ratio),Number(Math.abs(ms-200)<=5)]
}
function sign(a,b){
 let n=a+b,k=Math.min(a,b),p=1,x=1
 for(let i=1;i<=k;i++){x*= (n-i+1)/i;p+=x}
 return Math.min(1,2*p/2**n)
}
$('sweep').onclick=async()=>{
 let key=$('factor').value,[label,levels]=options[key],out=[],rows=[],summary=[]
 $('sweep').disabled=true;$('factor').disabled=true;$('paper').hidden=true;$('done').value=0
 put('titleQ',$('rq').value);$('notes').value='';put('commentary','')
 try{
 for(let v of levels){
 let group=[]
 for(let j=0;j<10;j++){
 let r=trial(key,v,j);out.push(r);group.push(r)
 $('done').value=out.length;put('rstate',out.length+' of 60 trials complete')
 if(j%2)await new Promise(resolve=>setTimeout(resolve,1))
 }
 rows.push(group);let hits=group.reduce((a,r)=>a+r[4],0)
 summary.push([v,hits+'/10','<div class="bar"><i style="width:'+hits*10+'%"></i></div>',(group.reduce((a,r)=>a+r[3],0)/10).toFixed(2)])
 }
 let changes=rows[5].map((r,i)=>r[4]-rows[0][i][4]),up=changes.filter(z=>z>0).length,down=changes.filter(z=>z<0).length
 put('methods','Simulated 32-channel observations at 1,000 Hz for 4 s. Seeds 100–109 repeat at each setting. '+['dish','noise','distance'].filter(k=>k!==key).map(k=>options[k][0]+' = '+({dish:40,noise:3,distance:2})[k]).join(' · ')+'. Correct DM 80, remove the injected interference channel, retain 3.6 s and transform the first 2,048 samples.')
 table('curve',[label,'Hits','Recovery rate','Mean S/N (dB)'],summary)
 put('summaryR','From '+levels[0]+' to '+levels[5]+', recovery changed from '+summary[0][1]+' to '+summary[5][1]+'. '+up+' trials improved and '+down+' worsened. Paired sign test p = '+sign(up,down).toFixed(4)+'.')
 $('rawTrials').onclick=()=>save(key+',seed,period_ms,spectral_db,hit\n'+out.map(r=>r.join(',')).join('\n'),'pulse-study.csv')
 $('paper').hidden=false;missionDone('study')
 }finally{$('sweep').disabled=false;$('factor').disabled=false}
}
$('report').onclick=()=>print()
$('notes').oninput=()=>put('commentary',$('notes').value)
let solved=new Set()
const course=[
 ['Rotation and frequency','A rotating beam crosses our line of sight once per cycle in this example. Frequency equals 1 divided by period in seconds. How fast is a 200 ms pulse train?',['0.2 Hz','5 Hz','200 Hz'],1,'200 ms equals 0.2 s, so 1 / 0.2 gives 5 Hz.',1],
 ['Dispersion','Lower frequencies arrive later. The delay scales with DM times the difference in inverse squared frequencies. How should you correct the lower channels?',['Shift them earlier','Amplify them','Shift them later'],0,'Advancing the delayed channels lets their pulses add together.',0],
 ['Interference','A narrow channel has a strong 50 Hz tone. When the filter removes it, peak power drops. What should you check next?',['Declare a discovery','Discard all data','Compare periods and channels'],2,'An artificial tone can dominate the FFT. Inspect the remaining signal before deciding.',0],
 ['Classifier evaluation','A model flags 341 candidates, of which 294 are true positives. What is its precision?',['89.6%','86.2%','100%'],1,'Precision is 294 / 341. Recall uses all 328 labeled positives as the denominator.',2],
 ['Research design','To isolate the effect of dish diameter, what should stay fixed?',['Keep noise seeds and distance fixed','Change noise at each step','Only report successes'],0,'Paired seeds make differences easier to attribute to the dish setting.',7]]
function grade(){put('grade',solved.size+' of '+course.length+' concepts mastered')}
course.forEach(([title,q,answers,right,why,page],i)=>{
 let box=document.createElement('div');box.className='block';let h=document.createElement('h3'),p=document.createElement('p'),feedback=document.createElement('output')
 h.textContent=title;p.textContent=q;box.append(h,p)
 answers.forEach((a,j)=>btn(box,a,()=>{if(j===right)solved.add(i);feedback.textContent=(j===right?'Correct. ':'Try again. ')+why;grade()}).className='answer')
 box.append(feedback);btn(box,'Open '+['Observatory','Pulse explorer','AI classifier','','','','','Research lab'][page],()=>go(page));$('classes').append(box)
})
grade()

const photos=[
 ['Crab pulsar','J0534+2200','crab.jpg','2018/crab','Slide between Chandra X-rays and the composite. Look for the bright inner rings and the wider web of filaments in the Hubble and Spitzer data.','X-ray · NASA/CXC/SAO · Optical · NASA/STScI · Infrared · NASA-JPL-Caltech',33.392412],
 ['Vela pulsar','J0835-4510','vela_xray.jpg','2000/vela','Zoom into the bright central point. The curved arcs trace energetic particles flowing away from the pulsar.','NASA/PSU/G. Pavlov et al.',89.328385],
 ['3C 58','J0205+6449','3c58_xray.jpg','2004/3c58','Look for the bright compact source embedded in the elongated nebula. Compare the tangled structure of its X-ray emission with the Crab.','NASA/CXC/SAO/P. Slane et al.',65.715928],
 ['PSR B1509−58','J1513-5908','b1509.jpg','2009/b1509','Follow the long, hand-shaped nebula back toward the pulsar. The colours represent different X-ray energies.','NASA/CXC/SAO/P. Slane et al.',151.581943]
]
let chosenPhoto=0,mag=1,tx=0,ty=0,drag=null
const scope=$('scope')
function paint(){
 let w=scope.clientWidth,h=scope.clientHeight
 tx=Math.max(-w*(mag-1)/2,Math.min(w*(mag-1)/2,tx));ty=Math.max(-h*(mag-1)/2,Math.min(h*(mag-1)/2,ty))
 for(let id of ['photo','xview'])$(id).style.transform='translate('+tx+'px,'+ty+'px) scale('+mag+')'
 put('magnify',mag.toFixed(1)+'×')
}
function enlarge(n){mag=Math.min(6,Math.max(1,n));paint()}
$('less').onclick=()=>enlarge(mag-.5);$('more').onclick=()=>enlarge(mag+.5);$('fit').onclick=()=>enlarge(1)
scope.onpointerdown=e=>{if(e.target!==scope)return;drag=[e.clientX-tx,e.clientY-ty];scope.setPointerCapture(e.pointerId)}
scope.onpointermove=e=>{if(drag){tx=e.clientX-drag[0];ty=e.clientY-drag[1];paint()}}
scope.onlostpointercapture=()=>drag=null
scope.onkeydown=e=>{if(e.target!==scope)return;let k=e.key;if(k==='+'||k==='=')enlarge(mag+.5);else if(k==='-')enlarge(mag-.5);else if(k.startsWith('Arrow')){tx+=(k==='ArrowRight')*30-(k==='ArrowLeft')*30;ty+=(k==='ArrowDown')*30-(k==='ArrowUp')*30;paint()}else return;e.preventDefault()}
$('wipe').oninput=()=>{let v=+$('wipe').value;$('layer').style.clipPath='inset(0 '+(100-v)+'% 0 0)';$('splitLine').style.left=v+'%'}
function photoAt(i){
 chosenPhoto=i;let [title,id,file,path,desc,by,p]=photos[i]
 $('photo').src=file;$('photo').alt=title+' and surrounding nebula'
 put('objectName',title);put('psr',id);put('feature',desc);put('credit','Image credit · '+by);put('pms',p.toFixed(2));put('rot',(1000/p).toFixed(2));put('bandName',i?'CHANDRA • X-RAY':'MULTIWAVELENGTH')
 $('original').href='https://chandra.harvard.edu/photo/'+path+'/'
 for(let id of ['layer','splitLine','reveal'])$(id).hidden=i!==0
 Array.from($('thumbs').children).forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)))
 $('wipe').oninput();enlarge(1)
}
photos.forEach(([title,id,file],i)=>{let b=btn($('thumbs'),title,()=>photoAt(i)),im=document.createElement('img');im.alt='';im.src=file;b.prepend(im)})
$('locate').onclick=()=>{let id=photos[chosenPhoto][1];$('lookup').value=id;$('scaleMap').value=48;selected=catalog.find(r=>r[0]===id);go(4);if(selected)findStar(id);if(!selected)put('starinfo','Catalogue loading. Select the image again when ready.')}
$('mimic').onclick=()=>{let r=catalog.find(r=>r[0]===photos[chosenPhoto][1]);if(r)openPulsarSim(r);else put('credit','Catalogue loading. Try again in a moment.')}
let galleryButton=btn($('links'),'Telescope images',()=>go(10));$('links').prepend(galleryButton)
btn($('routes'),'Telescope images',()=>go(10))
$('bar').insertAdjacentHTML('afterend',`<div id="welcome" hidden>
<small>YOUR INTERACTIVE PULSAR OBSERVATORY</small>
<h1>Discover the<br> <span class="hero-accent">pulsing universe.</span></h1>
<p>A pulsar is a spinning neutron star, the dense core left after a massive star explodes. Like a lighthouse, it sweeps a beam through space. Each time the beam crosses Earth, our telescopes detect a pulse.</p>
<div class="paths"><button id="first">Try a 30-second activity ↓</button><button data-open="1">Explore a radio signal →</button><button data-open="8">Take a quiz →</button></div>
<div class="hero-credit">Crab Nebula · Chandra, Hubble &amp; Spitzer</div><div id="quick" hidden><strong>Which star spins faster?</strong>
<p>The period is the time for one turn. A millisecond (ms) is one thousandth of a second.</p>
<div class="paths"><button id="fast">Crab · 33 ms</button><button id="slow">Vela · 89 ms</button></div>
<p role="status" id="verdict"></p><button id="seeStar" hidden>See this star below ↓</button></div>
</div><div id="tip" hidden><span id="hint"></span> <button id="homeLab">Back to start</button></div>
<details id="terms"><summary>What do these terms mean?</summary>
<p><b>Period</b> — Time for one spin, often measured in milliseconds (ms).</p>
<p><b>Spin frequency</b> — Turns per second, measured in hertz (Hz). A 100 ms period means 10 turns per second.</p>
<p><b>Nebula</b> — A cloud of gas or particles. Much of the glow around a pulsar comes from this cloud.</p>
<p><b>Noise</b> — Unwanted fluctuations that can hide a pulse. Higher signal-to-noise (S/N) means a clearer signal.</p>
<p><b>Waterfall</b> — A chart showing radio strength across time and frequency. Brighter marks show stronger signals.</p>
<p><b>Dispersion measure (DM)</b> — A measure of free electrons along the path to Earth. These electrons delay lower radio frequencies more.</p>
<p><b>Candidate</b> — A signal worth investigating. A high AI score alone cannot confirm a pulsar.</p></details>`)
const hints=[
'Choose “Align the pulses” to practise correcting a delay in a simulated radio signal. The lesson tells you which control to move.',
'Move the Trial period slider. When the turns line up, the pulse becomes clearer. Try Run period search to check your estimate.',
'Start with the sample results. Higher scores flag signals for closer inspection. A score alone cannot confirm a discovery.',
'Change one setting at a time and watch how the peaks change. Look for evenly spaced pulses.',
'Choose a famous pulsar, orbit the 3D map, or search for a star by name. Select a point to inspect its real catalogue measurements.',
'Restore a saved experiment to revisit its settings. To save your first run, open Observatory and record a run.',
'Start with the practice data below. You can try the tools without uploading a file.',
'Test how often a search finds the correct period. Change one setting and compare the recovery rates.',
'Choose an answer to get feedback. Open the linked tool to try the idea yourself.',
'Review the signal and compare possible matches. Use the checklist before drawing conclusions.']
function onboarding(i){
 $('welcome').hidden=i!==10;$('tip').hidden=i===10;$('terms').open=false
 put('hint',hints[i]||({12:'Add a few pulsars, choose a measurement and compare their properties. Capture your findings in the notebook.',13:'Attach evidence from the lab and save a research question, method, findings and limitations.',14:'Ask a question or use the suggestions to interpret your active lab data.',15:'Choose an applied astronomy experiment, adjust its controls and record your findings.',16:'Train two classifiers on labelled data and inspect held-out results.',17:'Choose a neural architecture, train on labelled data, and compare with a validation-selected baseline.'}[i]||''))
}
$('homeLab').onclick=()=>go(10)
document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>go(+b.dataset.open))
$('first').onclick=()=>{let q=$('quick');q.hidden=!q.hidden;put('first',q.hidden?'Try a 30-second activity ↓':'Close activity ↑');if(!q.hidden)q.scrollIntoView({block:'nearest'})}
;['fast','slow'].forEach((id,i)=>$(id).onclick=()=>{
 put('verdict',(i?'Vela takes longer to turn. ':'Exactly! ')+'A shorter period means a faster spin. Crab turns about 30 times a second, while Vela turns about 11 times.')
 photoAt(i);$('seeStar').hidden=false;put('seeStar','View '+(i?'Vela':'Crab')+' below ↓')
})
$('seeStar').onclick=()=>{$('gallery').scrollIntoView();$('scope').focus({preventScroll:true})}
let simRecord=null,simTurns=0,simPlaying=true,simLast=0,simAP=false
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const simDelay=(freq,dm)=>4148.808*dm*(freq**-2-1500**-2)
function simGeometry(){return {a:+$('simMag').value*pi/180,o:+$('simObs').value*pi/180,w:+$('simWidth').value*pi/180}}
function pulseIntensity(phase,s){
 let d=clamp(cos(s.a)*cos(s.o)+sin(s.a)*sin(s.o)*cos(tau*phase),-1,1),p=Math.acos(d),q=pi-p
 return Math.max(Math.exp(-.5*(p/s.w)**2),Math.exp(-.5*(q/s.w)**2))
}
function simDelayTurns(freq){return $('simCorrect').checked?0:simDelay(freq,simRecord[2])*1000/simRecord[1]}
function fmtTime(v){return v<.001?(v*1e6).toFixed(2)+' μs':v<1?(v*1000).toFixed(3)+' ms':v.toFixed(3)+' s'}
function openPulsarSim(r){
 simRecord=r;simTurns=0;simPlaying=!paused;simLast=0
 put('simTitle',r[0]+' · Pulsar simulation');put('simIntro',({ 'J0534+2200':'Crab pulsar', 'J0835-4510':'Vela pulsar', 'J0205+6449':'Pulsar in 3C 58', 'J1513-5908':'PSR B1509−58'}[r[0]]||'ATNF catalogue source')+' — explore its rotation and radio signal.')
 put('simPeriod',String(r[1])+' ms');put('simFrequency',(1000/r[1]).toPrecision(6)+' Hz');put('simDM',Number(r[2]).toFixed(2)+' pc/cm³');put('simDistance',distModel(r).toFixed(3)+' kpc')
 put('simDelay',fmtTime(simDelay(800,r[2]))+' ('+(simDelay(800,r[2])*1000/r[1]).toFixed(2)+' turns)')
 $('simCorrect').checked=false;put('simPlay',simPlaying?'Pause':'Play')
 go(11);updateSimCharts();drawIndividual()
 if(!simAP){simAP=true;requestAnimationFrame(simLoop)}
}
function simLoop(t){if(current!==11){simAP=false;return}if(simLast&&simPlaying)simTurns+=Math.min(.1,(t-simLast)/1000)*(+$('simSpeed').value)/4;simLast=t;drawIndividual();requestAnimationFrame(simLoop)}
function drawIndividual(){
 if(!simRecord)return
 let c=g('simOrb'),w=900,h=480,t=simTurns*tau,s=simGeometry()
 c.drawImage(atlasBackground,0,0,w,h)
 // Projection of the spin and magnetic axes from an oblique viewpoint.
 c.save();c.translate(w*.5,h*.48)
 let viewTilt=.4
 function project(x,y,z){return [x*.88-y*.42,z*-Math.cos(viewTilt)+(x*.42+y*.88)*Math.sin(viewTilt)]}
 for(let k=1;k<=5;k++){c.beginPath();c.ellipse(0,0,72+k*23,18+k*10,-.05,0,tau);c.strokeStyle='#8ec9ff33';c.stroke()}
 c.setLineDash([5,7]);c.strokeStyle='#a4c8ff99';c.beginPath();c.moveTo(0,-190);c.lineTo(0,190);c.stroke();c.setLineDash([])
 c.fillStyle='#a7b9da';c.font='13px system-ui';c.fillText('Spin axis',9,-177)
 let a=[sin(s.a)*cos(t),sin(s.a)*sin(t),cos(s.a)],p=project(...a)
 function beam(sign){let x=sign*p[0]*245,y=sign*p[1]*245,grad=c.createLinearGradient(0,0,x||1,y||1);grad.addColorStop(0,'#b3e9ffdb');grad.addColorStop(.35,'#82a6ff80');grad.addColorStop(1,'#998dff00');c.fillStyle=grad;let m=Math.hypot(x,y)||1,wx=-y/m*70,wy=x/m*70;c.beginPath();c.moveTo(0,0);c.lineTo(x+wx,y+wy);c.quadraticCurveTo(x*1.1,y*1.1,x-wx,y-wy);c.closePath();c.fill();c.beginPath();c.moveTo(0,0);c.lineTo(x,y);c.strokeStyle='#c1caff77';c.stroke()}
 beam(-1);beam(1)
 let glow=c.createRadialGradient(0,0,18,0,0,100);glow.addColorStop(0,'#74cfff50');glow.addColorStop(1,'#50baff00');dot(c,0,0,100,glow)
 let core=c.createRadialGradient(-22,-28,1,0,0,65);core.addColorStop(0,'#fff');core.addColorStop(.18,'#b6edff');core.addColorStop(.55,'#4aa1ed');core.addColorStop(1,'#152e65');dot(c,0,0,65,core)
 for(let j=0;j<7;j++){let u=t+j*tau/7,x=cos(u)*50,y=sin(u)*12-1;c.beginPath();c.ellipse(x,y,4,2,.5,0,tau);c.fillStyle='#d5f7ff91';c.fill()}
 let o=project(sin(s.o),0,cos(s.o));c.setLineDash([4,6]);c.strokeStyle='#f8caa977';c.beginPath();c.moveTo(0,0);c.lineTo(o[0]*230,o[1]*230);c.stroke();c.setLineDash([]);dot(c,o[0]*230,o[1]*230,4,'#ffd3ac');c.fillStyle='#ffd3ac';c.fillText('Observer',o[0]*230+7,o[1]*230-5)
 c.restore();let intensity=pulseIntensity(simTurns%1,s),flash=c.createRadialGradient(w/2,h*.48,0,w/2,h*.48,180);flash.addColorStop(0,'#c0e5ff'+Math.round(intensity*95).toString(16).padStart(2,'0'));flash.addColorStop(1,'#c0e5ff00');dot(c,w/2,h*.48,180,flash)
 put('simTime',fmtTime(simTurns*simRecord[1]/1000));put('simPhase',Math.floor((simTurns%1)*100)+'%')
 let cursor=g('simPlot'),img=simPlotCache;if(img){cursor.putImageData(img,0,0);let x=50+(simTurns%1)*(960/2);cursor.strokeStyle='#fff9';cursor.setLineDash([5,5]);for(let k=0;k<2;k++){cursor.beginPath();cursor.moveTo(x+k*480,25);cursor.lineTo(x+k*480,233);cursor.stroke()}cursor.setLineDash([])}
}
let simPlotCache=null
function updateSimCharts(){
 if(!simRecord)return
 let s=simGeometry();put('simMagVal',$('simMag').value+'°');put('simObsVal',$('simObs').value+'°');put('simWidthVal',$('simWidth').value+'°')
 let peak=0;for(let i=0;i<360;i++)peak=Math.max(peak,pulseIntensity(i/360,s))
 put('simStatus',peak>.4?'The beam sweeps near the observer — strong model pulses.':peak>.03?'The beam grazes the observer — weak model pulses.':'The beam misses the observer — little model signal.')
 let c=g('simPlot');c.fillStyle='#091323';c.fillRect(0,0,1060,280);c.font='13px system-ui';c.lineWidth=1
 for(let i=0;i<=4;i++){let y=25+i*52;c.strokeStyle='#34465e';c.beginPath();c.moveTo(50,y);c.lineTo(1010,y);c.stroke();c.fillStyle='#9eb2ce';c.fillText((1-i/4).toFixed(2),8,y+4)}
 for(let i=0;i<=4;i++){let x=50+i*240;c.strokeStyle='#34465e';c.beginPath();c.moveTo(x,25);c.lineTo(x,233);c.stroke();c.fillStyle='#9eb2ce';c.fillText((i/2*simRecord[1]).toPrecision(4)+' ms',x-15,258)}
 for(let [freq,col] of [[1500,'#63e1e4'],[800,'#ba9aff']]){
  c.strokeStyle=col;c.lineWidth=2.5;c.beginPath();let delay=simDelayTurns(freq);for(let i=0;i<=960;i++){let y=233-208*pulseIntensity(i*2/960-delay,s);if(!i)c.moveTo(50+i,y);else c.lineTo(50+i,y)}c.stroke()
 }
 simPlotCache=c.getImageData(0,0,1060,280)
 let a=g('simWater'),im=a.createImageData(1060,180)
 for(let y=0;y<180;y++){let freq=1500-y*700/179,shift=simDelayTurns(freq);for(let x=0;x<1060;x++){let p=pulseIntensity(x*2/1060-shift,s),k=(y*1060+x)*4;im.data[k]=9+Math.round(160*p);im.data[k+1]=19+Math.round(205*p);im.data[k+2]=43+Math.round(209*p);im.data[k+3]=255}}
 a.putImageData(im,0,0)
}
$('simBack').onclick=()=>{go(4);if(simRecord)findStar(simRecord[0])}
$('simPlay').onclick=()=>{simPlaying=!simPlaying;put('simPlay',simPlaying?'Pause':'Play')}
$('simStep').onclick=()=>{simPlaying=false;put('simPlay','Play');simTurns+=.25;drawIndividual()}
$('simReset').onclick=()=>{simTurns=0;drawIndividual()}
;['simMag','simObs','simWidth','simCorrect'].forEach(id=>$(id).oninput=()=>{updateSimCharts();drawIndividual()})
// Research extensions: local catalogue comparison, reproducible evidence, and saved journal.
const labColors=['#96eadc','#bbabff','#f4b18c','#80b2ff','#e7b7e2','#f2d27d']
const famous={'CRAB':'J0534+2200','VELA':'J0835-4510','3C 58':'J0205+6449','B1509-58':'J1513-5908','PSR B1509-58':'J1513-5908'}
const catalogueLabel=r=>({ 'J0534+2200':'Crab', 'J0835-4510':'Vela','J0205+6449':'3C 58','J1513-5908':'PSR B1509−58'}[r[0]]||r[0])
const catFind=q=>{q=String(q).trim().toUpperCase().replaceAll('−','-');q=famous[q]||q;return q?(catalog.find(r=>r[0].toUpperCase()===q)||catalog.find(r=>r[0].toUpperCase().includes(q))):null}
const make=(tag,text='',cls='')=>{let e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e}
let comparisonIds=['J0534+2200','J0835-4510'],catalogListReady=false
try{let saved=JSON.parse(localStorage.pulsarComparison||'null');if(Array.isArray(saved)&&saved.length<=6)comparisonIds=saved.filter(x=>typeof x==='string')}catch{}
const compareRecords=()=>comparisonIds.map(id=>catalog.find(r=>r[0]===id)).filter(Boolean)
function saveComparison(){try{localStorage.pulsarComparison=JSON.stringify(comparisonIds)}catch{}}
function ccAdd(q){if(!catalog.length){put('ccStatus','Catalogue is loading. Try again shortly.');return}let r=catFind(q);if(!r){put('ccStatus','No match. Search by common name or catalogue ID.');return}if(comparisonIds.includes(r[0])){put('ccStatus',r[0]+' is already in the comparison.');return}if(comparisonIds.length>=6){put('ccStatus','Compare up to six pulsars at a time. Remove one to add another.');return}comparisonIds.push(r[0]);saveComparison();put('ccStatus',r[0]+' added.');renderComparison();if(compareRecords().length>=2)missionDone('compare')}
function formatMetric(v){return String(Number(Number(v).toPrecision(5)))}
const metricDefs={period:['Period (ms)',r=>r[1]],frequency:['Frequency (Hz)',r=>1000/r[1]],dm:['DM (pc/cm³)',r=>r[2]],distance:['Model distance (kpc)',r=>distModel(r)]}
function renderComparison(){
 if(!catalog.length){put('ccStatus','Loading the catalogue…');return}
 if(!catalogListReady){let frag=document.createDocumentFragment();for(let r of catalog){let o=document.createElement('option');o.value=r[0];frag.append(o)}$('ccNames').append(frag);catalogListReady=true;put('ccStatus','Choose from '+catalog.length.toLocaleString()+' catalogue records.')}
 let records=compareRecords(),cards=$('ccCards');cards.replaceChildren()
 records.forEach((r,i)=>{
  let card=make('div','','research-card');card.style.borderTop='3px solid '+labColors[i]
  let photo=photos.find(p=>p[1]===r[0]);if(photo){let img=document.createElement('img');img.src=photo[2];img.alt=photo[0]+' and surrounding nebula';card.append(img)}
  card.append(make('small',r[0]),make('h3',catalogueLabel(r)))
  let stats=make('div','','record-stat');for(let [key,label] of [['period','Period (ms)'],['frequency','Spin frequency (Hz)'],['dm','DM (pc/cm³)'],['distance','Distance (kpc)']]){let box=make('div');box.append(make('span',label),make('strong',formatMetric(metricDefs[key][1](r))));stats.append(box)}card.append(stats)
  btn(card,'Locate',()=>{go(4);findStar(r[0])})
  btn(card,'Simulate',()=>openPulsarSim(r))
  btn(card,'Remove',()=>{comparisonIds=comparisonIds.filter(id=>id!==r[0]);saveComparison();renderComparison()}).className='secondary'
  cards.append(card)
 })
 let key=$('ccMetric').value,[metric,fn]=metricDefs[key],vals=records.map(fn),log=$('ccLog').checked
 let positives=vals.filter(v=>v>0),lo=log?Math.min(...positives):0,hi=Math.max(0,...vals),bars=$('ccBars');bars.className='research-bars';bars.replaceChildren()
 records.forEach((r,i)=>{let v=vals[i],row=make('div','','measure-row'),track=make('div','','measure-track'),bar=make('i'),width=log?(v>0?(hi===lo?100:8+92*(Math.log(v)-Math.log(lo))/(Math.log(hi)-Math.log(lo))):0):(hi?100*v/hi:0);bar.style.width=width+'%';bar.style.background=labColors[i];track.append(bar);row.append(make('span',catalogueLabel(r)),track,make('span',formatMetric(v),'measure-value'));bars.append(row)})
 if(records.length<2)put('ccInsight','Add at least two pulsars to compare them.')
 else{let a=vals.indexOf(Math.min(...vals)),b=vals.indexOf(Math.max(...vals));put('ccInsight',metric+' · '+catalogueLabel(records[b])+' has the highest value and '+catalogueLabel(records[a])+' the lowest. '+(vals[a]>0?(vals[b]/vals[a]).toPrecision(4)+'× ratio. ':'')+(log?'Bar widths use logarithmic spacing from the smallest positive selected value; exact values are shown.':'Bar widths use a common linear scale.'))}
 table('ccTable',['Pulsar ID','Period (ms)','Spin (Hz)','DM','Distance (kpc)'],records.map(r=>[r[0],r[1].toString(),(1000/r[1]).toFixed(6),r[2],distModel(r).toFixed(3)]))
 $('ccCSV').disabled=$('ccNote').disabled=records.length===0
}
$('ccAdd').onclick=()=>ccAdd($('ccSearch').value);$('ccSearch').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();ccAdd(e.target.value)}}
document.querySelectorAll('[data-compare]').forEach(b=>b.onclick=()=>ccAdd(b.dataset.compare))
$('ccReset').onclick=()=>{comparisonIds=['J0534+2200','J0835-4510'];saveComparison();renderComparison()}
$('ccMetric').onchange=()=>{renderComparison();if(compareRecords().length>=2)missionDone('compare')};$('ccLog').onchange=renderComparison
$('ccCSV').onclick=()=>{save('pulsar,period_ms,spin_hz,dm_pc_cm3,distance_kpc\n'+compareRecords().map(r=>[r[0],r[1],1000/r[1],r[2],distModel(r)].join(',')).join('\n'),'pulsar-comparison.csv');if(compareRecords().length>=2)missionDone('compare')}

// A bounded, equal-overlap DM sweep reuses existing radio data or the current simulation.
let dmResult=null,dmBusy=false,dmSnapshot=null
function sourceSignature(){let s=settings();delete s.trial;return JSON.stringify([name,seed,s,$('filter').checked])}
function dmPlot(rows){
 let c=g('dmPlot'),width=960,height=280;c.fillStyle='#091426';c.fillRect(0,0,width,height)
 let low=Math.floor(Math.min(...rows.map(r=>r[3])))-1,high=Math.ceil(Math.max(...rows.map(r=>r[3])))+1,range=Math.max(1,high-low),x=i=>60+i*840/Math.max(1,rows.length-1),y=v=>230-(v-low)*190/range
 c.font='13px system-ui';for(let j=0;j<=4;j++){let val=low+range*j/4,Y=y(val);c.strokeStyle='#3b4a66';c.beginPath();c.moveTo(60,Y);c.lineTo(900,Y);c.stroke();c.fillStyle='#abbdd4';c.fillText(val.toFixed(1),7,Y+4)}
 c.fillStyle='#bcd0e8';c.fillText('Spectral peak / mean background (dB)',60,21);c.fillText(rows[0][0].toFixed(1)+' DM',60,257);c.fillText(rows.at(-1)[0].toFixed(1)+' DM',820,257)
 c.strokeStyle='#a8e9dc';c.lineWidth=2.5;c.beginPath();rows.forEach((r,i)=>{if(!i)c.moveTo(x(i),y(r[3]));else c.lineTo(x(i),y(r[3]))});c.stroke();rows.forEach((r,i)=>dot(c,x(i),y(r[3]),r===dmResult.best?5:3,r===dmResult.best?'#ffb18c':'#a8e9dc'))
}
async function runDM(){
 if(dmBusy)return;let from=+$('dmMin').value,to=+$('dmMax').value,trials=+$('dmTrials').value
 if(!$('dmMin').checkValidity()||!$('dmMax').checkValidity()||!Number.isFinite(from)||!Number.isFinite(to)||from<0||to>500||from>=to){put('dmStatus','Enter an increasing DM range between 0 and 500.');return}
 dmBusy=true;$('dmScan').disabled=true;$('dmResults').hidden=true;dmResult=null;$('dmProgress').max=trials;$('dmProgress').value=0;put('dmStatus','Preparing equal-length trial windows…')
 try{
  let s=settings(),capturedSource=source,signature=sourceSignature(),origin=name||'Simulation seed '+seed,filterOn=$('filter').checked,observation=source||synth(s),{rows,rate,nt}=observation
  let subset=rows.length>128?Array.from({length:128},(_,i)=>rows[Math.round(i*(rows.length-1)/127)]):rows
  let offsets=subset.map(r=>4148.808*(r.freq**-2-rows[0].freq**-2)*rate),maxOffset=Math.ceil(Math.max(...offsets)*to),n=2**Math.floor(Math.log2(Math.min(8192,nt-maxOffset)))
  if(!Number.isFinite(n)||n<128)throw Error('Not enough overlapping samples for this range. Reduce maximum DM or load a longer observation.')
  let stats=subset.map((r,j)=>{let end=Math.min(nt,n+maxOffset),mean=0,m2=0;for(let i=0;i<end;i++){let v=r.y[i];mean+=v;m2+=v*v}mean/=end;return {row:r,mean,sd:Math.sqrt(Math.max(0,m2/end-mean*mean)),offset:offsets[j]}})
  let med=stats.map(r=>r.sd).sort((a,b)=>a-b)[stats.length>>1],keep=stats.filter(r=>!filterOn||r.sd<=3*Math.max(med,1e-9));if(!keep.length)throw Error('No channels remain after interference screening.')
  let rowsOut=[]
  for(let t=0;t<trials;t++){
   let dm=from+(to-from)*t/(trials-1),y=new Float64Array(n)
   for(let q of keep){let shift=Math.round(q.offset*dm);for(let i=0;i<n;i++)y[i]+=q.row.y[i+shift]-q.mean}
   for(let i=0;i<n;i++)y[i]/=keep.length
   let spec=spectrum(y,rate),ms=spec.hz>0?1000/spec.hz:0,db=10*Math.log10(Math.max(1e-30,spec.ratio))
   if(Number.isFinite(db)&&ms>0)rowsOut.push([dm,spec.hz,ms,db])
   $('dmProgress').value=t+1;put('dmStatus',(t+1)+' of '+trials+' dispersion trials complete.');if(t%2===0)await new Promise(r=>setTimeout(r,0))
  }
  if(!rowsOut.length)throw Error('No measurable spectral peak. Choose a different observation.')
  let best=rowsOut.reduce((a,b)=>a[3]>=b[3]?a:b)
  dmResult={rows:rowsOut,best,n,rate,kept:keep.length,available:rows.length,origin,from,to,trials,date:new Date().toISOString(),filter:filterOn}
  dmSnapshot={source:capturedSource,signature}
  $('dmResults').hidden=false;dmPlot(rowsOut);table('dmTable',['Trial DM','Peak (Hz)','Period (ms)','Spectral ratio (dB)'],rowsOut.slice().sort((a,b)=>b[3]-a[3]).map(r=>[r[0].toFixed(2),r[1].toFixed(4),r[2].toFixed(3),r[3].toFixed(2)]))
  put('dmStatus','Strongest trial DM '+best[0].toFixed(2)+' · period '+best[2].toFixed(3)+' ms · '+best[3].toFixed(2)+' dB. Equal '+n+'-sample FFT windows; '+keep.length+'/'+rows.length+' channels. The highest peak may be an alias, harmonic or interference. No statistical discovery claim.')
  missionDone('scan')
 }catch(e){put('dmStatus',e.message)}finally{dmBusy=false;$('dmScan').disabled=false}
}
$('dmScan').onclick=runDM
$('dmApply').onclick=()=>{if(!dmResult)return;if(source!==dmSnapshot.source||sourceSignature()!==dmSnapshot.signature){put('dmStatus','Observation settings changed. Run the search again before applying a result.');return}let v=Math.round(dmResult.best[0]);$('labtrial').value=v;update();go(0);put('saved',' Trial DM set to '+v+' (rounded to the Observatory’s slider step).')}
$('dmCSV').onclick=()=>{if(dmResult)save('trial_dm,peak_hz,period_ms,spectral_db\n'+dmResult.rows.map(r=>r.join(',')).join('\n'),'dm-search.csv')}

// Model sensitivity and held-out benchmarks. The live random forest is unchanged.
let lastExplain=null
function candidateEvidence(){
 if(!trees||!examples)return null
 let values=[...$('fields').querySelectorAll('input')];if(values.length!==8||values.some(x=>!x.value.trim()||!x.validity.valid||!Number.isFinite(+x.value)))return null
 let features=examples[0].split(','),row=values.map(x=>+x.value),base=examples[7].split(',').map(Number),v=score(row,trees)
 let sensitivity=row.map((x,i)=>{let changed=row.slice();changed[i]=base[i];let alternative=score(changed,trees);return {feature:features[i],value:x,reference:base[i],alternative,delta:alternative-v}}).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta))
 return {model:'Random forest (HTRU2)',score:v,cutoff:cut,decision:v>=cut?'Review':'Below cutoff',features:features.map((feature,i)=>({feature,value:row[i]})),sensitivity,limitation:'Each feature replaced individually with low-example value. Scores are not calibrated probabilities; comparisons are descriptive, not causal.'}
}
function explain(){
 lastExplain=candidateEvidence();let area=$('explainBars');area.replaceChildren();if(!lastExplain){put('explainStatus','Enter valid candidate values and wait for the model to load.');return}
 let e=lastExplain;put('explainStatus','Current score '+e.score.toFixed(4)+' · cutoff '+e.cutoff.toFixed(4)+' · '+e.decision+'. Changes are relative to the current score.')
 area.className='research-bars';let max=Math.max(.001,...e.sensitivity.map(r=>Math.abs(r.delta)))
 for(let item of e.sensitivity){let row=make('div','','measure-row'),track=make('div','','measure-track'),bar=make('i');bar.style.width=100*Math.abs(item.delta)/max+'%';bar.style.background=item.delta<0?'#f3ad8f':'#a3eedc';track.append(bar);let n=make('span',item.feature.replaceAll('_',' '));n.title='Value '+item.value+' · substitute '+item.reference+' → score '+item.alternative.toFixed(4);row.append(n,track,make('span',(item.delta>=0?'+':'')+item.delta.toFixed(4),'measure-value'));area.append(row)}
 missionDone('explain')
}
$('explainScore').onclick=explain
function benchmark(c){let models={...d.models,...(c?{'1D CNN':c}:{})};table('modelBench',['Model','Precision','Recall','F1','TP','FP','FN','TN'],Object.entries(models).map(([n,r])=>[n,(r.precision*100).toFixed(2)+'%',(r.recall*100).toFixed(2)+'%',(r.f1*100).toFixed(2)+'%',r.tp,r.fp,r.fn,r.tn]))}
benchmark();fetch('cnn.json').then(r=>r.json()).then(benchmark).catch(()=>{})

// Persisted research notebook. Capture immutable data snapshots, never infer conclusions.
let notesList=[],notebookId=null,attachments=[],missionFlags={}
try{let x=JSON.parse(localStorage.pulsarNotebook||'[]');if(Array.isArray(x))notesList=x.filter(n=>n&&typeof n.id==='string'&&typeof n.title==='string'&&Array.isArray(n.evidence));missionFlags=JSON.parse(localStorage.pulsarMissions||'{}')||{}}catch{}
const fieldsNB=['Title','Question','Method','Findings','Limits']
function nbStore(){try{localStorage.pulsarNotebook=JSON.stringify(notesList);return true}catch{return false}}
function newNote(){notebookId=null;attachments=[];fieldsNB.forEach(k=>$('nb'+k).value='');put('nbStatus','Draft ready.');renderAttachments()}
function evidence(kind){
 if(kind==='deep')return dlEvidence();
 if(['nav','binary','pta','telescope'].includes(kind))return scienceEvidence(kind);if(kind==='ml')return mlEvidence();
 let date=new Date().toISOString(),id=Date.now()+'-'+Math.random().toString(36).slice(2,7)
 if(kind==='signal'&&run){let r=run;return {id,date,kind:'Observatory run',summary:(r.name||'Simulation seed '+r.seed)+' · peak '+r.ms.toFixed(3)+' ms · '+r.db.toFixed(2)+' dB',data:{source:r.name||'simulation',seed:r.seed,settings:Object.fromEntries(Object.keys(cfg).map(k=>[k,r[k]])),peak_ms:r.ms,peak_hz:r.hz,spectral_db:r.db,fft_bin_hz:r.df,trial_dm:r.trial,p_white_noise_approx:r.pval,filtered:r.filtered},limit:'Peak may be a harmonic or interference. Approximate p-value assumes independent white-noise power.'}}
 if(kind==='scan'&&dmResult)return {id,date,kind:'DM sweep',summary:dmResult.origin+' · strongest DM '+dmResult.best[0].toFixed(2)+' · '+dmResult.best[2].toFixed(3)+' ms',data:JSON.parse(JSON.stringify(dmResult)),limit:'Same capped FFT length and selected channels across trials. Strongest peak is a screening lead, not proof.'}
 if(kind==='comparison'&&compareRecords().length)return {id,date,kind:'Catalogue comparison',summary:compareRecords().map(r=>r[0]).join(', '),data:compareRecords().map(r=>({id:r[0],period_ms:r[1],spin_hz:1000/r[1],dm:r[2],distance_kpc:distModel(r),coordinates_kpc:r.slice(3)})),limit:'ATNF periods and DM; estimated model distances. No new observational measurement.'}
 if(kind==='classifier'){let data=candidateEvidence();if(data)return {id,date,kind:'Classifier candidate',summary:data.model+' · score '+data.score.toFixed(4)+' · '+data.decision,data,limit:data.limitation}}
 if(kind==='study'&&!$('paper').hidden)return {id,date,kind:'Research sweep',summary:$('titleQ').textContent,data:{question:$('titleQ').textContent,methods:$('methods').textContent,summary:$('summaryR').textContent,interpretation:$('notes').value,table:[...$('curve').querySelectorAll('tr')].map(tr=>[...tr.children].map(td=>td.textContent))},limit:'Simplified simulated observations; limited paired seeds and model assumptions.'}
 return null
}
function renderAttachments(){let box=$('nbEvidence');box.replaceChildren();for(let e of attachments){let row=make('div',e.kind+' · '+e.summary,'evidence-item');btn(row,'Remove attachment',()=>{attachments=attachments.filter(a=>a.id!==e.id);renderAttachments()}).className='secondary';box.append(row)}}
function attachToNote(kind,open=false){let e=evidence(kind);if(open)go(13);if(!e){put('nbStatus','No evidence available yet. Complete the selected activity first.');return}attachments.push(e);renderAttachments();put('nbStatus','Evidence attached to draft. Add your interpretation and save the entry.')}
$('nbCapture').onclick=()=>attachToNote($('nbSource').value);$('ccNote').onclick=()=>{if(compareRecords().length>=2)missionDone('compare');attachToNote('comparison',true)};$('dmNote').onclick=()=>attachToNote('scan',true);$('explainNote').onclick=()=>attachToNote('classifier',true)
$('record').insertAdjacentHTML('afterend',' <button id="noteRun" class="secondary">Notebook</button>');$('noteRun').onclick=()=>attachToNote('signal',true)
$('report').insertAdjacentHTML('afterend',' <button id="noteStudy" class="secondary">Capture study in notebook</button>');$('noteStudy').onclick=()=>attachToNote('study',true)
function showEntry(n){
 notebookId=n.id;fieldsNB.forEach(k=>$('nb'+k).value=String(n[k.toLowerCase()]||''));attachments=JSON.parse(JSON.stringify(n.evidence));renderAttachments();put('nbStatus','Editing '+n.title)
}
function renderNotebook(){
 put('nbCount',notesList.length+' entries');let box=$('nbEntries');box.replaceChildren()
 if(!notesList.length)box.append(make('p','No entries yet. Capture a signal, comparison or classifier result and save your first entry.','nb-empty'))
 for(let n of notesList){let card=make('div','','nb-entry');card.append(make('small',new Date(n.updated).toLocaleString()),make('h3',n.title))
  for(let [key,title] of [['question','Question'],['method','Method'],['findings','Findings'],['limits','Limitations']])if(n[key]){let line=make('p');line.append(make('strong',title+' — '),document.createTextNode(n[key]));card.append(line)}
  for(let e of n.evidence){let item=make('div',e.kind+' · '+e.summary,'evidence-list');item.append(make('p',e.limit||''));let detail=document.createElement('details');detail.append(make('summary','View evidence'),make('p',JSON.stringify(e.data,null,2)));item.append(detail);card.append(item)}
  btn(card,'Edit',()=>showEntry(n));btn(card,'Delete',()=>{if(confirm('Delete this saved notebook entry? Export a copy first if needed.')){notesList=notesList.filter(x=>x.id!==n.id);if(notebookId===n.id)newNote();nbStore();renderNotebook()}}).className='secondary';box.append(card)
 }
 ;['nbMarkdown','nbJSON','nbPrint'].forEach(id=>$(id).disabled=notesList.length===0)
}
$('nbNew').onclick=newNote
$('nbSave').onclick=()=>{
 let title=$('nbTitle').value.trim();if(!title){put('nbStatus','Enter a title before saving.');$('nbTitle').focus();return}
 if(!notebookId&&notesList.length>=60){put('nbStatus','Notebook reached 60 entries. Export and remove an older entry.');return}
 let n={id:notebookId||Date.now()+'-'+Math.random().toString(36).slice(2,7),updated:new Date().toISOString(),evidence:JSON.parse(JSON.stringify(attachments))}
 fieldsNB.forEach(k=>n[k.toLowerCase()]=$('nb'+k).value.trim())
 notesList=[n,...notesList.filter(x=>x.id!==n.id)];notebookId=n.id;let saved=nbStore();put('nbStatus',saved?'Entry saved in this browser.':'Storage is unavailable or full. Export immediately to retain this entry.');renderNotebook();if(n.evidence.length&&n.findings)missionDone('notebook')
}
function markdownReport(){return ['# PulsarLab research notebook','Exported '+new Date().toISOString(),'Source reference: https://www.atnf.csiro.au/research/pulsar/psrcat/','HTRU2: https://doi.org/10.24432/C5DK6R','',...notesList.flatMap(n=>['## '+n.title,'Date: '+n.updated,...[['Question','question'],['Method','method'],['Findings','findings'],['Limitations','limits']].flatMap(([label,key])=>['### '+label,n[key]||'Not recorded','']),...n.evidence.flatMap(e=>['### Evidence — '+e.kind,e.summary,e.limit||'','    '+JSON.stringify(e.data,null,2).replaceAll('\n','\n    '),''])])].join('\n')}
$('nbMarkdown').onclick=()=>save(markdownReport(),'pulsarlab-research-report.md')
$('nbJSON').onclick=()=>save(JSON.stringify({schema:1,exported:new Date().toISOString(),entries:notesList},null,2),'pulsarlab-notebook.json')
$('nbPrint').onclick=()=>print()

const missions=[['scan','Recover a signal','Run a dispersion-measure search and inspect the strongest trial.',9],['compare','Compare stellar clocks','Add another catalogue pulsar or compare a different metric.',12],['explain','Review an AI candidate','Calculate feature sensitivity in the live random forest.',2],['study','Run a reproducible experiment','Finish the 60-trial study in Research lab.',7],['notebook','Document the evidence','Save a notebook entry with captured evidence and your findings.',13],['navigation','Recover spacecraft position','Solve a timing-based position estimate.',15],['binary','Study an orbit','Run the binary pulsar timing experiment.',15],['pta','Explore timing correlations','Run a synthetic timing array.',15],['telescope','Correct a dispersed pulse','Run the virtual telescope experiment.',15],['training','Train a classifier','Train and evaluate two models on held-out data.',16],['deep','Train a deep network','Fit and evaluate a multilayer neural classifier.',17]]
function missionDone(id){if(missionFlags[id])return;missionFlags[id]=true;try{localStorage.pulsarMissions=JSON.stringify(missionFlags)}catch{};renderMissions()}
function renderMissions(){let box=$('missionList');box.replaceChildren();for(let [id,title,desc,page] of missions){let row=make('div','',('mission-row '+(missionFlags[id]?'done':''))),icon=make('div',missionFlags[id]?'✓':'○','mission-icon'),info=make('div','','mission-info');info.append(make('strong',title),make('p',desc));row.append(icon,info);btn(row,missionFlags[id]?'Revisit':'Start',()=>{go(page);if(page===15)selectScience(id==='navigation'?'nav':id)}).className='secondary';box.append(row)}let count=missions.filter(m=>missionFlags[m[0]]).length;$('missionProgress').max=missions.length;$('missionProgress').value=count;put('missionStatus',count+' of '+missions.length+' research missions completed.')}
renderMissions();renderNotebook();renderAttachments()
const researchRoutes=[['Compare pulsars',12],['Research notebook',13]]
researchRoutes.forEach(([title,page])=>{btn($('links'),title,()=>go(page));btn($('routes'),title,()=>go(page))})
$('atlasFocus').insertAdjacentHTML('afterend',' <button id="atlasCompare" class="secondary">Compare pulsar</button>');$('atlasCompare').onclick=()=>{if(selected){ccAdd(selected[0]);go(12)}else{go(12);put('ccStatus','Choose a catalogue pulsar to start.')}} 
$('atlasCompare').disabled=!selected

// Dedicated local research assistant: retrieved knowledge and live scientific results.
let aiHistory=[]
const aiFmt=(v,n=2)=>Number.isFinite(v)?Number(v).toFixed(n):'Unavailable'
function aiRecords(q){
 let upper=q.toUpperCase().replaceAll('−','-'), ids=[]
 for(let [alias,id] of Object.entries(famous)){let re=new RegExp('(?:^|[^A-Z0-9])'+alias.replace(/[.*+?^$${}()|[\]\\]/g,'\\$&')+'(?:$|[^A-Z0-9])');if(re.test(upper))ids.push(id)}
 for(let id of upper.match(/J\d{4}[+-]\d{2,4}[A-Z]?/g)||[])ids.push(id)
 return [...new Set(ids)].map(id=>({id,r:catalog.find(r=>r[0].toUpperCase()===id)}))
}
function aiReply(q){
 let t=q.toLowerCase(),items=aiRecords(q),result=(text,source,page,label='Open related tool',kind=null,record=null)=>({text,source,page,label,kind,record})
 if(items.length){
   if(!catalog.length)return result('The catalogue is still loading or unavailable. Try again shortly.','Local ATNF data',4,'Open atlas')
   let records=items.filter(x=>x.r).map(x=>x.r)
   if(!records.length)return result('I could not find '+items.map(x=>x.id).join(', ')+' in the bundled catalogue. Check the exact J designation in the atlas. I will not invent measurements.','Local ATNF data',4,'Open atlas')
   let detail=records.map(r=>catalogueLabel(r)+' ('+r[0]+')\n• Rotation period: '+aiFmt(r[1],4)+' ms\n• Spin frequency: '+aiFmt(1000/r[1],3)+' Hz\n• DM: '+aiFmt(+r[2],2)+' pc/cm³\n• Model distance: '+aiFmt(distModel(r),3)+' kpc').join('\n\n')
   if(records.length>1){let ordered=records.slice().sort((a,b)=>a[1]-b[1]);detail+='\n\n'+catalogueLabel(ordered[0])+' rotates '+aiFmt(ordered.at(-1)[1]/ordered[0][1],2)+' times as fast as '+catalogueLabel(ordered.at(-1))+'.'}
   if(records.length<items.length)detail+='\n\nUnmatched: '+items.filter(x=>!x.r).map(x=>x.id).join(', ')+'.'
   return result(detail+'\n\nThese are bundled measurements and model distances, not a live telescope observation.','ATNF catalogue · calculated frequency',records.length>1?12:4,records.length>1?'Compare these pulsars':'Locate in atlas',null,records.map(r=>r[0]))
 }
 if(/\b(fastest|slowest)\b/.test(t)&&/\b(pulsar|pulsars|star|catalogue|catalog|rotation|rotating)\b/.test(t)){
   if(!catalog.length)return result('The catalogue is not available yet.','Local ATNF data',4,'Open atlas')
   let r=catalog.filter(r=>r[1]>0).reduce((a,b)=>t.includes('fastest')?(a[1]<b[1]?a:b):(a[1]>b[1]?a:b))
   return result('In the bundled catalogue, '+r[0]+' has the '+(t.includes('fastest')?'shortest':'longest')+' recorded period: '+aiFmt(r[1],4)+' ms, equivalent to '+aiFmt(1000/r[1],4)+' Hz. This is a ranking of the local dataset, not a claim about every known pulsar.','ATNF catalogue',4,'Locate in atlas',null,[r[0]])
 }
 if(/\b(dm sweep|dm search|dispersion search|best dm|strongest trial|trial result)\b/.test(t)){
   if(!dmResult)return result('No dispersion sweep has been completed. Open Discovery mode, set the DM range, and run a search. I can then explain the strongest trial and its limitations.','Current lab state',9,'Run DM search')
   let z=dmResult,b=z.best;return result('Latest completed DM sweep: '+z.origin+'\n• Strongest trial DM: '+aiFmt(b[0])+' pc/cm³\n• Peak period: '+aiFmt(b[2],3)+' ms\n• Spectral ratio: '+aiFmt(b[3])+' dB\n• Equal FFT windows: '+z.n+' samples, '+z.kept+'/'+z.available+' channels used.\n\nInspect neighboring trials and check that the strongest period is not an alias, harmonic or interference. The sweep is screening evidence and may refer to an earlier observation.','Latest DM sweep',9,'Inspect sweep','scan')
 }
 if(/\b(current|my|this|latest|interpret|analyse|analyze|review)\b/.test(t)&&/\b(classifier|candidate|score|prediction|feature|ai|forest|classification)\b/.test(t)||/\bwhy (this|my|the) score\b/.test(t)){
   let e=candidateEvidence();if(!e)return result('The classifier is loading or the candidate inputs are invalid. Open AI classifier and choose a valid example.','Current model state',2,'Open classifier')
   let z=e.sensitivity[0];return result('Live random forest result\n• Candidate score: '+aiFmt(e.score,4)+'\n• Review cutoff: '+aiFmt(e.cutoff,4)+'\n• Decision: '+e.decision+'\n• Largest one-feature change: '+z.feature.replaceAll('_',' ')+' ('+(z.delta>=0?'+':'')+aiFmt(z.delta,4)+' when replaced by the low-example value).\n\nA score is not a calibrated probability or proof of a pulsar. Feature sensitivity is descriptive, not causal. Review the profile, DM curve and independent evidence.','HTRU2 random forest · current candidate inputs',2,'Open classifier','classifier')
 }
 if(/\b(current|my|this|latest|interpret|analyse|analyze|review|summarize|summarise)\b/.test(t)&&/\b(signal|observation|run|peak|fft|period|data|result|results)\b/.test(t)){
   if(!run||!run.hz)return result('No measurable peak is available. Start an Observatory run or load a supported radio file.','Current lab state',0,'Open Observatory')
   let r=run,near=catalog.length?catalog.reduce((a,b)=>Math.abs(a[1]-r.ms)<Math.abs(b[1]-r.ms)?a:b):null
   return result('Current '+(r.name?'imported observation: '+r.name:'simulation (seed '+r.seed+')')+'\n• Peak period: '+aiFmt(r.ms,3)+' ms\n• Peak frequency: '+aiFmt(r.hz,3)+' Hz\n• Trial DM: '+r.trial+' pc/cm³\n• Spectral ratio: '+aiFmt(r.db)+' dB\n• FFT bin width: '+aiFmt(r.df,4)+' Hz'+(near?'\n• Closest catalogue period: '+near[0]+' ('+aiFmt(near[1],3)+' ms)':'')+'\n\n'+(r.name?'Check the waterfall, independent data and interference.':'This run uses simulated data; compare to the configured source period of '+r.period+' ms.')+' Period similarity alone cannot identify a source. Try a DM sweep to check the peak.','Current Observatory run · '+(r.name?'imported data':'simulation'),9,'Open Discovery mode','signal')
 }
 if(/\b(compare|comparison)\b/.test(t)&&/\b(selected|current|my|pulsars|catalogue|catalog)\b/.test(t)){
  let records=compareRecords();if(records.length<2)return result('Choose at least two pulsars in the comparison lab first.','Current comparison',12,'Open comparison')
  let ordered=records.slice().sort((a,b)=>a[1]-b[1]),a=ordered[0],b=ordered.at(-1)
  return result(records.map(r=>catalogueLabel(r)+' · '+aiFmt(r[1],3)+' ms · '+aiFmt(1000/r[1],2)+' Hz · DM '+aiFmt(+r[2])).join('\n')+'\n\n'+catalogueLabel(a)+' rotates '+aiFmt(b[1]/a[1],2)+' times as fast as '+catalogueLabel(b)+'. DM describes the electron column, not spin speed.','Selected ATNF comparison records',12,'Open comparison','comparison')
 }
 let conv=t.match(/(\d+(?:\.\d+)?)\s*(milliseconds?|ms|seconds?|s|hertz|hz)\b/)
 if(conv&&/\b(convert|frequency|period|spin|rotate|rotation|hertz|hz)\b/.test(t)){
  let n=+conv[1],unit=conv[2];if(n>0){if(/hz|hertz/.test(unit))return result(n+' Hz corresponds to '+aiFmt(1000/n,4)+' ms per rotation, using P = 1000 / f.','Period-frequency relation',12,'Compare pulsars');let ms=/^ms|millisecond/.test(unit)?n:n*1000;return result(n+' '+unit+' corresponds to '+aiFmt(1000/ms,4)+' rotations per second (Hz), using f = 1000 / P in ms.','Period-frequency relation',12,'Compare pulsars')}
 }
 let doc=window.PulsarTutor.retrieve(q);
 if(doc){let [id,title,keys,body,next,page,src]=doc;let reply=result(title+'\n\n'+body+'\n\nTry it: '+next,src,page);if(page===15)reply.science=({navigation:'nav',binary:'binary',pta:'pta',virtual:'telescope'})[id];return reply}
 if(/^(hi|hello|hey|help)[!. ]*$/i.test(q.trim()))return result('Hello! Ask a question about pulsars, signal processing, data analysis, models or your research project. Try one of the suggestions below.','PulsarLab local knowledge assistant',8,'Open learning centre')
 return result('I don’t have a reliable answer to that question in the local research knowledge base. Try rephrasing with a pulsar name or ID, dispersion measure, FFT, model score, or internship project. I can also interpret your current observation.','No matching local knowledge',8,'Open learning centre')
}
function aiOpen(r){if(r.science){go(15);selectScience(r.science);return}if(r.record?.length){if(r.record.length>1){comparisonIds=r.record.slice(0,6);saveComparison();go(12)}else{go(4);findStar(r.record[0])}}else if(Number.isInteger(r.page))go(r.page)}
function aiNotebook(r,q,snapshot){go(13);if(!$('nbTitle').value.trim())$('nbTitle').value='AI-assisted research notes';if(!$('nbQuestion').value.trim())$('nbQuestion').value=q;let f=$('nbFindings');let addition='Assistant notes (review before treating as findings):\n'+r.text;let previous=f.value.trim(),combined=(previous?previous+'\n\n':'')+addition;if(f.maxLength>0&&combined.length>f.maxLength){put('nbStatus','Draft findings are nearly full. Export or save the existing entry, then add this response to a new note.');return}f.value=combined;if(snapshot){attachments.push(snapshot);renderAttachments()}put('nbStatus','Assistant response added to draft'+(snapshot?' with its captured evidence':'')+'. Review, edit and save it.')}
function aiRenderMessage(role,text,r=null,q='',snapshot=null){let row=make('div','','ai-message '+role);row.append(make('small',role==='user'?'You':'Nova · local assistant'),make('div',text,'ai-bubble'));if(r){row.append(make('div','Source: '+r.source,'ai-meta'));let actions=make('div','','ai-msg-actions');if(Number.isInteger(r.page))btn(actions,r.label,()=>aiOpen(r)).className='secondary';btn(actions,'Add to notebook',()=>aiNotebook(r,q,snapshot)).className='secondary';row.append(actions)}$('aiMessages').append(row);$('aiMessages').scrollTop=$('aiMessages').scrollHeight}
function aiAsk(q){q=String(q).trim().slice(0,500);if(!q)return;$('aiQuery').value='';aiRenderMessage('user',q);let r=aiReply(q),snapshot=r.kind?evidence(r.kind):null;aiRenderMessage('assistant',r.text,r,q,snapshot);aiHistory.push({q,reply:r.text,source:r.source,date:new Date().toISOString()});$('aiExport').disabled=false;renderAI()}
function aiReset(){aiHistory=[];$('aiMessages').replaceChildren();aiRenderMessage('assistant','Welcome aboard. I can explain pulsar science, look up real catalogue entries, analyze a current run and help plan your research. What would you like to investigate?');$('aiExport').disabled=true;$('aiQuery').value=''}
function renderAI(){
 let area=$('aiLive');area.replaceChildren();function block(label,value,sub){let b=make('div','','ai-live-block');b.append(make('small',label),make('strong',value),make('p',sub));area.append(b)}
 block('Observation',run?.hz?aiFmt(run.ms,3)+' ms':'No peak available',run?.hz?(run.name?'Imported observation':'Simulation')+' · '+aiFmt(run.hz,3)+' Hz · trial DM '+run.trial:'Run Observatory first')
 let e=candidateEvidence();block('Classifier',e?aiFmt(e.score,4):'Loading / invalid input',e?e.decision+' · threshold '+aiFmt(e.cutoff,4):'Use a valid HTRU2 candidate')
 block('Catalogue',catalog.length?catalog.length.toLocaleString()+' pulsars':'Loading / unavailable','Bundled ATNF records; not a live feed')
 block('DM sweep',dmResult?'DM '+aiFmt(dmResult.best[0]):'No search yet',dmResult?'Latest completed scan · '+aiFmt(dmResult.best[2],3)+' ms':'Run a search in Discovery mode')
}
$('aiForm').onsubmit=e=>{e.preventDefault();aiAsk($('aiQuery').value)}
$('aiQuery').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();aiAsk($('aiQuery').value)}}
$('aiClear').onclick=()=>{aiReset();$('aiQuery').focus()}
$('aiRefresh').onclick=renderAI
$('aiExport').onclick=()=>save('# PulsarLab AI Assistant chat\n\nLocal retrieved and calculated answers.\n\n'+aiHistory.map(a=>'## '+a.q+'\n\n'+a.reply+'\n\nSource: '+a.source+'\nDate: '+a.date).join('\n\n'),'pulsarlab-ai-chat.md')
for(let [label,q] of [['What is a pulsar?','What is a pulsar?'],['Explain current signal','Interpret my current observation'],['Review AI score','Explain my classifier score'],['Compare Crab & Vela','Compare Crab and Vela'],['Plan an internship project','Suggest a pulsar internship research project'],['Explain dispersion','What is dispersion measure?']])btn($('aiSuggestions'),label,()=>aiAsk(q)).className='secondary'
for(let [label,page] of [['Analyze radio data',0],['Use the trained classifier',2],['Run dispersion search',9],['Compare pulsars',12],['Open research notebook',13]])btn($('aiActions'),label,()=>go(page)).className='secondary'
btn($('links'),'AI Research Assistant',()=>go(14));btn($('routes'),'AI Research Assistant',()=>go(14))
$('ask').onclick=()=>{$('guide').hidden=true;go(14)}
aiReset()

// Applied science and reproducible machine learning labs.
const SC=window.PulsarScience, sciResults={}, sciSeeds={nav:42,binary:42,pta:42,telescope:42}, navDefault=['J0437-4715','J0218+4232','J1024-0719','J1713+0747','J1909-3744','J0534+2200','J0835-4510'];
let activeScience='nav',mlResult=null,mlData=null,mlDataset='HTRU2 (R. Lyon, UCI)',mlBusy=false;
const scienceDefs={
 nav:{title:'Spacecraft navigation',label:'Navigation',desc:'Recover a simulated spacecraft position and clock offset using pulsar arrival-time measurements.',source:'NASA SEXTANT X-ray navigation demonstration',url:'https://ntrs.nasa.gov/citations/20190031975',limit:'Static plane-wave least squares with known pulse numbering, catalogue directions and independent Gaussian measurement error. No ephemerides, orbital dynamics, instrument visibility or flight-grade timing model.',controls:[['x','True X (km)',-15000,15000,3200,100],['y','True Y (km)',-15000,15000,-1800,100],['z','True Z (km)',-15000,15000,1200,100],['clock','Clock bias (µs)',-500,500,100,10],['noise','Timing noise (µs)',0,1000,40,5]]},
 binary:{title:'Binary pulsar timing',label:'Binary systems',desc:'Model the orbit of a pulsar and its companion, then see how light-travel time and radial motion alter measured pulses.',source:'Binary and Millisecond Pulsars, D. R. Lorimer',url:'https://link.springer.com/article/10.12942/lrr-2005-7',limit:'Newtonian two-body Kepler orbit with first-order Doppler shift and Rømer delay only. No relativistic timing effects, orbital decay or real binary timing solution.',controls:[['mass','Pulsar mass (solar masses)',1,2.4,1.4,.1],['companion','Companion mass (solar masses)',.1,2.4,1.2,.1],['hours','Orbital period (hours)',2,72,8,1],['e','Eccentricity',0,.8,.25,.05],['inclination','Inclination (degrees)',0,90,65,5],['omega','Periastron angle (degrees)',0,360,30,15],['spin','Intrinsic spin period (ms)',2,100,20,1]]},
 pta:{title:'Gravitational-wave timing array',label:'Timing array',desc:'Generate correlated pulsar timing residuals, then explore how angular separation and measurement noise influence the correlation pattern.',source:'NANOGrav: Hellings and Downs curve',url:'https://nanograv.org/glossary/hellings-and-downs-curve',limit:'Toy isotropic-background covariance sampled at independent epochs with Gaussian noise and synthetic sky directions. Real PTA analyses use red-noise time series, timing-model fits and statistical significance tests.',controls:[['count','Synthetic pulsars',4,20,12,1],['epochs','Independent samples per pulsar',32,512,160,32],['signal','Correlated signal RMS (ns)',0,500,150,10],['noise','Independent noise RMS (ns)',0,500,100,10]]},
 telescope:{title:'Virtual radio telescope',label:'Virtual telescope',desc:'Tune the observing band, dish and dispersion correction for a synthetic observation of a selected catalogue pulsar.',source:'ATNF Pulsar Catalogue',url:'https://www.atnf.csiro.au/research/pulsar/psrcat/',limit:'Synthetic Gaussian pulses, 16 frequency channels and 4,096 samples. Dish gain and noise are illustrative, not a calibrated telescope sensitivity model. The spin period is known for folding; not a blind search.',controls:[['dish','Dish diameter (m)',10,100,50,5],['center','Centre frequency (MHz)',600,1800,1500,50],['bandwidth','Bandwidth (MHz)',100,600,250,50],['trial','Trial DM (pc/cm³)',0,500,57,1],['noise','Noise amplitude',.1,5,1,.1]]}
};
function scienceControls(kind){let d=scienceDefs[kind];return d.controls.map(([key,label,min,max,v,step])=>'<label for="sc_'+kind+'_'+key+'">'+label+' <output id="sv_'+kind+'_'+key+'">'+v+'</output><input id="sc_'+kind+'_'+key+'" type="range" min="'+min+'" max="'+max+'" value="'+v+'" step="'+step+'"></label>').join('')}
function scienceSettings(kind){return Object.fromEntries(scienceDefs[kind].controls.map(([k])=>[k,+$('sc_'+kind+'_'+k).value]))}
function sciNum(n,d=2){return Number.isFinite(n)?n.toFixed(d):'—'}
function scMetric(box,k,v,sub=''){let card=make('div','','science-metric');card.append(make('small',k),make('strong',v));if(sub)card.append(make('span',sub));box.append(card)}
function chart(id,series,xLabel,yLabel,opts={}){
 let c=g(id),w=c.canvas.width,h=c.canvas.height,p={l:78,r:24,t:22,b:58},ww=w-p.l-p.r,hh=h-p.t-p.b,pts=series.flatMap(s=>s.points).filter(v=>Number.isFinite(v[0])&&Number.isFinite(v[1])),xmin=opts.xmin??Math.min(...pts.map(v=>v[0])),xmax=opts.xmax??Math.max(...pts.map(v=>v[0])),ymin=opts.ymin??Math.min(...pts.map(v=>v[1])),ymax=opts.ymax??Math.max(...pts.map(v=>v[1]));if(xmax===xmin){xmin-=1;xmax+=1}if(ymax===ymin){ymin-=1;ymax+=1}const X=x=>p.l+ww*(x-xmin)/(xmax-xmin),Y=y=>p.t+hh*(ymax-y)/(ymax-ymin);
 c.fillStyle='#091323';c.fillRect(0,0,w,h);c.font='13px system-ui';c.textAlign='right';for(let i=0;i<=4;i++){let y=p.t+i*hh/4;c.strokeStyle='#34445d';c.beginPath();c.moveTo(p.l,y);c.lineTo(w-p.r,y);c.stroke();c.fillStyle='#c1d1e5';c.fillText((ymax-i*(ymax-ymin)/4).toPrecision(3),p.l-8,y+4)}
 c.textAlign='center';for(let i=0;i<=4;i++){let x=p.l+i*ww/4;c.fillStyle='#b4c5dd';c.fillText((xmin+i*(xmax-xmin)/4).toPrecision(3),x,h-34)}c.fillText(xLabel,w/2,h-11);c.save();c.translate(15,h/2);c.rotate(-Math.PI/2);c.fillText(yLabel,0,0);c.restore();
 c.save();c.beginPath();c.rect(p.l,p.t,ww,hh);c.clip();for(let s of series){c.strokeStyle=s.color;c.fillStyle=s.color;c.lineWidth=2;if(s.dots){for(let v of s.points){c.beginPath();c.arc(X(v[0]),Y(v[1]),s.radius||3,0,TAUscience);c.fill()}}else{c.beginPath();s.points.forEach((v,i)=>i?c.lineTo(X(v[0]),Y(v[1])):c.moveTo(X(v[0]),Y(v[1])));c.stroke()}}c.restore();c.textAlign='left';
}
const TAUscience=Math.PI*2;
function sciCanvas(id,name){return '<canvas id="'+id+'" width="900" height="330" role="img" aria-label="'+name+'"></canvas>'}
const colorS=['#84e6d5','#f6ac8d','#aca8ff','#82baff'];
const sciPage=make('div','','module');sciPage.id='spaceScience';sciPage.hidden=true;
sciPage.innerHTML='<div class="science-heading"><div><small>APPLIED ASTRONOMY</small><h1>Space Science Lab</h1><p>Investigate four research problems with interactive mathematical simulations.</p></div></div><div class="science-tabs" id="scienceTabs" role="group" aria-label="Science experiments"></div><div id="scienceExperiments"></div>';
$('notebook').before(sciPage);
for(let [kind,d] of Object.entries(scienceDefs)){
 let panel=make('div','','science-experiment');panel.id='science_'+kind;panel.hidden=kind!==activeScience;
 let extras=kind==='nav'?'<label>Timing sources<select id="sc_nav_count"><option value="4">4 pulsars</option><option selected value="6">6 pulsars</option><option value="7">7 pulsars</option></select></label><p class="science-caption">Choose a source count to change the geometry of the solution.</p>':kind==='telescope'?'<label>Catalogue pulsar<input id="sc_tel_name" value="Crab" placeholder="Crab, Vela or J designation"></label><button id="sc_tel_apply" class="secondary">Use source DM</button><label class="science-check"><input type="checkbox" id="sc_tel_rfi"> Add 50 Hz interference</label>':'';
 panel.innerHTML='<h2>'+d.title+'</h2><p>'+d.desc+'</p><div class="science-grid"><div class="research-panel science-controls"><h3>Experiment controls</h3>'+extras+scienceControls(kind)+'<div class="science-buttons"><button id="sc_run_'+kind+'">Run experiment</button>'+(kind!=='binary'?'<button id="sc_seed_'+kind+'" class="secondary">New noise seed</button>':'')+'</div><p id="sc_status_'+kind+'" role="status" class="science-caption">Run the experiment to calculate results.</p></div><div class="science-results"><div id="sc_metrics_'+kind+'" class="science-metrics"></div><div class="research-panel science-chart"><h3 id="sc_charttitle_'+kind+'">Results</h3>'+sciCanvas('sc_plot_'+kind,'Scientific results chart')+'<div id="sc_legend_'+kind+'" class="science-legend"></div></div><div id="sc_second_'+kind+'" class="research-panel science-chart" hidden><h3 id="sc_title2_'+kind+'"></h3>'+sciCanvas('sc_plot2_'+kind,'Secondary results chart')+'<div id="sc_legend2_'+kind+'" class="science-legend"></div></div><div class="research-panel"><h3>Measured results</h3><div id="sc_table_'+kind+'" class="science-table"></div><div class="science-buttons"><button id="sc_csv_'+kind+'" disabled>Export CSV</button><button id="sc_note_'+kind+'" disabled class="secondary">Capture in notebook</button></div><p class="science-caption">'+d.limit+'</p><a href="'+d.url+'" target="_blank" rel="noopener">'+d.source+'</a></div></div></div>';
 $('scienceExperiments').append(panel);
 let tab=btn($('scienceTabs'),d.label,()=>selectScience(kind));tab.id='sc_tab_'+kind;tab.setAttribute('aria-pressed',String(kind===activeScience));
 for(let [k] of d.controls){$('sc_'+kind+'_'+k).oninput=()=>{put('sv_'+kind+'_'+k,$('sc_'+kind+'_'+k).value);scienceDirty(kind)}}
 $('sc_run_'+kind).onclick=()=>runScience(kind);
 if($('sc_seed_'+kind))$('sc_seed_'+kind).onclick=()=>{sciSeeds[kind]++;runScience(kind)};
 $('sc_csv_'+kind).onclick=()=>exportScience(kind);$('sc_note_'+kind).onclick=()=>scienceNote(kind);
}
function scienceDirty(kind){if(sciResults[kind])put('sc_status_'+kind,'Settings changed. Run again to update the results; exports refer to the last completed experiment.')}
$('sc_nav_count').onchange=()=>scienceDirty('nav');$('sc_tel_name').oninput=()=>scienceDirty('telescope');$('sc_tel_rfi').onchange=()=>scienceDirty('telescope');
$('sc_tel_apply').onclick=()=>{let r=catFind($('sc_tel_name').value);if(!r){put('sc_status_telescope','Catalogue source not found.');return}if(r[2]>500){put('sc_status_telescope','This source DM exceeds this simulator’s trial-DM limit of 500.');return}$('sc_telescope_trial').value=Math.round(r[2]);put('sv_telescope_trial',$('sc_telescope_trial').value);scienceDirty('telescope')};
function selectScience(kind){activeScience=kind;for(let k of Object.keys(scienceDefs)){$('science_'+k).hidden=k!==kind;$('sc_tab_'+k).setAttribute('aria-pressed',String(k===kind))}if(!sciResults[kind])runScience(kind)}
function legend(id,labels){let el=$(id);el.replaceChildren();labels.forEach(([txt,col])=>{let item=make('span',txt);item.style.borderLeft='4px solid '+col;el.append(item)})}
function runScience(kind){
 try{
 let p=scienceSettings(kind),r,metrics=$('sc_metrics_'+kind),seed=sciSeeds[kind];
 if(kind==='nav'){
  let records=navDefault.map(id=>catalog.find(v=>v[0]===id)).filter(Boolean).slice(0,+$('sc_nav_count').value);if(records.length<4)throw Error('The catalogue is still loading. Try again shortly.');
  r=SC.navigation(records,p,seed);metrics.replaceChildren();$('sc_second_'+kind).hidden=true;scMetric(metrics,'3D position error',sciNum(r.error,3)+' km','True versus estimated position');scMetric(metrics,'Estimated clock bias',sciNum(r.estimatedClock,2)+' µs','True '+p.clock+' µs');scMetric(metrics,'Geometry (PDOP)',sciNum(r.pdop,3),'Lower is better');scMetric(metrics,'Expected position RMS',sciNum(r.predictedRmsKm,2)+' km','Linear noise model');
  put('sc_charttitle_nav','Recovered position · XY projection');let extent=Math.max(500,...r.truth.map(Math.abs),...r.estimate.map(Math.abs))*1.25;
  chart('sc_plot_nav',[{points:[[0,0],[r.truth[0],r.truth[1]]],color:'#53637c'},{points:[[r.truth[0],r.truth[1]]],dots:true,radius:8,color:colorS[0]},{points:[[r.estimate[0],r.estimate[1]]],dots:true,radius:5,color:colorS[1]}],'X (km)','Y (km)',{xmin:-extent,xmax:extent,ymin:-extent,ymax:extent});legend('sc_legend_nav',[['True position',colorS[0]],['Estimated position',colorS[1]]]);
  $('sc_second_nav').hidden=false;put('sc_title2_nav','Arrival time residual by source');chart('sc_plot2_nav',[{points:r.rows.map((v,i)=>[i+1,v.residualUs]),color:colorS[2],dots:true,radius:5}],'Source index','Residual (µs)',{xmin:1,xmax:r.rows.length});legend('sc_legend2_nav',[['Observed minus fitted delay',colorS[2]]]);table('sc_table_nav',['Pulsar','Observed offset (µs)','Residual (µs)'],r.rows.map(v=>[v.id,sciNum(v.observedUs),sciNum(v.residualUs)]));
  r.summary='3D error '+sciNum(r.error,3)+' km; '+records.length+' sources';r.csv=[['source','observed_offset_us','residual_us'],...r.rows.map(v=>[v.id,v.observedUs,v.residualUs])];missionDone('navigation');
 }else if(kind==='binary'){
  r=SC.binary(p);metrics.replaceChildren();$('sc_second_'+kind).hidden=true;scMetric(metrics,'Projected orbit',sciNum(r.projectedLightSeconds,3)+' light-s','aₚ sin i / c');scMetric(metrics,'Arrival delay span',sciNum(r.delaySpan,3)+' s');scMetric(metrics,'Peak radial speed',sciNum(r.velocityMax,1)+' km/s');scMetric(metrics,'Relative semi-major axis',sciNum(r.relativeKm/1e6,3)+' million km');
  put('sc_charttitle_binary','Kepler orbit around the barycentre');let ext=r.relativeKm/1000;chart('sc_plot_binary',[{points:r.rows.map(v=>v.pulsar.map(x=>x/1000)),color:colorS[0]},{points:r.rows.map(v=>v.companion.map(x=>x/1000)),color:colorS[1]},{points:[[0,0]],color:'#fff',dots:true,radius:5}],'Orbit X (10³ km)','Orbit Y (10³ km)',{xmin:-ext,xmax:ext,ymin:-ext,ymax:ext});legend('sc_legend_binary',[['Pulsar',colorS[0]],['Companion',colorS[1]],['Barycentre','#fff']]);$('sc_second_binary').hidden=false;put('sc_title2_binary','Light-travel delay across one orbit');chart('sc_plot2_binary',[{points:r.rows.map(v=>[v.hour,v.delay]),color:colorS[2]}],'Time (hours)','Delay (s)');legend('sc_legend2_binary',[['Rømer delay',colorS[2]]]);table('sc_table_binary',['Hour','Delay (s)','Radial speed (km/s)','Apparent period (ms)'],r.rows.filter((_,i)=>i%30===0).map(v=>[sciNum(v.hour),sciNum(v.delay,4),sciNum(v.vx,3),sciNum(v.apparent,6)]));r.summary='Projected light time '+sciNum(r.projectedLightSeconds,3)+' s';r.csv=[['hour','delay_s','radial_km_s','apparent_period_ms'],...r.rows.map(v=>[v.hour,v.delay,v.vx,v.apparent])];missionDone('binary');
 }else if(kind==='pta'){
  if(!p.signal&&!p.noise)throw Error('Set a nonzero signal or noise amplitude to compute correlations.');r=SC.pta(p,seed);metrics.replaceChildren();$('sc_second_'+kind).hidden=true;scMetric(metrics,'Pulsar pairs',String(r.pairs.length));scMetric(metrics,'Correlation RMSE',sciNum(r.rmse,3),'Against expected noise-diluted curve');scMetric(metrics,'Timing samples',String(p.epochs),'Per synthetic pulsar');scMetric(metrics,'Signal / noise',p.noise?sciNum(p.signal/p.noise):'No white noise');
  put('sc_charttitle_pta','Angular correlation · Hellings–Downs model');let expected=Array.from({length:181},(_,a)=>[a,SC.hd(Math.cos(a*Math.PI/180))*p.signal**2/(p.signal**2+p.noise**2||1)]);chart('sc_plot_pta',[{points:expected,color:colorS[0]},{points:r.pairs.map(v=>[v.angle,v.observed]),dots:true,color:colorS[1]}],'Separation (degrees)','Correlation',{xmin:0,xmax:180,ymin:-1,ymax:1});legend('sc_legend_pta',[['Expected covariance pattern',colorS[0]],['Measured pair correlations',colorS[1]]]);$('sc_second_pta').hidden=false;put('sc_title2_pta','Synthetic timing residuals · first three pulsars');chart('sc_plot2_pta',r.traces.slice(0,3).map((a,i)=>({points:a.slice(0,80).map((v,j)=>[j,v]),color:colorS[i]})),'Independent sample','Residual (ns)');legend('sc_legend2_pta',r.traces.slice(0,3).map((_,i)=>['Pulsar '+(i+1),colorS[i]]));table('sc_table_pta',['Pair','Separation (deg)','Measured','Expected'],r.pairs.slice(0,10).map(v=>[v.a+' / '+v.b,sciNum(v.angle),sciNum(v.observed,3),sciNum(v.expected,3)]));r.summary=r.pairs.length+' pairs; correlation RMSE '+sciNum(r.rmse,3);r.csv=[['pulsar_a','pulsar_b','separation_deg','correlation','expected'],...r.pairs.map(v=>[v.a,v.b,v.angle,v.observed,v.expected])];missionDone('pta');
 }else{
  let star=catFind($('sc_tel_name').value);if(!star)throw Error('Choose a catalogue source, e.g. Crab or Vela.');p={...p,id:star[0],period:star[1],dm:star[2],rfi:$('sc_tel_rfi').checked};r=SC.telescope(p,seed);metrics.replaceChildren();$('sc_second_'+kind).hidden=true;scMetric(metrics,'Source period',sciNum(p.period,3)+' ms','Known catalogue value');scMetric(metrics,'Dispersion across band',sciNum(r.spanMs,3)+' ms');scMetric(metrics,'Before correction',sciNum(r.rawScore,2),'Folded peak/off-pulse RMS');scMetric(metrics,'After correction',sciNum(r.correctedScore,2),'Folded peak/off-pulse RMS');
  put('sc_charttitle_telescope','Folded profile · before and after dedispersion');chart('sc_plot_telescope',[{points:r.raw.map((v,i)=>[i/64,v]),color:colorS[1]},{points:r.corrected.map((v,i)=>[i/64,v]),color:colorS[0]}],'Pulse phase','Relative intensity',{xmin:0,xmax:1});legend('sc_legend_telescope',[['Uncorrected',colorS[1]],['Corrected',colorS[0]]]);
  $('sc_second_telescope').hidden=false;put('sc_title2_telescope','Summed time series · first 500 samples');chart('sc_plot2_telescope',[{points:r.trace.slice(0,500).map(v=>[v[0],v[1]]),color:colorS[1]},{points:r.trace.slice(0,500).map(v=>[v[0],v[2]]),color:colorS[0]}],'Time (s)','Relative intensity');legend('sc_legend2_telescope',[['Before',colorS[1]],['After',colorS[0]]]);table('sc_table_telescope',['Measurement','Value'],[['Source',star[0]],['Source DM',p.dm],['Trial DM',p.trial],['Frequency range',p.center-p.bandwidth/2+' – '+(p.center+p.bandwidth/2)+' MHz'],['Sampling rate',sciNum(r.rate,1)+' Hz'],['Useful rotations',sciNum(r.cycles,2)],['Retained samples',r.overlap]]);r.summary=star[0]+' · corrected folded score '+sciNum(r.correctedScore,2);r.csv=[['time_s','uncorrected','corrected'],...r.trace];missionDone('telescope')
 }
 sciResults[kind]=r;put('sc_status_'+kind,'Completed'+(kind==='binary'?'':' · seed '+seed)+'. Results refer to this completed run.');$('sc_csv_'+kind).disabled=$('sc_note_'+kind).disabled=false;
 }catch(err){put('sc_status_'+kind,err.message+' Previous completed result, if any, is retained.');}
}
function exportScience(kind){let r=sciResults[kind];if(r)save(r.csv.map(row=>row.join(',')).join('\n')+'\n','pulsarlab-'+kind+'.csv')}
function scienceEvidence(kind){let d=scienceDefs[kind],r=sciResults[kind];if(!r)return null;let data={...r};delete data.csv;delete data.trace;delete data.traces;if(data.rows&&data.rows.length>30)data.rows=data.rows.filter((_,i)=>i%6===0);return {id:Date.now()+'-'+Math.random().toString(36).slice(2,7),date:new Date().toISOString(),kind:d.title,summary:r.summary,data,limit:d.limit}}
function scienceNote(kind){let e=scienceEvidence(kind);if(!e)return;go(13);attachments.push(e);renderAttachments();put('nbStatus','Science experiment evidence attached. Write your interpretation and save.')}
const mlPage=make('div','','module');mlPage.id='modelWorkshop';mlPage.hidden=true;
mlPage.innerHTML='<small>MACHINE LEARNING WORKSHOP</small><h1>Train your own pulsar classifier</h1><p>Train logistic regression and Gaussian naive Bayes from labelled measurements, then evaluate both on the same held-out test set. This workshop is independent of the existing trained random forest.</p><div class="science-grid"><div class="research-panel science-controls"><h2>Training setup</h2><p id="mlDataStatus" role="status">Use the bundled HTRU2 dataset or upload a compatible CSV.</p><button id="mlLoad" class="secondary">Load HTRU2 dataset</button><label for="mlFile">Upload labelled CSV</label><input type="file" id="mlFile" accept=".csv,text/csv"><p class="science-caption">8 numeric features in HTRU2 order, followed by a 0/1 label. Minimum 100 rows, 20 per class. Header optional. Up to 50,000 rows.</p><label>Random split seed <input type="number" id="mlSeed" min="0" max="4294967295" step="1" value="42"></label><label>Training epochs <output id="mlEpochVal">80</output><input id="mlEpoch" type="range" min="20" max="160" step="20" value="80"></label><label>Learning rate <output id="mlRateVal">0.15</output><input id="mlRate" type="range" min=".05" max=".4" step=".05" value=".15"></label><label class="science-check"><input id="mlBalance" type="checkbox" checked> Balance classes during training</label><button id="mlTrain">Train and evaluate</button><p id="mlStatus" role="status" class="science-caption">70% stratified training / 30% testing. Scaling is fitted on training data only.</p><p class="science-caption">HTRU2 by R. Lyon (2015), <a href="https://doi.org/10.24432/C5DK6R" target="_blank" rel="noopener">UCI repository</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. User CSV data stays in your browser.</p></div><div><div id="mlResults" hidden><div id="mlMetrics" class="science-metrics"></div><div class="research-panel"><h2>Held-out test performance</h2><label>Review threshold <output id="mlThresholdVal">0.50</output><input type="range" id="mlThreshold" min=".05" max=".95" step=".05" value=".5"></label><div id="mlTable" class="science-table"></div><p class="science-caption">The threshold is an exploratory decision setting. Do not tune it on this test set if reporting an unbiased final evaluation; use a separate validation dataset.</p></div><div class="research-panel science-chart"><h3>ROC curves</h3>'+sciCanvas('mlROC','ROC curves on held-out data')+'<div id="mlROCLegend" class="science-legend"></div></div><div class="research-panel science-chart"><h3>Logistic regression training loss</h3>'+sciCanvas('mlLoss','Training loss by epoch')+'<p class="science-caption">Weighted cross-entropy, excluding regularization.</p></div><div class="research-panel"><h3>Standardized model coefficients</h3><div id="mlCoef" class="science-table"></div><div class="science-buttons"><button id="mlExport">Export test predictions</button><button id="mlNote" class="secondary">Capture model experiment</button></div></div></div><div id="mlEmpty" class="research-panel"><h2>Ready to train</h2><p>Start with HTRU2. The workshop creates a reproducible stratified split, learns two models and compares predictions on unseen rows. No external AI service is needed.</p></div></div></div>';
$('notebook').before(mlPage);
$('mlEpoch').oninput=()=>put('mlEpochVal',$('mlEpoch').value);$('mlRate').oninput=()=>put('mlRateVal',$('mlRate').value);
async function loadML(){if(mlBusy)return;try{put('mlDataStatus','Loading labelled HTRU2 data…');let res=await fetch('htru2-training.csv');if(!res.ok)throw Error('Bundled data unavailable.');mlData=SC.parseCSV(await res.text());mlDataset='HTRU2 (R. Lyon, UCI)';put('mlDataStatus',mlData.length.toLocaleString()+' labelled HTRU2 rows ready.');return true}catch(e){put('mlDataStatus',e.message);return false}}
$('mlLoad').onclick=loadML;
$('mlFile').onchange=async e=>{let f=e.target.files[0];if(!f)return;try{if(f.size>12000000)throw Error('CSV exceeds 12 MB.');mlData=SC.parseCSV(await f.text());mlDataset=f.name;put('mlDataStatus',mlData.length.toLocaleString()+' rows ready · '+f.name)}catch(err){put('mlDataStatus',err.message+' Prior loaded data retained.')}};
$('mlTrain').onclick=async()=>{if(mlBusy)return;if(!mlData&&!await loadML())return;let seed=+$('mlSeed').value;if(!Number.isInteger(seed)||seed<0||seed>4294967295){put('mlStatus','Enter a valid integer seed.');return}mlBusy=true;$('mlTrain').disabled=true;$('mlLoad').disabled=true;$('mlFile').disabled=true;put('mlStatus','Training both classifiers…');try{await new Promise(r=>setTimeout(r,40));let p={seed,epochs:+$('mlEpoch').value,lr:+$('mlRate').value,balance:$('mlBalance').checked};mlResult=SC.train(mlData,p);mlResult.dataset=mlDataset;$('mlEmpty').hidden=true;$('mlResults').hidden=false;renderML();put('mlStatus','Training finished · '+mlResult.trainCount.toLocaleString()+' training and '+mlResult.testCount.toLocaleString()+' held-out test rows.');missionDone('training')}catch(e){put('mlStatus',e.message)}finally{mlBusy=false;$('mlTrain').disabled=$('mlLoad').disabled=$('mlFile').disabled=false}};
function renderML(){if(!mlResult)return;let r=mlResult,cut=+$('mlThreshold').value;put('mlThresholdVal',cut.toFixed(2));let metrics=$('mlMetrics');metrics.replaceChildren();scMetric(metrics,'Training examples',r.trainCount.toLocaleString());scMetric(metrics,'Held-out examples',r.testCount.toLocaleString());scMetric(metrics,'Test positives',r.positives.toLocaleString());scMetric(metrics,'Dataset',r.dataset);
 let models=[['Logistic regression','logistic'],['Gaussian naive Bayes','bayes']];table('mlTable',['Model','Precision','Recall','F1','Accuracy','TP','FP','FN','TN'],models.map(([label,key])=>{let m=SC.metrics(r.rows,key,cut);return [label,...[m.precision,m.recall,m.f1,m.accuracy].map(v=>(v*100).toFixed(2)+'%'),m.tp,m.fp,m.fn,m.tn]}));let series=models.map(([label,key],i)=>{let points=Array.from({length:101},(_,j)=>{let m=SC.metrics(r.rows,key,1-j/100);return [m.fpr,m.recall]});return {points:[[0,0],...points,[1,1]],color:colorS[i]}});chart('mlROC',[{points:[[0,0],[1,1]],color:'#65778d'},...series],'False positive rate','True positive rate',{xmin:0,xmax:1,ymin:0,ymax:1});legend('mlROCLegend',models.map(([label],i)=>[label,colorS[i]]));chart('mlLoss',[{points:r.loss.map((v,i)=>[i+1,v]),color:colorS[2]}],'Training epoch','Loss');table('mlCoef',['Input feature','Coefficient'],['Profile mean','Profile std dev','Profile skew','Profile kurtosis','DM mean','DM std dev','DM skew','DM kurtosis'].map((label,i)=>[label,sciNum(r.weights[i],5)]));
}
$('mlThreshold').oninput=renderML;
$('mlExport').onclick=()=>{if(mlResult)save('label,logistic_score,gaussian_bayes_score\n'+mlResult.rows.map(r=>[r.label,r.logistic,r.bayes].join(',')).join('\n'),'pulsarlab-trained-predictions.csv')};
function mlEvidence(){if(!mlResult)return null;let r=mlResult,cut=+$('mlThreshold').value;return {id:Date.now()+'-'+Math.random().toString(36).slice(2,7),date:new Date().toISOString(),kind:'Model training workshop',summary:r.dataset+' · '+r.testCount+' held-out examples · cutoff '+cut.toFixed(2),data:{dataset:r.dataset,settings:r.settings,training:r.trainCount,test:r.testCount,threshold:cut,logistic:SC.metrics(r.rows,'logistic',cut),bayes:SC.metrics(r.rows,'bayes',cut),coefficients:r.weights,scalerMean:r.mean,scalerSD:r.sd,loss:r.loss},limit:'Stratified 70/30 split, training-only scaling. Exploratory threshold: use separate validation for model selection. Dataset-specific performance may not generalize.'}}
$('mlNote').onclick=()=>{let e=mlEvidence();if(e){go(13);attachments.push(e);renderAttachments();put('nbStatus','Model training evidence attached. Add your findings and limitations.')}};
function addAdvancedRoutes(){for(let [label,page] of [['Space Science Lab',15],['Model Training Lab',16]]){btn($('links'),label,()=>go(page));btn($('routes'),label,()=>go(page))}let o=$('nbSource');for(let [v,label] of [['nav','Spacecraft navigation'],['binary','Binary pulsar timing'],['pta','Timing array'],['telescope','Virtual telescope'],['ml','Model training workshop']]){let el=make('option',label);el.value=v;o.append(el)}}
addAdvancedRoutes();
btn($('aiActions'),'Space science experiments',()=>go(15)).className='secondary';btn($('aiActions'),'Train a model',()=>go(16)).className='secondary';

// Deep learning experiment workspace, with training in an isolated Web Worker.
let dlWorker=null,dlText=null,dlName='HTRU2 (R. Lyon, UCI)',dlResult=null,dlLoading=false;
const dlPage=make('div','','module');dlPage.id='deepWorkshop';dlPage.hidden=true;
dlPage.innerHTML=`<div class="science-heading"><small>NEURAL NETWORK WORKSHOP</small><h1>Deep Learning Lab</h1><p>Train a multilayer neural network to classify pulsar candidates, and compare it with a logistic baseline using exactly the same data split.</p></div>
<div class="dl-split"><div><strong>60%</strong><span>Training · fit weights</span></div><div><strong>10%</strong><span>Validation · select checkpoint and cutoff</span></div><div><strong>30%</strong><span>Test · evaluate once per run</span></div></div>
<div class="dl-grid"><div class="research-panel science-controls dl-controls"><h2>Configure training</h2><p id="dlDataStatus" role="status">Bundled HTRU2 dataset · 17,898 labelled examples</p><button id="dlLoad" class="secondary">Use HTRU2 data</button><label for="dlFile">Or upload labelled CSV</label><input type="file" id="dlFile" accept=".csv,text/csv"><p class="science-caption">Eight numeric HTRU2 features plus a 0/1 label. Minimum 100 examples and 20 per class; up to 50,000 rows.</p>
<label for="dlArch">Network architecture</label><select id="dlArch"><option value="compact">Compact · 16 → 8</option><option selected value="standard">Standard · 24 → 12</option><option value="wide">Deep · 32 → 16 → 8</option></select><label for="dlEpoch">Maximum epochs <output id="dlEpochVal">24</output></label><input id="dlEpoch" type="range" min="8" max="60" step="4" value="24">
<label for="dlLR">Learning rate</label><select id="dlLR"><option value=".001">0.001</option><option selected value=".003">0.003</option><option value=".006">0.006</option><option value=".01">0.010</option></select><label for="dlBatch">Batch size</label><select id="dlBatch"><option value="64">64</option><option selected value="128">128</option><option value="256">256</option></select><label for="dlSeed">Random seed</label><input id="dlSeed" type="number" min="0" max="4294967295" step="1" value="42"><label class="science-check"><input id="dlBalance" type="checkbox" checked> Balance candidate classes</label><label class="science-check"><input id="dlEarly" type="checkbox" checked> Early stopping (7 epochs without AP improvement)</label>
<div class="science-buttons"><button id="dlTrain">Train neural network</button><button id="dlStop" class="secondary" disabled>Cancel training</button></div><progress id="dlProgress" value="0" max="100" aria-label="Training progress"></progress><p id="dlStatus" role="status" class="science-caption">Ready. Training runs locally in a background worker.</p><p class="science-caption">HTRU2: R. Lyon (2015), <a href="https://doi.org/10.24432/C5DK6R" target="_blank" rel="noopener">UCI Machine Learning Repository</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. No external AI API.</p></div>
<div class="dl-main"><div class="research-panel dl-architecture"><h2>Network architecture</h2><div id="dlDiagram" class="dl-diagram" aria-label="Network layer diagram"></div><p id="dlParams" class="science-caption"></p><p>Hidden layers learn nonlinear representations of the eight profile and dispersion statistics. ReLU activations, sigmoid output, binary cross-entropy and mini-batch Adam optimization.</p><p class="science-caption">These inputs are engineered features, not raw waveform images. The output is a review score; it is not a calibrated discovery probability.</p></div>
<div id="dlLive" class="research-panel" hidden><h2>Training in progress</h2><div id="dlLiveMetrics" class="science-metrics"></div><p class="science-caption">Validation average precision determines the best checkpoint. Test data is not used during training.</p></div>
<div id="dlResults" hidden><div id="dlMetrics" class="science-metrics"></div><div class="research-panel"><h2>Held-out test comparison</h2><p id="dlSplitSummary" class="science-caption"></p><div id="dlResultTable" class="science-table"></div><p class="science-caption">Both models use the same 60/10/30 split, identical training settings and separate validation-selected thresholds. AP (average precision) is particularly useful for imbalanced datasets. Scores are not calibrated probabilities.</p><div id="dlConfusion" class="dl-confusions"></div></div>
<div class="research-panel science-chart"><h3>Training and validation loss</h3>${sciCanvas('dlLoss','Training and validation loss per epoch')}<div id="dlLossLegend" class="science-legend"></div><p id="dlLossNote" class="science-caption"></p></div>
<div class="research-panel science-chart"><h3>Precision–recall curve</h3>${sciCanvas('dlPR','Precision versus recall for both held-out classifiers')}<div id="dlPRLegend" class="science-legend"></div></div>
<div class="research-panel science-chart"><h3>ROC curve</h3>${sciCanvas('dlROC','True positive rate versus false positive rate')}<div id="dlROCLegend" class="science-legend"></div></div>
<div class="research-panel"><h2>Predict a candidate with your trained network</h2><p>Use the current classifier’s eight features or edit these values manually.</p><button id="dlCurrent" class="secondary">Copy current candidate</button><div id="dlInputs" class="dl-inputs"></div><button id="dlPredict">Run neural inference</button><p id="dlPrediction" role="status"></p><progress id="dlScore" value="0" max="1" aria-label="Neural review score"></progress></div>
<div class="research-panel"><h2>Reproduce and export</h2><div class="science-buttons"><button id="dlExportModel">Export trained model JSON</button><button id="dlExportPred" class="secondary">Export test predictions CSV</button><button id="dlNote" class="secondary">Capture experiment in notebook</button></div><p class="science-caption">The model export includes layer weights, scaling parameters and the validation-selected threshold. Save it before refreshing the page. Repeated test-set tuning can invalidate the evaluation; use fresh independent data for final research.</p></div></div></div></div>`;
$('modelWorkshop').after(dlPage);
const dlFeatures=['Profile mean','Profile standard deviation','Profile skewness','Profile kurtosis','DM mean','DM standard deviation','DM skewness','DM kurtosis'];
for(let [i,label] of dlFeatures.entries()){let wrap=make('label',label);wrap.htmlFor='dlFeature'+i;let inp=make('input');inp.type='number';inp.step='any';inp.id='dlFeature'+i;wrap.append(inp);$('dlInputs').append(wrap)}
function dlArchitecture(){let sizes=$('dlArch').value==='wide'?[8,32,16,8,1]:$('dlArch').value==='compact'?[8,16,8,1]:[8,24,12,1],d=$('dlDiagram');d.replaceChildren();sizes.forEach((n,i)=>{let group=make('div','','dl-layer');let dots=make('div','','dl-nodes');for(let j=0;j<Math.min(n,10);j++)dots.append(make('i'));group.append(make('small',i===0?'Input':i===sizes.length-1?'Output':'Hidden '+i),dots,make('strong',n+' '+(i===sizes.length-1?'score':'units')));d.append(group)});put('dlParams',sizes.reduce((n,x,i)=>n+(i?(sizes[i-1]+1)*x:0),0)+' trainable parameters · '+sizes.slice(1,-1).length+' hidden layers · layers shown schematically')}
$('dlArch').onchange=dlArchitecture;dlArchitecture();
$('dlEpoch').oninput=()=>put('dlEpochVal',$('dlEpoch').value);
function dlSetBusy(busy){for(let id of ['dlTrain','dlLoad','dlFile','dlArch','dlEpoch','dlLR','dlBatch','dlSeed','dlBalance','dlEarly'])$(id).disabled=busy;$('dlStop').disabled=!dlWorker}
async function dlLoadData(){put('dlDataStatus','Loading bundled HTRU2 dataset…');try{let r=await fetch('htru2-training.csv');if(!r.ok)throw Error('Dataset unavailable.');let t=await r.text(),rows=SC.parseCSV(t);dlText=t;dlName='HTRU2 (R. Lyon, UCI)';put('dlDataStatus',rows.length.toLocaleString()+' labelled HTRU2 examples ready.');return true}catch(err){put('dlDataStatus',err.message);return false}}
$('dlLoad').onclick=async()=>{dlLoading=true;dlSetBusy(true);try{await dlLoadData();$('dlFile').value=''}finally{dlLoading=false;dlSetBusy(false)}};
$('dlFile').onchange=async e=>{let f=e.target.files[0];if(!f)return;dlLoading=true;dlSetBusy(true);try{if(f.size>12000000)throw Error('CSV exceeds 12 MB.');let t=await f.text(),rows=SC.parseCSV(t);dlText=t;dlName=f.name;put('dlDataStatus',rows.length.toLocaleString()+' labelled rows ready · '+f.name)}catch(err){put('dlDataStatus',err.message+' Previous dataset retained.')}finally{dlLoading=false;dlSetBusy(false)}};
function dlFinish(){if(dlWorker){dlWorker.terminate();dlWorker=null}dlSetBusy(false);$('dlLive').hidden=true}
$('dlStop').onclick=()=>{dlFinish();put('dlStatus','Training cancelled. The last completed model, if any, is retained.');$('dlProgress').value=0};
$('dlTrain').onclick=async()=>{
 if(dlWorker||dlLoading)return;let seed=+$('dlSeed').value;if(!Number.isInteger(seed)||seed<0||seed>4294967295||!$('dlSeed').value.trim()){put('dlStatus','Enter a valid integer seed.');return}
 let settings={seed,arch:$('dlArch').value,epochs:+$('dlEpoch').value,batch:+$('dlBatch').value,lr:+$('dlLR').value,balance:$('dlBalance').checked,patience:$('dlEarly').checked?7:0};
 dlLoading=true;dlSetBusy(true);try{if(!dlText&&!await dlLoadData()){put('dlStatus','Dataset loading failed.');dlSetBusy(false);return}
 dlWorker=new Worker('deep-worker.js');let worker=dlWorker,dataset=dlName;dlSetBusy(true);$('dlLive').hidden=false;$('dlLiveMetrics').replaceChildren();$('dlProgress').value=0;put('dlStatus','Preparing stratified split and starting logistic baseline…');
 worker.onmessage=e=>{if(worker!==dlWorker)return;let m=e.data;if(m.type==='progress'){let p=m.progress,stage=p.stage==='baseline'?'Logistic baseline':'Neural network';$('dlProgress').value=100*((p.stage==='baseline'?0:settings.epochs)+p.epoch)/(2*settings.epochs);put('dlStatus',stage+' · epoch '+p.epoch+' / '+settings.epochs);let el=$('dlLiveMetrics');el.replaceChildren();scMetric(el,'Model',stage);scMetric(el,'Train loss',p.trainLoss.toFixed(4));scMetric(el,'Validation loss',p.valLoss.toFixed(4));scMetric(el,'Validation AP',(100*p.valAP).toFixed(2)+'%');return}
 if(m.type==='result'){dlResult=m.result;dlResult.dataset=dataset;dlFinish();$('dlProgress').value=100;renderDeep();put('dlStatus','Completed · trained on '+dlResult.counts.train.toLocaleString()+' rows, validated on '+dlResult.counts.validation.toLocaleString()+', tested on '+dlResult.counts.test.toLocaleString()+'.');missionDone('deep');return}
 dlFinish();put('dlStatus','Training failed: '+m.error+' Previous model retained.');$('dlProgress').value=0};
 worker.onerror=()=>{if(worker!==dlWorker)return;dlFinish();put('dlStatus','Training worker could not start or encountered an error. Previous model retained.');$('dlProgress').value=0};worker.postMessage({text:dlText,settings})
 }catch(err){dlFinish();put('dlStatus',err.message)}finally{dlLoading=false;if(!dlWorker)dlSetBusy(false)}
};
const dlPct=n=>(100*n).toFixed(2)+'%';
function dlConfusionCard(title,m){let el=make('div','','dl-confusion');el.append(make('h3',title));let grid=make('div','','dl-matrix');for(let [label,val,cls] of [['True negative',m.tn,'correct'],['False positive',m.fp,'incorrect'],['False negative',m.fn,'incorrect'],['True positive',m.tp,'correct']]){let b=make('div','','dl-cell '+cls);b.append(make('small',label),make('strong',val.toLocaleString()));grid.append(b)}el.append(grid);return el}
function renderDeep(){let r=dlResult,b=r.models.logistic,n=r.models.neural,m=$('dlMetrics');$('dlResults').hidden=false;m.replaceChildren();scMetric(m,'Neural test AP',dlPct(n.test.ap),'Baseline '+dlPct(b.test.ap));scMetric(m,'Neural F1',dlPct(n.test.f1),'Validation-selected cutoff');scMetric(m,'Test accuracy',dlPct(n.test.accuracy));scMetric(m,'Trainable parameters',n.parameterCount.toLocaleString(),n.sizes.join(' → '));put('dlSplitSummary',r.dataset+' · '+r.counts.train.toLocaleString()+' train · '+r.counts.validation.toLocaleString()+' validation · '+r.counts.test.toLocaleString()+' test ('+r.counts.testPos+' positives).');
 table('dlResultTable',['Model','AP','ROC AUC','Precision','Recall','F1','Accuracy','Cutoff'],[['Logistic baseline',b],['Deep neural network',n]].map(([label,v])=>[label,...[v.test.ap,v.test.auc,v.test.precision,v.test.recall,v.test.f1,v.test.accuracy].map(dlPct),v.threshold.toFixed(4)]));let conf=$('dlConfusion');conf.replaceChildren(dlConfusionCard('Logistic baseline',b.test),dlConfusionCard('Deep neural network',n.test));
 chart('dlLoss',[{points:n.history.map(v=>[v.epoch,v.trainLoss]),color:colorS[0]},{points:n.history.map(v=>[v.epoch,v.valLoss]),color:colorS[1]}],'Epoch','Cross-entropy');legend('dlLossLegend',[['Training loss',colorS[0]],['Validation loss',colorS[1]]]);put('dlLossNote','Best validation AP checkpoint: epoch '+n.bestEpoch+' of '+n.history.length+' completed · validation AP '+dlPct(n.valAP)+'. Loss is unweighted cross-entropy; class weights are used only in training gradients.');
 chart('dlPR',[{points:[[0,r.counts.testPos/r.counts.test],[1,r.counts.testPos/r.counts.test]],color:'#65778d'},{points:b.test.pr,color:colorS[1]},{points:n.test.pr,color:colorS[0]}],'Recall','Precision',{xmin:0,xmax:1,ymin:0,ymax:1});legend('dlPRLegend',[['Logistic baseline',colorS[1]],['Neural network',colorS[0]],['Positive prevalence','#65778d']]);
 chart('dlROC',[{points:[[0,0],[1,1]],color:'#65778d'},{points:b.test.roc,color:colorS[1]},{points:n.test.roc,color:colorS[0]}],'False positive rate','True positive rate',{xmin:0,xmax:1,ymin:0,ymax:1});legend('dlROCLegend',[['Logistic baseline',colorS[1]],['Neural network',colorS[0]]]);copyDeepCandidate();
}
function copyDeepCandidate(){let values=[...$('fields').querySelectorAll('input')];if(values.length===8)for(let i=0;i<8;i++)$('dlFeature'+i).value=values[i].value;put('dlPrediction','Candidate values copied. Run inference to review the trained score.')}
$('dlCurrent').onclick=copyDeepCandidate;
$('dlPredict').onclick=()=>{if(!dlResult)return;try{let inputs=dlFeatures.map((_,i)=>$('dlFeature'+i));if(inputs.some(e=>!e.value.trim()||!Number.isFinite(+e.value)))throw Error('Enter all eight numeric features.');let n=dlResult.models.neural,p=window.PulsarDeep.predict(n,dlResult.scaler,inputs.map(e=>+e.value));$('dlScore').value=p;put('dlPrediction','Neural score: '+p.toFixed(5)+' · validation cutoff '+n.threshold.toFixed(5)+' · '+(p>=n.threshold?'Review candidate':'Below review cutoff')+'. Confirm with independent evidence.')}catch(err){put('dlPrediction',err.message)}};
$('dlExportModel').onclick=()=>{if(!dlResult)return;let r=dlResult,m=r.models.neural;save(JSON.stringify({format:'PulsarLab-dense-v1',dataset:r.dataset,settings:r.settings,featureOrder:dlFeatures,activation:'relu',output:'sigmoid',normalization:{...r.scaler,clip:12},sizes:m.sizes,weights:m.weights,threshold:m.threshold,bestEpoch:m.bestEpoch},null,2),'pulsarlab-neural-model.json')};
$('dlExportPred').onclick=()=>{if(!dlResult)return;let r=dlResult;save('dataset_row,label,logistic_score,neural_score,logistic_decision,neural_decision\n'+r.rows.map(v=>[v.row,v.label,v.logistic,v.neural,+(v.logistic>=r.models.logistic.threshold),+(v.neural>=r.models.neural.threshold)].join(',')).join('\n'),'pulsarlab-neural-test-predictions.csv')};
function dlEvidence(){if(!dlResult)return null;let r=dlResult,models=Object.fromEntries(Object.entries(r.models).map(([k,v])=>[k,{sizes:v.sizes,parameters:v.parameterCount,bestEpoch:v.bestEpoch,threshold:v.threshold,validationAP:v.valAP,validationF1:v.valF1,test:Object.fromEntries(Object.entries(v.test).filter(([key])=>!['roc','pr'].includes(key))),history:v.history}]));return {id:Date.now()+'-'+Math.random().toString(36).slice(2,7),date:new Date().toISOString(),kind:'Deep learning experiment',summary:r.dataset+' · '+r.models.neural.sizes.join(' → ')+' · test AP '+dlPct(r.models.neural.test.ap)+' · test F1 '+dlPct(r.models.neural.test.f1),data:{dataset:r.dataset,settings:r.settings,counts:r.counts,models,scaler:r.scaler},limit:'Stratified 60/10/30 split. Training-only scaler and class weights; validation-selected checkpoint and F1 cutoff. Test metrics cannot establish discovery and may not generalize.'}}
$('dlNote').onclick=()=>{let e=dlEvidence();if(e){go(13);attachments.push(e);renderAttachments();put('nbStatus','Deep learning evidence attached. Add your findings and limitations.')}};
btn($('links'),'Deep Learning Lab',()=>go(17));btn($('routes'),'Deep Learning Lab',()=>go(17));btn($('aiActions'),'Deep learning experiments',()=>go(17)).className='secondary';
let dlOpt=make('option','Deep learning experiment');dlOpt.value='deep';$('nbSource').append(dlOpt);
let dlIntro=make('div','','dl-crosslink');dlIntro.append(make('strong','Try deep learning next'),make('p','Train a multilayer neural classifier, compare precision–recall curves and select a scoring threshold using validation data.'),btn(dlIntro,'Open Deep Learning Lab',()=>go(17)));$('modelWorkshop').append(dlIntro);

go(10);photoAt(0);update();animate()

})()
