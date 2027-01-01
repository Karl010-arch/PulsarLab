(function(root){
'use strict';
const C=299792.458, TAU=2*Math.PI;
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0), norm=a=>Math.hypot(...a), unit=a=>a.map(x=>x/norm(a));
function rng(seed){let s=seed>>>0;const u=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)+.5)/4294967296;return {u,n:()=>Math.sqrt(-2*Math.log(u()))*Math.cos(TAU*u())}}
function solve(a,b){let m=a.map((r,i)=>r.slice().concat(b[i])),n=b.length;for(let i=0;i<n;i++){let k=i;for(let j=i+1;j<n;j++)if(Math.abs(m[j][i])>Math.abs(m[k][i]))k=j;[m[k],m[i]]=[m[i],m[k]];let d=m[i][i];if(Math.abs(d)<1e-9)throw Error('Insufficient source geometry. Add more widely separated pulsars.');m[i]=m[i].map(v=>v/d);for(let j=0;j<n;j++)if(j!==i){let f=m[j][i];m[j]=m[j].map((v,k)=>v-f*m[i][k])}}return m.map(r=>r[n])}
function navigation(records,p,seed){
 const random=rng(seed),truth=[p.x,p.y,p.z,p.clock*C*1e-6],n=records.length;
 let a=records.map(r=>[...unit(r.slice(3)),1]),range=a.map(row=>dot(row,truth)+C*1e-6*p.noise*random.n()),ata=Array.from({length:4},(_,i)=>Array.from({length:4},(_,j)=>a.reduce((sum,r)=>sum+r[i]*r[j],0))),atb=Array.from({length:4},(_,i)=>a.reduce((s,r,j)=>s+r[i]*range[j],0)),est=solve(ata,atb),pred=a.map(r=>dot(r,est)),res=range.map((r,i)=>(r-pred[i])/C*1e6);
 let covariance=Array.from({length:4},(_,i)=>solve(ata,Array.from({length:4},(_,j)=>+(i===j)))),pdop=Math.sqrt(Math.max(0,covariance[0][0]+covariance[1][1]+covariance[2][2]));
 return {truth:truth.slice(0,3),estimate:est.slice(0,3),clock:p.clock,estimatedClock:est[3]/C*1e6,error:norm(est.slice(0,3).map((v,i)=>v-truth[i])),predictedRmsKm:pdop*C*1e-6*p.noise,pdop,rows:records.map((r,i)=>({id:r[0],direction:a[i].slice(0,3),observedUs:range[i]/C*1e6,residualUs:res[i]})),settings:p,seed}
}
function binary(p){
 const G=6.67430e-11,M=1.98847e30,c=C*1000,period=p.hours*3600,n=TAU/period,e=p.e,ang=p.inclination*Math.PI/180,w=p.omega*Math.PI/180,
  rel=Math.cbrt(G*M*(p.mass+p.companion)/(n*n)),a=rel*p.companion/(p.mass+p.companion),b=rel*p.mass/(p.mass+p.companion),x=a*Math.sin(ang)/c;
 let rows=Array.from({length:181},(_,i)=>{let phase=i/180,mean=TAU*phase,E=mean;for(let j=0;j<15;j++)E-=(E-e*Math.sin(E)-mean)/(1-e*Math.cos(E));let xx=Math.cos(E)-e,yy=Math.sqrt(1-e*e)*Math.sin(E),z=xx*Math.sin(w)+yy*Math.cos(w),zdot=(-Math.sin(E)*Math.sin(w)+Math.sqrt(1-e*e)*Math.cos(E)*Math.cos(w))*n/(1-e*Math.cos(E));return {hour:phase*p.hours,phase,delay:x*z,apparent:p.spin*(1+x*zdot),vx:x*zdot*C,pulsar:[a*xx/1000,a*yy/1000],companion:[-b*xx/1000,-b*yy/1000]}})
 return {settings:p,aKm:a/1000,relativeKm:rel/1000,projectedLightSeconds:x,delaySpan:Math.max(...rows.map(r=>r.delay))-Math.min(...rows.map(r=>r.delay)),velocityMax:Math.max(...rows.map(r=>Math.abs(r.vx))),rows}
}
function hd(cos){let x=Math.max(0,Math.min(1,(1-cos)/2));return .5+(x>0?1.5*x*Math.log(x):0)-.25*x}
function pta(p,seed){
 const random=rng(seed),n=p.count,m=p.epochs,dirs=Array.from({length:n},(_,i)=>{let z=1-2*(i+.5)/n,phi=i*Math.PI*(3-Math.sqrt(5)),r=Math.sqrt(1-z*z);return [r*Math.cos(phi),r*Math.sin(phi),z]});
 const cov=dirs.map((a,i)=>dirs.map((b,j)=>i===j?1:hd(dot(a,b)))),L=Array.from({length:n},()=>Array(n).fill(0));
 for(let i=0;i<n;i++)for(let j=0;j<=i;j++){let s=cov[i][j];for(let k=0;k<j;k++)s-=L[i][k]*L[j][k];L[i][j]=i===j?Math.sqrt(Math.max(1e-12,s)):s/L[j][j]}
 let traces=Array.from({length:n},()=>[]);for(let t=0;t<m;t++){let z=Array.from({length:n},()=>random.n());for(let i=0;i<n;i++)traces[i].push(p.signal*dot(L[i],z)+p.noise*random.n())}
 function corr(a,b){let ma=a.reduce((s,v)=>s+v,0)/m,mb=b.reduce((s,v)=>s+v,0)/m,da=a.map(v=>v-ma),db=b.map(v=>v-mb);return dot(da,db)/(norm(da)*norm(db)||1)}
 let pairs=[];for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){let d=dot(dirs[i],dirs[j]);pairs.push({a:i+1,b:j+1,angle:Math.acos(Math.max(-1,Math.min(1,d)))*180/Math.PI,observed:corr(traces[i],traces[j]),expected:hd(d)*(p.signal**2/(p.signal**2+p.noise**2||1))})}
 let rmse=Math.sqrt(pairs.reduce((s,r)=>s+(r.observed-r.expected)**2,0)/pairs.length);
 return {settings:p,seed,pairs,traces,rmse}
}
function telescope(p,seed){
 const random=rng(seed),n=4096,ch=16,bins=64,period=p.period/1000,rate=Math.max(256,Math.min(50000,32/period)),seconds=n/rate,high=p.center+p.bandwidth/2,low=p.center-p.bandwidth/2,rows=[],raw=new Float64Array(n),corrected=new Float64Array(n),offs=[],amplitude=(p.dish/50)**2;
 for(let j=0;j<ch;j++){let f=high-(high-low)*j/(ch-1),delay=4148.808*p.dm*(f**-2-high**-2),shift=4148.808*p.trial*(f**-2-high**-2);offs.push(Math.round(shift*rate));let data=Float32Array.from({length:n},(_,i)=>{let ph=(i/rate-delay)/period;let v=ph-Math.floor(ph)-.5;return amplitude*Math.exp(-.5*(v/.055)**2)+p.noise*random.n()+(p.rfi&&j===5?3*Math.sin(TAU*50*i/rate):0)});rows.push({f,delay,data})}
 let overlap=n-Math.max(...offs);if(overlap<Math.max(128,Math.ceil(rate*period)))throw Error('Dispersion delay exceeds sampling window. Lower trial DM, narrow the band or choose a longer-period source.');
 for(let i=0;i<overlap;i++)for(let j=0;j<ch;j++){raw[i]+=rows[j].data[i]/ch;corrected[i]+=rows[j].data[i+offs[j]]/ch}
 function fold(y){let sums=Array(bins).fill(0),counts=Array(bins).fill(0);for(let i=0;i<overlap;i++){let phase=(i/rate/period)%1,b=Math.min(bins-1,Math.floor(phase*bins));sums[b]+=y[i];counts[b]++}return sums.map((s,i)=>counts[i]?s/counts[i]:0)}
 let a=fold(raw),b=fold(corrected);function snr(a){let off=a.filter((_,i)=>i<12||i>=52),mean=off.reduce((s,v)=>s+v,0)/off.length,std=Math.sqrt(off.reduce((s,v)=>s+(v-mean)**2,0)/off.length);return (Math.max(...a)-mean)/(std||1e-9)}
 return {settings:p,seed,rate,seconds,overlap,channels:ch,spanMs:rows.at(-1).delay*1000,cycles:overlap/rate/period,raw:a,corrected:b,rawScore:snr(a),correctedScore:snr(b),trace:Array.from({length:overlap},(_,i)=>[i/rate,raw[i],corrected[i]])}
}
const sigmoid=x=>1/(1+Math.exp(-Math.max(-40,Math.min(40,x))));
function parseCSV(text){let data=[],lines=text.trim().split(/\r?\n|\r/);if(lines.length>50001)throw Error('Please use at most 50,000 rows.');for(let i=0;i<lines.length;i++){let raw=lines[i].replace(/^\uFEFF/,'').trim();if(!raw)continue;let cells=raw.split(',').map(s=>s.trim().replace(/^"|"$/g,''));if(i===0&&cells.length===9&&cells.some(x=>/[A-Za-z]/.test(x)&&!Number.isFinite(Number(x))))continue;if(cells.length!==9||cells.some(x=>x===''||!Number.isFinite(Number(x)))||![0,1].includes(+cells[8]))throw Error('Invalid data at line '+(i+1)+'. Expected eight numeric features and a 0/1 label.');data.push(cells.map(Number))}if(data.length<100||[0,1].some(y=>data.filter(r=>r[8]===y).length<20))throw Error('Use at least 100 labelled rows, including at least 20 positives and 20 negatives.');return data}
function train(data,p){
 const random=rng(p.seed),groups=[0,1].map(y=>data.filter(r=>r[8]===y)),train=[],test=[];
 for(let group of groups){for(let i=group.length-1;i>0;i--){let j=Math.floor(random.u()*(i+1));[group[i],group[j]]=[group[j],group[i]]}let n=Math.floor(group.length*.7);train.push(...group.slice(0,n));test.push(...group.slice(n))}
 let mean=Array.from({length:8},(_,j)=>train.reduce((s,r)=>s+r[j],0)/train.length),sd=mean.map((m,j)=>Math.sqrt(train.reduce((s,r)=>s+(r[j]-m)**2,0)/train.length)||1),scale=r=>r.slice(0,8).map((v,j)=>(v-mean[j])/sd[j]),X=train.map(scale),Y=train.map(r=>r[8]),w=Array(9).fill(0),pos=Y.reduce((s,v)=>s+v,0),weights=p.balance?[train.length/(2*(train.length-pos)),train.length/(2*pos)]:[1,1],loss=[];
 for(let it=0;it<p.epochs;it++){let grad=Array(9).fill(0),l=0;for(let i=0;i<X.length;i++){let x=X[i],y=Y[i],z=sigmoid(w[8]+dot(w.slice(0,8),x)),wt=weights[y],err=(z-y)*wt;for(let j=0;j<8;j++)grad[j]+=err*x[j];grad[8]+=err;l-=wt*(y*Math.log(z+1e-12)+(1-y)*Math.log(1-z+1e-12))}for(let j=0;j<9;j++)w[j]-=p.lr*(grad[j]/X.length+(j<8?.001*w[j]:0));loss.push(l/X.length)}
 let stats=[0,1].map(y=>{let x=X.filter((_,i)=>Y[i]===y),m=Array.from({length:8},(_,j)=>x.reduce((s,r)=>s+r[j],0)/x.length),v=m.map((a,j)=>Math.max(1e-5,x.reduce((s,r)=>s+(r[j]-a)**2,0)/x.length));return {mean:m,var:v,prior:p.balance?.5:x.length/X.length}});
 function nb(x){let l=stats.map(s=>Math.log(s.prior)-.5*x.reduce((a,v,j)=>a+Math.log(s.var[j])+(v-s.mean[j])**2/s.var[j],0));return sigmoid(l[1]-l[0])}
 let rows=test.map(r=>{let x=scale(r);return {label:r[8],logistic:sigmoid(w[8]+dot(w.slice(0,8),x)),bayes:nb(x)}})
 return {settings:p,trainCount:train.length,testCount:test.length,positives:rows.filter(r=>r.label).length,rows,loss,weights:w,mean,sd}
}
function metrics(rows,key,cut){let tp=0,fp=0,tn=0,fn=0;for(let r of rows){let pred=r[key]>=cut;if(pred&&r.label)tp++;else if(pred)fp++;else if(r.label)fn++;else tn++}let precision=tp/(tp+fp||1),recall=tp/(tp+fn||1);return {tp,fp,tn,fn,precision,recall,f1:2*precision*recall/(precision+recall||1),accuracy:(tp+tn)/rows.length,fpr:fp/(fp+tn||1)}}
root.PulsarScience={navigation,binary,pta,telescope,parseCSV,train,metrics,hd};
})(typeof window!=='undefined'?window:globalThis);
