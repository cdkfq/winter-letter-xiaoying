// Used in a classic worker (importScripts is required by this MediaPipe build)
// and as a fallback on browsers without transferable camera frames.
const vendor=new URL('../vendor/vision/',import.meta.url);
export async function makeDetector(assets){
  const expand=async ({blob:file,packed})=>packed
    ? new Response(file.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    : file.arrayBuffer();
  const [{HandLandmarker},wasm,model]=await Promise.all([
    import('../vendor/vision/vision_bundle.mjs?v=0.10.35'),...assets.map(expand)
  ]);
  const binary=URL.createObjectURL(new Blob([wasm],{type:'application/wasm'}));
  const vision={
    wasmLoaderPath:new URL('vision_wasm_internal.js?v=0.10.35',vendor).href,
    wasmBinaryPath:binary
  };
  const make=delegate=>HandLandmarker.createFromOptions(vision,{
    baseOptions:{modelAssetBuffer:new Uint8Array(model),delegate},
    runningMode:'VIDEO',numHands:1,minHandDetectionConfidence:.56,
    minHandPresenceConfidence:.5,minTrackingConfidence:.5
  });
  try{
    // Keep the worker's CPU inference independent from the tree's WebGL context.
    if(typeof document==='undefined')return await make('CPU');
    try{return await make('GPU');}catch{return await make('CPU');}
  }finally{URL.revokeObjectURL(binary);}
}
