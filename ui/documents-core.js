'use strict'
globalThis.haosDocumentsCore=(()=>{
 const fields=typeof module!=='undefined'?require('./pdf-contract.js'):globalThis.pdfContract
 const clean=s=>s.normalize('NFKC').replace(/\s+/g,' ').trim()
 const norm=s=>clean(s).toLowerCase()
 // Labels only. Do not modify an organization's legal name in documents or messages.
 const localField=(o,k,en)=>String(en?o[k+'EN']||o[k]||'':o[k]||o[k+'EN']||'')
 function orgLabel(o,list,en=false){
  const title=r=>localField(r,'company',en)
  const name=title(o),key=norm(name),peers=list.filter(p=>norm(title(p))===key)
  if(peers.length<2)return name
  for(const k of ['inn','ogrn']){
   if(o[k]&&peers.every(p=>p.id===o.id||p[k]!==o[k])){
    return name+' · '+(k==='inn'?(en?'Tax ID ':'ИНН '):(en?'Reg. ':'ОГРН '))+o[k]
   }
  }
  // A second legal spelling is more useful than a position in a list.
  const other=localField(o,'company',!en)
  if(other&&norm(other)!==key&&peers.every(p=>p.id===o.id||norm(localField(p,'company',!en))!==norm(other))){
   return name+' · '+other
  }
  return name+' · №'+(1+peers.findIndex(p=>p.id===o.id))
 }
 function documentFolders(en){
  const t=(english,russian)=>en?english:russian
  return {charter:t('Charter','Уставные'),registration:t('Registration','Регистрация'),bank:t('Bank','Банк'),other:t('Other','Другие')}
 }
 function documentLabels(files,en=false){
  const docs=files.filter(f=>f.kind==='doc'),groups=documentFolders(en)
  const t=(english,russian)=>en?english:russian
  // A label is presentation only. Every action is still bound to the opaque
  // attachment ID. Resolve duplicates before filtering, sorting or paging.
  const captions=new Map(),duplicates=new Map()
  const locale=t('en-GB','ru-RU')
  const dates=new Intl.DateTimeFormat(locale,{year:'numeric',month:'2-digit',day:'2-digit'})
  const times=new Intl.DateTimeFormat(locale,{hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'})
  const numbers=new Intl.NumberFormat(locale,{maximumFractionDigits:1})
  for(const f of docs){
   const k=norm(f.name)
   if(!duplicates.has(k))duplicates.set(k,[])
   duplicates.get(k).push(f)
  }
  for(const same of duplicates.values())same.forEach((f,index)=>{
   const number=same.length>1?t('#','№')+(index+1):''
   const folder=groups[f.group]||groups.other
   const date=Number.isSafeInteger(f.when)&&f.when>0&&f.when<=8640000000000000?dates.format(f.when):''
   const bytes=Number.isSafeInteger(f.size)&&f.size>0?f.size:0
   const size=bytes>=1e6?numbers.format(bytes/1e6)+t(' MB',' МБ'):bytes>=1000?numbers.format(bytes/1000)+t(' KB',' КБ'):bytes?bytes+t(' B',' Б'):''
   const short=[number,folder,date,size].filter(Boolean).join(' · ')
   const detail=[number,folder,date&&t('Added ','Добавлен ')+date+' '+times.format(f.when),bytes&&numbers.format(bytes)+t(' B',' Б')].filter(Boolean).join(' · ')
   const display=number?[number,f.name,folder,date,size].filter(Boolean).join(' · '):f.name
   captions.set(f.id,{short,detail,display,label:f.name+' · '+detail})
  })
  return captions
 }
 function staffLabel(p,people,en=false,withRole=false){
  const name=localField(p,'name',en),key=norm(name)
  const peers=people.filter(v=>norm(localField(v,'name',en))===key)
  if(!withRole&&peers.length<2)return name
  const role=localField(p,'position',en)
  const label=[name,role].filter(Boolean).join(' · ')
  const same=peers.filter(v=>norm(localField(v,'position',en))===norm(role))
  return same.length>1?label+' · №'+(1+same.findIndex(v=>v.id===p.id)):label
 }
 // The command contains the entire utterance. Never accept only the first
 // matching word of a longer name. Only the current company's staff qualify.
 function suggestedMark(org,intent){
  if(!org||!intent.person)return null
  const command=norm(intent.person).replace(/ё/g,'е').replace(/[.!?]$/u,'').trim()
  if(intent.seal){
   if(!/^(?:(?:поставь|проставь) печать(?: (?:на )?(?:документ|договор|pdf|пдф))?|stamp (?:the )?(?:document|contract|pdf))$/u.test(command))return null
   return org.files.find(f=>f.kind==='seal')||null
  }
  const match=command.match(/^(?:подпиши(?:те)?(?: (?:этот )?(?:документ|договор|пдф|pdf))?|поставь подпись сотрудника|sign (?:the )?(?:pdf|document|contract)) (.+)$/u)
  if(!match)return null
  const parts=match[1].split(' ')
  if(!parts.length||parts.some(w=>w.length<3||!/^[\p{L}-]+$/u.test(w)))return null
  const word=(name,q)=>q===name||(/^[а-я-]+$/u.test(name)&&(
    (/[бвгджзклмнпрстфхцчшщ]$/u.test(name)&&(q===name+'ом'||q===name+'ым'))||
    (name.endsWith('а')&&q===name.slice(0,-1)+'ой')||(name.endsWith('й')&&q===name.slice(0,-1)+'ем')))
  const matches=org.people.filter(v=>[v.name,v.nameEN].some(full=>{
   if(!full)return false
   const tokens=norm(full).replace(/ё/g,'е').split(' ')
   return tokens.some((_,i)=>parts.every((w,j)=>tokens[i+j]&&word(tokens[i+j],w)))
  }))
  if(matches.length!==1)return null
  return org.files.find(f=>f.kind==='signature'&&f.person===matches[0].id)||null
 }
 const terms=[
  ['price','Amount & currency','Сумма и валюта',/стоимост|сумм[ауые]|вознагражден|цен[ауые] |руб\.?|₽|€|\$|\b(?:eur|usd|aed|rub|price|fee|amount|total|consideration)\b/i],
  ['pay','Payment','Оплата',/оплат|аванс|плат[её]ж|расч[её]т производится|\b(?:payment|payable|invoices?|deposit|instalment)\b/i],
  ['end','Termination','Расторжение',/расторж|отказаться от|прекращен|продлен|пролонг|terminat|cancel|renew/i],
  ['risk','Liability','Ответственность',/неустой|штраф|пен[яиюе]|ответствен|убыт|penalt|liabil|damages|indemn/i],
  ['time','Dates & deadlines','Сроки',/срок|дней|дня|дат[ауы]|в течение|поставк|действу[ею]т|days?|months?|deadline|effective|deliver|expir|\d{1,4}[-./]\d{1,2}[-./]\d{1,4}/i],
  ['law','Jurisdiction','Юрисдикция',/спор[аыу]? |подсуд|арбитраж|применимое право|jurisdiction|disput|governing law|arbitrat/i],
  ['privacy','Confidentiality','Конфиденциальность',/конфиденц|персональных данных|конфиденциальн|confidential|non.disclosure|personal data/i],
  ['rights','Rights','Права',/лицензи|исключительн|интеллектуальн|copyright|intellectual property|licen[cs]e/i],
  ['scope','Scope','Предмет',/предмет|обязуется|оказание услуг|scope of|shall provide|services provided|undertakes/i]
 ]
 const topic=s=>terms.find(x=>x[3].test(s))?.[0]||'other'
 const names=Object.entries(fields.fields).flatMap(([key,v])=>[key,...v].map(label=>[norm(label),key]))
 names.push(['наименование компании','company'],['фио сотрудника','name'],['customer name','company'],['legal entity','company'],['tax identification number','inn'],['регистрационный номер','ogrn'],['банк получателя','bank'])
 const lookup=new Map(names)
 const labels=[...lookup.keys()].filter(s=>s.length>1).sort((a,b)=>b.length-a.length).map(s=>s.replace(/[.*+?^$()|[\]\\]/g,'\\$&')).join('|')
 const tag=new RegExp('(?:^|[\\s,;|])('+labels+')(?=\\s*[:=—–]|\\s+|$)','giu')
 const blank=/^(?:[_.…·\s]{2,}|\[.{0,60}\]|\{\{.{0,60}\}\}|<.{0,60}>|[-–—])$/u
 function spans(line){
  if(!line||line.length>1800)return []
  const out=[]
  function add(key,start,end,confidence='label'){
   let value=line.slice(start,end)
   start+=value.length-value.trimStart().length
   value=value.trim().replace(/[,;|]+$/u,'').trim()
   if(!value||value.length>155||/[\p{Cc}\p{Cf}]/u.test(value))return
   end=start+value.length
   if(!out.some(s=>s.start<end&&s.end>start))out.push({key,start,end,value,blank:blank.test(value),confidence})
  }
  const tags=[...line.matchAll(tag)]
  for(let i=0;i<tags.length;i++){
   const m=tags[i],key=lookup.get(norm(m[1]))
   let p=m.index+m[0].length,rest=line.slice(p,tags[i+1]?.index??line.length).split(/[;|]/)[0]
   const sep=rest.match(/^\s*([:=—–-])?\s*/)[0];p+=sep.length;rest=rest.slice(sep.length)
   const token={inn:/^[a-z]{0,2}\d{5,16}\b/i,bic:/^[a-z\d]{5,12}\b/i,kpp:/^\d{5,12}\b/,ogrn:/^\d{8,17}\b/,account:/^\d{8,27}\b/,iban:/^[a-z]{2}\d\d(?: ?[a-z0-9]){8,30}/i,email:/^[^\s,;]+@[^\s,;]+/,phone:/^\+?[\d (][\d ()-]{5,24}/,date:/^\d{1,4}[-./]\d{1,2}[-./]\d{1,4}/,amount:/^[€$₽]?\s*\d[\d .,\u00a0]{0,20}(?:EUR|USD|AED|RUB|руб\.?|₽|€|\$)?/i}[key]
   const value=token?.exec(rest)?.[0]||rest
   if(!blank.test(value)&&!sep.trim()&&!token?.test(rest))continue
   if(!blank.test(value)&&/^\S.{0,55}\s(?:обязуется|именуем|должен|shall|agrees)/iu.test(value))continue
   add(key,p,p+value.length)
  }
  for(const [key,regex] of [
   ['company',/(?:^|[,\s(])((?:ООО|ПАО|ОАО|АО|ИП|ЗАО)\s*(?:«[^»\n]{1,100}»|"[^"\n]{1,100}"|[_…]{3,}))/gu],
   ['company',/(?:^|[,:]\s*)([A-Z][\w&. -]{1,85} (?:LLC|FZCO|Ltd|GmbH|Inc))\b/g],
   ['name',/(?:[Вв] лице|[Rr]epresented by|[Пп]одписант)\s+(?:(?:генерального директора|директора|директора компании|CEO|director)\s+)?([А-ЯЁA-Z][а-яёa-z-]+(?: +[А-ЯЁA-Z][а-яёa-z-]+){1,2}|[_…]{3,})/gu],
   ['email',/([\w.+-]+@[\w.-]+\.[a-z]{2,20})/gi],
   ['amount',/(?:составляет|в размере|amounts? to|total of)\s+([$€₽]?\d[\d .,]*\s*(?:USD|EUR|AED|RUB|рублей|руб\.?|[$€₽]))/giu]
  ])for(const m of line.matchAll(regex)){const p=m.index+m[0].lastIndexOf(m[1]);add(key,p,p+m[1].length,'context')}
  return out
 }
 function issue(k,value){
  const v=value.trim(),x=v.replace(/\s/g,'').toUpperCase()
  if(k==='iban'){
   if(!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(x)||x.startsWith('AE')&&x.length!==23)return 'format'
   let r=0
   for(const c of x.slice(4)+x.slice(0,4))r=(r*(c<='9'?10:100)+parseInt(c,36))%97
   if(r!==1||+x.slice(2,4)<2||+x.slice(2,4)>98)return 'checksum'
   return ''
  }
  if(!fields.valid(k,v))return 'format'
  if(k==='inn'&&/^\d+$/.test(v)){
   const d=w=>w.reduce((a,b,i)=>a+b*Number(v[i]),0)%11%10
   if(v.length===10?d([2,4,10,3,5,9,4,6,8])!=v[9]:d([7,2,4,10,3,5,9,4,6,8])!=v[10]||d([3,7,2,4,10,3,5,9,4,6,8])!=v[11])return 'checksum'
  }
  if(k==='date'){
   const p=v.split(/[./-]/),[y,m,d]=(p[0].length===4?p:p.reverse()).map(Number)
   const dt=new Date(Date.UTC(y,m-1,d))
   if(dt.getUTCFullYear()!==y||dt.getUTCMonth()!==m-1||dt.getUTCDate()!==d)return 'date'
  }
  return ''
 }
 function rows(items){
  return items.filter(x=>x.kind==='text'&&x.text.trim()).sort((a,b)=>a.page-b.page||a.y-b.y||a.x-b.x)
 }
 function targets(items){
  const entries=rows(items),out=fields.slots(entries).map(s=>({...s,blank:true,confidence:'slot',value:s.item.text.slice(s.start,s.end)}))
  const occupied=new Map()
  const occupy=s=>{if(!occupied.has(s.item.id))occupied.set(s.item.id,[]);occupied.get(s.item.id).push(s)}
  out.forEach(occupy)
  function push(s){
   if(!occupied.get(s.item.id)?.some(t=>t.start<s.end&&s.start<t.end)){out.push(s);occupy(s)}
  }
  for(let i=0;i<entries.length&&out.length<500;i++){
   const item=entries[i],line=item.text
   for(const s of spans(line))push({...s,item})
   for(const s of item.inferred||[])if(line.slice(s.start,s.end)===s.value)push({...s,item})
   const key=lookup.get(norm(line).replace(/\s*[:=]$/,''))
   if(!key)continue
   const next=entries.slice(Math.max(0,i-10),i+11).filter(x=>item!==x&&item.page===x.page&&x.x>item.x+item.rect[2]-2&&Math.abs(x.y-item.y)<item.size*.5&&x.x-item.x<365).sort((a,b)=>a.x-b.x)[0]
   if(next&&!lookup.has(norm(next.text).replace(/\s*:$/,''))&&!spans(next.text).length&&(blank.test(next.text)||fields.valid(key,next.text.trim()))){
    push({key,item:next,start:0,end:next.text.length,value:next.text,blank:blank.test(next.text),confidence:'column'})
   }else if(!next&&/[:=]\s*$/.test(line)){
    push({key,item,start:line.length,end:line.length,value:'',blank:true,confidence:'append'})
   }
  }
  return out.sort((a,b)=>a.item.page-b.item.page||a.item.y-b.item.y||a.item.x-b.item.x||a.start-b.start)
 }
 function extract(text,source){
  const out=fields.extract(text,source)
  const seen=new Set(out.map(o=>o.key+'\n'+o.value))
  for(const line of text.slice(0,380000).split(/\r?\n/)){
   if(out.length>=100)break
   for(const s of spans(line)){
    const id=s.key+'\n'+s.value
    if(!s.blank&&!seen.has(id)){out.push({key:s.key,value:s.value,source});seen.add(id)}
   }
  }
  return out
 }
 function changes(slots,choices){
  const updates=new Map()
  for(const s of [...slots].sort((a,b)=>b.start-a.start)){
   const val=choices.get(s)
   if(!val||!fields.valid(s.key,val))continue
   const o=updates.get(s.item.id)||{...s.item}
   o.text=o.text.slice(0,s.start)+(s.start===s.end?' ':'')+val+o.text.slice(s.end)
   updates.set(o.id,o)
  }
  return [...updates.values()]
 }
 function anchors(items,seal){
  const re=seal?/(?:\b(?:stamp|seal)\b|печать|место печати|(?:^|\s)м\.?\s?п\.?(?:\s|$))/iu:/(?:подпис[ьи]|\bsign(?:ature|ed by)\b|_{5,}\s*\/)/iu
  return rows(items).filter(o=>re.test(o.text)&&!/(услови|момент|дат[аы]|после|при |право|from the|on the)/iu.test(o.text)&&o.text.length<125).slice(0,50)
 }
 function compare(items,text){
  const before=rows(items).map(o=>({line:clean(o.text),o}))
  const after=text.split(/[\n\r]+/).map(clean).filter(Boolean)
  // Match the whole multiset before proposing pairs. Reordering is not a deletion.
  const equal=new Map(),taken=new Set()
  for(let i=after.length-1;i>=0;i--){
   if(!equal.has(after[i]))equal.set(after[i],[])
   equal.get(after[i]).push(i)
  }
  const changes=[],unmatched=[]
  for(const v of before){
   const i=equal.get(v.line)?.pop()
   if(i===undefined)unmatched.push(v)
   else taken.add(i)
  }
  const tokens=s=>new Set(norm(s).slice(0,850).match(/[\p{L}\d]+/gu)||[])
  const ix=new Map(),words=[]
  for(let i=0;i<after.length;i++)if(!taken.has(i)){
   words[i]=tokens(after[i])
   for(const word of words[i]){
    if(!ix.has(word))ix.set(word,[])
    if(ix.get(word).length<80)ix.get(word).push(i)
   }
  }
  for(const {o,line} of unmatched){
   const a=tokens(line),scores=new Map()
   for(const w of a)for(const i of ix.get(w)||[])if(!taken.has(i))scores.set(i,1+(scores.get(i)||0))
   let best=.44,idx
   for(const [i,n] of scores){
    const q=2*n/(a.size+words[i].size)
    if(q>best){idx=i;best=q}
   }
   if(idx!=null)taken.add(idx)
   changes.push({topic:topic(line),o,before:line,after:after[idx]||''})
  }
  after.forEach((line,i)=>{if(!taken.has(i))changes.push({topic:topic(line),before:'',after:line})})
  return changes.sort((a,b)=>Number(a.topic==='other')-Number(b.topic==='other'))
 }
 // A local model can only cite an exact fragment in one input line. It never produces executable edits.
 function grounded(entries,list){
  if(!Array.isArray(list))return []
  const out=[]
  for(const s of list.slice(0,30)){
   const item=entries[s?.row]
   if(!Number.isInteger(s?.row)||!item||typeof s.quote!=='string'||!s.quote.trim()||s.quote.length>155)continue
   const start=item.text.indexOf(s.quote),end=start+s.quote.length
   if(start<0||start!==item.text.lastIndexOf(s.quote))continue
   if(Object.hasOwn(fields.fields,s.key)&&!blank.test(s.quote)){
    if(!fields.valid(s.key,s.quote))continue
    if(s.key==='company'&&!/(?:ООО|ЗАО|АО |ИП |ПАО|«|Ltd\b|LLC\b|FZCO\b|Corp\b|Inc\b|GmbH\b|Limited\b|PLC\b)/iu.test(s.quote))continue
    if(s.key==='name'&&(!/^[\p{L}.'-]+(?: [\p{L}.'-]+){1,4}$/u.test(s.quote)||/ООО|ПАО|LLC|FZCO/iu.test(s.quote)))continue
   }
   if(Object.hasOwn(fields.fields,s.key))out.push({item,key:s.key,value:s.quote,start,end,blank:blank.test(s.quote),confidence:'model'})
   else if(terms.some(t=>t[0]===s.key))out.push({item,topic:s.key})
  }
  return out
 }
 return {orgLabel,staffLabel,documentFolders,documentLabels,suggestedMark,spans,issue,targets,extract,changes,anchors,terms,topic,rows,compare,grounded,norm}
})()
if(typeof module!=='undefined')module.exports=globalThis.haosDocumentsCore
