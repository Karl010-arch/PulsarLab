const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const root = path.join(__dirname, '..');
const read = n => fs.readFileSync(path.join(root,n),'utf8');
const html = read('index.html');
for (const f of ['index.html','deep-worker.js','htru2-training.csv','stars.json','forest.json','cnn.json','parkes.fil','vela_intro.mp4','vela_intro_poster.jpg','example.csv','license.txt','.nojekyll']) {
  assert(fs.existsSync(path.join(root,f)), f);
}
for (const m of html.matchAll(/(?:src|href)=["']?([\w.-]+\.(?:js|css|csv|jpg|mp4|txt))["'\s>]/gi)) {
  assert(fs.existsSync(path.join(root,m[1])), m[1]);
}
for(const f of fs.readdirSync(root).filter(n=>n.endsWith('.js'))) cp.execFileSync(process.execPath,['--check',path.join(root,f)]);
const catalog = JSON.parse(read('stars.json'));
assert.equal(catalog.length,4027);
require(path.join(root,'science-engine.js'));
require(path.join(root,'deep-engine.js'));
const dataset = globalThis.PulsarScience.parseCSV(read('htru2-training.csv'));
assert.equal(dataset.length,17898);
const result = globalThis.PulsarDeep.train(dataset,{seed:42,arch:'compact',epochs:2,batch:128,lr:0.001,balance:true,patience:2});
assert.equal(result.counts.train+result.counts.validation+result.counts.test,dataset.length);
assert(Number.isFinite(result.models.neural.test.auc));
const score = globalThis.PulsarDeep.predict(result.models.neural,result.scaler,dataset[0].slice(0,8));
assert(score>=0 && score<=1);
console.log('PASS: local assets, JS syntax, 4,027 catalogue entries, 17,898 dataset rows, neural training and prediction.');
