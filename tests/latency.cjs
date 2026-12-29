// Tests for short signs on low frame rate cameras and strict review.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {LiveSession,LIVE}=vm.runInNewContext(fs.readFileSync('studio/live.js','utf8')+'\n;({LiveSession,LIVE})');
const events=[];
const session=new LiveSession(()=>[.86,.14],e=>events.push(e));
const h=n=>[new Float32Array(63).fill(.3+n*.05)];
for(const [n,t] of [0,35,70].entries())session.push(h(n),t);
assert.deepEqual(events.map(e=>e.type),['start','preview']);
session.push([],170);session.push([],405);
assert.equal(events.at(-1).type,'end');
assert.equal(events.at(-1).accepted,false); // too short to enter automatically
events.length=0;
for(const [n,t] of [1400,1790,2220,2730].entries())session.push(h(n),t);
assert.equal(events.filter(e=>e.type==='end').length,0);
session.push([],2900);session.push([],3100);
assert.equal(events.at(-1).type,'end');
assert.equal(events.at(-1).accepted,true);
assert.ok(events.at(-1).scores[0]<LIVE.strict);
console.log('Short previews and slow camera frames passed.');
