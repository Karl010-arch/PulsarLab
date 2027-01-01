(()=>{
 const sky=document.getElementById('sky'),ctx=sky.getContext('2d'),reduce=matchMedia('(prefers-reduced-motion: reduce)')
 const warp=document.createElement('div');warp.id='flightJump';warp.hidden=true;warp.setAttribute('aria-hidden','true');warp.innerHTML='<canvas id="warpCanvas"></canvas><div class="warp-target"><span class="warp-icon">✧</span><small>COURSE SET</small><strong id="warpName"></strong><span class="warp-line"></span></div>';document.body.append(warp)
 const wc=warp.querySelector('canvas'),wx=wc.getContext('2d'),name=warp.querySelector('#warpName')
 let paused=reduce.matches,w=0,h=0,dpr=1,backgroundFrame=0,last=0,warpFrame=0,warpStart=0,warpToken=0,currentDest='',speedScale=1
 const rng=(()=>{let n=44567;return()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)})()
 const colors=['#b9dcff','#a1c5f9','#dce9ff','#bdafff','#7facd5']
 function star(){return {x:(rng()*2-1)*1.8,y:(rng()*2-1)*1.3,z:.05+rng()*.95,color:colors[(rng()*colors.length)|0],r:.5+rng()*1.4}}
 const stars=Array.from({length:300},star),warpStars=Array.from({length:300},star)
 function size(){w=innerWidth;h=innerHeight;dpr=Math.min(1.5,devicePixelRatio||1);for(let [can,c] of [[sky,ctx],[wc,wx]]){can.width=Math.round(w*dpr);can.height=Math.round(h*dpr);c.setTransform(dpr,0,0,dpr,0,0)}drawSky(0)}
 function reset(s){Object.assign(s,star(),{z:1})}
 function projection(s,z,cx,cy,f){return [cx+s.x*f/z,cy+s.y*f/z]}
 function starscape(c,arr,dt,speed,warpMode=false){
  let cx=w*(warpMode?.5:.65),cy=h*(warpMode?.5:.43),f=Math.min(w,h)*.38
  for(let s of arr){
   let old=s.z;s.z-=dt*speed;if(s.z<.045){reset(s);old=s.z}
   let [x,y]=projection(s,s.z,cx,cy,f),[px,py]=projection(s,Math.min(1.2,old+(warpMode?.13:.018)),cx,cy,f)
   if(x<-40||x>w+40||y<-40||y>h+40){reset(s);continue}
   let opacity=(warpMode?.35:.095)+(warpMode?.65:.49)*(1-s.z),size=(warpMode?1.2:.48)+s.r*(1-s.z)*(warpMode?1.45:.85)
   c.globalAlpha=opacity;c.strokeStyle=s.color;c.lineWidth=size;c.lineCap='round';c.beginPath();c.moveTo(px,py);c.lineTo(x,y);c.stroke()
   c.fillStyle=s.color;c.beginPath();c.arc(x,y,Math.max(.5,size*.65),0,Math.PI*2);c.fill()
  }c.globalAlpha=1
 }
 function drawSky(dt){ctx.clearRect(0,0,w,h);starscape(ctx,stars,dt,.055)}
 function loop(t){backgroundFrame=requestAnimationFrame(loop);if(document.hidden||paused||document.documentElement.classList.contains('intro-active')){last=t;return}let dt=Math.min(.1,(t-last)/1000||.03);if(t-last<31)return;last=t;drawSky(dt)}
 function finishWarp(token){if(token!==warpToken)return;cancelAnimationFrame(warpFrame);warp.hidden=true;warp.style.opacity='0';document.body.classList.remove('flight-jumping')}
 function jump(destination){if(!destination||paused||reduce.matches||document.documentElement.classList.contains('intro-active'))return
  let token=++warpToken;cancelAnimationFrame(warpFrame);currentDest=destination;name.textContent=destination;warp.hidden=false;warp.style.opacity='1';document.body.classList.add('flight-jumping');warpStart=performance.now();let previous=warpStart
  function step(t){if(token!==warpToken)return;let p=Math.min(1,(t-warpStart)/1250),dt=Math.min(.085,(t-previous)/1000||.016);previous=t
   if(p>=1){finishWarp(token);return}
   // A dark jump corridor builds to fast star trails, then opens onto the destination.
   wx.clearRect(0,0,w,h);wx.fillStyle='#030711';wx.fillRect(0,0,w,h)
   let g=wx.createRadialGradient(w/2,h/2,4,w/2,h/2,Math.max(w,h)*.65);g.addColorStop(0,'#2e3b7260');g.addColorStop(.35,'#22274a20');g.addColorStop(1,'#03071100');wx.fillStyle=g;wx.fillRect(0,0,w,h)
   let peak=Math.sin(p*Math.PI);starscape(wx,warpStars,dt,.5+peak*2.05,true)
   // Destination fades in during the handoff; no page content is blocked.
   warp.style.opacity=String(p>.66?(1-p)/.34:1)
   warpFrame=requestAnimationFrame(step)
  }warpFrame=requestAnimationFrame(step)
 }
 function setPaused(value){paused=!!value;if(paused){finishWarp(warpToken);drawSky(0)}else last=performance.now();document.body.classList.toggle('flight-paused',paused)}
 size();last=performance.now();backgroundFrame=requestAnimationFrame(loop);addEventListener('resize',size,{passive:true});reduce.addEventListener?.('change',e=>setPaused(e.matches));window.pulsarFlight={jump,setPaused}
})()
