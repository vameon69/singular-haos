'use strict'
const SingularMark = (() => {
 const PI=Math.PI, tau=2*PI, {cos,sin,atan,asin,sqrt,hypot}=Math
 const val=v=>+v.toFixed(4),  add=(p,b,l)=>[p[0]+cos(b)*l,p[1]+sin(b)*l]
 const palette=[[0,'#21150D'],[.1,'#38200E'],[.20,'#573516'],[.36,'#8A5424'],[.5,'#B57A38'],[.63,'#D59C50'],[.77,'#E9BA75'],[.9,'#F6D59A'],[.97,'#FEE4AD'],[1,'#FFE9BD']]
 // Cubic flanks end tangent to both round caps.
 function shaft(a,ri,ro,b,w,bend,beads){
   const centre=r=>a+bend*((233-r)/193)**2
   const slope=r=>-2*bend*(233-r)*r/(193*193)
   const polar=r=>[r*cos(centre(r)),r*sin(centre(r))]
   const pt0=polar(ri),pt1=polar(ro),dist=ro-ri
   const tilt=r=>centre(r)+atan(slope(r))
   const t0=tilt(ri),t1=tilt(ro), angle=asin((w-b)/dist)
   const a0=PI/2+angle
   const startL=add(pt0,t0-a0,b),startR=add(pt0,t0+a0,b),endL=add(pt1,t1-a0,w),endR=add(pt1,t1+a0,w)
   const arm0=dist/3*hypot(1,slope(ri)),arm1=dist/3*hypot(1,slope(ro))
   const v=q=>q.map(val).join(' ')
   let path='M'+v(startL)+'C'+v(add(startL,t0-angle,arm0))+' '+v(add(endL,t1-angle,-arm1))+' '+v(endL)
   path+='A'+val(w)+' '+val(w)+' 0 1 1 '+v(endR)
   path+='C'+v(add(endR,t1+angle,-arm1))+' '+v(add(startR,t0+angle,arm0))+' '+v(startR)
   path+='A'+val(b)+' '+val(b)+' 0 0 1 '+v(startL)+'Z'
   const ray={path,from:add(pt0,t0,-b),to:add(pt1,t1,w)}
   if(beads){
     // Trim both cubic flanks at the same parameter. Their endpoints define
     // a round cap, which is also the exact disc that can detach here.
     const flank=(p,u,v,q)=>t=>{
       const s=1-t
       const a=[s*p[0]+t*u[0],s*p[1]+t*u[1]]
       const b=[s*a[0]+t*(s*u[0]+t*v[0]),s*a[1]+t*(s*u[1]+t*v[1])]
       const end=[0,1].map(k=>s*b[k]+t*(s*s*u[k]+2*s*t*v[k]+t*t*q[k]))
       return {a,b,end}
     }
     const left=flank(startL,add(startL,t0-angle,arm0),add(endL,t1-angle,-arm1),endL)
     const right=flank(startR,add(startR,t0+angle,arm0),add(endR,t1+angle,-arm1),endR)
     ray.length=dist
     ray.cap=t=>{
       const L=left(t),R=right(t)
       const dx=R.end[0]-L.end[0],dy=R.end[1]-L.end[1]
       const tangent=Math.atan2(-dx,dy)
       const radius=hypot(dx,dy)/2/cos(angle)
       const middle=[L.end[0]+dx*.5,L.end[1]+dy*.5]
       const [x,y]=add(middle,tangent,radius*sin(angle))
       return {x,y,radius,tangent,L,R}
     }
     ray.trim=t=>{
       const {x,y,radius,tangent,L,R}=ray.cap(t)
       const shape=new Path2D()
       shape.moveTo(...startL)
       shape.bezierCurveTo(...L.a,...L.b,...L.end)
       shape.arc(x,y,radius,tangent-a0,tangent+a0)
       shape.bezierCurveTo(...R.b,...R.a,...startR)
       shape.arc(...pt0,b,t0+a0,t0+tau-a0)
       shape.closePath()
       return shape
     }
   }
   return ray

 }
 // The signal is the convolution of activity with a compact, C2 easing curve.
 // No resampling of bitmap artwork. Each ray has its own pair of tangent caps.
 const duration=1.2, revolution=4, loop=8
 const clamp=x=>Math.max(0,Math.min(1,x))
 const ease=t=>{const x=clamp(t);return x*x*x*(10+x*(6*x-15))}
 const mix=(a,b,q)=>a+(b-a)*q
 function sample(time) {
   const t=(time%loop+loop)%loop
   const q=ease((t-.8)/duration)-ease((t-6)/duration)
   return {q, phase:t-2, anchor:t<4?0:4}
 }
 function activity() {
   let on=false, started=0, anchor=0, edges=[], settled=0
   function read(now){
     while(edges.length&&now-edges[0].t>=duration)settled+=edges.shift().d
     const raw=settled+edges.reduce((v,k)=>v+k.d*ease((now-k.t)/duration),0)
     const q=clamp(raw),phase=now-started-duration
     return {q,phase,anchor,working:on,animating:on||edges.length>0}
   }
   function set(next,now){
     next=!!next
     if(next===on)return
     const before=read(now)
     if(next&&!before.animating){started=now;anchor=0}
     if(!next&&before.q===1)anchor=Math.round((before.phase+duration*.46)/revolution)*revolution
     edges.push({t:now,d:next?1:-1})
     on=next
   }
   return {set,read}
 }
 function geometry({q,phase=0,anchor=0},opts={}){
   q=clamp(q)
   const mini=opts.small===true,n=mini?15:27
   const cycle=phase/revolution, period=tau*(cycle-Math.floor(cycle))
   // Keep the three inner notches visible throughout active work, including a breath.
   const e=.30*(1-cos(period))*.5
   const amp=.12+.88*(e*e*(3-2*e)*.7+e*.3)
   const travel=period*2-.36*sin(period)
   const turn=tau/3*((phase-anchor)/revolution)
   const arc=4*q*(1-q),twist=q*turn
   const rays=[]
   for(let i=0;i<n;i++){
     const theta=i*tau/n, j=(i%(n/3))/(n/3-1)
     const waveAngle=theta*3+.16,pulseAngle=theta*3-travel-.21
     const waveH=(1+cos(waveAngle-.32*(1-cos(waveAngle))))*.5
     const pulseH=(1+cos(pulseAngle-.28*(1-cos(pulseAngle))))*.5
     // Short rays unfold first. Inner tips follow the outer contour by a few frames.
     const out=q+arc*(.090*(1-waveH)+.017*sin(theta*3))
     const inside=q-arc*(.098-.042*j)
     const spin=(mix(.61,.81+.125*sin(period),q)+.13*arc)*(mini?.78:1)
     let r=mix(90+132*waveH,201+amp*((96+126*pulseH)-201),out)
     const root=mix(49,56+6*(1-e),inside)+(mini?5:0)
     // The same fan as the website, timed to settle before the first particles.
     // Shorter rays respond later on both sides of each crest. Roots stay fixed.
     let shine=0
     if(opts.introTime!=null){
       const lag=.48*(1-waveH)+.115*(1-cos(theta))
       const time=(opts.introTime-waveStart)*(2.40/waveDuration)-lag
       const lift=ease((time-.43)/.50)
       const intake=ease(time/.43)-lift
       const bloom=lift-ease((time-.93)/.76)
       r+=-(r-root)*.29*intake+(15+34*(1-waveH))*bloom
       shine=.78*bloom
     }
     const cut=88*j**1.85*(1-e)**1.5*inside
     const stem=root+cut,base=(mini?3.9:3.42)*27/n*(1+cut/105)
     const cap=(mini?11.65:12.95)*27/n*(1-.012*mix(cos(waveAngle),cos(pulseAngle),out))
     const limit=r*sin(PI/n)*.865/hypot(1,2*spin*(233-r)*r/193**2)
     const width=Math.min(cap,limit)-Math.max(0,3-Math.abs(cap-limit))**2/12
     const ray=shaft(theta-PI/2+twist,stem,r,base,width,spin,opts.beads)
     if(shine)ray.shine=shine
     rays.push(ray)
   }
   return rays
 }
 function gold(context,ray){
   const g=context.createLinearGradient(...ray.from,...ray.to)
   for(const [t,color] of palette)g.addColorStop(t*(1-.24*(ray.shine||0)),color)
   return g
 }
 const shades=Array.from({length:256},(_,i)=>{
   const z=i/255
   let k=1
   while(palette[k][0]<z)k++
   const [lo,A]=palette[k-1],[hi,B]=palette[k]
   return 'rgb('+[1,3,5].map(offset=>Math.round(mix(parseInt(A.slice(offset,offset+2),16),parseInt(B.slice(offset,offset+2),16),(z-lo)/(hi-lo)))).join(',')+')'
 })
 const tone=z=>shades[Math.round(clamp(z)*255)]
 function draw(context,pose,opts={}){
   for(const ray of geometry(pose,opts)){
     context.fillStyle=opts.mono||gold(context,ray)
     context.fill(new Path2D(ray.path))
   }
 }

 function paint(canvas,pose,opts={}){
   const g=canvas.getContext('2d'),w=canvas.width,h=canvas.height
   g.save()
   g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,w,h)
   if(opts.ground){g.fillStyle=opts.ground;g.fillRect(0,0,w,h)}
   const s=Math.min(w,h)/536
   g.setTransform(s,0,0,s,w*.5,h*.5);draw(g,pose,opts);g.restore()
 }
 function mount(canvases,update){
   const media=matchMedia('(prefers-reduced-motion: reduce)')
   const cue=activity()
   let id=0, busy=false, disposed=false
   const time=()=>performance.now()/1000
   function frame(){
     id=0
     if(disposed||document.hidden)return
     const pose=media.matches?{q:Number(busy),phase:0,anchor:0,animating:false,working:busy}:cue.read(time())
     const targets=typeof canvases==='function'?canvases():canvases
     for(const c of targets){
       if(!c.offsetWidth)continue
       paint(c,pose,{small:c.offsetWidth<=56})
     }
     if(update)update(pose)
     if(pose.animating)id=requestAnimationFrame(frame)
   }
   function refresh(){if(!disposed){if(id)cancelAnimationFrame(id);frame()}}
   function setWorking(active){if(disposed||busy===!!active)return;busy=!!active;cue.set(busy,time());refresh()}
   function destroy(){
     disposed=true;if(id)cancelAnimationFrame(id)
     media.removeEventListener('change',refresh);document.removeEventListener('visibilitychange',refresh)
   }
   document.addEventListener('visibilitychange',refresh);media.addEventListener('change',refresh);refresh()
   return {setWorking,refresh,destroy}
 }
 return Object.freeze({gold,tone,paint,draw,geometry,sample,activity,mount,duration,loop,revolution})
})()
if(typeof module!=='undefined')module.exports=SingularMark


