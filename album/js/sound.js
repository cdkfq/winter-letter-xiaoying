// A small music box. Schedule in audio time so the snow animation cannot interrupt a note.
const melody=[
  [67,1],[72,1],[72,.5],[74,.5],[72,.5],[71,.5],[69,2],[69,1],
  [74,1],[74,.5],[76,.5],[74,.5],[72,.5],[71,2],[67,1],
  [76,1],[76,.5],[77,.5],[76,.5],[74,.5],[72,1],[69,1],[67,.5],[67,.5],
  [69,1],[74,1],[71,1],[72,2],[67,1],[72,1],[72,1],[72,1],[71,2],
  [71,1],[72,1],[71,1],[69,1],[67,2],[74,1],[76,1],[74,1],[72,1],
  [79,1],[67,1],[67,.5],[67,.5],[69,1],[74,1],[71,1],[72,2]
];
const chordRoots=[48,53,50,55,52,53,55,48,48,55,53,55,48,53,55,48];
export function sound(button,toast) {
  let ctx,gain,timer,playing=false,next=0,index=0,beat=0;
  function unlock(){
    if(!ctx){
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio)return false;
      ctx=new Audio();gain=ctx.createGain();gain.gain.value=.001;gain.connect(ctx.destination);
    }
    if(ctx.state==='suspended')ctx.resume().catch(()=>{});
    return true;
  }
  function bell(midi,at,loud,decay,out){
    if(!ctx||ctx.state==='closed')return;
    const hz=440*2**((midi-69)/12);
    for(const [ratio,amount] of [[1,1],[2.003,.24],[3.992,.07]]){
      const osc=ctx.createOscillator(),v=ctx.createGain();
      osc.frequency.value=hz*ratio;
      v.gain.setValueAtTime(.00001,at);
      v.gain.exponentialRampToValueAtTime(loud*amount,at+.012);
      v.gain.exponentialRampToValueAtTime(.00001,at+decay/Math.sqrt(ratio));
      osc.connect(v);v.connect(out);osc.start(at);osc.stop(at+decay+.04);
    }
  }
  function schedule(){
    if(!playing)return;
    if(next<ctx.currentTime-.1)next=ctx.currentTime+.03;
    while(next<ctx.currentTime+1.1){
      const [note,length]=melody[index];
      bell(note,next,.126,2.5,gain);
      if((beat+2)%3===0){
        const root=chordRoots[Math.floor((beat-1)/3)%16];
        bell(root,next,.075,3.1,gain);bell(root+7,next+.6,.037,2,gain);
        bell(root+12,next+1.2,.027,1.85,gain);
      }
      next+=.60*length;beat+=length;
      index=(index+1)%melody.length;
      if(!index){beat=0;next+=1.8;}
    }
  }
  button.onclick=()=>{
    if(!unlock()){toast('当前浏览器暂时无法播放八音盒');return;}
    playing=!playing;
    const now=ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(playing?.57:0,now,playing?.63:.08);
    button.setAttribute('aria-pressed',String(playing));
    button.setAttribute('aria-label',playing?'暂停八音盒':'播放八音盒');
    clearInterval(timer);
    if(playing){next=Math.max(now+.03,next);schedule();timer=setInterval(schedule,280);}
  };
  function sleep(){if(ctx?.state==='running')ctx.suspend().catch(()=>{});}
  window.addEventListener('pagehide',sleep);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)sleep();else if(playing)unlock();
  });
  return i=>{
    if(!unlock())return;
    [0,7,12].forEach((n,j)=>bell(69+[0,2,3,5,7][i%5]+n,ctx.currentTime+j*.1,.027/(1+j*.6),1.55,ctx.destination));
  };
}
