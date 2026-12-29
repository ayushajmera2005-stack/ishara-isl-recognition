// python tests/replay.py /path/to/data | node tests/replay.cjs
const fs=require('node:fs'), vm=require('node:vm'), rl=require('node:readline');
const code=['inference','live'].map(n=>fs.readFileSync('studio/'+n+'.js','utf8')).join('\n');
const src=fs.readFileSync(process.argv[2]||'Ishara.html','utf8');
const {weights,metrics}=JSON.parse(src.split('const bundle=')[1].split(';</script>')[0]);
const {LiveSession,prepare,infer,unpack}=vm.runInThisContext('(()=>{'+code+'\nreturn {LiveSession,prepare,infer,unpack}})()');
unpack(weights);
let emitted=[],t=0;
const live=new LiveSession(x=>infer(prepare(x),weights),e=>{
  if(e.type==='end'&&e.accepted&&(!process.argv.includes("--strict")||Math.max(...e.scores)>=.98))emitted.push(metrics.labels[e.scores.indexOf(Math.max(...e.scores))]);
});
const counts={clips:0,exact:0,noOutput:0,multiple:0,wrong:0};
const input=rl.createInterface({input:process.stdin});
input.on('line',line=>{
  const [label,fps,frames]=JSON.parse(line);emitted=[];
  frames.forEach(frame=>live.push(frame,t+=1000/fps));
  for(let i=0;i<18;i++)live.push([],t+=1000/fps);
  counts.clips++;
  if(!emitted.length)counts.noOutput++;
  else if(emitted.length>1)counts.multiple++;
  else if(emitted[0]===label)counts.exact++;
  else counts.wrong++;
});
input.on('close',()=>console.log(JSON.stringify(counts)));