const waveStart=.45,waveDuration=2.46,dustStart=3.10,introLength=6100
function easeInOut(a,b,x){
 const u=Math.min(1,Math.max(0,(x-a)/(b-a)))
 return u*u*(3-2*u)
}
function eclipse(c,t,icon=false,phase=0,energy=0,pose){
 if(typeof Path2D!=='function')return
 c.save()
 if(!icon)c.scale(1/268,1/268)
 SingularMark.draw(c,icon?pose:{q:0},icon?{small:true}:{introTime:t})
 c.restore()
}

const settledRadius=(w,h)=>Math.min(h*.137,w*.115)*(1+.027*Math.sin(2*1.28))
function prepareWave(w,h){
 let seed=71961
 const rand=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
 const rays=SingularMark.geometry({q:0},{beads:true})
 const scale=settledRadius(w,h)/268,cx=w/2,cy=h*.445
 const fan=[],bits=[]
 function addRay(){
  const i=fan.length,ray=rays[i],drops=[]
  const start=ray.cap(1),base=ray.cap(0)
  const count=1+Math.max(3,Math.round(.66*ray.length/(start.radius+base.radius)))
  const lag=.10*(1-Math.cos(i*2.73))+.048*(1-Math.cos(i*1.1))
  const duration=.79+.21*ray.length/175
  for(let j=0;j<count;j++){
   // A longer step at the wide end gives the large, bright discs room to separate.
   const k=1-j/(count-1),t=k*(.60+.40*k)
   const cap=ray.cap(t),x=cx+scale*cap.x,y=cy+scale*cap.y
   const radius=cap.radius*scale
   const theta=Math.atan2(cap.y,cap.x)+(rand()-.5)*.15
   const ux=Math.cos(theta),uy=Math.sin(theta)
   const edgeX=ux===0?Infinity:((ux>0?w:0)-x)/ux
   const edgeY=uy===0?Infinity:((uy>0?h:0)-y)/uy
   const edge=Math.min(edgeX,edgeY)
   const distance=edge+Math.max(16,2*radius)
   const delay=lag+duration*((1-k)*.58+(1-t)*.42)
   const life=1.21+.23*rand()+.09*Math.min(edge/Math.hypot(cx,cy),1)
   const drop={x,y,radius,t,ray,scale,cap,delay,life,vx:ux*distance,vy:uy*distance,
    bend:-.10+(rand()-.5)*.16,color:SingularMark.tone(.59+.39*t)}
   drops.push(drop);bits.push(drop)
  }
  fan.push({ray,path:new Path2D(ray.path),drops})
 }
 return {fan,bits,scale,cx,cy,addRay}
}
// The ray retreats behind the departing disc, arriving at the exact centre
// and width of the next one. The last disc is the round base of the ray.
function rayEnd(drops,elapsed){
 if(elapsed<drops[0].delay)return 1
 for(let j=1;j<drops.length;j++){
  const a=drops[j-1],b=drops[j]
  if(elapsed<b.delay){
   const u=(elapsed-a.delay)/(b.delay-a.delay)
   return a.t+(b.t-a.t)*easeInOut(0,1,u)
  }
 }
 return null
}
function drawRemainder(c,assembly,elapsed){
 const {scale,cx,cy,fan}=assembly
 c.save();c.translate(cx,cy);c.scale(scale,scale)
 for(const part of fan){
  const t=rayEnd(part.drops,elapsed)
  if(t===null)continue
  c.fillStyle=SingularMark.gold(c,part.ray)
  c.fill(t===1?part.path:part.ray.trim(t))
 }
 c.restore()
}
function discState(p,u){
 const d=u*u*(1.91-.91*u),curve=p.bend*d*(1-d)
 return {
  x:p.x+p.vx*d-p.vy*curve,y:p.y+p.vy*d+p.vx*curve,
  radius:p.radius*(1-easeInOut(.05,1,u)),
  opacity:1-easeInOut(.63,1,u)
 }
}
function drawDust(c,points,elapsed){
 c.save()
 for(const p of points){
  const age=elapsed-p.delay,u=age/p.life
  if(u<0||u>=1)continue
  const {x,y,radius,opacity}=discState(p,u)
  if(radius<=0)continue
  c.beginPath()
  c.arc(x,y,radius,0,2*Math.PI)
  const lit=easeInOut(0,.19,age)
  if(lit<1){
   // Keep the gradient on the moving tip until it catches the light.
   c.save()
   c.translate(x-p.cap.x*p.scale,y-p.cap.y*p.scale)
   c.scale(p.scale,p.scale)
   c.globalAlpha=1
   c.fillStyle=SingularMark.gold(c,p.ray)
   c.fill()
   c.restore()
  }
  if(lit>0){
   c.globalAlpha=opacity*lit
   c.fillStyle=p.color
   c.fill()
  }
 }
 c.restore()
}



