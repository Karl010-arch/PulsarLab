function readRadio(buf,filename){
 const v=new DataView(buf),u=new Uint8Array(buf),txt=(p,n)=>new TextDecoder().decode(u.subarray(p,p+n))
 let p=0,H={},nc,nt,rate,f,bytes,read
 if(filename.toLowerCase().endsWith('.fil')){
 function num(n){p+=n;return n===4?v.getInt32(p-n,true):v.getFloat64(p-n,true)}
 function word(){let n=num(4);if(n<=0||n>2048)throw Error('Invalid SIGPROC header');p+=n;return txt(p-n,n)}
 if(word()!=='HEADER_START')throw Error('Expected SIGPROC filterbank')
 for(let key;(key=word())!=='HEADER_END';){
 if(['source_name','rawdatafile'].includes(key))H[key]=word()
 else if('nchans nifs nbits telescope_id machine_id data_type barycentric pulsarcentric nbeams ibeam nsamples'.split(' ').includes(key))H[key]=num(4)
 else if('tsamp tstart fch1 foff src_raj src_dej az_start za_start refdm period'.split(' ').includes(key))H[key]=num(8)
 else throw Error('Unsupported header field '+key)
 }
 if(H.nifs!==1||![8,32].includes(H.nbits))throw Error('Use single-IF unsigned 8-bit or float32 SIGPROC')
 nc=H.nchans;bytes=H.nbits/8;nt=(u.length-p)/bytes/nc;rate=1/H.tsamp;f=i=>H.fch1+i*H.foff;read=i=>bytes===1?u[p+i]:v.getFloat32(p+i*4,true)
 }else{
 if(txt(0,6)!=='SIMPLE')throw Error('Expected FITS primary image')
 for(;p+80<=u.length;p+=80){let k=txt(p,8).trim();if(k==='END')break;H[k]=Number(txt(p+10,70).split('/')[0].trim())}
 p=Math.ceil((p+80)/2880)*2880
 if(H.NAXIS!==2||![8,16,-32].includes(H.BITPIX))throw Error('Use a 2D primary FITS image with frequency first and time second. PSRFITS tables require conversion.')
 nc=H.NAXIS1;nt=H.NAXIS2;bytes=Math.abs(H.BITPIX)/8;rate=1/H.CDELT2;f=i=>H.CRVAL1+(i+1-(H.CRPIX1??1))*H.CDELT1
 read=i=>(bytes===1?u[p+i]:bytes===2?v.getInt16(p+i*2):v.getFloat32(p+i*4))*(H.BSCALE??1)+(H.BZERO??0)
 }
 if(!Number.isInteger(nc)||nc<2||nc>4096||!Number.isInteger(nt)||nt<256||nt*nc>16000000||p+nt*nc*bytes>u.length||!(rate>=100&&rate<=1e6)||![f(0),f(nc-1)].every(z=>z>0&&z<1e6)||f(0)===f(nc-1))throw Error('Check shape, frequency (MHz), time step (seconds) and size limits.')
 let rows=Array.from({length:nc},(_,i)=>({freq:f(i),y:Float32Array.from({length:nt},(_,j)=>read(j*nc+i))})).sort((a,b)=>b.freq-a.freq)
 if(rows.some(r=>!r.y.every(Number.isFinite)))throw Error('Missing or invalid samples')
 return {rows,rate,nt}
}
function spectrum(y,rate){
 let n=2**Math.floor(Math.log2(y.length)),a=Float64Array.from(y.slice(0,n)),b=new Float64Array(n),m=a.reduce((s,v)=>s+v,0)/n
 for(let i=0;i<n;i++)a[i]=(a[i]-m)*(.5-.5*Math.cos(2*Math.PI*i/n))
 for(let i=1,j=0;i<n;i++){let k=n>>1;while(j&k){j^=k;k>>=1}j^=k;if(i<j)[a[i],a[j]]=[a[j],a[i]]}
 for(let h=1;h<n;h*=2)for(let j=0;j<h;j++){
 let c=Math.cos(Math.PI*j/h),s=-Math.sin(Math.PI*j/h)
 for(let i=j;i<n;i+=2*h){let k=i+h,r=c*a[k]-s*b[k],q=s*a[k]+c*b[k];a[k]=a[i]-r;b[k]=b[i]-q;a[i]+=r;b[i]+=q}}
 let power=a.slice(0,n/2).map((v,i)=>v*v+b[i]*b[i]),best=0,idx=0,avg=0
 for(let i=2;i<power.length;i++){avg+=power[i];if(power[i]>best){best=power[i];idx=i}}
 let ratio=best/Math.max(1e-30,(avg-best)/(power.length-3))
 let off=0;if(idx>0&&idx<power.length-1){let [l,m,r]=[idx-1,idx,idx+1].map(i=>Math.log(power[i]+1e-30));if(l+r<2*m)off=.5*(l-r)/(l+r-2*m)}
 return {power,hz:(idx+off)*rate/n,ratio,pval:Math.min(1,power.length*Math.exp(-ratio)),df:rate/n}
}
