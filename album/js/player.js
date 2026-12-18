import { MusicLoader } from '../../fireworks/js/music-loader.js?v=20261121-winter5';

export class WinterAudio extends EventTarget {
  constructor(config) {
    super(); this.config=config; this.context=null; this.musicGain=null;this.master=null;
    this.buffer=null; this.source=null; this.pending=null; this.status='idle';
    this.wantsMusic=false; this.offset=0; this.startedAt=0;
    this.volumeTarget=config.volume; this.attempt=0;
    this.receivedBytes=0;this.downloadAttempt=0;this.lastError=null;
    this.downloadData=null;this.selectedSource=null;this.recoveryTimer=0;this.recoveryRound=0;
    this.loader=new MusicLoader(config,state=>{
      this.receivedBytes=this.loader.receivedBytes;this.downloadAttempt=this.loader.retries+1;
      if(!this.source&&['loading','retrying','offline'].includes(state)&&this.status!==state)this.update(state);
      this.dispatchEvent(new Event('progress'));
    });
    this.media=new Audio();
    this.media.loop=true;
    this.media.preload='auto';
    this.media.setAttribute('playsinline','');
    this.media.addEventListener('canplay',()=>{
      if(!this.fallback&&!this.wantsMusic&&this.status==='idle')this.update('ready');
    });
    this.media.addEventListener('progress',()=>{
      const m=this.media;
      if(this.fallback||!m.buffered.length||!Number.isFinite(m.duration))return;
      this.receivedBytes=Math.round(this.loader.totalBytes*m.buffered.end(m.buffered.length-1)/m.duration);
      this.dispatchEvent(new Event('progress'));
    });
    this.media.addEventListener('waiting',()=>{
      if(this.wantsMusic&&!this.fallback){this.update('loading');this.watchStream();}
    });
    this.media.addEventListener('playing',()=>{
      clearTimeout(this.stallTimer);
      if(!this.fallback&&this.source===this.mediaNode&&this.wantsMusic)this.update('playing');
    });
    this.media.addEventListener('error',()=>{
      if(this.wantsMusic&&!this.fallback)this.useBackup();
    });
    this.onlineHandler=()=>{if(['error','offline'].includes(this.status)){if(this.wantsMusic)this.play();else this.preload().catch(()=>{});}};
    window.addEventListener('online',this.onlineHandler);
  }
  update(status) { this.status=status; this.dispatchEvent(new CustomEvent('statechange',{detail:{status,wantsMusic:this.wantsMusic}})); }
  async unlock() {
    if(!this.context){
      const AudioContext=window.AudioContext||window.webkitAudioContext;
      if(!AudioContext)throw new Error('AudioContext is unavailable');
      this.context=new AudioContext();this.master=this.context.createGain();this.master.connect(this.context.destination);
      this.musicGain=this.context.createGain();this.musicGain.gain.value=0;this.musicGain.connect(this.master);
    }
    if(this.context.state!=='running'&&this.context.state!=='closed')await this.context.resume();
  }
  async preload(){
    if(this.fallback)return this.loadComplete();
    if(this.media.getAttribute('src'))return;
    const source=this.config.sources.find(s=>this.media.canPlayType(s.mime))||this.config.sources[0];
    this.selectedSource=source;this.loader.totalBytes=source.bytes;
    this.media.src=source.src;
    this.media.load();
  }
  watchStream(){
    clearTimeout(this.stallTimer);
    this.stallTimer=setTimeout(()=>{
      if(this.wantsMusic&&!this.fallback&&this.media.readyState<3)this.useBackup();
    },12000);
  }
  useBackup(){
    if(this.fallback)return;
    this.fallback=true;clearTimeout(this.stallTimer);
    this.offset=this.media.currentTime||0;
    this.media.pause();this.source=null;this.media.removeAttribute('src');this.media.load();
    if(this.wantsMusic)this.playComplete();
  }
  async play(){
    if(this.fallback)return this.playComplete();
    this.wantsMusic=true;
    const id=++this.attempt;
    try{
      // Call resume and play in the initiating tap, even if Safari ignored preload.
      const unlocked=this.unlock();
      this.preload();
      if(!this.mediaNode){
        this.mediaNode=this.context.createMediaElementSource(this.media);
        this.mediaNode.connect(this.musicGain);
      }
      this.update('loading');this.watchStream();
      await Promise.all([unlocked,this.media.play()]);
      if(id!==this.attempt||!this.wantsMusic||this.fallback)return;
      clearTimeout(this.stallTimer);
      const now=this.context.currentTime,gain=this.musicGain.gain;
      gain.cancelScheduledValues(now);gain.setValueAtTime(0,now);
      gain.linearRampToValueAtTime(this.volumeTarget,now+this.config.fadeInSeconds);
      this.source=this.mediaNode;
      this.update('playing');
    }catch(error){
      if(id!==this.attempt||!this.wantsMusic||this.fallback)return;
      if(error.name==='NotAllowedError'){this.pause();this.update('error');return;}
      this.useBackup();
    }
  }
  // Verified complete-file fallback only if the browser's streaming path fails.
  async playComplete() {
    this.wantsMusic=true;const attempt=++this.attempt;
    try{
      await this.unlock();
      if(!this.wantsMusic||attempt!==this.attempt)return;
      if(this.buffer){this.start();return;}
      await this.loadComplete();
      try{this.buffer=await this.context.decodeAudioData(this.downloadData.slice(0));}
      catch(error){
        this.loader.record(error,{phase:'decode',source:this.selectedSource?.src});
        this.loader.sourceIndex=this.loader.sourceIndex?0:1;this.downloadData=null;
        await this.loadComplete();this.buffer=await this.context.decodeAudioData(this.downloadData.slice(0));
      }
      if(this.buffer.duration<Math.max(10,this.config.durationSeconds-.5))throw new Error('Music recording is incomplete');
      if(this.wantsMusic&&attempt===this.attempt)this.start();
      else if(!this.source)this.update('paused');
    }catch(error){
      this.lastError=error.message;
      console.warn('Background music:',error.message);
      if(attempt===this.attempt){this.update(navigator.onLine?'error':'offline');this.recover();}
    }
  }
  async loadComplete(){
    if(this.downloadData)return this.downloadData;
    if(!this.pending)this.pending=this.loader.load().then(({data,source})=>{
      this.downloadData=data;this.selectedSource=source;this.lastError=null;this.recoveryRound=0;clearTimeout(this.recoveryTimer);
      if(!this.source)this.update(this.wantsMusic?'loading':'ready');return data;
    }).catch(error=>{this.lastError=error.message;if(!this.source)this.update(navigator.onLine?'error':'offline');throw error;}).finally(()=>{this.pending=null;});
    return this.pending;
  }
  recover(){
    if(!this.wantsMusic||!navigator.onLine||this.recoveryRound>=3)return;
    clearTimeout(this.recoveryTimer);const delay=[2500,7000,15000][this.recoveryRound++];
    this.update('retrying');this.recoveryTimer=setTimeout(()=>{if(this.wantsMusic)this.play();},delay);
  }
  start(){
    if(!this.wantsMusic||!this.buffer||this.source)return;
    const now=this.context.currentTime;
    const source=this.context.createBufferSource();source.buffer=this.buffer;source.loop=true;source.connect(this.musicGain);
    this.musicGain.gain.cancelScheduledValues(now);this.musicGain.gain.setValueAtTime(0,now);
    this.musicGain.gain.linearRampToValueAtTime(this.volumeTarget,now+this.config.fadeInSeconds);
    source.start(0,this.offset%this.buffer.duration);this.source=source;this.startedAt=now;
    this.update('playing');
  }
  pause(){
    this.wantsMusic=false;++this.attempt;clearTimeout(this.recoveryTimer);
    clearTimeout(this.stallTimer);
    if(!this.fallback){
      this.media.pause();this.offset=this.media.currentTime;this.source=null;
    }else if(this.source){this.offset=(this.offset+this.context.currentTime-this.startedAt)%this.buffer.duration;const old=this.source;this.source=null;old.stop();old.disconnect();}
    if(this.context){const now=this.context.currentTime;this.musicGain.gain.cancelScheduledValues(now);this.musicGain.gain.setValueAtTime(0,now);}
    this.update('paused');
  }
  toggle(){if(['error','offline'].includes(this.status))this.play();else if(this.wantsMusic)this.pause();else this.play();}
}
