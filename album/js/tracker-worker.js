let detector;
self.onmessage=async({data})=>{
  try{
    if(data.assets){
      const {makeDetector}=await import('./tracker.js?v=20261219-lantern1');
      detector=await makeDetector(data.assets);
      self.postMessage({ready:true});
      return;
    }
    const result=detector.detectForVideo(data.bitmap,data.time);
    self.postMessage({points:result.landmarks?.[0]||null});
  }catch(error){self.postMessage({error:String(error)});}
  finally{data.bitmap?.close();}
};
