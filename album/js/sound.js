// Share the verified download, resume and playback code with the winter show.
// The URL is resolved against the album page, so the two songs cache separately.
import {WinterAudio} from './player.js?v=20261219-lantern1';

const track={
  title:'April Encounter',artist:'很美味',durationSeconds:208.764,
  volume:.50,fadeInSeconds:4,downloadTimeoutMs:18000,totalTimeoutMs:180000,
  blockSize:262144,parallel:2,retries:3,
  sources:[{src:'./audio/april-encounter.mp3',mime:'audio/mpeg',bytes:3341229,
    sha256:'88665a8113733bb582b0d0dbb6662e32682ab158ea73c18811120444b247ec99'}]
};

export function sound(button,toast) {
  const song=new WinterAudio(track);
  const title=track.title+' · '+track.artist;
  let resumeOnShow=false;
  function paint(){
    const failed=['error','offline'].includes(song.status);
    const active=song.wantsMusic&&!failed;
    const pending=active&&!song.source;
    const progress=Math.floor(song.receivedBytes/song.loader.totalBytes*100);
    button.setAttribute('aria-pressed',String(active));
    button.setAttribute('aria-busy',String(pending));
    button.dataset.state=song.status;
    button.title=pending?title+' · '+progress+'%':title;
    button.setAttribute('aria-label',(pending?'取消播放 ':active?'暂停 ':'播放 ')+button.title);
  }
  song.addEventListener('statechange',paint);
  song.addEventListener('progress',paint);
  const preload=()=>{if(!song.wantsMusic)song.preload().catch(()=>{});};
  button.onclick=()=>{
    if(!window.AudioContext&&!window.webkitAudioContext){toast('当前浏览器暂时无法播放音乐');return;}
    song.toggle();paint();
    setTimeout(()=>{if(song.wantsMusic&&!song.source&&song.status==='loading')toast('正在准备音乐…',1500);},900);
  };
  song.addEventListener('statechange',()=>{
    if(song.wantsMusic&&song.status==='offline')toast('网络恢复后会继续播放');
    if(song.wantsMusic&&song.status==='error'&&song.recoveryRound>=3)toast('音乐加载未完成，轻点音符重试');
  });
  function sleep(){
    if(song.wantsMusic){resumeOnShow=true;song.pause();}
    if(song.context?.state==='running')song.context.suspend().catch(()=>{});
  }
  function wake(){
    if(document.hidden||!resumeOnShow)return;
    resumeOnShow=false;song.play();paint();
  }
  window.addEventListener('pagehide',sleep);
  window.addEventListener('pageshow',wake);
  document.addEventListener('visibilitychange',()=>document.hidden?sleep():wake());

  // Interaction sounds share the unlocked context, independent of the music gain.
  function bell(ctx,midi,at,loud,decay){
    const hz=440*2**((midi-69)/12);
    for(const [ratio,amount] of [[1,1],[2.003,.24],[3.992,.07]]){
      const osc=ctx.createOscillator(),v=ctx.createGain();
      osc.frequency.value=hz*ratio;
      v.gain.setValueAtTime(.00001,at);
      v.gain.exponentialRampToValueAtTime(loud*amount,at+.012);
      v.gain.exponentialRampToValueAtTime(.00001,at+decay/Math.sqrt(ratio));
      osc.connect(v);v.connect(ctx.destination);osc.start(at);osc.stop(at+decay+.04);
    }
  }
  const chime=async i=>{
    try{await song.unlock();}catch{return;}
    const ctx=song.context;
    [0,7,12].forEach((n,j)=>bell(ctx,69+[0,2,3,5,7][i%5]+n,ctx.currentTime+j*.1,.027/(1+j*.6),1.55));
  };
  return {chime,preload};
}