function introFrame(c,w,h,seconds,_unused,buffer,caption){
 const t=seconds,cx=w/2,cy=h*.445,r=settledRadius(w,h)
 const fade=1-easeInOut(dustStart+1.25,introLength/1000-.05,t)
 const reveal=easeInOut(0,1.17,t)
 const halo=reveal*(1-easeInOut(dustStart-.18,dustStart+1.15,t))
 c.clearRect(0,0,w,h)
 c.save()
 c.globalAlpha=fade
 c.fillStyle='#05060a';c.fillRect(0,0,w,h)
 if(halo>0){
  const glow=c.createRadialGradient(cx,cy,0,cx,cy,2.25*r)
  glow.addColorStop(0,'rgba(215,138,48,0)')
  glow.addColorStop(.32,'rgba(215,138,48,.078)')
  glow.addColorStop(1,'rgba(215,138,48,0)')
  c.globalAlpha=halo*(.52+.48*Math.exp(-((t-1.74)**2)/.34))
  c.fillStyle=glow;c.fillRect(cx-r*2.25,cy-r*2.25,4.5*r,4.5*r)
 }
 if(caption?.naturalWidth&&t<dustStart+.68){
  // The blank band between the two outlines of the vector wordmark.
  const sw=caption.naturalWidth,sh=caption.naturalHeight,split=Math.round(sh*.63)
  const tw=Math.min(w*.66,h*.36,310),x=cx-tw/2,y=h*.652,scale=tw/sw
  const start=buffer?(buffer.captionAt??=Math.max(.53,t)):.53
  const name=easeInOut(start,start+1.17,t)
  const sub=easeInOut(start+.40,start+1.57,t)
  c.globalAlpha=name*(1-easeInOut(dustStart-.13,dustStart+.68,t))
  if(c.globalAlpha>0)c.drawImage(caption,0,0,sw,split,x,y,tw,split*scale)
  c.globalAlpha=sub*(1-easeInOut(dustStart-.32,dustStart+.43,t))
  if(c.globalAlpha>0)c.drawImage(caption,0,split,sw,sh-split,x,y+split*scale,tw,(sh-split)*scale)
 }
 // Spread the work over the reveal so the first release frame stays light.
 if(buffer&&t>.1&&typeof Path2D==='function'){
  if(buffer.w!==w||buffer.h!==h){buffer.w=w;buffer.h=h;buffer.wave=prepareWave(w,h)}
  const target=Math.min(27,Math.ceil((t-.10)*13))
  while(buffer.wave.fan.length<target)buffer.wave.addRay()
 }
 if(t<dustStart){
  c.globalAlpha=reveal
  if(reveal>0){c.save();c.translate(cx,cy);c.scale(r,r);eclipse(c,t);c.restore()}
 }else if(buffer?.wave){
  c.globalAlpha=1
  drawRemainder(c,buffer.wave,t-dustStart)
  drawDust(c,buffer.wave.bits,t-dustStart)
 }
 c.restore()
}

