(()=>{
 const splash=document.getElementById('splash'),video=document.getElementById('introVideo'),skip=document.getElementById('introSkip'),launch=document.getElementById('introLaunch'),status=document.getElementById('introSoundStatus'),progress=document.getElementById('introProgress'),root=document.documentElement,reduce=matchMedia('(prefers-reduced-motion: reduce)')
 let active=false,finishing=false,timeout=0,exitTimer=0,raf=0,previousFocus,attempt=0
 function holdMain(hold){let main=document.querySelector('main');if(main)main.inert=hold}
 function stop(){++attempt;clearTimeout(timeout);clearTimeout(exitTimer);cancelAnimationFrame(raf);video.pause()}
 function finish(immediate=false){if(!active||finishing)return;finishing=true;stop();root.classList.add('intro-exit');splash.classList.add('intro-leaving')
  let done=()=>{active=false;finishing=false;splash.hidden=true;splash.classList.remove('intro-leaving');root.classList.remove('intro-active','intro-exit');holdMain(false);if(previousFocus&&previousFocus.isConnected&&previousFocus!==document.body)previousFocus.focus({preventScroll:true})}
  if(immediate||reduce.matches)done();else exitTimer=setTimeout(done,600)
 }
 function meter(){if(!active||finishing)return;let fraction=Number.isFinite(video.duration)&&video.duration>0?Math.min(1,video.currentTime/video.duration):0;progress.style.transform='scaleX('+fraction+')';raf=requestAnimationFrame(meter)}
 function arm(){clearTimeout(timeout);timeout=setTimeout(()=>finish(),14000)}
 function playObservation(){
  if(!active||finishing)return;let now=++attempt;launch.hidden=true;status.textContent='Preparing observation…';video.muted=false;video.volume=.88;arm()
  video.play().then(()=>{if(now!==attempt||!active)return;status.textContent='Vela radio recording playing';launch.hidden=true;arm()}).catch(err=>{
   if(now!==attempt||!active)return;clearTimeout(timeout);video.pause();if(err?.name==='NotAllowedError'){video.currentTime=0;launch.hidden=false;status.textContent='Begin the journey to start video and radio audio.';launch.focus({preventScroll:true})}else{status.textContent='Observation unavailable';timeout=setTimeout(()=>finish(),1400)}
  })
 }
 function start(replay=false){if(active||(!replay&&reduce.matches))return;active=true;finishing=false;previousFocus=document.activeElement;splash.hidden=false;splash.classList.remove('intro-leaving');root.classList.remove('intro-exit');root.classList.add('intro-active');holdMain(true);progress.style.transform='scaleX(0)';video.currentTime=0;video.muted=false;launch.hidden=true;skip.focus({preventScroll:true});meter();playObservation()}
 launch.addEventListener('click',()=>{if(active&&!finishing){video.currentTime=0;playObservation()}})
 skip.addEventListener('click',()=>finish(true));video.addEventListener('ended',()=>finish());video.addEventListener('error',()=>{if(active){launch.hidden=true;status.textContent='Observation unavailable';clearTimeout(timeout);timeout=setTimeout(()=>finish(),1200)}})
 document.addEventListener('keydown',e=>{if(!active)return;if(e.key==='Escape'){e.preventDefault();finish(true)}else if(e.key==='Tab'){const nodes=[...splash.querySelectorAll('button:not([hidden]),a[href]')];let i=nodes.indexOf(document.activeElement);if(i<0)i=e.shiftKey?0:-1;e.preventDefault();nodes[(i+(e.shiftKey?-1:1)+nodes.length)%nodes.length].focus()}})
 document.addEventListener('DOMContentLoaded',()=>{if(active)holdMain(true);const replay=document.getElementById('introReplay');if(replay)replay.addEventListener('click',()=>start(true))})
 reduce.addEventListener?.('change',()=>{if(reduce.matches&&active)finish(true)})
 start()
})()
