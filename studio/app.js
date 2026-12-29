const $=id=>document.getElementById(id);
const paths={
  check:'M5 12l5 5L20 6',stop:'M5 5h14v14H5z',
  help:'M21 12a9 9 0 1 0-18 0 9 9 0 0 0 18 0M9.5 9a2.5 2.5 0 1 1 4 2c-1.2.9-1.5 1.1-1.5 2.4m0 3.2v.1',
  settings:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0m6 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  scan:'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5M6 12h12',
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  chart:'M4 19V9m7 10V4m7 15v-6',upload:'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',
  cam:'M3 6h12v12H3zM15 10l6-4v12l-6-4z', layers:'m12 3 10 5-10 5L2 8zm-10 9 10 5 10-5M2 16l10 5 10-5',
  down:'m6 9 6 6 6-6',expand:'M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4',
  prev:'M5 5v14m14-14L9 12l10 7z',next:'M19 5v14M5 5l10 7-10 7z',
  play:'M6 4v16l13-8z',pause:'M8 5v14m8-14v14',x:'M5 5l14 14M5 19 19 5',
  spark:'m10 4 2.3 6.7L19 13l-6.7 2.3L10 22l-2.3-6.7L1 13l6.7-2.3zM19 2v6m-3-3h6',
  sound:'M3 9h4l5-4v14l-5-4H3zm13-1q4 4 0 8m3-11q7 7 0 14',plus:'M5 12h14M12 5v14',
  text:'M4 5h16M4 10h11M4 15h16M4 20h9',undo:'M8 5 3 10l5 5M4 10h10a6 6 0 0 1 0 12',
  copy:'M8 8h13v13H8zM4 16H3V3h13v1',download:'M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5',
  trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15m-9-5v5m4-5v5',
  info:'M12 21a9 9 0 1 0 0-18 9 9 0 1 0 0 18M12 11v5m0-9v.3'
};
const icon=name=>'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(name==='pause'?3.6:1.8)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[name]+'"/></svg>';
document.querySelectorAll('[data-i]').forEach(i=>i.outerHTML=icon(i.dataset.i));
const model=unpack(bundle.weights), m=bundle.metrics, names=m.labels;
const hi={
  'Good morning':'सुप्रभात','Good night':'शुभ रात्रि',Wait:'इंतज़ार करो',What:'क्या',Where:'कहाँ',
  Family:'परिवार',Teacher:'शिक्षक',Deaf:'बधिर',Hot:'गर्म','Wash hands':'हाथ धोना',Camera:'कैमरा',
  Chair:'कुर्सी',Aeroplane:'हवाई जहाज़',Medicine:'दवा',Dog:'कुत्ता',Cat:'बिल्ली',Elephant:'हाथी',Flower:'फूल',
  Baby:'शिशु',Book:'किताब',Bus:'बस',Call:'फ़ोन करना',Car:'कार',Cold:'ठंड',Computer:'कंप्यूटर',Dance:'नृत्य',Doctor:'डॉक्टर',Drink:'पीना',Eat:'खाना',Father:'पिता',Football:'फ़ुटबॉल',Friend:'दोस्त',Good:'अच्छा',Happy:'खुश',Hello:'नमस्ते',Help:'मदद',House:'घर',India:'भारत',Mother:'माँ',No:'नहीं',Please:'कृपया',Rain:'बारिश',Sad:'दुखी',School:'विद्यालय',Tea:'चाय','Thank you':'धन्यवाद',Time:'समय',Walk:'चलना',Water:'पानी',Yes:'हाँ'};