function showIntro(preview=false){
 if(!preview&&(state.intro===false||matchMedia('(prefers-reduced-motion: reduce)').matches))return
 const layer=document.createElement('canvas')
 layer.className='intro';layer.setAttribute('aria-hidden','true')
 const ctx=layer.getContext('2d')
 if(!ctx)return
 const d=Math.min(1.5,devicePixelRatio)
 const w=innerWidth,h=innerHeight
 layer.width=Math.round(w*d);layer.height=Math.round(h*d)
 ctx.scale(d,d)
 document.body.append(layer)
 const buffer={}
 const caption=typeof Image==='function'?new Image():null
 if(caption)caption.src='wordmark.svg'
 const listeners=new AbortController()
 let id,deadline,start
 function stop(){
  listeners.abort();cancelAnimationFrame(id);clearTimeout(deadline);layer.remove()
  buffer.wave=null;layer.width=layer.height=1
 }
 function run(now){
  start??=now
  if(now-start>=introLength)return stop()
  introFrame(ctx,w,h,(now-start)/1000,undefined,buffer,caption)
  id=requestAnimationFrame(run)
 }
 for(const evt of ['pointerdown','keydown','wheel','resize','blur'])window.addEventListener(evt,stop,{signal:listeners.signal,capture:true})
 document.addEventListener('visibilitychange',stop,{signal:listeners.signal})
 deadline=setTimeout(stop,introLength+120)
 introFrame(ctx,w,h,0,undefined,buffer,caption)
 id=requestAnimationFrame(run)
}

