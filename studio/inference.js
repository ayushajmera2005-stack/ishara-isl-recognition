// Float32 CPU inference. The PyTorch exporter folds batch norm into each convolution.
function floats(s) {
  const a = Uint8Array.from(atob(s), c => c.charCodeAt(0));
  return new Float32Array(a.buffer);
}
// SIMD is optional. The portable loop below remains the numerical fallback.
function accelerate(model) {
  if(typeof WebAssembly==='undefined')return;
  try {
    const code=Uint8Array.from(atob("AGFzbQEAAAABBwFgA39/fwADAgEABQMBADAHEAIGbWVtb3J5AgADcnVuAAAKiwEBiAEDAn8BewF9QYAgIQQDQEEAIQP9DAAAAAAAAAAAAAAAAAAAAAAhBQNAIAUgA/0ABAAgAP0ABAD95gH95AEhBSAAQRBqIQAgA0EQaiEDIAMgAUkNAAsgBf0fACAF/R8BkiAF/R8CIAX9HwOSkiEGIAQgBjgCACAEQQRqIQQgAkEBayECIAINAAsL"), ch=>ch.charCodeAt(0));
    const {memory,run}=new WebAssembly.Instance(new WebAssembly.Module(code)).exports;
    const mem=new Float32Array(memory.buffer);
    let offset=2048;
    for (const layer of [...model.layers,model.gate,model.head]) {
      const width=layer.w.length/layer.b.length;
      if(width>1024||width%4!==0||layer.b.length>1024)continue;
      const base=offset;
      mem.set(layer.w,base);offset+=layer.w.length;
      layer.dot=(x,t,kernel,dilation,y)=>{
        const n=x[0].length;
        for(let k=0;k<kernel;k++){
          const row=x[t+(k-(kernel>>1))*dilation];
          if(row)mem.set(row,n*k);else mem.fill(0,n*k,n*(k+1));
        }
        run(base*4,width*4,y.length);
        y.set(mem.subarray(1024,1024+y.length));
      };
    }
  } catch { /* No WebAssembly SIMD on this browser. */ }
}
function unpack(model) {
  if(model.members){model.members.forEach(unpack);return model;}
  for (const layer of [...model.layers, model.gate, model.head]) {
    layer.w = floats(layer.w);
    layer.b = floats(layer.b);
  }
  accelerate(model);return model;
}
function toFrames(data) {
  let x = floats(data);
  return Array.from({length:32}, (_,i)=>[x.slice(126*i,126*i+63), x.slice(126*i+63,126*i+126)]);
}
function prepare(raw) {
  const active = raw.map(frame=>frame.filter(h=>h.some(Boolean)).sort((a,b)=>a[0]-b[0]))
                    .filter(f=>f.length);
  if(active.length < 3) throw Error('Too few hand detections. Keep your hands in view for the entire sign.');
  return Array.from({length:32}, (_,i)=>active[Math.round(i*(active.length-1)/31)]);
}
function inputs(frames) {
  const means=[[0,0],[0,0]], counts=[0,0];
  for(const row of frames)row.forEach((h,k)=>{
    if(h.some(Boolean)){means[k][0]+=4*(h[0]-.5);means[k][1]+=4*(h[1]-.5);counts[k]++}
  });
  return frames.map((hands,t)=>{
    let a = new Float32Array(312);
    hands.forEach((h,k)=>{
      if(!h.some(Boolean)) return;
      let j = k*156;
      const dist = (p,q)=>Math.hypot(h[p*3]-h[q*3],h[p*3+1]-h[q*3+1],h[p*3+2]-h[q*3+2]);
      const size=(dist(5,0)+dist(9,0)+dist(13,0)+dist(17,0))/4, scale=Math.max(.025,size);
      for(let i=0;i<63;i++) a[j+i]=Math.max(-4,Math.min(4,(h[i]-h[i%3])/scale));
      const norm = (p,q)=>Math.hypot(...[0,1,2].map(t=>a[j+p*3+t]-a[j+q*3+t]));
      [4,8,12,16,20].forEach((p,i)=>{a[j+63+i]=norm(p,0);a[j+68+i]=norm(p,p===20?4:p+4)});
      a[j+73]=4*(h[0]-.5);a[j+74]=4*(h[1]-.5);a[j+75]=1;
      for(let bone=1;bone<=20;bone++){
        const parent=(bone%4===1)?0:bone-1;
        const len=Math.max(.045,norm(bone,parent));
        for(let c=0;c<3;c++)a[j+76+(bone-1)*3+c]=(a[j+bone*3+c]-a[j+parent*3+c])/len;
      }
      const prev=frames[Math.max(0,t-1)][k],next=frames[Math.min(31,t+1)][k];
      if(prev?.some(Boolean)&&next?.some(Boolean)){
        for(let i=0;i<6;i++)for(let c=0;c<2;c++)
          a[j+136+i*2+c]=Math.max(-2,Math.min(2,(next[i*12+c]-prev[i*12+c])*9));
      }
      const other=hands[1-k];
      for(let c=0;c<2;c++){
        a[j+148+c]=Math.max(-3,Math.min(3,2*(a[j+73+c]-means[k][c]/counts[k])));
        a[j+150+c]=other?.some(Boolean)?4*(h[c]-other[c]):0;
        a[j+154+c]=6*(h[27+c]-h[c]);
      }
      a[j+152]=(size-.15)*4;a[j+153]=2*t/31-1;
    });
    return a;
  });
}
function convolve(x,{w,b,d,dot},relu=false,residual=false) {
  const n=x[0].length, m=b.length, taps=w.length/(m*n);
  return x.map((row,t)=>{
    const y=new Float32Array(m);
    if(dot){
      dot(x,t,taps,d,y);
      for(let i=0;i<m;i++){
        const z=y[i]+b[i];y[i]=(relu?Math.max(z,0):z)+(residual?row[i]:0);
      }
      return y;
    }
    for(let o=0;o<m;o++){
      let sum=b[o];
      for(let k=0;k<taps;k++){
        const v=x[t+(k-(taps>>1))*d];
        if(!v)continue;
        const start=(o*taps+k)*n;
        for(let i=0;i<n;i++) sum+=v[i]*w[start+i];
      }
      y[o]=(relu?Math.max(sum,0):sum)+(residual?row[o]:0);
    }
    return y;
  });
}
function softmax(z) {
  const peak=Math.max(...z), e=Array.from(z,v=>Math.exp(v-peak)), s=e.reduce((a,b)=>a+b,0);
  return e.map(v=>v/s);
}
function forward(frames, model) {
  let x=frames;
  model.layers.forEach((l,i)=>{x=convolve(x,l,true,i>0)});
  const attn=softmax(convolve(x,model.gate).map(v=>v[0])), n=x[0].length;
  const pool=new Float32Array(n*2);
  x.forEach((v,t)=>v.forEach((z,i)=>{pool[i]+=z*attn[t];pool[n+i]=Math.max(pool[n+i],z)}));
  return convolve([pool],model.head)[0];
}
function reflect(frames) {
  return frames.map(row=>row.filter(h=>h.some(Boolean)).reverse().map(h=>
    h.map((v,i)=>i%3===0?1-v:v)
  ));
}
function infer(frames,model) {
  const x=inputs(frames), r=inputs(reflect(frames));
  const scores=new Float32Array(model.members[0].head.b.length);
  for(const member of model.members){
    const a=forward(x,member), b=forward(r,member);
    for(let i=0;i<a.length;i++)scores[i]+=a[i]+b[i];
  }
  return softmax(scores.map(v=>v/(2*model.members.length*model.temperature)));
}
