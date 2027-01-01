/* Reproducible dense neural network, mini-batch Adam, validation checkpoint selection.
   Works in a Web Worker, browser, or Node. No external service or model dependency. */
(function(root){
'use strict';
function rng(seed){let s=seed>>>0;return ()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)+.5)/4294967296}
function shuffle(a,r){for(let i=a.length-1;i>0;i--){let j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}}
const sigmoid=x=>1/(1+Math.exp(-Math.max(-40,Math.min(40,x))));
function split(data,seed){const rand=rng(seed),train=[],val=[],test=[];for(let y of [0,1]){let ix=[];for(let i=0;i<data.length;i++)if(data[i][8]===y)ix.push(i);shuffle(ix,rand);let a=Math.floor(ix.length*.6),b=Math.floor(ix.length*.7);train.push(...ix.slice(0,a));val.push(...ix.slice(a,b));test.push(...ix.slice(b))}return {train,val,test}}
function scaling(data,train){let mean=[],sd=[];for(let j=0;j<8;j++){let m=train.reduce((s,i)=>s+data[i][j],0)/train.length,v=train.reduce((s,i)=>s+(data[i][j]-m)**2,0)/train.length;mean.push(m);sd.push(Math.sqrt(v)||1)}return {mean,sd}}
const normalize=(row,s)=>Float64Array.from({length:8},(_,j)=>Math.max(-12,Math.min(12,(row[j]-s.mean[j])/s.sd[j])));
function create(sizes,seed){let random=rng(seed),layers=[];for(let i=1;i<sizes.length;i++){let n=sizes[i-1],m=sizes[i],limit=Math.sqrt(6/(n+m)),w=new Float64Array(n*m+m);for(let k=0;k<n*m;k++)w[k]=(random()*2-1)*limit;layers.push({n,m,w,g:new Float64Array(w.length),a:new Float64Array(w.length),b:new Float64Array(w.length),out:new Float64Array(m),delta:new Float64Array(m)})}return layers}
function forward(layers,x){let last=x;for(let k=0;k<layers.length;k++){let l=layers[k],{w,n,m,out}=l;for(let j=0;j<m;j++){let z=w[n*m+j],offset=j*n;for(let i=0;i<n;i++)z+=w[offset+i]*last[i];out[j]=k===layers.length-1?sigmoid(z):Math.max(0,z)}last=out}return last[0]}
function backward(layers,x,y,weight){let last=layers.length-1;layers[last].delta[0]=(layers[last].out[0]-y)*weight;
 for(let k=last;k>=0;k--){let l=layers[k],{n,m,w,g,delta}=l,input=k?layers[k-1].out:x;for(let j=0;j<m;j++){let d=delta[j],off=j*n;for(let i=0;i<n;i++)g[off+i]+=d*input[i];g[n*m+j]+=d}if(k){let prev=layers[k-1];for(let i=0;i<n;i++){let d=0;for(let j=0;j<m;j++)d+=w[j*n+i]*delta[j];prev.delta[i]=prev.out[i]>0?d:0}}}
}
function update(layers,count,rate,step){let aCorr=1-Math.pow(.9,step),bCorr=1-Math.pow(.999,step);for(let l of layers){let {w,g,a,b,n,m}=l;for(let i=0;i<w.length;i++){let v=g[i]/count+(i<n*m?.0001*w[i]:0);a[i]=.9*a[i]+.1*v;b[i]=.999*b[i]+.001*v*v;w[i]-=rate*(a[i]/aCorr)/(Math.sqrt(b[i]/bCorr)+1e-8);g[i]=0}}}
function ranking(rows,key){
 let sorted=rows.slice().sort((a,b)=>b[key]-a[key]),p=rows.reduce((n,r)=>n+r.label,0),neg=rows.length-p,tp=0,fp=0,ap=0,auc=0,previousRecall=0,previousFpr=0,best={threshold:.5,f1:-1},roc=[[0,0]],pr=[[0,1]];
 for(let i=0;i<sorted.length;){let threshold=sorted[i][key],j=i;while(j<sorted.length&&sorted[j][key]===threshold){if(sorted[j].label)tp++;else fp++;j++}let recall=tp/(p||1),fpr=fp/(neg||1),precision=tp/(tp+fp||1),f1=2*precision*recall/(precision+recall||1);ap+=(recall-previousRecall)*precision;auc+=(fpr-previousFpr)*(recall+previousRecall)/2;previousRecall=recall;previousFpr=fpr;roc.push([fpr,recall]);pr.push([recall,precision]);if(f1>best.f1){best={threshold,f1}}i=j}
 function sample(a){if(a.length<=500)return a;return a.filter((_,i)=>i%Math.ceil(a.length/490)===0||i===a.length-1)}
 return {ap,auc,best,roc:sample(roc),pr:sample(pr)}
}
function metrics(rows,key,cut){let tp=0,fp=0,tn=0,fn=0;for(let r of rows){if(r[key]>=cut){if(r.label)tp++;else fp++}else if(r.label)fn++;else tn++}let precision=tp/(tp+fp||1),recall=tp/(tp+fn||1);return {tp,fp,tn,fn,precision,recall,f1:2*precision*recall/(precision+recall||1),accuracy:(tp+tn)/rows.length}}
function fit(X,Y,ix,settings,sizes,progress){
 let layers=create(sizes,settings.seed^0x32ac490d),rand=rng(settings.seed^0x9e3779b9),order=ix.train.slice(),pos=ix.train.reduce((s,i)=>s+Y[i],0),classWeights=settings.balance?[order.length/(2*(order.length-pos)),order.length/(2*pos)]:[1,1],history=[],bestAP=-1,bestEpoch=0,bestWeights=null,step=0,stale=0;
 const evaluate=is=>{let loss=0,rows=[];for(let i of is){let score=forward(layers,X[i]),y=Y[i];loss-=y*Math.log(score+1e-12)+(1-y)*Math.log(1-score+1e-12);rows.push({label:y,score})}return {loss:loss/is.length,rows}};
 for(let epoch=1;epoch<=settings.epochs;epoch++){
  shuffle(order,rand);for(let start=0;start<order.length;start+=settings.batch){let end=Math.min(start+settings.batch,order.length);for(let k=start;k<end;k++){let i=order[k];forward(layers,X[i]);backward(layers,X[i],Y[i],classWeights[Y[i]])}update(layers,end-start,settings.lr,++step)}
  let t=evaluate(ix.train),v=evaluate(ix.val),rank=ranking(v.rows,'score');if(!Number.isFinite(t.loss)||!Number.isFinite(v.loss))throw Error('Training diverged. Try a smaller learning rate.');
  history.push({epoch,trainLoss:t.loss,valLoss:v.loss,valAP:rank.ap});if(rank.ap>bestAP+1e-8){bestAP=rank.ap;bestEpoch=epoch;bestWeights=layers.map(l=>Array.from(l.w));stale=0}else stale++;
  progress?.({epoch,trainLoss:t.loss,valLoss:v.loss,valAP:rank.ap,bestEpoch});
  if(settings.patience&&stale>=settings.patience)break;
 }
 layers.forEach((l,i)=>l.w.set(bestWeights[i]));const val=evaluate(ix.val),rank=ranking(val.rows,'score');return {history,bestEpoch,valAP:rank.ap,threshold:rank.best.threshold,valF1:rank.best.f1,weights:bestWeights,sizes,testScores:ix.test.map(i=>forward(layers,X[i]))}
}
function train(data,p,progress){if(!Array.isArray(data)||data.length<100)throw Error('At least 100 labelled rows required.');if(![0,1].every(y=>data.filter(r=>r[8]===y).length>=20))throw Error('At least 20 rows of each class required.');
 let ix=split(data,p.seed),scaler=scaling(data,ix.train),X=data.map(row=>normalize(row,scaler)),Y=data.map(r=>r[8]),netSizes=p.arch==='wide'?[8,32,16,8,1]:p.arch==='compact'?[8,16,8,1]:[8,24,12,1];
 const settings={seed:p.seed,arch:p.arch,epochs:p.epochs,batch:p.batch,lr:p.lr,balance:p.balance,patience:p.patience};
 const baseline=fit(X,Y,ix,settings,[8,1],s=>progress?.({stage:'baseline',...s})),network=fit(X,Y,ix,settings,netSizes,s=>progress?.({stage:'network',...s}));
 let rows=ix.test.map((i,j)=>({row:i+1,label:Y[i],logistic:baseline.testScores[j],neural:network.testScores[j]}));delete baseline.testScores;delete network.testScores;
 for(let [key,model] of [['logistic',baseline],['neural',network]]){let rank=ranking(rows,key);model.test={...metrics(rows,key,model.threshold),ap:rank.ap,auc:rank.auc,roc:rank.roc,pr:rank.pr};model.parameterCount=model.weights.reduce((s,w)=>s+w.length,0)}
 return {settings,scaler,counts:{train:ix.train.length,validation:ix.val.length,test:ix.test.length,testPos:rows.filter(r=>r.label).length,total:data.length},models:{logistic:baseline,neural:network},rows}
}
function predict(model,scaler,row){if(row.length!==8||!row.every(Number.isFinite))throw Error('Enter eight finite numeric features.');let layers=create(model.sizes,0);layers.forEach((l,i)=>l.w.set(model.weights[i]));return forward(layers,normalize(row,scaler))}
root.PulsarDeep={train,predict,metrics,ranking,split};
})(typeof self!=='undefined'?self:globalThis);