// Activity comes from the existing desktop agent counter. No extra provider calls.
function logoMotion(){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const cue=SingularMark.activity()
 let active=false,typingUntil=0,energy=0,frame=0,last=0,targets=[]
 function current(now){
  return reduced.matches?{q:+active,phase:0,anchor:0,animating:false}:cue.read(now/1000)
 }
 function redraw(pose){
  for(const canvas of targets){
   if(!canvas.offsetWidth)continue
   const c=canvas.getContext('2d')
   const n=canvas.width
   c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,n,n)
   c.setTransform(n/536,0,0,n/536,n/2,n/2)
   eclipse(c,1,true,pose.phase,energy,pose)
   // Keep a single mark visible even with the previous release's opacity rules.
   if(canvas.style){
    canvas.style.opacity='1'
    canvas.style.filter=energy>0?'drop-shadow(0 0 '+(energy*2.5).toFixed(2)+'px #e8b36544)':'none'
    const still=canvas.previousElementSibling
    if(still?.tagName==='IMG')still.style.opacity='0'
   }
  }
  document.body.style.setProperty('--charge',energy.toFixed(3))
 }
 function tick(now){
  frame=0
  if(document.hidden)return
  const dt=Math.max(.001,Math.min(.08,(now-last)/1000))
  last=now
  const p=current(now)
  const target=active?1:now<typingUntil?.25:0
  if(reduced.matches)energy=active?.6:0
  else energy+=(target-energy)*(1-Math.exp(-dt*(target>energy?5:3.3)))
  if(!target&&energy<.004)energy=0
  document.body.classList.toggle("settling",!!(!active&&p.animating))
  redraw(p)
  if(!reduced.matches&&(p.animating||energy||target))frame=requestAnimationFrame(tick)
 }
 function wake(){if(!frame){last=performance.now();frame=requestAnimationFrame(tick)}}
 function thinking(on){
  active=!!on;typingUntil=0;cue.set(active,performance.now()/1000)
  document.body.classList.toggle('computing',active)
  wake()
 }
 function refresh(){
  targets=[...document.querySelectorAll('.lens canvas')]
  redraw(current(performance.now()))
 }
 document.addEventListener('input',e=>{
   if(!active&&!reduced.matches&&['ask','sortWish','briefIdea'].includes(e.target.id)){
    typingUntil=performance.now()+560;wake()
   }
 })
 document.addEventListener('visibilitychange',wake)
 reduced.addEventListener('change',wake)
 if(typeof window.onAgentActivity==='function')window.onAgentActivity(thinking)
 return {refresh}
}
