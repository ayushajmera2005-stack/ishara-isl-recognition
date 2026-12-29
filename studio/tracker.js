// One in-flight frame, no queue. Keep heavyweight WASM code off the UI thread.
async function openDetector(runtime) {
  const urls=[];
  async function bytes(key){
    const raw=atob(runtime[key]), data=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++)data[i]=raw.charCodeAt(i);
    return new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  }
  async function asset(key,type='text/javascript'){
    const u=URL.createObjectURL(new Blob([await bytes(key)],{type}));urls.push(u);return u;
  }
  try {
    const [module,wasmLoaderPath,wasmBinaryPath,modelAssetBuffer]=await Promise.all([
      asset('mjs'),asset('js'),asset('wasm','application/wasm'),bytes('task')]);
    const {HandLandmarker}=await import(module);
    return await HandLandmarker.createFromOptions({wasmLoaderPath,wasmBinaryPath},{
      baseOptions:{modelAssetBuffer},runningMode:'VIDEO',numHands:2,
      minHandDetectionConfidence:.34,minHandPresenceConfidence:.34,minTrackingConfidence:.42
    });
  } finally {urls.forEach(u=>URL.revokeObjectURL(u))}
}
function detectHands(engine,frame,ms) {
  return engine.detectForVideo(frame,ms).landmarks.map(h=>Float32Array.from(h.flatMap(p=>[p.x,p.y,p.z])));
}
function trackerThread(){
  let engine;
  self.onmessage=async({data})=>{
    try{
      if(data.init){engine=await openDetector(data.init);postMessage({ready:true});return}
      const hands=detectHands(engine,data.bitmap,data.ms);
      self.postMessage({hands});
    }catch(e){self.postMessage({error:String(e.message||e)})}
    finally{data.bitmap?.close()}
  };
}
function threadedDetector(){
  if(!window.Worker||!window.OffscreenCanvas||!window.createImageBitmap)throw Error('Worker unavailable');
  const source=[openDetector.toString(),detectHands.toString(),'('+trackerThread.toString()+')()'].join('\n');
  const loc=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
  const worker=new Worker(loc);URL.revokeObjectURL(loc);
  let request,inactive=false;
  function close(){
    inactive=true;worker.terminate();
    if(request){clearTimeout(request.timer);request.reject(Error('Tracker closed'));request=null}
  }
  function send(msg,transfer,timeout){
    if(inactive)return Promise.reject(Error('Worker stopped'));
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{close()},timeout);
      request={resolve,reject,timer};
      worker.postMessage(msg,transfer);
    });
  }
  worker.onerror=e=>{e.preventDefault();close()};
  worker.onmessage=({data})=>{
    if(!request)return;
    const {resolve,reject,timer}=request;
    clearTimeout(timer);request=null;
    if(data.error){reject(Error(data.error));close()}else resolve(data.hands);
  };
  return send({init:bundle.runtime},[],16000).then(()=>({
    close,async detect(input,ms){
      const bitmap=window.VideoFrame && input.videoWidth ? new VideoFrame(input,{timestamp:Math.floor(ms*1000)}) : await createImageBitmap(input);
      return send({bitmap,ms},[bitmap],2600);
    }
  }));
}
let pending=null,clock=0,threaded=true;
const capture=document.createElement('canvas');
const pixels=capture.getContext('2d',{alpha:false,desynchronized:true});
async function startDetector(){
  if(threaded){
    try{return await threadedDetector()}
    catch(e){threaded=false;console.info('Using compatibility tracking.',e.message)}
  }
  const engine=await openDetector(bundle.runtime);
  return {detect:(input,ts)=>detectHands(engine,input,ts),close:()=>engine.close()};
}
function tracker(){return pending??=startDetector().catch(e=>{pending=null;throw e})}
function releaseDetector(){
  const running=pending;pending=null;
  if(running)running.then(engine=>engine.close()).catch(()=>{});
}
async function detectFrame(engine,src,lowLight=false){
  const scale=Math.min(1,640/Math.max(src.videoWidth,src.videoHeight));
  const width=Math.round(src.videoWidth*scale),height=Math.round(src.videoHeight*scale);
  if(!width||!height)return [];
  if(capture.width!==width||capture.height!==height){capture.width=width;capture.height=height}
  clock=Math.max(clock+1,Math.round(performance.now()));
  if(!lowLight&&Math.max(src.videoWidth,src.videoHeight)<=960)return engine.detect(src,clock);
  pixels.filter=lowLight?'brightness(1.38) contrast(1.08)':'none';
  pixels.drawImage(src,0,0,width,height);
  return engine.detect(capture,clock);
}