const pct=x=>x>.9995?'&gt;99.9%':x<.0005?'&lt;0.1%':(100*x).toFixed(1)+'%', video=$('video'), canvas=$('motion');
let index=names.indexOf('Book'), mode='sample', frames=[], bounds, playing=true, phase=.45, speed=1;
let stream=null, blobURL, generation=0,  words=[], current='', toastTimer;
function toast(t){
  $('toast').textContent=t;$('toast').hidden=false;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3800);
}
function result(scores,stage='clip',accepted){
  const top=scores?names.map((n,i)=>[n,scores[i]]).sort((a,b)=>b[1]-a[1]).slice(0,3):[];
  const tentative=stage==='preview', captured=stage==='end', first=top[0];
  const check=captured||mode==='file';
  const gate=mode==='file'&&$('strict').checked?LIVE.strict:m.threshold;
  const good=first&&(captured?accepted:first[1]>=gate);
  current=good&&!tentative?first[0]:'';
  const display=current||((tentative||check)&&first?first[0]:'');
  const tag=!scores?'Ready':tentative?'Live estimate':current?(captured?'Confirmed':'Matched'):check?'Check sign':'Uncertain';
  if($('status').textContent!==tag)$('status').textContent=tag;
  $('status').className='pill '+(tentative||!scores?'pending':current?'':'alert');
  const text=display||(scores?'Try again':mode==='cam'?'Ready':'Analyzing');
  if($('guess').textContent!==text)$('guess').textContent=text;
  if($('hindi').textContent!==(hi[display]||''))$('hindi').textContent=hi[display]||'';
  $('add').disabled=$('speak').disabled=!current;
  $('add').innerHTML=icon('plus')+'Add to transcript';
  $('add').classList.remove('added');
  $('scores').innerHTML=top.map(([name,s])=>'<div class="score"><span>'+name+'</span><div class="bar"><div style="width:'+100*s+'%"></div></div><b>'+pct(s)+'</b></div>').join('')||'<div class="empty">Your top three matches will appear as you sign.</div>';
  if(check&&!tentative&&!current&&display){
    const rows=$('scores').querySelectorAll('.score');
    rows.forEach((row,i)=>{
      row.classList.add('selectable');row.tabIndex=0;
      row.setAttribute('role','button');
      row.setAttribute('aria-label','Choose '+top[i][0]);
      row.onclick=()=>{
        const choice=top[i][0];
        $('guess').textContent=choice;$('hindi').textContent=hi[choice];
        $('guess').classList.toggle('long',choice.length>9);
        $('caption').textContent=choice+' · '+hi[choice];$('status').textContent='Selected';
        $('add').disabled=false;$('add').classList.remove('added');$('add').dataset.suggestion=choice;
        $('add').innerHTML=icon('plus')+'Use '+choice;
      };
      row.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();row.click()}};
    });
    $('add').disabled=false;
    $('add').innerHTML=icon('plus')+'Use suggestion';
    $('add').dataset.suggestion=display;
  }else $('add').dataset.suggestion='';
  $('caption').hidden=(!scores||mode==='sample');
  $('caption').classList.toggle('tentative',tentative);
  $('guess').classList.toggle('long',display.length>9);
  $('caption').textContent=display?(tentative?'≈ ':check&&!current?'? ':'')+display+'  ·  '+hi[display]:'Try again';
}
function appendWord(word){
  words.push(word);transcript();
  $('words').scrollTop=$('words').scrollHeight;
}
function runLiveEvent(e){
  const label=$('hint');
  if(e.type==='start'){
    label.textContent='Tracking movement';result(null);$('status').textContent='Tracking';
    $('guess').textContent='Tracking…';$('latency').textContent='';
  }else if(e.type==='preview'){
    result(e.scores,'preview');label.textContent='Recognizing…';
  }else if(e.type==='short'){
    label.textContent='Brief detection · Hold a little longer';result(null);
    $('status').textContent='Too brief';$('guess').textContent='Try again';
    $('scores').innerHTML='<div class="empty">Only '+e.frames+' frame'+(e.frames===1?'':'s')+' detected. Keep your hand visible through the sign.</div>';
  }else{
    const accepted=e.accepted&&(!$('strict').checked||Math.max(...e.scores)>=LIVE.strict);
    result(e.scores,'end',accepted);
    label.textContent=accepted?'Ready for the next sign':'Low confidence · Check suggestion';
    if(current&&$('auto').checked){
      appendWord(current);
      $('add').disabled=true;$('add').classList.add('added');
      $('add').innerHTML=icon('check')+'Added to transcript';
    }
    if(current&&$('voice').checked)say(current);
  }
}
function transcript(){
  $('num').textContent=words.length+(words.length===1?' word':' words');
  $('words').innerHTML=words.length?words.map(w=>'<span>'+w+'</span>').join(''):'Your recognized signs will appear here.';
  for(const id of ['copy','save','clear','undo']) $(id).disabled=!words.length;
}
function download(data,name){
  const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(new Blob([data],{type:'text/plain;charset=utf-8'}));
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
$('add').onclick=()=>{
  const word=current||$('add').dataset.suggestion;
  if(word){appendWord(word);toast(word+' added');
    if(!current){$('add').disabled=true;$('add').classList.add('added');$('add').innerHTML=icon('check')+'Added to transcript'}
  }
};
function allowReadd(){
  if($('add').classList.contains('added')){
    $('add').classList.remove('added');$('add').disabled=!current&&!$('add').dataset.suggestion;
    $('add').innerHTML=icon('plus')+'Add to transcript';
  }
}
$('clear').onclick=()=>{words=[];transcript();allowReadd()};
$('undo').onclick=()=>{words.pop();transcript();allowReadd()};
$('save').onclick=()=>download(words.join(' '),'Ishara-transcript.txt');
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(words.join(' '));toast('Transcript copied')}catch{toast('Clipboard unavailable. Use Download text instead.')}};
$('speak').onclick=()=>say(current);
$('voice').onchange=()=>{if(!$('voice').checked)window.speechSynthesis?.cancel()};
function say(word){
  if(!window.speechSynthesis)return toast('Speech is unavailable in this browser.');
  const lang=$('language').value;
  const u=new SpeechSynthesisUtterance(lang==='hi-IN'?hi[word]:word);
  u.lang=lang;
  const voices=speechSynthesis.getVoices();
  const match=voices.find(v=>v.lang===lang)||voices.find(v=>v.lang.split('-')[0]===lang.split('-')[0]);
  if(match)u.voice=match;
  else if(voices.length&&lang==='hi-IN')return toast('Install a Hindi voice or choose English in camera settings.');
  u.onerror=e=>{if(!['canceled','interrupted'].includes(e.error))toast('No compatible speech voice found.')};speechSynthesis.cancel();speechSynthesis.speak(u);
};
$('about').onclick=()=>$('details').showModal();$('close').onclick=()=>$('details').close();
$('help').onclick=$('about').onclick;
$('settings').onclick=()=>$('preferences').showModal();
$('dismiss').onclick=()=>$('preferences').close();
$('mirror').onchange=()=>$('screen').classList.toggle('mirrored',mode==='cam'&&$('mirror').checked);
function trackingLabel(count){
  const msg=count?count+(count===1?' hand':' hands'):'No hands';
  $('trackstat').classList.toggle('none',!count);
  if($('trackstat').textContent!==msg)$('trackstat').textContent=msg;
}
const fingers=[[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[17,0]];
function hand(ctx,h,project,second,sz=1){
  const pts=Array.from({length:21},(_,i)=>project(h[3*i],h[3*i+1]));
  const color=second?'#abafff':'#55f1d4';
  const path=arr=>{ctx.beginPath();arr.forEach((p,i)=>i?ctx.lineTo(...pts[p]):ctx.moveTo(...pts[p]))};
  ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
  if(mode==='sample'||ctx.canvas!==canvas){
    path([0,1,2,5,9,13,17,0]);ctx.fillStyle=color+'26';ctx.fill();
    ctx.strokeStyle=color+'16';ctx.lineWidth=sz*24;
    fingers.forEach(a=>{path(a);ctx.stroke()});
  }
  ctx.shadowColor=color;ctx.shadowBlur=sz*(mode==='sample'?6:2);
  ctx.strokeStyle=color;ctx.lineWidth=2.5*sz;
  fingers.forEach(a=>{path(a);ctx.stroke()});
  pts.forEach(([x,y],i)=>{
    const tip=i>0&&i%4===0;
    ctx.beginPath();ctx.arc(x,y,(tip?6:4.5)*sz,0,2*Math.PI);
    ctx.fillStyle=tip?'#fff':'#111d34';ctx.fill();ctx.lineWidth=sz*2;ctx.stroke();
  });
  if(mode==='sample'&&ctx.canvas===canvas){
    ctx.shadowBlur=0;ctx.strokeStyle=color+'60';ctx.lineWidth=1;
    for(let i=4;i<=20;i+=4){ctx.beginPath();ctx.arc(...pts[i],10*sz,0,Math.PI*2);ctx.stroke()}
  }
  ctx.restore();
}
function limits(seq){
  const xy=seq.flat().filter(h=>h.some(Boolean)).flatMap(h=>Array.from({length:21},(_,i)=>[h[i*3]*16/9,h[i*3+1]]));
  return [0,1].map(k=>{let z=xy.map(p=>p[k]),a=Math.min(...z),b=Math.max(...z);return [(a+b)/2,Math.max(.08,b-a)]});
}
function draw(target,frame,box,mini=false){
  const ctx=target.getContext('2d'), w=target.clientWidth,h=target.clientHeight;
  if(!w||!h)return;
  const ratio=Math.min(2,devicePixelRatio);
  if(target.width!==Math.round(w*ratio)||target.height!==Math.round(h*ratio)){target.width=Math.round(w*ratio);target.height=Math.round(h*ratio)}
  ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
  const [X,Y]=box, s=Math.min(w*(mini?.74:.82)/X[1],(mini?h*.73:h-138)/Y[1]);
  const project=(x,y)=>[w/2+(x*16/9-X[0])*s,h/2+(y-Y[0])*s];
  frame.forEach((v,i)=>{if(v.some(Boolean))hand(ctx,v,project,i,mini?.48:Math.min(1.15,w/460))});
}
function play(on){playing=on;$('toggle').innerHTML=icon(on?'pause':'play')}
function stopInput(){
  generation++;
  $('quick').hidden=true;$('latency').textContent='';
  $('screen').classList.remove('bright');
  if(mode!=='sample')releaseDetector();
  capture.width=1;capture.height=1;
  $('caption').hidden=true;$('screen').classList.remove('mirrored');
  $('rate').textContent='';$('viewer').classList.remove('cameraOn');
  $('camera').classList.remove('stop');$('guides').hidden=false;
  $('tip').textContent='Start the camera for automatic recognition. Pause briefly between signs.';
  $('trackstat').textContent='';$('trackstat').classList.remove('none');
  if(mode==='cam')window.speechSynthesis?.cancel();
  if(stream)stream.getTracks().forEach(t=>t.stop());
  stream=null;video.pause();video.srcObject=null;video.removeAttribute('src');video.load();
  if(blobURL)URL.revokeObjectURL(blobURL);blobURL=null;
  video.onerror=null;video.onloadeddata=null;video.onseeked=null;video.hidden=true;$('message').hidden=true;
}
function sample(i){
  stopInput();mode='sample';$('camera').innerHTML=icon('cam')+'Start camera';index=(i+names.length)%names.length;
  $('samples').value=index;$('source').textContent='Sample · '+names[index];
  $('player').hidden=false;$('live').hidden=true;
  frames=toFrames(bundle.samples[index].data);bounds=limits(frames);
  phase=.46;play(!matchMedia('(prefers-reduced-motion: reduce)').matches);
  result(infer(frames,model));paint();
}
function paint(){
  let t=phase*31,i=Math.floor(t),j=Math.min(31,i+1);
  const frame=frames[i].map((v,k)=>v.some(Boolean)&&frames[j][k].some(Boolean)?v.map((a,p)=>a+(frames[j][k][p]-a)*(t-i)):v);
  draw(canvas,frame,bounds);trackingLabel(frame.filter(h=>h.some(Boolean)).length);
  $('position').value=phase*1000;
  $('position').style.background='linear-gradient(to right,#64e5d0 '+phase*100+'%,#ffffff3d '+phase*100+'%)';
  $('counter').textContent=String(i+1).padStart(2,'0')+' / 32';
}
let last=0;
function tick(t){
  if(mode==='sample'&&playing&&!$('studio').hidden){
    phase=(phase+Math.min(80,t-last)*speed/2600)%1;paint();
  }
  last=t;requestAnimationFrame(tick);
}
$('toggle').onclick=()=>play(!playing);
$('position').oninput=e=>{play(false);phase=e.target.value/1000;paint()};
$('speed').onclick=()=>{speed=speed===1?.5:speed===.5?1.5:1;$('speed').textContent=speed+'×'};
$('prev').onclick=()=>sample(index-1);$('next').onclick=()=>sample(index+1);
$('expand').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('viewer').requestFullscreen()}catch{toast('Full screen unavailable.')}};
names.forEach((n,i)=>$('samples').add(new Option(n,i)));
$('samples').onchange=e=>sample(+e.target.value);
// The runtime and task are embedded as compressed bytes. No network requests.
function message(t){$('message').textContent=t;$('message').hidden=!t}
function input(kind){
  stopInput();mode=kind;result(null);$('camera').innerHTML=kind==='cam'?icon('stop')+'Stop camera':icon('cam')+'Start camera';
  $('camera').classList.toggle('stop',kind==='cam');
  $('viewer').classList.toggle('cameraOn',kind==='cam');
  $('guides').hidden=true;$('mirror').onchange();
  $('screen').classList.toggle('bright',kind==='cam'&&$('bright').checked);
  $('tip').textContent=kind==='cam'?'Keep hands fully in frame. Pause briefly between words. In dim light, switch on Light boost.':'Video mode analyzes one sign per clip. Choose Start camera for hands-free recognition.';
  $('samples').selectedIndex=-1;$('source').textContent=kind==='cam'?'Live camera':'Video';
  $('player').hidden=true;$('live').hidden=false;
  $('status').textContent='Starting';$('guess').textContent=kind==='cam'?'Starting…':'Analyzing';
  $('hint').textContent='Loading hand tracker…';message(kind==='cam'?'Allow camera access to start':'Starting hand tracker…');
  canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);
  return generation;
}
function drawTracking(hands){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  trackingLabel(hands.length);
  const ratio=Math.min(2,devicePixelRatio);
  if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  }
  const ctx=canvas.getContext('2d');ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
  if(mode==='cam'&&!$('points').checked)return hands;
  const s=Math.min(w/video.videoWidth,h/video.videoHeight);
  hands.forEach((v,i)=>hand(ctx,v,(x,y)=>[w/2+(x-.5)*video.videoWidth*s,h/2+(y-.5)*video.videoHeight*s],i,.7));
  return hands;
}
function finish(seq){
  try{result(infer(prepare(seq),model));$('hint').textContent='Sign analyzed · '+seq.filter(f=>f.length).length+' active frames'}
  catch(e){result(null);$('hint').textContent='No usable sign';message(e.message)}
}
function fail(e,g){
  if(g!==generation)return;
  console.warn(e);sample(index);
  toast(e.name==='NotAllowedError'?'Camera access denied. Allow camera access or open a video.':e.name==='NotFoundError'?'No camera found. Try a video.':e.message||'Cannot start the tracker. Try desktop Chrome or Edge.');
}

