// Run with Node 18+ from the project root after building Ishara.html.
const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const html=fs.readFileSync(process.argv[2] || 'Ishara.html','utf8');
const {weights,samples}=JSON.parse(html.split('const bundle=')[1].split(';</script>')[0]);
const code=fs.readFileSync('studio/inference.js','utf8');
const engine=vm.runInNewContext(code+'\n;({unpack,infer,reflect,toFrames})',{atob});
engine.unpack(weights);
let largest=0;
for(const s of samples){
  const x=engine.toFrames(s.data);
  for(const frames of [x,engine.reflect(x)]){
    const predicted=engine.infer(frames,weights);
    s.expected.forEach((v,i)=>largest=Math.max(largest,Math.abs(v-predicted[i])));
  }
}
assert.ok(largest<1e-4,'Python vs JS tolerance exceeded');
console.log(samples.length+' signs and their reflections passed. Maximum absolute difference '+largest);
