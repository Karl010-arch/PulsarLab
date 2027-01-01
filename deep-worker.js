importScripts('science-engine.js','deep-engine.js');
self.onmessage=e=>{try{let {text,settings}=e.data;let data=self.PulsarScience.parseCSV(text);let result=self.PulsarDeep.train(data,settings,p=>self.postMessage({type:'progress',progress:p}));self.postMessage({type:'result',result})}catch(err){self.postMessage({type:'error',error:err.message})}};