$('exit').onclick=()=>sample(index);
async function cameraLoop(g,engine,retry=0) {
  let began=performance.now(),lastFrame=-1,lastMotion=began,lastInput=began;
  let count=0,lastResult=0,previewAt=0;
  const session=new LiveSession(seq=>infer(prepare(seq),model),e=>{
    if(e.type==='start')previewAt=lastInput;
    if(e.type==='preview'&&previewAt){
      $('latency').textContent=Math.round(performance.now()-previewAt)+' ms to preview';
      previewAt=0;
    }
    if(e.type==='end'||e.type==='short')lastResult=performance.now();
    runLiveEvent(e);
  });
  const track=stream.getVideoTracks()[0];
  async function loop(){
    if(g!==generation)return;
    try{
      const now=performance.now();
      if(video.readyState<2||lastFrame===video.currentTime){
        if(now-lastInput>2100){
          $('hint').textContent='Camera paused · Reconnecting…';
          if(track.readyState==='ended')throw Error('Camera disconnected. Select Start camera to retry.');
          await video.play();
          if(now-lastInput>5000){
            if(retry++)throw Error('Camera stopped sending frames. Close other camera apps and try again.');
            lastInput=now;session.clear();
            track.stop();
            const fresh=await openCamera();
            if(g!==generation){fresh.getTracks().forEach(t=>t.stop());return}
            video.srcObject=stream=fresh;await video.play();
            return cameraLoop(g,engine,retry);
          }
        }
        setTimeout(loop,12);return;
      }
      lastInput=now;lastFrame=video.currentTime;
      let hands;
      try{
        hands=await detectFrame(engine,video,$('bright').checked);
      }catch(err){
        if(g!==generation)return;
        if(!threaded)throw err;
        $('hint').textContent='Restoring tracking…';
        releaseDetector();threaded=false;
        engine=await tracker();session.clear();lastInput=performance.now();
        return loop();
      }
      if(g!==generation)return;
      count++;drawTracking(hands);
      if(hands.length)lastMotion=now;
      session.push(hands,now);
      if(!hands.length&&!session.buffer.length&&now-Math.max(lastMotion,lastResult)>1600){
        $('hint').textContent='No hands · Move closer or improve lighting';
        $('trackstat').textContent='Looking for hands';
        $('caption').hidden=true;
      }else if(hands.length&&session.hold&&now-lastResult>800){
        $('hint').textContent='Pose held · Lower hands for another sign';
      }
      const end=performance.now();
      if(end-began>850){
        $('rate').textContent=Math.round(count*1000/(end-began))+' fps';
        count=0;began=end;
      }
      // Pull the newest frame. No backlog accumulates when detection is slow.
      setTimeout(loop,Math.max(0,30-(end-now)));
    }catch(e){fail(e,g)}
  }
  loop();
}
async function openCamera(){
  const video={width:{ideal:640},height:{ideal:360},frameRate:{ideal:30},facingMode:'user'};
  return navigator.mediaDevices.getUserMedia({video,audio:false});
}
$('camera').onclick=async()=>{
  if(mode==='cam')return sample(index);
  const g=input('cam');
  try{
    if(!navigator.mediaDevices)throw Error('Camera access requires a secure browser context. Try localhost.');
    const ready=tracker();
    ready.catch(()=>{});
    const media=await openCamera();
    if(g!==generation||document.hidden){
      media.getTracks().forEach(t=>t.stop());
      if(g===generation)sample(index);return;
    }
    video.srcObject=stream=media;video.hidden=false;
    message('Warming up · Wait for Ready');
    media.getVideoTracks()[0].onended=()=>{if(g===generation)fail(Error('Camera disconnected.'),g)};
    await video.play();if(g!==generation)return;
    const engine=await ready;if(g!==generation)return;
    message('');result(null);$('hint').textContent='Ready · Raise your hands';
    $('quick').hidden=false;
    cameraLoop(g,engine);
  }catch(e){fail(e,g)}
};
$('upload').onclick=()=>$('file').click();
$('file').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;e.target.value='';
  const g=input('file');
  try{
    const loaded=new Promise((resolve,reject)=>{
      video.onloadeddata=()=>resolve();
      video.onerror=()=>reject(Error('Cannot decode this file. Try an MP4 or WebM video.'));
    });
    video.src=blobURL=URL.createObjectURL(file);video.hidden=false;await loaded;
    if(g!==generation)return;
    if(!isFinite(video.duration)||video.duration>20)throw Error('Choose a single sign clip of up to 20 seconds.');
    const engine=await tracker();if(g!==generation)return;
    let active=0;const seq=[],count=Math.min(180,Math.ceil(video.duration*24));
    message('');
    for(let i=0;i<count;i++){
      $('hint').textContent='Analyzing video · '+Math.round(100*i/count)+'%';
      await new Promise((resolve,reject)=>{
        video.onseeked=()=>resolve();video.onerror=()=>reject(Error('Video seek failed.'));
        video.currentTime=video.duration*(i+.5)/count;
      });
      if(g!==generation)return;
      const hands=await detectFrame(engine,video);
      if(g!==generation)return;
      drawTracking(hands);seq.push(hands);
      if(hands.length&&++active>=3&&active%4===3)result(infer(prepare(seq),model),'preview');
    }
    finish(seq);$('trackstat').textContent=active+' frames';
    video.onseeked=null;video.onerror=null;
    video.currentTime=video.duration*.5;
    canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);
  }catch(err){fail(err,g)}
};
window.addEventListener('pagehide',()=>{stopInput();releaseDetector()});
$('strict').onchange=()=>{
  $('precisionFlag').hidden=!$('strict').checked;
  $('auto').closest('label').title=$('strict').checked?'Only high-confidence results are added':'Automatically add accepted signs';
};
$('bright').onchange=()=>$('screen').classList.toggle('bright',mode==='cam'&&$('bright').checked);
$('light').onclick=()=>{
  $('bright').checked=!$('bright').checked;$('bright').onchange();
  $('light').setAttribute('aria-pressed',String($('bright').checked));
};
$('bright').addEventListener('change',()=>$('light').setAttribute('aria-pressed',String($('bright').checked)));
// Warm up the hand model independently of camera permission, after first paint.
setTimeout(()=>{if(mode==='sample'&&!document.hidden)tracker().catch(()=>{})},350);

