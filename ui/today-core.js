'use strict'
;((root,create)=>{
 if(typeof module!=='undefined'&&module.exports)module.exports=create(require('./biz-core.js'),require('./biz-forecast.js'))
 else root.singularDay=create(root.bizCore,root.bizForecast)
})(globalThis,(c,f)=>{
 const times=/^(?:[01]\d|2[0-3]):[0-5]\d$/
 const days=['daily','work','1','2','3','4','5','6','0']
 const types=['risks','invoices','compare','repeats','mail']
 const routes={
 KRR:'краснодар|krasnodar',TBS:'тбилиси|tbilisi',BUS:'батуми|batumi',KUT:'кутаиси|kutaisi',MOW:'москв|moscow',LED:'петербург|petersburg|питер',AER:'сочи|sochi',MRV:'минеральн|mineralnye',EVN:'ереван|yerevan',IST:'стамбул|istanbul',DXB:'дуба[йия]|dubai',ALA:'алмат|almaty',TAS:'ташкент|tashkent',GYD:'баку|baku',NQZ:'астан|astana',KZN:'казан|kazan',SVX:'екатеринбург|yekaterinburg',OVB:'новосибирск|novosibirsk',MSQ:'минск|minsk',UFA:'уф[уаы]|ufa',LON:'лондон|london',PAR:'париж|paris',NYC:'нью.йорк|new york',BER:'берлин|berlin',BKK:'бангкок|bangkok'
 }
 function route(text,today=c.local()){
  const matches=Object.entries(routes).map(([k,s])=>[k,text.search(new RegExp('(?:^|\\s)(?:'+s+'|'+k+'\\b)','i'))]).filter(x=>x[1]>=0).sort((a,b)=>a[1]-b[1])
  const pair=text.match(/(?:из|from)\s+([a-z]{3})\s+(?:в|to)\s+([a-z]{3})\b/i)
  const [from='',to='']=pair?pair.slice(1).map(k=>k.toUpperCase()):matches.map(x=>x[0])
  const iso=text.match(/\b20\d\d-\d\d-\d\d\b/)?.[0]
  let start=iso||c.plus(today,/послезавтра|day after tomorrow/i.test(text)?2:/сегодня|today/i.test(text)?0:1)
  if(!iso&&/следующ.{0,3} недел|next week/i.test(text))start=c.plus(today,7-((new Date(today).getUTCDay()+6)%7))
  return {from,to,start}
 }
 function flight(from,to,day,now=c.local()){
  if(![from,to].every(x=>typeof x==='string'&&/^[A-Z]{3}$/.test(x))||from===to||!c.valid(day)||day<now||day>c.plus(now,360))return ''
  return 'https://www.aviasales.ru/search/'+from+day.slice(-2)+day.slice(5,7)+to+'1'
 }
 function offer(raw){
  const s=raw.replace(/\u00a0|\u202f/g,' ')
  const cost=[...s.matchAll(/(?<![\d.,])(\d{1,3}(?: \d{3})+|\d{1,8})(?:[.,](\d{2}))?\s*(₽|руб|RUB|USD|EUR|GEL|₾|€|\$)/ig)]
  const direct=!/не прямой|not direct/i.test(s)&&/без пересад|прямой|non[ -]?stop|\bdirect\b|0 stops/i.test(s)
  const transit=/[1-9]\d*\s*(?:пересад|stops?)|с пересад|via\s/i.test(s)
  const m=cost[0]
  return {price:cost.length===1?m[1].replace(/ /g,'')+(m[2]?'.'+m[2]:''):'',unit:m?({'₽':'RUB','РУБ':'RUB','₾':'GEL','€':'EUR','$':'USD'})[m[3].toUpperCase()]||m[3].toUpperCase():'',type:direct===transit?'unknown':direct?'direct':'via',time:s.match(/\b(?:[01]\d|2[0-3]):[0-5]\d\b/)?.[0]||''}
 }
 function intent(q){
  if(!/кино|театр|автобус|поезд\s|концерт|cinema|train ticket/i.test(q)&&/(?:авиабилет|перел[её]т|рейс[ыа]?\s+(?:из|в)|билет.*(?:из | в )|flights?\b|ticket from)/i.test(q))return 'travel'
  if(/(?:автоматизац|automations?|по будням|кажд(?:ый|ое|ую)|по понедельникам|ежедневно|weekdays?|every |daily )/i.test(q)&&/автоматизац|automations?|сводк|оплат|платеж|сч[её]т|договор|подписк|риски|почт|gmail|invoices?|contracts?|subscriptions?|risks?|brief|mail/i.test(q))return 'rules'
  if(/банковск.{1,4} выписк|свер.{1,8} выписк|повторн.{1,4} списан|bank statement|recurring charges/i.test(q))return 'bank'
  if(/singular today|^(?:на |что |что на |покажи |план на )?сегодня[?!. ]*$|что (?:важно|срочно)|что у меня сегодня|проблемы на сегодня|what.s due|today.s brief|^today$/i.test(q))return 'overview'
 }
 function proposal(q){
  const d=['sunday|воскресен','monday|понедельник','tuesday|вторник','wednesday|сред[уаы]','thursday|четверг','friday|пятниц','saturday|суббот'].findIndex(s=>new RegExp(s,'i').test(q))
  const m=q.match(/(?:^|\s)(?:at |в )?([01]?\d|2[0-3])(?::([0-5]\d)|(?=\s*(?:час|утра|am|pm|$)))/i)
  const h=m&&/\bpm\b|вечера/i.test(q)&&+m[1]<12?+m[1]+12:m&&/\bam\b/i.test(q)&&+m[1]===12?0:m&&+m[1]
  const type=/сч[её]т|инвойс|invoice/i.test(q)?'invoices':/сравн|compare|version|верси/i.test(q)?'compare':/повтор|подписк|recurr|subscription/i.test(q)?'repeats':/почт|gmail|mail/i.test(q)?'mail':'risks'
  return {day:/будн|weekday/i.test(q)?'work':d>=0?String(d):'daily',time:m?c.pad(h)+':'+(m[2]||'00'):'09:00',type}
 }
 function due(r,now=new Date()){
  const day=now.getDay(),time=c.pad(now.getHours())+':'+c.pad(now.getMinutes())
  return !!r.enabled&&(!r.last||r.last<c.local(now))&&time>=r.time&&(r.day==='daily'||r.day==='work'&&day>0&&day<6||r.day===String(day))
 }
 function ledger(orgs){
  const totals=[],repeats=[],unmatched=[]
  for(const org of orgs){
   const groups=new Map(),sums=new Map(),book=org.business||{}
   const posted=new Set((book.entries||[]).flatMap(e=>e.events.filter(v=>v.receipt&&!v.void).map(v=>v.receipt)))
   for(const v of book.bank||[]){
    if(!posted.has(v.hash))unmatched.push({org,v})
    const k=v.unit
    if(!sums.has(k))sums.set(k,{org,unit:k,in:0n,out:0n})
    sums.get(k)[v.kind]+=BigInt(v.amount)
    if(v.kind!=='out')continue
    const key=v.memo.toLowerCase().replace(/[^\p{L}]+/gu,' ').trim()
    if(key.length<3)continue
    const tag=k+'|'+v.amount+'|'+key
    if(!groups.has(tag))groups.set(tag,[])
    groups.get(tag).push(v)
   }
   totals.push(...sums.values())
   for(const items of groups.values()){
    items.sort((a,b)=>a.when.localeCompare(b.when))
    const near=(min,max)=>items.some((v,i)=>i&&v.when>=c.plus(items[i-1].when,min)&&v.when<=c.plus(items[i-1].when,max))
    if(near(0,2)||near(26,35))repeats.push({org,v:items.at(-1),count:items.length,monthly:!near(0,2)})
   }
  }
  return {totals,repeats,unmatched}
 }
 function stats(orgs,day=c.local()){
  const d=c.digest(orgs,day),p=f.project(orgs,day),l=ledger(orgs)
  return {late:d.late.length,week:d.week.length-d.late.length,renew:d.renew.length,sign:d.waiting.length,gaps:p.gaps.length+p.watch.length,stale:p.stale.length,repeats:l.repeats.length,unmatched:l.unmatched.length}
 }
 return {types,days,times,proposal,intent,due,ledger,stats,route,flight,offer}
})
