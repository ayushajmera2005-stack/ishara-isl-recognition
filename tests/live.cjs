const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('studio/inference.js','utf8')+'\n'+fs.readFileSync('studio/live.js','utf8');
const {LiveSession,toFrames,infer,prepare,unpack}=vm.runInNewContext(src+'\n;({LiveSession,toFrames,infer,prepare,unpack})',{atob});
const {weights,samples,metrics}=JSON.parse(fs.readFileSync(process.argv[2]||'Ishara.html','utf8').split('const bundle=')[1].split(';</script>')[0]);
unpack(weights);
let now=0,events=[],n=0;
const live=new LiveSession(buf=>infer(prepare(buf),weights),e=>events.push(e));
function step(frame,dt=42){live.push(frame,now+=dt)}
const sample=n=>toFrames(samples[metrics.labels.indexOf(n)].data);
const hello=sample('Hello');
step([]);step(hello[2]);step([],500);assert.deepEqual(events.map(e=>e.type),['start','short']);
for(const name of ['Hello','Book','Hello']){
  events=[];
  const x=sample(name);
  for(let i=0;i<x.length;i++){step(x[i]);if(i===10)step([],80)}
  assert.ok(events.some(e=>e.type==='preview'));
  step([],480);step([],500);
  const final=events.filter(e=>e.type==='end');
  assert.equal(final.length,1);
  assert.ok(final[0].accepted);
  assert.equal(metrics.labels[final[0].scores.indexOf(Math.max(...final[0].scores))],name);
}
events=[];
for(let i=0;i<100;i++)step(hello[15]);
assert.equal(events.filter(e=>e.type==='end').length,1);
step([],600);
for(let i=0;i<40;i++)step(hello[15]);
assert.equal(events.filter(e=>e.type==='end').length,2);
const uncertain=new LiveSession(()=>[.61,.39],e=>{if(e.type==='end'){n++;assert.ok(!e.accepted)}});
hello.forEach((frame,i)=>uncertain.push(frame,50*i));uncertain.push([],2100);assert.equal(n,1);
console.log('Passed empty input, short detection, brief occlusion, rolling scores, multiple signs, held pose, repeat and low confidence.');
