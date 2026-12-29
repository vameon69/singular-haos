'use strict'
const $=id=>document.getElementById(id)
const mic=$('mic'),words=$('words'),state=$('state'),copy=$('copy'),erase=$('clear')
const pack=JSON.parse($('package').textContent)
const url=source=>URL.createObjectURL(new Blob([source],{type:'application/javascript'}))
const decode=s=>{
 if(Uint8Array.fromBase64)return Uint8Array.fromBase64(s)
 const data=atob(s),result=new Uint8Array(data.length)
 for(let i=0;i<data.length;i++)result[i]=data.charCodeAt(i)
 return result
}
const context=document.querySelector('canvas').getContext('2d')
const levels=new Array(63).fill(0)
function draw(level){
 levels.shift();levels.push(level)
 context.clearRect(0,0,1050,140)
 context.lineWidth=8;context.lineCap='round'
 levels.forEach((v,i)=>{
  const h=1+Math.min(61,v*620)
  context.strokeStyle=v>.004?'#f5d299':'#665947'
  context.beginPath();context.moveTo(12+i*16.5,70-h);context.lineTo(12+i*16.5,70+h);context.stroke()
 })
}
let active=null
function controls(){
 copy.disabled=erase.disabled=!!active||!words.value.trim()
 words.readOnly=!!active
 mic.textContent=!active?'Записать':active.stopping?'Подождите…':active.live?'Остановить':'Отмена'
 mic.classList.toggle('live',!!active?.live&&!active.stopping)
 mic.disabled=!!active?.stopping
}
function silence(job){
 job.stream?.getTracks().forEach(t=>t.stop())
 if(job.node){job.node.disconnect();job.node.port.onmessage=null}
 if(job.ctx?.state!=='closed')job.ctx?.close().catch(()=>{})
 clearInterval(job.clock)
}
function end(job,message,keep=false){
 if(job!==active)return
 active=null
 silence(job)
 job.worker?.terminate()
 clearTimeout(job.limit)
 if(job.workerUrl)URL.revokeObjectURL(job.workerUrl)
 
 if(!keep)words.value=job.before
 levels.fill(0);draw(0)
 state.textContent=message
 controls()
}
function stop(job){
 if(!job||job!==active||job.stopping)return
 if(!job.live)return end(job,'Запись отменена')
 job.stopping=true
 clearInterval(job.clock)
 state.textContent='Уточняю текст…'
 controls()
 job.node.port.postMessage('stop')
 clearTimeout(job.limit)
 job.limit=setTimeout(()=>end(job,'Распознавание заняло слишком много времени'),120000)
}
async function start(){
 const job=active={before:words.value,live:false}
 controls()
 state.textContent='Подготовка микрофона…'
 $('duration').textContent='0:00 / 1:00'
 const fail=()=>end(job,'Ошибка обработки. Попробуйте ещё раз.')
 try{
  job.limit=setTimeout(()=>end(job,'Проверьте разрешение микрофона'),30000)
  const engine=decode(pack.engine),model=decode(pack.model),activity=decode(pack.activity)
  const stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1},video:false})
  if(job!==active){stream.getTracks().forEach(t=>t.stop());return}
  job.stream=stream
  const ctx=job.ctx=new AudioContext({sampleRate:16000})
  if(ctx.sampleRate!==16000)throw Error()
  stream.getTracks()[0].onended=()=>end(job,'Микрофон отключён')
  job.audioUrl='data:text/javascript;charset=utf-8,'+encodeURIComponent(pack.worklet)
  await ctx.audioWorklet.addModule(job.audioUrl)
  if(job!==active)return
  await ctx.resume()
  if(job!==active)return
  const worker=job.worker=new Worker(job.workerUrl=url(pack.worker))
  const node=job.node=new AudioWorkletNode(ctx,'local-voice')
  node.onprocessorerror=()=>{console.error('processor');fail()};worker.onerror=e=>{console.error('worker',e.message);fail()}
  const source=ctx.createMediaStreamSource(stream)
  const prefix=job.before+(job.before.trim()?' ':'')
  node.port.onmessage=({data})=>{
   if(job!==active)return
   if(data==='end'){silence(job);worker.postMessage(data);return}
   let rms=0
   for(const n of new Int16Array(data))rms+=(n/32768)**2
   draw(Math.sqrt(rms*2/data.byteLength))
   job.last=performance.now()
   worker.postMessage(data,[data])
  }
  worker.onmessage=({data})=>{
   if(job!==active)return
   if(data.type==='ready'){state.textContent=job.stopping?'Уточняю текст…':'Говорите';return}
   if(data.type==='error')return fail()
   if(data.result){
    words.value=prefix+data.result
    words.scrollTop=words.scrollHeight
   }
   if(data.type==='done')end(job,data.result?'Текст готов':'Речь не распознана. Повторите запись.',!!data.result)
  }
  worker.postMessage({engine,model,activity},[engine.buffer,model.buffer,activity.buffer])
  clearTimeout(job.limit)
  job.live=true;controls()
  source.connect(node);node.connect(ctx.destination)
  state.textContent='Говорите'
  const begin=job.last=performance.now()
  job.clock=setInterval(()=>{
   const seconds=Math.floor((performance.now()-begin)/1000)
   $('duration').textContent=seconds>=60?'1:00 / 1:00':'0:'+String(seconds).padStart(2,'0')+' / 1:00'
   if(performance.now()-job.last>3500)return end(job,'Пропал сигнал микрофона')
   if(seconds>=60)stop(job)
  },125)
 }catch(e){console.error(e.name,e.message);end(job,e.name==='NotAllowedError'?'Разрешите доступ к микрофону в браузере':'Не удалось запустить запись. Откройте в Chrome или Edge.')}
}
mic.onclick=()=>active?stop(active):start()
erase.onclick=()=>{words.value='';state.textContent='Готово к записи';controls();words.focus()}
copy.onclick=async()=>{
 try{await navigator.clipboard.writeText(words.value);state.textContent='Скопировано'}
 catch{words.select();state.textContent='Нажмите Ctrl + C'}
}
words.oninput=controls
window.addEventListener('pagehide',()=>{if(active)end(active,'Запись остановлена')})
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop(active)})
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&active)end(active,'Запись отменена')})
draw(0);controls()
