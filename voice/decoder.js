'use strict'
// A new worker owns one session. The UI terminates it after finish/cancel.
async function inflate(data){
 const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
 return new Uint8Array(await new Response(stream).arrayBuffer())
}
let voice, length=0, finished=false
async function load({engine,model,activity}){
 const {instance}=await WebAssembly.instantiate(engine,{env:{now:()=>performance.now()/1000}})
 const x=instance.exports
 function put(bytes){
  const ptr=x.tinyasr_alloc(bytes.byteLength)
  if(!ptr)throw Error('Allocation')
  new Uint8Array(x.memory.buffer,ptr,bytes.byteLength).set(bytes)
  return [ptr,bytes.byteLength]
 }
 const m=put(await inflate(model)),vad=put(await inflate(activity))
 const error=put(new Uint8Array(512)),lang=put(new Uint8Array([114,117,0]))
 const handle=x.tinyasr_load(...m,...vad,...error)
 if(!handle)throw Error('Model')
 x.tinyasr_dealloc(...m)
 x.tinyasr_dealloc(...vad)
 const h=x.tinyasr_session_new(handle,lang[0],x.tinyasr_clock(),4,0,...error)
 if(!h)throw Error('Session')
 let settled=[],partial=[]
 function update(ptr,final){
  const bytes=new Uint8Array(x.memory.buffer)
  const end=bytes.indexOf(0,ptr)
  if(ptr<=0||end<=ptr)throw Error('Events')
  const events=JSON.parse(new TextDecoder().decode(bytes.subarray(ptr,end)))
  for(const e of events){
   if(e.type==='commit'){settled.push(...e.words);partial=[]}
   if(e.type==='replace'){settled=e.words;partial=[]}
   if(e.type==='partial')partial=[...(e.open||[]),...(e.tail||[])]
  }
  const result=(final?settled:settled.concat(partial)).map((w,i)=>(i&&!w.join?' ':'')+w.text).join('').trim()
  postMessage({type:final?'done':'text',result})
 }
 return pcm=>{
  if(pcm==='end'){
   finished=true
   try{update(x.tinyasr_session_finish(h),true)}finally{x.tinyasr_session_free(h)}
   return
  }
  if(!(pcm instanceof ArrayBuffer)||pcm.byteLength>6400||(length+=pcm.byteLength)>63*32000)throw Error('PCM')
  const samples=Float32Array.from(new Int16Array(pcm),n=>n/32768)
  const v=put(new Uint8Array(samples.buffer))
  try{update(x.tinyasr_session_push(h,v[0],samples.length),false)}
  finally{x.tinyasr_dealloc(...v);samples.fill(0)}
 }
}
onmessage=async({data})=>{
 try{
  if(finished)return
  if(data.engine&&!voice){voice=load(data);await voice;postMessage({type:'ready'});return}
  const push=await voice
  if(!finished)push(data)
 }catch(e){finished=true;postMessage({type:'error'})}
}
