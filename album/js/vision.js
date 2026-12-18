import {files} from './vision-files.js?v=20261219-lantern1';
const vendor=new URL('../vendor/vision/',import.meta.url);
const packed=typeof DecompressionStream==='function' && typeof Blob.prototype.stream==='function';
const total=files.reduce((n,f)=>n+(packed?f.bytes:f.raw),0);
const completed=[0,0],cache=[];
let progress,lastPercent=-1;
function notify(){
  const percent=Math.min(100,Math.floor((completed[0]+completed[1])*100/total));
  if(progress&&lastPercent!==percent){lastPercent=percent;progress(percent);}
}
async function download(file,i,priority,usePacked=packed){
  const name=usePacked?file.packed:file.path+'?v=0.10.35';
  const expected=usePacked?file.bytes:file.raw;
  const controller=new AbortController();
  let idle;
  function reset(){
    clearTimeout(idle);
    idle=setTimeout(()=>controller.abort(),25000);
  }
  reset();completed[i]=0;notify();
  try{
    const response=await fetch(new URL(name,vendor),{priority,cache:'force-cache',signal:controller.signal});
    if(!response.ok)throw Error('HTTP '+response.status);
    const parts=[];
    if(response.body?.getReader){
      const reader=response.body.getReader();
      while(true){
        const {value,done}=await reader.read();
        if(done)break;
        reset();parts.push(value);completed[i]+=value.byteLength*(packed&&!usePacked?file.bytes/file.raw:1);notify();
      }
    }else parts.push(await response.blob());
    const blob=new Blob(parts);
    if(blob.size!==expected)throw Error('Incomplete file: '+name);
    completed[i]=packed?file.bytes:file.raw;notify();return {blob,packed:usePacked};
  }finally{clearTimeout(idle);}
}
export function prepare(priority='low',report){
  if(report){progress=report;lastPercent=-1;notify();}
  return Promise.all(files.map((file,i)=>cache[i]??=download(file,i,priority)
    .catch(error=>{
      if(!packed||!navigator.onLine)throw error;
      return download(file,i,priority,false);
    }).catch(error=>{cache[i]=null;throw error;})));
}
export function quiet(){progress=undefined;}
export async function tracker(assets,signal){
  if(signal.aborted)throw Error('closed');
  if(typeof Worker!=='undefined'&&typeof OffscreenCanvas!=='undefined'&&typeof createImageBitmap==='function'){
    try{
      return await new Promise((resolve,reject)=>{
        const worker=new Worker(new URL('./tracker-worker.js?v=20261219-lantern1',import.meta.url));
        let next=null;
        let closed=false;
        const stop=()=>fail(Error('closed'));
        signal.addEventListener('abort',stop,{once:true});
        const fail=error=>{
          if(closed)return;
          closed=true;
          signal.removeEventListener('abort',stop);
          worker.terminate();next?.reject(error);next=null;reject(error);
        };
        worker.onerror=e=>{e.preventDefault();fail(Error(e.message));};
        worker.onmessage=({data})=>{
          if(data.error){fail(Error(data.error));return;}
          if(data.ready)resolve({
            mode:'worker',close:stop,
            async detect(video,time){
              const bitmap=await createImageBitmap(video);
              if(signal.aborted||closed){bitmap.close();throw Error('closed');}
              return new Promise((resolve,reject)=>{
                next={resolve,reject};
                try{worker.postMessage({bitmap,time},[bitmap]);}
                catch(error){bitmap.close();fail(error);}
              });
            }
          });
          else{next?.resolve(data.points);next=null;}
        };
        worker.postMessage({assets});
      });
    }catch(error){if(signal.aborted)throw error;}
  }
  return localTracker(assets,signal);
}
export async function localTracker(assets,signal){
  const {makeDetector}=await import('./tracker.js?v=20261219-lantern1');
  if(signal.aborted)throw Error('closed');
  const detector=await makeDetector(assets);
  if(signal.aborted){detector.close();throw Error('closed');}
  signal.addEventListener('abort',()=>detector.close(),{once:true});
  return {mode:'local',detect:(video,time)=>detector.detectForVideo(video,time).landmarks?.[0]};
}
