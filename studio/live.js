// Only empty detector results mean a hand disappeared. A slow frame is not a pause.
const LIVE = Object.freeze({
  missing: 280, hold: 620, previewEvery: 95, minSpan: 65, maxSpan: 4200,
  minFrames: 3, threshold: .62, strong: .82, strict: .98
});
function displacement(a,b) {
  if(a.length!==b.length)return 1;
  let delta=0;
  for(let k=0;k<a.length;k++){
    let sum=0;
    for(let j=0;j<63;j+=3)sum+=Math.hypot(a[k][j]-b[k][j],a[k][j+1]-b[k][j+1]);
    delta=Math.max(delta,sum/21);
  }
  return delta;
}
const winner=v=>v.indexOf(Math.max(...v));
class LiveSession {
  constructor(classify,emit){
    this.classify=classify;this.emit=emit;
    this.clear();
  }
  clear(){
    this.lastSeen=-Infinity;this.buffer=[];this.hold=null;this.changedAt=null;
    this.reference=null;this.lost=false;this.previous=null;this.lastScored=0;
  }
  push(hands,t){
    const frame=hands.filter(h=>h.some(Boolean)).sort((a,b)=>a[0]-b[0]);
    const gap=t-this.lastSeen;
    if(!frame.length){
      if(gap>=LIVE.missing&&(this.lost||gap>=380)){
        if(this.buffer.length)this.finish(false);
        this.hold=null;
      }
      this.lost=true;return;
    }
    // Bridge a fleeting occlusion. A pause with no detections separates signs.
    if(this.lost&&gap>420&&this.buffer.length)this.finish(false);
    if(gap>1100)this.clear();
    this.lost=false;this.lastSeen=t;
    if(this.hold){
      if(displacement(this.hold,frame)<.043){this.changedAt=null;return}
      if(this.changedAt==null)this.changedAt=t;
      if(t-this.changedAt<60)return;
      this.hold=null;
    }
    if(!this.buffer.length){
      this.start=t;this.lastMove=t;this.reference=frame;
      this.lastPreview=-Infinity;this.previous=null;this.lastScored=0;this.changedAt=null;
      this.emit({type:'start'});
    }
    if(displacement(this.reference,frame)>.019){
      this.lastMove=t;this.reference=frame;
    }
    this.buffer.push(frame);
    if(this.buffer.length<LIVE.minFrames||t-this.start<LIVE.minSpan)return;
    if(t-this.lastMove>=LIVE.hold||t-this.start>=LIVE.maxSpan){
      this.finish(true);return;
    }
    if(t-this.lastPreview>=LIVE.previewEvery){
      const scores=this.classify(this.buffer);
      this.support=this.previous;this.previous=scores;this.lastPreview=t;
      this.lastScored=this.buffer.length;
      this.emit({type:'preview',scores});
    }
  }
  finish(held){
    const seq=this.buffer;
    this.hold=held?seq[seq.length-1]:null;
    this.buffer=[];this.changedAt=null;
    if(seq.length<LIVE.minFrames||this.lastSeen-this.start<LIVE.minSpan){
      this.emit({type:'short',frames:seq.length});return;
    }
    // Reuse the last prediction when a pause closed an unchanged sequence.
    const reuse=seq.length===this.lastScored;
    const scores=reuse?this.previous:this.classify(seq), id=winner(scores);
    const earlier=reuse?this.support:this.previous;
    const supported=earlier&&winner(earlier)===id&&earlier[id]>=.45;
    const accepted=this.lastSeen-this.start>=145&&(scores[id]>=LIVE.strong||(scores[id]>=LIVE.threshold&&supported));
    this.emit({type:'end',scores,accepted:Boolean(accepted),held,frames:seq.length});
  }
}
