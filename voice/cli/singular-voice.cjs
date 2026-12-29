// Singular Voice · standalone speech-to-text filter · GPL-3.0-or-later
'use strict'
const fs=require('node:fs'),z=require('node:zlib'),crypto=require('node:crypto'),assert=require('node:assert/strict'),path=require('node:path')
const sums={
  "tinyasr.wasm": "feaf674f85b66ff80243397f3c10f103d5eef92ffae277490601ea45af2eb0e7",
  "en-ru-uk.tzf.gz": "5215d4e6c90b9c119f1267862d83833ba5b6ea9c28c5df4ebefe4265e26f2f53",
  "silero_vad.onnx.gz": "4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13"
}
function bytes(name){
 const b=fs.readFileSync(path.join(__dirname,name))
 assert.equal(crypto.createHash('sha256').update(b).digest('hex'),sums[name])
 return b
}
const model=name=>z.gunzipSync(bytes(name),{maxOutputLength:80000000})
function createSession(){
 const wasm=new WebAssembly.Module(bytes('tinyasr.wasm'))
 assert.deepEqual(WebAssembly.Module.imports(wasm),[{module:'env',name:'now',kind:'function'}])
 const x=new WebAssembly.Instance(wasm,{env:{now:()=>performance.now()/1000}}).exports
 function load(a){
  const p=x.tinyasr_alloc(a.byteLength)
  new Uint8Array(x.memory.buffer,p,a.byteLength).set(a)
  return [p,a.byteLength]
 }
 function decode(pointer){
  const view=Buffer.from(x.memory.buffer)
  assert(pointer>0&&pointer<view.length)
  const stop=view.indexOf(0,pointer)
  assert(stop>=pointer)
  return view.toString('utf8',pointer,stop)
 }
 const m=load(model('en-ru-uk.tzf.gz')),vad=load(model('silero_vad.onnx.gz')),err=load(Buffer.alloc(512)),lang=load(Buffer.from('ru\0'))
 const handle=x.tinyasr_load(...m,...vad,...err)
 if(!handle)throw Error(decode(err[0]))
 x.tinyasr_dealloc(...m);x.tinyasr_dealloc(...vad)
 const h=x.tinyasr_session_new(handle,lang[0],x.tinyasr_clock(),4,0,...err)
 if(!h)throw Error('model')
 let words=[],pending=[],length=0
 function handleEvents(ptr,final){
  for(const e of JSON.parse(decode(ptr))){
   if(e.type==='commit'){words.push(...e.words);pending=[]}
   else if(e.type==='replace'){words=e.words;pending=[]}
   else if(e.type==='partial')pending=[...(e.open||[]),...(e.tail||[])]
  }
  return (final?words:words.concat(pending)).map((w,i)=>(i&&!w.join?' ':'')+w.text).join('').trim().slice(0,5000)
 }
 return {
  push(pcm){
   if(!(pcm instanceof Uint8Array)||!pcm.length||pcm.length>32768||pcm.length%2||(length+=pcm.length)>63*32000)throw Error()
   const a=Float32Array.from(new Int16Array(pcm.buffer,pcm.byteOffset,pcm.byteLength/2),n=>n/32768)
   const part=load(new Uint8Array(a.buffer))
   try{return handleEvents(x.tinyasr_session_push(h,part[0],a.length),false)}
   finally{x.tinyasr_dealloc(...part);a.fill(0)}
  },
  finish(){try{return handleEvents(x.tinyasr_session_finish(h),true)}finally{x.tinyasr_session_free(h)}}
 }
}

// Input is signed 16-bit mono PCM at 16 kHz. Output is UTF-8, one transcript per line.
// With --stream the first line is blank (ready), and the last line at EOF is final.
async function transcribe(){
 const live=process.argv.includes('--stream')
 const speech=createSession()
 if(live)process.stdout.write('\n')
 let pending=Buffer.alloc(0),last='',count=0
 const line=text=>text.replace(/[\r\n]+/g,' ').trim()
 for await(const piece of process.stdin){
  if((count+=piece.length)>63*32000)throw Error('duration')
  const bytes=pending.length?Buffer.concat([pending,piece]):piece
  let offset=0
  while(bytes.length-offset>=3200){
   const sample=bytes.subarray(offset,offset+3200)
   const partial=line(speech.push(sample.byteOffset%2?Buffer.from(sample):sample))
   if(live&&partial&&partial!==last){process.stdout.write(partial+'\n');last=partial}
   offset+=3200
  }
  pending=Buffer.from(bytes.subarray(offset))
 }
 if(pending.length%2)throw Error('truncated')
 if(pending.length)speech.push(pending)
 process.stdout.write(line(speech.finish())+'\n')
}
process.stdout.on('error',()=>process.exit(1))
transcribe().catch(()=>{process.stderr.write('Speech recognition failed.\n');process.exitCode=1})