document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&mode==='cam'&&stream){sample(index);toast('Camera stopped while the tab was hidden.')}
});
const categories={
  'All signs':names,
  'New signs':['Good morning','Good night','Wait','What','Where','Family','Teacher','Deaf','Hot','Wash hands','Camera','Chair','Aeroplane','Medicine','Dog','Cat','Elephant','Flower'],
  'Conversation':['Hello','Good morning','Good night','Please','Thank you','What','Where','Yes','No','Help','Wait','Good'],
  'People & feelings':['Baby','Doctor','Father','Friend','Mother','Family','Teacher','Deaf','Happy','Sad'],
  'Activities':['Call','Dance','Drink','Eat','Walk','Wash hands','Football'],
  'Daily life':['Book','Camera','Chair','Computer','House','Medicine','School','Tea','Time','Water'],
  'Nature & travel':['Aeroplane','Bus','Car','Cat','Cold','Dog','Elephant','Flower','Hot','India','Rain']
};
let category='All signs';
for(const [title,list] of Object.entries(categories)){
  const b=document.createElement('button');b.textContent=title+'  '+list.length;b.setAttribute('aria-pressed',String(category===title));
  b.onclick=()=>{
    category=title;
    for(const c of $('filters').children)c.setAttribute('aria-pressed',String(c===b));
    catalog();
  };
  $('filters').append(b);
}
function catalog(){
  const q=$('search').value.trim().toLowerCase();
  $('catalog').replaceChildren();
  names.forEach((n,i)=>{
    if(!categories[category].includes(n)||!(n+' '+hi[n]).toLowerCase().includes(q))return;
    const btn=document.createElement('button');btn.className='card tile';
    btn.innerHTML='<canvas></canvas><div>'+n+' <span> · '+hi[n]+'</span></div>';
    $('catalog').append(btn);
    const f=toFrames(bundle.samples[i].data)[16];
    draw(btn.firstChild,f,limits([f]),true);
    btn.onclick=()=>{page('studio');sample(i)};
  });
  if(!$('catalog').children.length)$('catalog').textContent='No matches. Try another filter or search.';
}
$('search').oninput=catalog;
function page(id){
  if(mode!=='sample')sample(index);
  document.querySelectorAll('nav button').forEach(b=>{
    b.classList.toggle('active',b.dataset.page===id);$(b.dataset.page).hidden=b.dataset.page!==id;
  });
  if(id==='vocabulary')catalog();
  if(id==='studio')paint();
  window.scrollTo(0,0);
}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>page(b.dataset.page));
addEventListener('resize',()=>{if(!$('vocabulary').hidden)catalog();if(mode==='sample')paint()});
function evaluation(){
  const h=bundle.training;
  if(m.replay){
    const {clips,exact,noOutput,wrong,multiple}=m.replay;
    $('replay').hidden=false;
    $('summary').textContent='The live controller produced one correct entry for '+exact.toLocaleString()+' of '+clips.toLocaleString()+' signs ('+(exact*100/clips).toFixed(2)+'%). It skipped '+noOutput+', returned a wrong word for '+wrong+' and produced multiple entries for '+multiple+'. This test replayed landmarks with 0.6-second pauses. Live camera results may vary.';
    const r=m.replay.strict;
    if(r)$('strictReport').textContent='High precision mode returned a result for '+(clips-r.noOutput).toLocaleString()+' of '+clips.toLocaleString()+' signs. '+r.exact.toLocaleString()+' of those had exactly one correct entry ('+(r.exact*100/(clips-r.noOutput)).toFixed(2)+'%). It left '+r.noOutput+' signs out of the transcript.';
  }
  $('metrics').innerHTML=[['Top-1 accuracy',(100*m.accuracy).toFixed(2)+'%'],['Top-3 accuracy',pct(m.top3)],['Macro F1',m.macro_f1.toFixed(3)],['Test clips',m.test]].map(([k,v])=>'<div class="card"><span>'+k+'</span><strong>'+v+'</strong></div>').join('');
  $('epochs').textContent='Compact model validation accuracy over '+h.history.length+' epochs. Lowest validation loss at epoch '+h.best_epoch+'.';
  const pts=h.history.map((v,i)=>(48+i*408/Math.max(1,h.history.length-1))+','+(128-110*v.val_accuracy));
  $('curve').innerHTML=[0,50,100].map(x=>'<path d="M45 '+(128-x*1.1)+'h414" stroke="#e0deef"/><text x="3" y="'+(132-x*1.1)+'" font-size="12" fill="#687187">'+x+'%</text>').join('')+'<polyline fill="none" stroke="#5948df" stroke-width="3" points="'+pts.join(' ')+'"/><text x="44" y="150" font-size="12">1</text><text x="440" y="150" font-size="12">'+h.history.length+'</text>';
  $('protocol').textContent='ISL-Connect subset · '+m.train+' training clips from 10 signers, '+m.validation+' validation clips from 2 others. The model got '+m.correct+' of '+m.test+' test clips right. These scores use provided landmarks. Webcam performance may differ.';
  $('coverage').textContent='At the 55% display threshold, the model accepts '+pct(m.coverage)+' of test clips. Accuracy on accepted clips is '+pct(m.accepted_accuracy)+'. All clips count toward top-1 accuracy.';
  $('signers').textContent='Accuracy by test signer · '+Object.entries(m.per_signer).map(([id,v])=>id+' → '+pct(v)).join('  /  ')+'. The nearest-centroid baseline scored '+pct(m.baseline_accuracy)+'.';
  $('repeat').textContent='Two motion models combine their predictions. Validation accuracy was '+pct(bundle.repeat)+'. The training and validation sets contain no test signers.';
  const rows=m.confusion.map((r,i)=>{
    const n=r.reduce((a,b)=>a+b), wrong=r.map((v,j)=>i===j?0:v), max=Math.max(...wrong);
    return [names[i],n,r[i]/n,max?names[wrong.indexOf(max)]+' ('+max+')':'—'];
  });
  let byRecall=false;
  function render(){
    rows.sort((a,b)=>byRecall?a[2]-b[2]:a[0].localeCompare(b[0]));
    $('rows').innerHTML=rows.map(r=>'<tr><td>'+r[0]+'</td><td>'+r[1]+'</td><td>'+pct(r[2])+'</td><td>'+r[3]+'</td></tr>').join('');
    $('sort').textContent=byRecall?'Sort by name':'Lowest recall first';
  }
  $('sort').onclick=()=>{byRecall=!byRecall;render()};render();
  $('json').onclick=()=>download(JSON.stringify(m,null,2),'Ishara-metrics.json');
}
evaluation();transcript();sample(index);requestAnimationFrame(tick);
