'use strict'
const DocumentsHub=(()=>{
 const d=globalThis.haosDocumentsCore
 const en=()=>!!globalThis.haosEN,t=(a,b)=>en()?a:b
 const x=v=>esc(String(v??''))
 const api=async(op,a={})=>{
  const r=await call('pdfSave','documents',{op,a:{...a,en:en()}})
  if(r?.failed)throw Error('organization')
  return r
 }
 const text=(o,k,lang=en())=>lang?o[k+'EN']||o[k]:o[k]||o[k+'EN']
 // Show a second explicit spelling in the picker. Do not collapse legal suffixes.
 const alternate=(name,items)=>{
  const fields=items.filter(v=>v.key==='companyEN')
  const alias=fields.length===1?fields[0].value:''
  return alias&&alias.trim().toLowerCase()!==name.trim().toLowerCase()?'<small>'+x(alias)+'</small>':''
 }
 const label=k=>({companyEN:t('Company name (English)','Название на английском'),addressEN:'Address · EN',nameEN:'Full name · EN',positionEN:'Position · EN',directorEN:'Director · EN',bankEN:'Bank · EN',country:t('Country','Страна'),website:t('Website','Сайт'),correspondent:t('Correspondent account','Корр. счёт')})[k]||pdfContract.fields[k][en()?0:1]
 const btn=(id,i,s,style='outline')=>'<button type="button" id="sd'+id+'" class="'+style+'">'+icon(i)+x(s)+'</button>'
 const option=(k,v)=>'<option value="'+x(k)+'">'+x(v)+'</option>'
 // Keep the real select, keyboard navigation and accessible label. Use only
 // text escaped at the boundary, even in the mirrored selectedcontent node.
 const picker=globalThis.HTMLSelectedContentElement&&CSS.supports('appearance','base-select')?
  '<button type="button"><selectedcontent></selectedcontent></button>':''
 const companyOption=(key,label)=>{
  // Retain a distinctive ending even when the common prefix is truncated.
  const suffix=label.match(/ (?:FZCO|FZE|LLC|LLP|LTD|INC|№\d+|\d{10,15})$/iu)
  if(!picker||!suffix||label.length<35)return option(key,label)
  return '<option value="'+x(key)+'"><span><span class="sdStem">'+x(label.slice(0,suffix.index))+'</span><span class="sdEnd">'+x(suffix[0])+'</span></span></option>'
 }
 const staffOption=(p,people)=>{
  const label=d.staffLabel(p,people,en()),name=text(p,'name')||''
  if(!picker||!name||!label.startsWith(name+' · '))return option(p.id,label)
  const tail=label.slice(name.length),index=tail.lastIndexOf(' · №')
  const rest=index<1?x(tail):x(tail.slice(0,index))+'</span><span class="sdNumber">'+x(tail.slice(index))
  return '<option value="'+x(p.id)+'"><span><span class="sdStem">'+x(name)+'</span><span class="sdEnd">'+rest+'</span></span></option>'
 }
 const input=(k,v='')=>'<label>'+x(label(k))+'<input name="'+k+'" id="sd_'+k+'" maxlength="155" autocomplete="off" value="'+x(v)+'"></label>'
 const link=()=>!window.nova?.pdfSave?'':'<button type="button" id="sdLink" onclick="DocumentsHub.open()">'+icon('building-2')+'Singular Documents</button>'
 const issues=k=>({format:t('Check format','Проверьте формат'),checksum:t('Check digits do not match','Не сходится контрольная сумма'),date:t('Check date','Проверьте дату')})[k]||''
 // Only in-memory form text for the active account. Never keep attachments or previews.
 let drafts=[],epoch=0
 function reset(){
  epoch++;drafts=[]
  const hub=modal.querySelector('#sdHub')
  if(hub){hub.replaceChildren();if(modal.open)modal.close()}
 }
 function open(origin=null){
  if(modal.open&&!origin)return
  const token=epoch
  pop('Singular Documents','<section id="sdHub"><div id="sdNav"></div><div id="sdContent"></div><small id="sdStatus" role="status"></small></section>')
  const hub=$('#sdHub'),el=n=>hub.querySelector('#sd'+n),content=el('Content')
  let state,org,selected=origin?.selected,active=origin?.active||'people',lock=false,dirty=false
  const groups=d.documentFolders(en())
  const msg=v=>{
   const row=el('FormStatus'),inline=row&&!el('Fields').hidden
   el('Status').textContent=inline?'':v
   if(row)row.textContent=inline?v:''
  }
  const guard=e=>{
   if(!hub.isConnected)return
   if(lock){e.stopImmediatePropagation();e.preventDefault()}
  }
  const outside=e=>{
   if(e.target===modal){
    const b=modal.getBoundingClientRect()
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)guard(e)
   }else if(!hub.contains(e.target)&&e.target.closest('button'))guard(e)
  }
  let stopped=false
  // Drafts only hold form text. The owner and record IDs are immutable.
  // A new company is independent of whichever card happened to be visible.
  let editBase=null
  // For a new card, remember the displayed file label and which form fields
  // came from it. Do not retain the document, path, matched parties, raw text,
  // old field values, or a callback. The per-form state dies with its DOM.
  const fills=new WeakMap()
  function savedFill(f){
   const history=fills.get(f)
   if(!history)return null
   const {source,notice,needsName,items}=history
   const fields=items.map(({key,value,warning,manual})=>{
    const changed=!!manual||f.elements.namedItem(key).value!==value
    return {key,manual:changed,warning:changed?'':warning}
   })
   return {source,notice,needsName,fields,compact:history.compact}
  }
  function remember(){
   const f=el('Form')
   if(!dirty||!f||token!==epoch||!state)return
   const values=Object.fromEntries(Array.from(f.querySelectorAll('#sdFields input[name]'),i=>[i.name,i.value]))
   const employee=f.dataset.kind==='person',record=f.dataset.record||''
   const owner=employee?org?.id:record
   if(!record&&!Object.values(values).some(v=>v.trim()))return
   const fill=savedFill(f)
   const same=d=>d.employee===employee&&d.record===record&&d.org===owner&&
    (record||JSON.stringify(d.values)===JSON.stringify(values)&&d.fill?.source===fill?.source&&d.withSignature===(f.dataset.sign==='yes'))
   drafts=drafts.filter(d=>!same(d))
   drafts.unshift({employee,withSignature:f.dataset.sign==='yes',record,values,org:owner,base:editBase,fill,
    rev:state.rev,guest:state.guest,session:state.draftSession})
  }
  function reconcileDrafts(next,previous){
   drafts=drafts.filter(d=>{
    if(next.guest!==d.guest)return false
    if(next.draftSession||d.session){
     if(!d.session||next.draftSession!==d.session)return false
    }else if(d.rev!==next.rev&&d.rev!==previous?.rev)return false
    d.rev=next.rev
    if(!d.org)return !d.employee&&!d.record
    const owner=next.orgs.find(o=>o.id===d.org)
    return !!owner&&(!d.employee||!d.record||owner.people.some(p=>p.id===d.record))
   })
  }
  function draftTitle(draft){
   const label=text(draft.values,draft.employee?'name':'company')
   if(!label)return t('Untitled','Без названия')
   if(draft.employee)return label
   const other=text(draft.values,'company',!en())
   return other&&orgNameKey(label)!==orgNameKey(other)?label+' · '+other:label
  }
  function showDrafts(nav){
   if(!drafts.length)return
   const card=(draft,i)=>{
    const company=draft.employee&&state.orgs.find(o=>o.id===draft.org)
    const owner=company?orgLabel(company):''
    const title=draftTitle(draft)
    const type=draft.employee?t('Employee draft','Черновик сотрудника'):t('Company draft','Черновик организации')
    const caption=[type,owner||draft.fill?.source].filter(Boolean).join(' · ')
    const k=i||'',more=!i&&drafts.length>1
    return '<div class="sdDraft">'+icon(draft.employee?'user':'building-2')+
     '<div class="sdDraftTitle"><b title="'+x(title)+'">'+x(title)+'</b><small title="'+x(caption)+'">'+x(caption)+'</small></div>'+
     '<div class="sdDraftActions">'+(more?btn('Older','chevron-down',t('More','Ещё')+' '+(drafts.length-1),''):'')+
     btn('Resume'+k,'arrow-right',t('Resume','Продолжить'),'outline')+
     '<button type="button" class="sdDiscardDraft" id="sdDiscard'+k+'" aria-label="'+x(t('Discard draft · ','Удалить черновик · ')+title)+'" title="'+t('Discard draft','Удалить черновик')+'">'+icon('trash-2')+'</button></div></div>'
   }
   nav.insertAdjacentHTML('afterbegin','<section class="sdDrafts" aria-label="'+t('Drafts','Черновики')+'">'+card(drafts[0],0)+
    (drafts.length>1?'<div id="sdOlderList" hidden>'+drafts.slice(1).map((d,i)=>card(d,i+1)).join('')+'</div>':'')+
    '<small class="sdDraftHint">'+t('Drafts stay on this PC until you exit HAOS.','Черновики остаются на этом ПК до выхода из HAOS.')+'</small></section>')
   const older=el('Older')
   if(older){
    older.setAttribute('aria-controls','sdOlderList')
    older.setAttribute('aria-expanded','false')
    older.dataset.count=String(drafts.length-1)
    older.title=t('Other drafts','Другие черновики')+' · '+older.dataset.count
    older.setAttribute('aria-label',older.title)
    on('Older',()=>{
     const list=el('OlderList')
     list.hidden=!list.hidden
     older.setAttribute('aria-expanded',String(!list.hidden))
     older.lastChild.textContent=list.hidden?t('More','Ещё')+' '+(drafts.length-1):t('Hide','Свернуть')
    })
   }
   drafts.forEach((draft,i)=>{
    const k=i||''
    el('Resume'+k).setAttribute('aria-label',t('Resume draft · ','Продолжить · ')+draftTitle(draft))
    on('Resume'+k,()=>{
     if(stopped||lock||!drafts.includes(draft))return
     const owner=state.orgs.find(o=>o.id===draft.org)
     const item=draft.employee?owner?.people.find(p=>p.id===draft.record):owner
     if((draft.employee&&!owner)||(draft.record&&!item))return msg(t('This item was removed.','Запись удалена.'))
     if(owner&&org?.id!==owner.id){selected=owner.id;signer='';home()}
     form(draft.employee,draft.record?item:null,draft,draft.withSignature)
    })
    on('Discard'+k,()=>{
     if(stopped||lock||!drafts.includes(draft)||!confirm(t('Discard this draft?','Удалить этот черновик?')))return
     drafts=drafts.filter(d=>d!==draft)
     home();reveal(drafts.length?'Resume':'New')
    })
   })
  }
  // Handle Escape once. A repeated key must not close the next view.
  const escape=e=>{
   if(e.key!=='Escape'||e.defaultPrevented||e.isComposing||e.target.closest?.('select')||!hub.isConnected||!modal.open)return
   if(!el('Form')&&!e.repeat&&!lock)return
   e.preventDefault()
   if(!lock&&!e.repeat)returnToList()
  }
  const stop=()=>{if(stopped)return;stopped=true;cancelFind();if(el('Raw'))el('Raw').value='';remember();modal.removeEventListener('keydown',escape);modal.removeEventListener('cancel',guard);modal.removeEventListener('click',outside,true)}
  modal.addEventListener('keydown',escape);modal.addEventListener('cancel',guard);modal.addEventListener('click',outside,true)
  sheetNav.onExit(hub,stop)
  // A store write replaces the old DOM. Restore keyboard focus on the new card,
  // including a native file picker that was closed without a selection.
  function reveal(id){
   if(!id||token!==epoch||stopped||!hub.isConnected||!modal.open||lock)return
   const node=el(id)
   if(!node||node.closest('[hidden],[inert]')||!node.getClientRects().length)return
   node.focus({preventScroll:true})
   const target=node.matches('input[aria-invalid=true]')?node.closest('label')||node:node
   target.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})
  }
  // Detached controls can still receive queued callbacks. Never let a
  // previous card or an inert edit surface act on the current selection.
  const sheetReady=()=>!lock&&!stopped&&token===epoch&&hub.isConnected&&modal.open
  const currentControl=(key,node)=>sheetReady()&&node===el(key)&&
   !node.disabled&&!node.closest('[inert],[hidden]')
  async function run(op,args={},cb,restore=''){
   if(!sheetReady())return
   const fromTop=modal.scrollTop
   lock=hub.inert=true;msg(t('Working locally…','Обрабатываю на ПК…'))
   try{
    const res=await api(op,{rev:state?.rev,org:org?.id,...args,draftSession:true})
    if(token!==epoch||stopped||!hub.isConnected||!modal.open)return
    msg('')
    if(!res){
     if(op==='mark'&&args.kind==='signature'&&el('SignerBox')?.dataset.justSaved){
      const panel=el('SignerBox')
      const note=document.createElement('small')
      note.className='orgSaved';note.setAttribute('role','status')
      note.textContent=t('Employee saved. You can add the signature later.','Сотрудник сохранён. Подпись можно добавить позже.')
      panel.querySelector('.sdAsset')?.before(note)
      delete panel.dataset.justSaved
     }
     return
    }
    if(res===true)return msg(t('A separate copy was saved.','Сохранена отдельная копия.'))
    reconcileDrafts(res,op==='list'?null:state)
    state=res
    dirty=false
    const follow=cb?.()
    home()
    if(typeof follow==='function')queueMicrotask(()=>{if(!stopped&&hub.isConnected&&token===epoch&&modal.open&&!lock)follow()})
   }catch{msg(t('Could not complete. Reopen the section, check the file or pick an unused destination.','Не удалось выполнить. Откройте раздел заново, проверьте файл или выберите свободное имя.'))}
   finally{
    lock=hub.inert=false
    if(restore&&hub.isConnected&&modal.open&&token===epoch&&!stopped){
     modal.scrollTop=fromTop
     reveal(restore)
    }
   }
  }
  const on=(k,fn)=>{
   const node=el(k)
   if(node)node.onclick=e=>{if(currentControl(k,node))return fn(e)}
  }
  let prevScroll=0,returnFocus='',signer='',papers={}
  function returnToList(){
   cancelFind()
   if(lock)return
   if(el('Other')){el('Other').click();return}
   const matches=el('ReturnMatches')
   if(matches?.getClientRects().length){matches.click();return}
   if(el('Skip')){el('Skip').click();return}
   const f=el('Form')
   if(!f)return
   if(f.classList.contains('sdPasting')){hidePaste(f);return}
   if(f.dataset.entry==='new'&&!dirty&&!el('Fields').hidden){entry(f,true);el('Import').focus();return}
   // A direct lookup has no intervening Organizations screen. Remember a
   // dirty preview, then return once to the request that opened this form.
   if(f.dataset.requestEntry&&origin?.returnRequest){
    stop()
    origin.returnRequest()
    return
   }
   remember()
   home()
   modal.scrollTop=drafts.length?0:prevScroll
   reveal(drafts.length?'Resume':returnFocus)
  }
  sheetNav.bind(hub,()=>{
   if(el('Form'))return returnToList
   const previous=origin?.back||origin?.returnRequest
   if(previous)return ()=>{if(!lock&&!stopped&&token===epoch){stop();previous()}}
  })
  function entry(form,hide){
   if(form.querySelector('.sdFind'))form.querySelector('.sdFind').hidden=!hide
   el('Fields').hidden=hide
   form.classList.toggle('sdStart',hide)
   if(el('Manual'))el('Manual').setAttribute('aria-expanded',String(!hide))
   if(hide){el('Review').replaceChildren();el('ReadState').textContent='';msg('');modal.scrollTop=0}
  }
  function hidePaste(f){
   f.classList.remove('sdPasting')
   el('PasteBox').hidden=true
   el('Paste').setAttribute('aria-expanded','false')
   el('Raw').value='';el('TextHint').textContent=''
   modal.scrollTop=0
   el('Paste').focus({preventScroll:true})
  }
  function setupPaste(f){
   const input=el('Raw'),note=el('TextHint')
   function show(){
    f.classList.add('sdPasting')
    el('PasteBox').hidden=false
    el('Paste').setAttribute('aria-expanded','true')
    modal.scrollTop=0
    input.focus({preventScroll:true})
   }
   const warn=msg=>{note.textContent=msg;input.focus()}
   const fill=async()=>{
    if(lock||findId||dirty||!f.isConnected||!f.classList.contains('sdPasting'))return
    const value=input.value.trim()
    if(!value)return warn(t('Paste company details first.','Сначала вставьте реквизиты.'))
    if(value.length>16000||value.split('\n').length>500||value.split('\n').some(v=>v.length>1600))return warn(t('Paste just the company details, one field per line.','Оставьте только реквизиты. Разделите поля переносами строк.'))
    let result
    lock=true;hub.inert=true
    try{result=await api('orgText',{rev:state.rev,text:value})}catch{}
    finally{lock=false;hub.inert=false}
    if(!f.isConnected||stopped||token!==epoch||!modal.open)return
    if(!result||result.ambiguous||(!result.groups?.length&&!result.items?.length)){
     return warn(result?.ambiguous?t('Paste details for one company.','Вставьте данные одной организации.'):t('No details found. Try one field per line, including the company name.','Реквизиты не найдены. Укажите название компании и каждое поле с новой строки.'))
    }
    hidePaste(f)
    await readDetails(f,result)
   }
   on('Paste',()=>{if(!lock&&!findId&&!dirty&&!el('Skip'))show()})
   on('FillText',fill)
   input.oninput=()=>{note.textContent=''}
   input.onkeydown=e=>{
    if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&!e.isComposing){
     e.preventDefault()
     if(!e.repeat)void fill()
    }
   }
   // Only intercept a user paste into the initial upload button or an empty
   // search box. Do not read clipboard contents on entry or ordinary typing.
   f.onpaste=e=>{
    if(!e.isTrusted||lock||findId||dirty||el('Skip')||!f.classList.contains('sdStart'))return
    if(e.target!==el('Import')&&(e.target!==el('Wanted')||e.target.value))return
    const content=e.clipboardData?.getData('text/plain')?.trim()
    if(!content||!/[\n\r]/.test(content))return
    e.preventDefault();show();input.value=content
    void fill()
   }
  }
  function importTools(){
   return '<section class="sdImport"><div class="sdIntro">'+icon('file-up')+'<div><b>'+t('Fill from a document','Заполнить из документа')+'</b><small>'+t('PDF or Word (.docx) · Up to 10 MB · Read on this PC','PDF или Word (.docx) · До 10 МБ · Обработка на этом ПК')+'</small></div>'+btn('Import','upload',t('Choose document','Загрузить реквизиты'),'primary')+'</div><div id="sdReadState" role="status"></div><div id="sdReview" aria-live="polite"></div></section>'
  }
  let findId='',findEpoch=0
  function cancelFind(){
   findEpoch++
   if(findId)api('orgStop',{id:findId}).catch(()=>{})
   findId=''
  }
  const orgNameKey=name=>d.norm(String(name||''))
  const orgLabel=o=>d.orgLabel(o,state.orgs,en())
  function savedTitle(card,match){
   const label=orgLabel(card)
   const name=text(card,'company')
   // Only display spellings from the saved card, even after an exact tax ID match.
   const alias=match&&[card.company,card.companyEN].find(v=>v&&orgNameKey(v)===orgNameKey(match))
   const prefix=alias&&orgNameKey(alias)!==orgNameKey(name)&&!label.endsWith(' · '+alias)?alias+' · ':''
   // Keep individual tax and registration numbers out of search suggestions.
   return prefix+label.replace(/( · (?:ИНН|Tax ID|ОГРН|Reg\.) )([0-9]{12}(?:[0-9]{3})?)$/u,(_,s,v)=>s+'•••• '+v.slice(-4))
  }
  function existingOrg(items){
   const names=items.filter(i=>['company','companyEN'].includes(i.key)&&i.value).map(i=>orgNameKey(i.value))
   const sameName=state.orgs.filter(o=>[o.company,o.companyEN].some(v=>v&&names.includes(orgNameKey(v))))
   const ids=items.filter(i=>['inn','ogrn'].includes(i.key)&&i.value)
   // One reliable ID must agree. A contradictory second ID or multiple
   // possible owners must never select the first namesake in the list.
   if(!ids.length){
    // Each supplied name must agree with the same card. One common spelling
    // alone cannot identify two differently registered organizations.
    const exact=sameName.filter(o=>names.every(name=>[o.company,o.companyEN].some(v=>v&&orgNameKey(v)===name)))
    const match=exact.length===1?exact[0]:null
    return {match,review:!match&&sameName.length>0}
   }
   const candidates=state.orgs.filter(o=>ids.some(i=>o[i.key]===i.value))
   const match=candidates.length===1&&ids.every(i=>!i.warning&&!d.issue(i.key,i.value)&&(!candidates[0][i.key]||candidates[0][i.key]===i.value))?candidates[0]:null
   return {match,review:!match&&(sameName.length>0||candidates.length>0)}
  }
  function fillCard(f,items,source,notice='',switchParty=null,allowPartial=false){
   const keep=f.dataset.entry==='new'&&!dirty
   const needsName=!items.some(v=>v.key==='company'||v.key==='companyEN')
   if(needsName&&(!allowPartial||!items.some(v=>['inn','ogrn','account','iban'].includes(v.key)&&!v.warning)))return false
   if(!keep||!items.length||
    items.some(v=>!f.elements.namedItem(v.key)||f.elements.namedItem(v.key).value)||new Set(items.map(v=>v.key)).size!==items.length)return false
   const {match:other,review}=existingOrg(items)
   if(review){
    const tax=items.some(i=>i.key==='inn'),reg=items.some(i=>i.key==='ogrn')
    const prompt=tax&&reg?t('Check tax and registration IDs · similar record','Сверьте ИНН и ОГРН · есть похожая карточка'):
     tax?t('Similar record · check the tax ID','Похожая карточка · сверьте ИНН'):
     reg?t('Similar record · check the registration ID','Похожая карточка · сверьте ОГРН'):
     t('Similar names · check the details','Одинаковые названия · проверьте реквизиты')
    notice=[notice,prompt].filter(Boolean).join(' · ')
   }
   if(other){
    el('Review').innerHTML='<div class="sdActions"><strong>'+x(savedTitle(other,items.find(v=>v.key==='companyEN')?.value))+t(' is already listed',' уже есть в списке')+'</strong>'+btn('Existing','building-2',t('Open','Открыть'))+btn('Skip','x',t('Back','Назад'))+'</div>'
    on('Existing',e=>{
     if(!e.currentTarget.isConnected||e.currentTarget!==el('Existing')||!f.isConnected||
        lock||stopped||dirty||findId||token!==epoch||!modal.open)return
     selected=other.id;active='card';home();reveal('Select')
    })
    on('Skip',()=>{if(switchParty)switchParty();else entry(f,true)})
    paint();return true
   }
   for(const v of items)f.elements.namedItem(v.key).value=v.value
   showFilled(f,{items,source,notice,needsName,compact:true},switchParty)
   return true
  }
  function showFilled(f,history,switchParty=null){
   const {items,source,notice,needsName}=history
   fills.set(f,history)
   entry(f,false)
   for(const v of items){
    const field=f.elements.namedItem(v.key)
    const section=field.closest('details')
    if(section)section.open=true
    field.closest('label').classList.add('sdChanged')
    if(v.warning){
     const issue=document.createElement('span')
     issue.textContent=issues(v.warning);issue.className='sdFieldWarning';field.after(issue)
     field.addEventListener('input',()=>issue.remove(),{once:true})
    }
   }
   dirty=true
   const namePrompt=t('Add the missing company name','Допишите название организации')
   const hasName=()=>!!(el('_company').value.trim()||el('_companyEN').value.trim())
   const message=needsName&&!hasName()?namePrompt:notice||t('Review and save','Проверьте реквизиты')
   el('Review').innerHTML='<div class="sdFoundSource">'+icon('file-check-2')+'<div><strong>'+x(message)+'</strong><small>'+x(source)+'</small></div></div>'+
    '<div class="sdCompactTools">'+(switchParty?btn('Other','arrow-left',t('Change company','Сменить компанию'),''):'')+btn('Expand','list-plus',t('All fields','Все поля'),'')+btn('UndoFill','undo-2',t('Undo fill','Отменить заполнение'),'')+'</div>'
   el('Save').lastChild.textContent=t('Add organization','Добавить организацию')
   f.classList.add('sdCompact')
   if(needsName){
    const name=el('_company'),status=el('Review').querySelector('.sdFoundSource strong')
    name.closest('label').classList.add('sdNeedsName')
    name.placeholder=t('Company name','Название организации')
    for(const field of [name,el('_companyEN')])field?.addEventListener('input',()=>{
     if(!status.isConnected)return
     status.textContent=hasName()?t('Review and save','Проверьте реквизиты'):namePrompt
    })
   }
   for(const group of f.querySelectorAll('details.sdMore')){
    group.classList.toggle('sdOptional',!group.querySelector('.sdChanged'))
   }
   // Keep the identity first in compact review, with the original input and its listeners.
   const alias=el('_companyEN').closest('label'),original=alias.parentElement
   const primary=el('_company').closest('label')
   const restoreName=()=>{if(alias.parentElement!==original)original.prepend(alias)}
   if(history.compact&&alias.classList.contains('sdChanged')){
    primary.after(alias)
    original.closest('details').classList.toggle('sdOptional',!original.querySelector('.sdChanged'))
   }
   on('Expand',()=>{
    restoreName()
    f.classList.remove('sdCompact')
    history.compact=false
    el('Expand').remove();f.querySelector('input[name=company]')?.focus()
   })
   if(!history.compact){f.classList.remove('sdCompact');el('Expand').remove()}
   const undo=(other=false)=>{
    const fields=Array.from(f.querySelectorAll('#sdFields input[name]'))
    const unchanged=new Set(items.filter(v=>!v.manual&&f.elements.namedItem(v.key).value===v.value).map(v=>v.key))
    const edited=unchanged.size!==items.length||fields.some(i=>i.value&&!unchanged.has(i.name))
    if(other&&edited&&!confirm(t('Discard your changes to these details?','Отменить ваши правки в реквизитах?')))return
    // The initial values of a resumed form include edits. A native reset
    // would bring the import back instead of clearing it.
    for(const i of fields)if(other||unchanged.has(i.name)){i.value='';i.defaultValue=''}
    fills.delete(f)
    restoreName()
    f.classList.remove('sdCompact')
    for(const node of f.querySelectorAll('.sdChanged,.sdNeedsName'))node.classList.remove('sdChanged','sdNeedsName')
    el('MissingName')?.remove()
    el('_company')?.removeAttribute('placeholder')
    el('_company')?.removeAttribute('aria-invalid')
    el('_company')?.removeAttribute('aria-describedby')
    for(const node of f.querySelectorAll('.sdFieldWarning'))node.remove()
    dirty=!other&&fields.some(i=>i.value.trim())
    entry(f,!dirty)
    if(dirty)el('Review').textContent=t('Fill undone. Your edits are still here.','Заполнение отменено. Ваши правки остались.')
    el('Import').removeAttribute('title')
    el('Import').className='primary';el('Import').textContent=t('Choose document','Загрузить реквизиты')
    if(other)switchParty()
    else reveal(dirty?'_company':'Import')
    paint()
   }
   on('UndoFill',()=>undo())
   if(switchParty)on('Other',()=>undo(true))
   const choose=t('Choose file','Выбрать файл')
   el('Import').innerHTML=icon('file-up')+'<span>'+choose+'</span>'
   el('Import').title=choose
   el('Import').className='outline'
   paint();modal.scrollTop=0
   if(needsName&&!hasName()&&!hub.inert)el('_company').focus({preventScroll:true})
  }

  function setupFind(f,request){
   const host=document.createElement('section')
   const canDictate=typeof window.nova?.voice==='function'
   host.className='sdFind'
   host.innerHTML='<div class="sdFindRow">'+(canDictate?'':icon('search'))+'<input id="sdWanted" maxlength="112" autocomplete="off" placeholder="'+t('Company name or tax ID','Название компании или ИНН')+'" aria-label="'+t('Company name or tax ID','Название компании или ИНН')+'">'+(canDictate?btn('Dictate','mic','','outline'):'')+btn('Find','search',t('Search PC','Найти на ПК'),'primary')+'</div><div class="sdFindMeta"><small>'+t('Documents, Downloads and Desktop · on this PC','Документы, Загрузки и Рабочий стол · на этом ПК')+'</small>'+btn('Folder','folder-open',t('Search in a folder','Искать в папке'),'')+'</div><div id="sdFound" aria-live="polite"></div>'
   if(request)f.prepend(host)
   else f.querySelector('.sdImport').after(host)
   const input=el('Wanted'),out=el('Found')
   if(canDictate){
    const trigger=el('Dictate')
    trigger.title=t('Dictate a company name on this PC · Russian','Продиктовать название компании на ПК · Русский')
    trigger.setAttribute('aria-label',trigger.title)
    trigger.setAttribute('aria-haspopup','dialog')
   }
   input.value=companyName(request)
   const searching=request&&/(?:найди|найти|поищи|find|search)/iu.test(request)
   if(searching)sheetNav.title().textContent=t('Company details','Реквизиты компании')
   let spokenVariant=!!(request&&origin?.spokenVariant)
   const hint=s=>{out.textContent=s}
   const reset=()=>{
    cancelFind()
    if(mic)mic.disabled=false
    input.disabled=el('Find').disabled=el('Folder').disabled=false
    el('Import').disabled=false
    if(el('Manual'))el('Manual').disabled=false
    if(el('Paste'))el('Paste').disabled=false
    out.removeAttribute('aria-busy')
   }
   // The previous results can still have pending clicks after a new search.
   const currentChoice=b=>b.isConnected&&out.contains(b)&&f.isConnected&&
    !lock&&!stopped&&!dirty&&!findId&&!voiceJob&&token===epoch&&modal.open&&
    el('Fields')?.hidden&&!b.closest('[hidden],[inert]')
   const pick=(r,index)=>{
    if(!f.isConnected||dirty||!el('Fields').hidden)return
    const item=r.matches[index]
    if(!item)return
    const {match:duplicate}=existingOrg(item.items)
    if(duplicate){
     out.innerHTML='<strong>'+x(savedTitle(duplicate,item.items.find(v=>v.key==='companyEN')?.value))+' · '+t('already in Organizations','уже в организациях')+'</strong>'+btn('Existing','building-2',t('Open','Открыть'))
     if(r.matches.length>1||r.approximate||spokenVariant){
      out.insertAdjacentHTML('beforeend',btn('ReturnMatches','arrow-left',t('Back to results','К результатам'),''))
      on('ReturnMatches',e=>{
       if(!currentChoice(e.currentTarget))return
       renderChoices(r);out.querySelectorAll('button')[index]?.focus()
      })
     }
     on('Existing',e=>{
      if(!currentChoice(e.currentTarget))return
      selected=duplicate.id;active='card';home();reveal('Select')
     })
     paint();return
    }
    host.hidden=true
    const source=item.base+'  /  '+item.name
    const notice=item.scan?t('Scan · verify before saving','Скан · сверьте цифры с оригиналом'):item.uncertain?t('Check against the source','Сверьте данные с документом'):''
    const restore=r.matches.length>1||r.approximate||spokenVariant?()=>{
     if(!f.isConnected||stopped)return
     host.hidden=false
     renderChoices(r)
     out.querySelectorAll('button')[index]?.focus()
    }:null
    if(!fillCard(f,item.items,source,notice,restore,item.partial===true))void readDetails(f,{...item,name:source})
    else if(restore&&el('Other'))el('Other').lastChild.textContent=t('Back to results','К результатам')
   }
   const renderChoices=r=>{
    out.innerHTML='<strong>'+(r.approximate?t('Similar names · choose a company','Похожие названия · выберите компанию'):t('Choose a source','Выберите источник'))+'</strong>'
    if(r.limited)out.innerHTML+='<small>'+t('Partial search. Choose a smaller folder to narrow the results.','Поиск неполный. Для уточнения выберите папку поменьше.')+'</small>'
    const names=new Set(),repeated=new Set()
    for(const match of r.matches){
     const name=orgNameKey(match.company)
     if(names.has(name))repeated.add(name)
     names.add(name)
    }
    const distinguish=v=>{
     if(!repeated.has(orgNameKey(v.company))||v.partial)return ''
     if(v.scan)return t('Check scan','Сверьте скан')
     if(v.uncertain)return t('Check document','Сверьте документ')
     const tax=v.items.filter(field=>field.key==='inn')
     if(tax.length!==1||tax[0].warning)return ''
     const num=tax[0].value.trim()
     if(!/^\d{10}(?:\d{2})?$/.test(num)||/^0+$/.test(num)||d.issue('inn',num))return ''
     return t('Tax ID ','ИНН ')+(num.length===12?'•••• '+num.slice(-4):num)
    }
    r.matches.forEach((v,i)=>{
     const b=document.createElement('button');b.type='button'
     const detail=distinguish(v)
     b.innerHTML=icon('file-text')+'<span><span class="sdChoiceName"><b>'+x(v.company)+'</b>'+(detail?'<em>'+x(detail)+'</em>':'')+'</span>'+alternate(v.company,v.items)+'<small>'+x(v.base+' / '+v.name)+'</small></span>'+icon('chevron-right')
     b.onclick=()=>{if(currentChoice(b))pick(r,i)};out.append(b)
    });paint()
   }
   // Choosing a saved record is always explicit. Never open a namesake by rank.
   function suggestSaved(query,suggestions,exact=false){
    if(!Array.isArray(suggestions)||!suggestions.length)return false
    const buttons=[]
    for(const suggestion of suggestions.slice(0,5)){
     const card=state.orgs.find(o=>o.id===suggestion.id)
     if(!card)continue
     const match=text(card,'company',!!suggestion.english)
     const title=savedTitle(card,match)
     const b=document.createElement('button')
     b.type='button';b.dataset.savedSuggestion=''
     b.innerHTML=icon('building-2')+'<span><span class="sdChoiceName"><b>'+x(title)+'</b></span><small>'+t('Open saved card','Открыть сохранённую карточку')+'</small></span>'+icon('chevron-right')
     b.onclick=()=>{
      if(!currentChoice(b)||input.value.trim()!==query)return
      selected=card.id;active='card'
      home();reveal('Select')
     }
     buttons.push(b)
    }
    if(!buttons.length)return false
    const title=document.createElement('strong')
    title.textContent=exact?t('Choose a card · check the name or tax ID','Выберите карточку · сверьте название или ИНН'):
     t('Similar names in Business · check the company','Похожие названия в «Бизнесе» · сверьте компанию')
    out.replaceChildren(title,...buttons);paint()
    return true
   }
   function offerSaved(query,suggestions){
    const key=orgNameKey(query)
    const n=key.replace(/^(?:инн|tax id)[:\s№]+/u,'').replace(/[\s-]/gu,'')
    const numeric=/^\d+$/u.test(n)
    if(numeric&&(!/^\d{10}(?:\d{2})?$/u.test(n)||/^0+$/u.test(n)||d.issue('inn',n)))return false
    const cards=state.orgs.filter(o=>numeric?o.inn===n:
     [o.company,o.companyEN].some(name=>name&&orgNameKey(name)===key))
    if(cards.length>1){
     if(!numeric&&cards.length<=5){
      const choices=cards.map(card=>({id:card.id,english:!!card.companyEN&&orgNameKey(card.companyEN)===key}))
      const labels=cards.map((card,i)=>orgNameKey(savedTitle(card,text(card,'company',choices[i].english))))
      // An ordinal is not evidence of identity. Require a visible distinction.
      const distinct=labels.map(label=>label.replace(/ · (?:№|no)\d+$/u,''))
      if(new Set(distinct).size===choices.length)return suggestSaved(query,choices,true)
     }
     hint(numeric?t('Several cards have this tax ID. Check the company name.','У нескольких карточек один ИНН. Уточните название.'):
      t('Several companies share this name. Search by tax ID.','Несколько компаний с таким названием. Уточните ИНН.'))
     return true
    }
    const card=cards[0]
    if(!card)return numeric?false:suggestSaved(query,suggestions)
    const matched=!numeric&&[card.company,card.companyEN].find(name=>name&&orgNameKey(name)===key)
    const title=savedTitle(card,matched)
    out.innerHTML='<strong>'+t('Saved in Business','Уже есть в «Бизнесе»')+'</strong>'+
     '<button id="sdSavedCard" type="button">'+icon('building-2')+'<span><span class="sdChoiceName"><b>'+x(title)+'</b></span><small>'+
     t('Open company card','Открыть карточку')+'</small></span>'+icon('chevron-right')+'</button>'
    on('SavedCard',e=>{
     if(!currentChoice(e.currentTarget)||input.value.trim()!==query)return
     selected=card.id;active='card'
     home();reveal('Select')
    })
    paint()
    return true
   }
   async function find(choose=false){
    if(voiceJob||findId||lock||dirty||!f.isConnected)return
    const query=input.value.trim()
    if(query.replace(/[^\p{L}\d]/gu,'').length<3){hint(t('Enter at least three letters or a tax ID.','Укажите хотя бы три буквы названия или ИНН.'));input.focus();return}
    // Preserve only this form's current choices, including their button handlers.
    // The result nodes are discarded on a new query, successful search or exit.
    const before=Array.from(out.childNodes)
    const restoreResults=()=>{
     if(input.value.trim()!==query||!before.length)return false
     out.replaceChildren(...before)
     return true
    }
    const turn=++findEpoch
    findId=crypto.randomUUID()
    if(mic)mic.disabled=true
    input.disabled=el('Find').disabled=el('Folder').disabled=el('Import').disabled=true
    if(el('Manual'))el('Manual').disabled=true
    if(el('Paste'))el('Paste').disabled=true
    out.setAttribute('aria-busy','true')
    out.innerHTML='<div class="sdFindMeta"><span>'+(choose?t('Checking PDFs and Word files in the selected folder…','Проверяю PDF и Word в выбранной папке…'):t('Checking local documents…','Ищу и сверяю документы…'))+'</span>'+btn('Halt','x',t('Stop','Остановить'),'')+'</div>'
    on('Halt',()=>{
     if(turn!==findEpoch||!f.isConnected||stopped)return
     reset()
     if(!restoreResults())hint(t('Search stopped.','Поиск остановлен.'))
     input.focus()
    })
    paint()
    try{
     const r=await api('orgSearch',{rev:state.rev,query,choose,id:findId})
     if(turn!==findEpoch||stopped||!f.isConnected||!modal.open)return
     reset()
     out.replaceChildren()
     if(!r){
      restoreResults()
      reveal(choose?'Folder':'Find')
      return
     }
     if(r.short){hint(t('Enter a company name or tax ID.','Введите название компании или ИНН.'));return}
     if(r.matches.length===1&&!r.approximate&&!spokenVariant){pick(r,0);return}
     const summary=t('Documents checked · ','Проверено документов · ')+r.read+'.'
     const note=r.limited?t(' Partial search. Choose a smaller folder.',' Поиск неполный. Выберите папку поменьше.'):
       r.unreadable||r.skipped?t(' Some files or folders were skipped.',' Часть файлов или папок пропущена.'):''
     if(!r.matches.length){
      if(offerSaved(query,r.savedSuggestions)){
       const info=document.createElement('small')
       info.textContent=t('No matching file found. ','Подходящий файл не найден. ')+summary+note
       out.append(info)
       return
      }
      out.innerHTML='<strong>'+(!r.folders?t('No accessible folders.','Нет доступных папок.'):t('No confirmed match','Точного совпадения нет'))+'</strong><small>'+x(summary+note)+'</small><small>'+(choose?t('Check the name or choose the document directly.','Проверьте название или загрузите нужный файл.'):t('Pick a folder to search inside documents or choose a file directly.','Выберите папку для поиска по содержимому или откройте сам файл.'))+'</small>'
      return
     }
     renderChoices(r)
    }catch{if(turn===findEpoch&&f.isConnected){reset();hint(t('Cannot complete the search. Choose a document below.','Не удалось завершить поиск. Загрузите документ ниже.'))}}
   }
   // Search stays on this card. Nothing in this path is a Home or agent prompt.
   let voiceJob=null
   const mic=el('Dictate')
   const allowed=()=>!findId&&!lock&&!dirty&&!stopped&&token===epoch&&modal.open&&
    f.isConnected&&host.isConnected&&el('Wanted')===input&&!input.disabled&&
    !input.closest('[hidden],[inert]')&&input.getClientRects().length&&
    f.classList.contains('sdStart')&&!f.classList.contains('sdPasting')&&el('Fields')?.hidden
   function voiceName(value){
    if(typeof value!=='string'||!value.trim()||value.length>190||/[\p{Cc}\p{Cf}\\/:@<>]/u.test(value))return ''
    let q=value.normalize('NFKC').trim().replace(/\s+/gu,' ')
    if(/[\p{Cc}\p{Cf}\\/:@<>]/u.test(q))return ''
    if(/(?:^|[^\p{L}])(?:не|ни|нет|без|отмена|отмени|стоп|удал\p{L}*|заплат\p{L}*|отправ\p{L}*|оплат\p{L}*|переведи|перевод|подпиш\p{L}*|передай|парол\p{L}*|пин|секрет\p{L}*|ключ\p{L}*|дневник|письмо|онлайн|интернете|сайте|сети|not|don't|cancel|delete|send|sign|pay|password|online)(?=$|[^\p{L}])/iu.test(q))return ''
    if(/(?:^|\s)(?:реквизит(?:ы|ов|ами)?|данные компании|(?:bank|company) details|инн|tax id)(?=$|[\s,—-])/iu.test(q)){
     q=companyName(q)
    }else{
     q=q.replace(/^(?:(?:пожалуйста|please)[, ]+)?(?:найди|найти|поищи|find|search)(?:\s+(?:компанию|компании|организацию|for))?(?:\s+|$)/iu,'').trim()
    }
    if(!q||q.length>112||/[\p{Cc}\p{Cf}\\/:@<>]/u.test(q))return ''
    return q
   }
   if(mic)mic.onclick=async()=>{
    if(voiceJob||mic.disabled||!allowed())return
    const job=voiceJob=crypto.randomUUID()
    const before=input.value,beforeTurn=findEpoch
    const valid=()=>voiceJob===job&&before===input.value&&beforeTurn===findEpoch&&!!allowed()
    const watcher=new MutationObserver(()=>{if(!valid())end()})
    function end(cancel=true){
     if(voiceJob!==job)return
     watcher.disconnect()
     input.removeEventListener('input',changed)
     unsubscribe()
     voiceJob=null
     mic.disabled=input.disabled;delete mic.dataset.voiceJob
     mic.removeAttribute('aria-busy')
     if(cancel)call('voice','company-cancel',job).catch(()=>{})
    }
    function changed(){end()}
    mic.dataset.voiceJob=job;mic.disabled=true
    mic.setAttribute('aria-busy','true')
    input.focus({preventScroll:true})
    input.addEventListener('input',changed)
    const unsubscribe=sheetNav.onExit(f,changed)
    watcher.observe(modal,{subtree:true,attributes:true,childList:true,attributeFilter:['open','hidden','disabled','inert','class']})
    try{
     const result=await call('voice','company-offline-ru',job)
     if(!valid())return
     end(false)
     input.focus({preventScroll:true})
     if(result==='')return
     if(!result||typeof result.company!=='string'||typeof result.search!=='boolean')throw Error('voice')
     const source=voiceName(result.company)
     const variant=!!result.variant&&result.search
     const name=variant?voiceName(result.variant):source
     if(!source||!name){
      msg(t('Check the name or type it in the search field.','Уточните название или введите его в строку поиска.'))
      return
     }
     msg('')
     if(before!==name){
      input.select()
      const replaced=document.execCommand?.('insertText',false,name)
      if(!replaced&&input.value===before&&allowed()){
       input.value=name
       input.dispatchEvent(new Event('input',{bubbles:true}))
      }
     }
     if(!allowed()||input.value!==name||findEpoch!==beforeTurn)return
     if(result.search){spokenVariant=variant;await find()}
    }catch{
     if((!voiceJob||voiceJob===job)&&allowed()){
      input.focus({preventScroll:true})
      msg(t('Local dictation unavailable. Type the name to continue.','Диктовка недоступна. Введите название с клавиатуры.'))
     }
    }finally{end(false)}
   }
   input.oninput=()=>{spokenVariant=false;hint('');msg('')}
   input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();if(!e.repeat)find()}}
   on('Find',()=>find());on('Folder',()=>find(true))
   paint()
   if(searching&&input.value)void find()
   else if(request)input.focus({preventScroll:true})
  }
  async function readDetails(f,source=null){
   if(lock)return
   const box=el('Review')
   lock=true;hub.inert=true
   const readState=el('ReadState')
   readState.textContent=source?'':t('Reading the document…','Читаю документ…')
   try{
    const result=source||await api('orgRead',{rev:state.rev})
    if(!modal.open||!f.isConnected||stopped||token!==epoch)return
    readState.textContent=''
    // A dismissed system picker must leave the previous preview and undo action intact.
    if(!result)return
    const previous=fills.get(f)
    const prior=previous&&Array.from(box.childNodes)
    box.replaceChildren()
    // The file may contain several organizations. Keep search results in the
    // same form while reviewing, but never create two Open-existing actions.
    if(el('Found')?.querySelector('#sdExisting'))el('Found').replaceChildren()
    if(f.querySelector('.sdFind'))f.querySelector('.sdFind').hidden=!!source||dirty
    if(dirty)f.classList.remove('sdCompact')
    function cancel(){
     msg('');box.replaceChildren();readState.textContent=''
     if(previous){
      box.append(...prior)
      f.classList.toggle('sdCompact',previous.compact)
     }
     if(!dirty&&f.querySelector('.sdFind'))f.querySelector('.sdFind').hidden=false
     el('Import').focus()
    }
    function parties(){
     msg('')
     box.innerHTML='<strong>'+t('Which organization do you need?','Какую организацию выбрать?')+'</strong><small>'+x(result.name)+'</small><div id="sdParties"></div><div class="sdActions">'+btn('Skip','x',t('Cancel','Отмена'))+'</div>'
     const grid=el('Parties')
     for(const company of result.groups){
      const button=document.createElement('button')
      button.type='button'
      button.innerHTML=icon('building-2')+'<span><b>'+x(company.name)+'</b>'+alternate(company.name,company.items)+'<small>'+x(company.identifier?label(company.identifierKey)+' · '+company.identifier:t('Fields found · ','Найдено полей · ')+company.items.length)+'</small></span>'+icon('chevron-right')
      button.onclick=()=>{if(f.isConnected&&button.isConnected){review(company.items,company.name);el('Other')?.focus({preventScroll:true})}}
      grid.append(button)
     }
     on('Skip',cancel);paint()
     grid.firstElementChild?.focus({preventScroll:true})
    }
    if(previous&&(result.ambiguous||!result.groups?.length&&!result.items?.length)){
     cancel()
     readState.textContent=t('No clear match in the new document. Your draft is unchanged.','Не удалось выделить реквизиты из нового файла. Черновик не изменён.')
     return
    }
    if(result.ambiguous){
     box.textContent=t('Could not separate the organizations. Try one company per file or enter the details manually.','Не удалось разделить реквизиты. Выберите файл одной компании или введите данные вручную.')
     return
    }
    function review(items,company='',recheck=false){
      box.replaceChildren()
      msg('')
      // Only a blank form and a single value per field can use one-step review.
      // Keep ambiguous or conflicting values in the explicit selection view.
      if(!recheck&&!result.ambiguous&&(!result.uncertain||company||result.scan||items.filter(v=>v.key==='company').length===1)&&
       fillCard(f,items,result.name,result.scan?t('Scan · verify the numbers','Скан · сверьте цифры с оригиналом'):
        result.uncertain?t('Review against the document','Сверьте данные с документом'):'',company?parties:null,!company&&!result.uncertain&&!result.scan))return
      const candidates=new Map()
     for(const row of items){
      if(!f.elements.namedItem(row.key))continue
      const list=candidates.get(row.key)||[]
      list.push(row);candidates.set(row.key,list)
     }
     if(!candidates.size){
      box.textContent=result.scan?t('No details recognized. Try a clear scan of just the company details page, or enter them manually. Up to 5 scanned pages per file.','Реквизиты не распознаны. Загрузите чёткий скан одной страницы с реквизитами или введите их вручную. Распознаём до 5 страниц в одном файле.'):
       t('No details found. Try a text PDF, a DOCX file or enter details manually.','Реквизиты не найдены. Попробуйте текстовый PDF, DOCX или введите данные вручную.')
      return
     }
     const many=['company','companyEN','inn','ogrn'].some(k=>candidates.get(k)?.length>1)
     const differs=(key,existing=f.elements.namedItem(key)?.value||'')=>{
      const same=s=>String(s).trim().normalize('NFKC').replace(/\s+/gu,' ').toLowerCase()
      return !!(existing&&candidates.has(key)&&!candidates.get(key).some(r=>same(r.value)===same(existing)))
     }
     const identity=()=>JSON.stringify(['company','companyEN','inn','ogrn','bank','account','bic','iban','correspondent'].map(k=>f.elements.namedItem(k)?.value||''))
     const initialIdentity=identity()
     const mismatch=['company','companyEN','inn','ogrn'].some(k=>differs(k))
     const banking=['account','iban','bank','bic','correspondent']
     const checkBank=banking.some(k=>differs(k)||candidates.get(k)?.length>1&&k!=='account'&&k!=='iban')
     const caution=recheck||mismatch||many||result.uncertain||result.scan
     const hint=mismatch?t('The company name or ID differs. Verify the organization before selecting values.','Название или номер отличаются от введённых. Сверьте организацию и отметьте нужные поля.'):
      many?t('Several companies may be listed. Select fields for one company.','Возможно, в файле несколько компаний. Выберите данные одной организации.'):
      result.scan?t('Check the scan for reading errors. Select only verified values.','Сверьте распознанный текст со сканом. Отметьте проверенные поля.'):
      result.uncertain?t('Check each field against the original. Select only values for this company.','Сверьте поля с документом и отметьте данные только этой компании.'):
      checkBank?t('The bank details vary. Select the matching fields yourself.','Банковские реквизиты различаются. Выберите подходящие вручную.'):
      t('Review the selected fields.','Проверьте отмеченные поля.')
     const wrap=document.createElement('div')
     wrap.className='sdCandidates'
     box.innerHTML=(company?'<div class="sdActions"><strong>'+x(company)+'</strong>'+btn('Other','arrow-left',t('Switch company','Сменить организацию'))+'</div>':'<strong>'+x(result.name)+(result.scan?' · OCR':'')+'</strong>')+
      '<small'+(mismatch||caution||checkBank?' class="sdReviewNote"':'')+'>'+hint+'</small>'
     if(company)on('Other',parties)
     const pending=[]
     for(const [key,list] of candidates){
      const target=f.elements.namedItem(key)
      const group=document.createElement('fieldset')
      const current=target.value,legend=document.createElement('legend')
      legend.textContent=label(key)
      group.append(legend)
      if(current||list.length>1){
       const hint=document.createElement('small')
       hint.textContent=current?t('Current · ','Сейчас · ')+current:t('Choose one or skip','Выберите один или пропустите')
       group.append(hint)
      }
      const choices=[]
      for(const row of list){
       const line=document.createElement('label'),choice=document.createElement('input'),value=document.createElement('span')
       choice.type='checkbox'
       choice.value=row.value
       choice.checked=!current&&!caution&&(!checkBank||!banking.includes(key))&&list.length===1&&!row.warning
       choice.onchange=()=>{if(choice.checked)for(const other of choices)if(other!==choice)other.checked=false}
       choices.push(choice)
       value.textContent=row.value
       if(row.warning){
        const note=document.createElement('small')
        note.textContent=issues(row.warning);note.className='sdWarning';value.append(note)
       }
       line.append(choice,value);group.append(line)
      }
      wrap.append(group)
      pending.push({target,choices,current})
     }
     box.append(wrap)
     box.insertAdjacentHTML('beforeend','<div class="sdActions">'+btn('Skip','x',t('Cancel','Отмена'))+btn('Apply','check',t('Fill selected fields','Заполнить выбранные поля'),'primary')+'</div>')
     on('Skip',cancel)
     function count(){
      const n=pending.filter(p=>p.choices.some(o=>o.checked)).length
      const apply=el('Apply')
      apply.disabled=!n
      apply.lastChild.textContent=t('Fill selected fields','Заполнить поля')+(n?' · '+n:'')
     }
     wrap.addEventListener('change',count);count()
     on('Apply',()=>{
      if(initialIdentity!==identity()){
       review(items,company,true)
       const hint=document.createElement('small')
       hint.className='sdReviewNote';hint.tabIndex=-1
       hint.textContent=t('The form changed. Select fields again before filling.','Данные в форме изменились. Заново отметьте нужные поля.')
       box.prepend(hint);hint.focus()
       return
      }
      let n=0
      const applied=[],wasDirty=dirty
      for(const {target,choices,current} of pending){
       const select=choices.find(o=>o.checked);if(!select)continue
       if(!select.value||target.value!==current||target.value===select.value)continue
       applied.push({target,current,inserted:select.value,highlight:target.closest('label').classList.contains('sdChanged')})
       target.value=select.value;const section=target.closest('details');if(section)section.open=true;target.closest('label').classList.add('sdChanged');n++
      }
      msg('')
      if(!n&&previous){cancel();return}
      if(n){dirty=true;entry(f,false);fills.delete(f)}
      box.textContent=n?t('Filled '+n+' fields. Review and save below.','Заполнено полей · '+n+'. Сверьте данные и нажмите «Сохранить».'):t('No fields changed.','Поля не изменены.')
      if(n){
       const snapshot=JSON.stringify([...new FormData(f)])
       box.insertAdjacentHTML('beforeend','<div class="sdActions">'+btn('UndoFill','undo-2',t('Undo fill','Отменить заполнение'))+'</div>')
       on('UndoFill',()=>{
        const changed=JSON.stringify([...new FormData(f)])!==snapshot
        let preserved=0
        for(const {target,current,inserted,highlight} of applied){
         if(target.value!==inserted){preserved++;continue}
         target.value=current;target.closest('label').classList.toggle('sdChanged',highlight)
        }
        dirty=wasDirty||changed
        if(previous){fills.set(f,previous);cancel();return}
        if(!dirty&&f.dataset.entry==='new')entry(f,true)
        box.textContent=preserved?t('Reverted. Your edits are still here.','Заполнение отменено. Ваши правки сохранены.'):t('Fill undone.','Заполнение отменено.')
        el('Import').focus()
       })
       paint()
      }
      el('Import').focus({preventScroll:true})
      modal.scrollTop=0
     })
     paint()
    }
    if(result.groups?.length)parties()
    else review(result.items)
   }catch{readState.textContent=t('Unable to read the new file. Check its format, size or password protection.','Новый файл не прочитан. Проверьте формат, размер и защиту паролем.')}
   finally{lock=false;hub.inert=false;if(f.isConnected)(el('Parties')?.firstElementChild||f.querySelector('.sdNeedsName input')||el('Import')).focus({preventScroll:true})}
  }
  function form(employee,record,resume=null,withSignature=false){
   cancelFind()
   // Editing an existing employee or company reopens its unfinished work.
   // New records get independent drafts. No unrelated draft is displaced.
   if(!resume&&record)resume=drafts.find(d=>d.employee===employee&&d.record===record.id&&d.org===(employee?org.id:record.id))
   const conflicts=[]
   const restoreFill=!employee&&!record&&resume?.fill
   editBase=null
   if(resume){
    withSignature=resume.withSignature
    drafts=drafts.filter(d=>d!==resume)
    const previous=resume.base
    resume={...resume.values}
    if(record&&previous){
     for(const name of Object.keys(resume)){
      const current=record[name]||''
      if(resume[name]===previous[name])resume[name]=current
      else if(current!==previous[name]&&resume[name]!==current)conflicts.push({name,current,before:previous[name]})
     }
    }
   }
   prevScroll=modal.scrollTop;returnFocus=document.activeElement?.id?.slice(2)
   sheetNav.title().textContent=employee?(record?t('Edit employee','Изменить сотрудника'):t('New employee','Новый сотрудник')):record?t('Edit organization','Изменить организацию'):t('Add organization','Добавить организацию')
   dirty=false;msg('');el('Nav').innerHTML=''
   const groups=employee?[[t('Employee','Сотрудник'),['name','position']],[t('Contacts and English spelling','Контакты и имя на английском'),['nameEN','positionEN','email','phone']]]:
    [[t('Main details','Основные данные'),['company','inn','address','director','phone','email']],
     [t('Bank details','Банковские реквизиты'),['bank','account','bic','iban','correspondent']],
     [t('Registration and website','Регистрация и сайт'),['country','kpp','ogrn','website']],
     [t('English spelling','Названия на английском'),['companyEN','addressEN','directorEN','bankEN']]]
   const fresh=!employee&&!record&&(!resume||restoreFill)
   const inline=employee&&el('Team')
   if(inline){
    for(const n of hub.querySelectorAll('#sdList>section:not(#sdTeam),.orgFiles,.orgFoot,.sdTools'))n.inert=true
    el('Team').classList.add('orgEditing')
   }
   ;(inline||content).innerHTML='<form id="sdForm" autocomplete="off">'+(employee?'':importTools())+
   (fresh?'<div class="sdChoices"><button type="button" class="sdManual" id="sdPaste" aria-expanded="false" aria-controls="sdPasteBox">'+icon('clipboard')+'<span>'+t('Paste details','Вставить реквизиты')+'</span>'+icon('chevron-right')+'</button><button type="button" class="sdManual" id="sdManual" aria-controls="sdFields">'+icon('pen-line')+'<span>'+t('Enter details manually','Ввести вручную')+'</span>'+icon('chevron-right')+'</button></div>'+
    '<section id="sdPasteBox" hidden><label for="sdRaw">'+icon('clipboard')+t('Details from a message or email','Реквизиты из письма или сообщения')+'</label>'+
    '<small>'+t('Processed on this PC. Review the fields before saving.','Обработка на этом ПК. Перед сохранением вы увидите заполненные поля.')+'</small>'+
    '<textarea id="sdRaw" rows="7" autocomplete="off" spellcheck="false" aria-describedby="sdTextHint" placeholder="'+t('Company name, tax ID, bank details…','Название организации, ИНН, банк, счёт…')+'"></textarea>'+
    '<small id="sdTextHint" role="status"></small><div class="sdActions"><small>Ctrl + Enter</small>'+btn('FillText','check',t('Fill details','Заполнить поля'),'primary')+'</div></section>':'')+
   '<div id="sdFields">'+groups.map(([s,keys],i)=>{
    const grid='<div class="sdGrid">'+keys.map(k=>input(k,resume?.[k]??record?.[k])).join('')+'</div>'
    return i?'<details class="sdMore" '+(keys.some(k=>resume?.[k]||record?.[k])?'open':'')+'><summary>'+s+'</summary>'+grid+'</details>':(inline?'<h3 class="orgEditingFor" title="'+x(orgLabel(org))+'">'+icon('building-2')+'<span>'+x(orgLabel(org))+'</span></h3>':'<h3>'+s+'</h3>')+grid
   }).join('')+
   '<small>'+t('One name is enough. The second spelling is optional.','Достаточно одного названия или имени. Второй язык по желанию.')+'</small><div class="sdActions"><small id="sdFormStatus" role="status"></small>'+btn('Cancel','arrow-left',t('Back','Назад'))+btn('Save','check',t('Save','Сохранить'),'primary')+'</div></div></form>'
   on('Cancel',returnToList)
   const f=el('Form')
   // Tab and Shift+Tab must keep the label and the field above the fixed save bar.
   f.addEventListener('focusin',({target})=>{
    if(!target.matches('#sdFields input,#sdFields summary'))return
    requestAnimationFrame(()=>{
     if(stopped||!modal.open||!f.isConnected||document.activeElement!==target)return
     const header=modal.querySelector(':scope > .flex:first-child'),bar=el('Save').parentElement
     const top=(header||modal).getBoundingClientRect()
     const low=modal.getBoundingClientRect().bottom-12
     const end=getComputedStyle(bar).position==='sticky'?Math.min(low,bar.getBoundingClientRect().top-8):low
     const start=header?top.bottom+7:top.top+8
     const rect=target.getBoundingClientRect(),label=target.closest('label')?.getBoundingClientRect()
     const first=label&&rect.bottom-label.top<=end-start?label.top:rect.top
     if(rect.bottom>end)modal.scrollTop+=Math.ceil(rect.bottom-end)
     else if(first<start)modal.scrollTop-=Math.ceil(start-first)
    })
   })
   if(record)editBase=Object.fromEntries(Array.from(f.querySelectorAll('#sdFields input[name]'),i=>[i.name,record[i.name]||'']))
   // Unrelated changes keep the draft usable. For a concurrent change to
   // the very same field show both values and require one explicit choice.
   for(const {name,current,before} of conflicts){
    const field=f.elements.namedItem(name),row=field.closest('label'),section=row.closest('details')
    editBase[name]=before
    if(section)section.open=true
    const note=document.createElement('div')
    note.className='sdConflict';note.dataset.field=name
    const desc=document.createElement('small')
    desc.id='sdConflict_'+name
    desc.textContent=t('Saved value changed · ','В карточке новое значение · ')+(current||t('Empty','Пусто'))
    field.setAttribute('aria-describedby',desc.id)
    const saved=document.createElement('button'),mine=document.createElement('button')
    saved.type=mine.type='button'
    mine.textContent=t('Keep my edit','Оставить моё')
    saved.textContent=t('Use saved','Взять из карточки')
    const resolve=()=>{
     editBase[name]=current
     field.removeAttribute('aria-describedby');note.remove();field.removeEventListener('input',resolve)
     if(!f.querySelector('.sdConflict'))msg('')
    }
    field.addEventListener('input',resolve)
    saved.onclick=()=>{field.value=current;resolve();field.focus()}
    mine.onclick=()=>{resolve();field.focus()}
    const cell=document.createElement('div')
    cell.className='sdConflictCell'
    row.before(cell)
    note.append(desc,mine,saved);cell.append(row,note)
   }
   const clearMissing=()=>{
    el('MissingName')?.remove()
    const input=f.querySelector('[aria-describedby="sdMissingName"]')
    input?.removeAttribute('aria-invalid');input?.removeAttribute('aria-describedby')
   }
   f.oninput=e=>{
    if(e.target.name)dirty=true
    if(['name','nameEN','company','companyEN'].includes(e.target.name)&&e.target.value.trim())clearMissing()
   }
   if(employee&&withSignature){
    f.dataset.sign='yes'
    el('Save').lastChild.textContent=t('Save and choose signature','Сохранить и выбрать подпись')
   }
   f.dataset.kind=employee?'person':'org';f.dataset.record=record?.id||''
   if(fresh&&!origin?.importDetails&&typeof withApps!=='undefined'&&withApps){
    setupFind(f,'')
   }
   if(fresh){
    f.dataset.entry='new';entry(f,true);setupPaste(f)
    on('Manual',()=>{
     if(lock||el('Skip'))return
     entry(f,false);el('Review').replaceChildren();el('ReadState').textContent=''
     el('_company').focus();modal.scrollTop=0
    })
   }
   dirty=!!resume
   if(restoreFill){
    const {source,notice,needsName,fields,compact}=restoreFill
    const items=fields.map(v=>({...v,value:f.elements.namedItem(v.key).value}))
    showFilled(f,{items,source,notice,needsName,compact})
   }
   if(!employee)on('Import',()=>readDetails(f))
   f.onsubmit=e=>{e.preventDefault();if(currentControl('Form',f))el('Save').click()}
   on('Save',()=>{
    if(lock||!f.isConnected||el('Fields').hidden)return
    if(el('Skip')){(el('Parties')?.firstElementChild||el('Review').querySelector('input')||el('Skip')).focus();msg(t('Apply the selected fields or cancel the preview first.','Заполните выбранные поля или отмените просмотр.'));return}
    const conflict=f.querySelector('.sdConflict')
    if(conflict){
     const group=conflict.closest('details');if(group)group.open=true
     msg(t('Choose which updated value to keep.','Выберите, какое значение оставить.'))
     conflict.querySelector('button').focus();return
    }
    const values=Object.fromEntries(new FormData(f)),k=employee?'name':'company'
    if(!values[k]?.trim()&&!values[k+'EN']?.trim()){
     clearMissing()
     if(!el('_'+k).getClientRects().length)el('Expand')?.click()
     const input=el('_'+k),note=document.createElement('span')
     note.id='sdMissingName';note.setAttribute('role','alert')
     note.textContent=employee?t('Enter the employee’s name.','Укажите имя сотрудника.'):t('Enter the company name.','Укажите название организации.')
     input.setAttribute('aria-invalid','true');input.setAttribute('aria-describedby',note.id)
     input.after(note);reveal('_'+k)
     return
    }
    const errors=Object.keys(values).filter(k=>values[k]&&pdfContract.fields[k]&&d.issue(k,values[k]))
    if(errors.length&&!confirm(t('Check these fields before use. Save anyway? ','Проверьте эти поля перед использованием. Всё равно сохранить? ')+errors.map(label).join(', ')))return
    run(employee?'person':'org',{values,person:employee?record?.id:null,org:employee?org.id:record?.id},()=>{
      active='people'
      if(!employee){
       selected=record?.id||state.orgs.at(-1).id
       return ()=>reveal(record?'Edit':'Employee')
      }
      signer=record?.id||state.orgs.find(o=>o.id===org.id)?.people.at(-1)?.id
      return ()=>{
       const index=org.people.findIndex(p=>p.id===signer)
       if(index<0)return
       if(f.dataset.sign!=='yes')return reveal('E'+index)
       el('SignerBox').dataset.justSaved='yes'
       el('Upload'+index)?.click()
      }
     })
   })
   paint();sheetNav.refresh();modal.scrollTop=0
   const focus=fresh&&!resume?el('Import'):Array.from(f.querySelectorAll('#sdFields input')).find(i=>i.getClientRects().length)
   ;(focus||el('Import'))?.focus({preventScroll:true})
  }
  function home(){
   cancelFind()
   sheetNav.title().textContent=origin?.business?t('Business','Бизнес'):t('Organizations','Организации')
   modal.scrollTop=0
   dirty=false;msg('')
   org=state.orgs.find(o=>o.id===selected)||state.orgs[0]
   const nav=el('Nav')
   nav.innerHTML=(org?'<select id="sdSelect" aria-label="'+t('Company','Организация')+'">'+picker+state.orgs.map(o=>companyOption(o.id,orgLabel(o))).join('')+'</select>':'<strong>'+t('Organizations','Организации')+'</strong>')+
    btn('New','plus',t('Add company','Добавить организацию'),'outline')+
    (org&&(!origin?.back||origin?.business)?btn('Brief','calendar-days',t('Brief','Сводка'),'outline')+btn('Money','wallet',t('Money','Деньги'),'outline'):'')
   on('Money',()=>{
    const id=org.id
    stop()
    BusinessHub.open('bank',{company:id,back:()=>open({business:true,selected:id})})
   })
   on('Brief',()=>{
    const id=org.id
    stop()
    BusinessHub.open('',{company:id,back:()=>open({business:true,selected:id})})
   })
   on('New',()=>form(false))
   showDrafts(nav)
   if(org){
    el('Select').value=org.id
    el('Select').title=orgLabel(org)
    el('Select').onchange=e=>{
      const node=e.currentTarget
      if(!currentControl('Select',node)||!state.orgs.some(o=>o.id===node.value)){
       node.value=org.id
       return
      }
      selected=node.value;signer='';home();reveal('Select')
     }
   }
   content.innerHTML='<div class="sdTools">'+btn('PDF','file-pen-line',t('Open PDF','Открыть PDF'))+btn('Contract','file-check',t('Fill contract','Заполнить договор'))+btn('Compare','columns-2',t('Compare','Сравнить'))+btn('Mark','stamp',t('Sign or stamp','Подпись и печать'))+'</div>'
   for(const [k,cmd] of Object.entries({PDF:'',Contract:t('Fill contract','Заполни договор'),Compare:t('Compare contracts','Сравни договоры'),Mark:t('Sign document','Подпиши документ')}))on(k,()=>{
    stop();modal.close()
    singularPDF.open(cmd,org?.id,()=>open({...origin,selected:org?.id,active}))
   })
   if(!org){
    content.insertAdjacentHTML('beforeend','<div class="sdEmpty">'+icon('building-2')+'<h3>'+t('Your first organization','Первая организация')+'</h3><small>'+t('Keep company details, employees and documents together. Reuse them in your contracts.','Сохраните реквизиты, сотрудников и документы. Live предложит их при заполнении договора.')+'</small>'+btn('Start','plus',t('Add organization','Добавить организацию'),'primary')+'</div>')
    on('Start',()=>form(false));paint();return
   }
   const docs=org.files.filter(f=>f.kind==='doc')
   const captions=d.documentLabels(docs,en())
   content.insertAdjacentHTML('beforeend','<section id="sdList" class="orgBoard"></section>')
   const remove=(op,args)=>{
    const file=org.files.find(f=>f.id===args.id)
    if(op==='removeFile'&&!file)return
    if(file&&org.business?.routes?.some(r=>r.file===file.id||r.steps.some(s=>s.proof===file.id))){
     msg(t('This file is part of an approval. Keep it with the record.','Файл участвует в согласовании. Удалить его отдельно нельзя.'))
     return
    }
    const ask=op==='removeOrg'?
     (org.business?t('Delete this organization, its stored documents, payment history, deadlines and approvals from this PC? Export copies first.','Удалить организацию, её документы, историю платежей, сроки и согласования с этого ПК? Сначала сохраните нужные копии.'):
      t('Delete this company, its employees and all its files from this PC? Export copies first.','Удалить организацию, сотрудников и все её файлы с этого ПК? Сначала сохраните нужные копии.')):
     file.kind==='signature'?t('Remove this signature image?','Удалить изображение подписи?'):
     file.kind==='seal'?t('Remove this seal image?','Удалить изображение печати?'):
     t('Remove the local copy of this file?','Удалить локальную копию файла?')
    const employee=file?.person&&org.people.find(p=>p.id===file.person)
    const detail=[orgLabel(org),employee&&d.staffLabel(employee,org.people,en(),true),file?.name,captions.get(file?.id)?.detail].filter(Boolean).join('\n')
    if(confirm(ask+'\n\n'+detail)){
     const focus=!file?(state.orgs.length>1?'Select':'New'):
      file.kind==='doc'?(docs.length>6?'DocumentSearch':'AddFile'):
      employee?'Upload'+org.people.indexOf(employee):'UploadSeal'
     run(op,{...args,confirm:true},null,focus)
    }
   }
   const del=(k,op,args)=>on(k,()=>remove(op,args))
   function hasSpace(){
    if(org.files.length<200)return true
    msg(t('This company has 200 files. Save a copy and remove an unused file before adding another.','У организации уже 200 файлов. Сохраните копию и уберите ненужный файл перед добавлением нового.'))
    return false
   }
   function asset(emp,i){
    const v=org.files.find(f=>f.kind===(emp?'signature':'seal')&&f.person===emp?.id)
    add('<div class="sdActions sdAsset"><label>'+t('Width, cm','Ширина, см')+'<input id="sdCm'+i+'" type="number" min="0.5" max="18" step="0.1" value="'+(v?.cm||(emp?3:4))+'"></label>'+
     btn('Upload'+i,'upload',v?t('Replace','Заменить'):emp?t('Upload signature','Добавить подпись'):t('Upload seal','Загрузить печать'))+
     (v?'<small>'+x(v.name)+'</small>'+btn('Drop'+i,'trash-2',t('Remove','Убрать')):'')+'</div>')
    on('Upload'+i,()=>{
     if(!v&&!hasSpace())return
     const cm=Number(el('Cm'+i).value)
     if(!Number.isFinite(cm)||cm<.5||cm>18||!el('Cm'+i).validity.valid)return msg(t('Choose 0.5–18 cm.','Укажите от 0,5 до 18 см.'))
     if(v){
      const ask=emp?t('Replace this signature image?','Заменить изображение подписи?'):t('Replace this seal image?','Заменить изображение печати?')
      const detail=[orgLabel(org),emp&&d.staffLabel(emp,org.people,en(),true),v.name].filter(Boolean).join('\n')
      if(!confirm(ask+'\n\n'+detail))return
     }
     run('mark',{person:emp?.id,kind:emp?'signature':'seal',cm},null,'Upload'+i)
    })
     if(v){
      del('Drop'+i,'removeFile',{id:v.id})
      const input=el('Cm'+i)
      input.parentNode.insertAdjacentHTML('afterend',btn('Size'+i,'check',t('Save width','Сохранить размер'),'primary'))
      const apply=el('Size'+i)
      apply.hidden=true
      input.oninput=()=>{apply.hidden=input.valueAsNumber===v.cm}
      on('Size'+i,()=>{
       const cm=input.valueAsNumber
       if(!Number.isFinite(cm)||cm<.5||cm>18||!input.validity.valid)return msg(t('Choose 0.5–18 cm.','Укажите от 0,5 до 18 см.'))
       run('markSize',{id:v.id,cm},null,'Cm'+i)
      })
     }
   }
   let list=el('List')
   const add=s=>list.insertAdjacentHTML('beforeend',s)
   const card=(id,i,title,aside='',art='')=>'<section class="orgTile" id="sd'+id+'">'+art+'<div class="orgHead"><h3>'+icon(i)+x(title)+'</h3>'+aside+'</div></section>'
   const drawing=sign=>'<svg class="orgDrawing" viewBox="0 0 124 72" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(sign?
    '<path d="M6 48C31 47 64 9 44 12C26 16 15 67 37 52Q55 40 56 24L45 56C60 35 65 31 63 42S69 46 72 41S72 48 78 46Q92 37 114 37M14 60Q55 52 96 53"/><path d="M69 28l2 -3"/>' :
    '<g transform="rotate(-15 65 36)"><circle cx="65" cy="36" r="31"/><circle cx="65" cy="36" r="26" stroke-dasharray=".6 4.85"/><circle cx="65" cy="36" r="21.5" stroke-width="1.25"/><path d="M55 36l7 7 13-14"/></g>')+'</svg>'
   const docsPanel='<section class="orgFiles" id="sdPapers"></section>'
   list.innerHTML=card('Details','building-2',t('Details','Реквизиты'),btn('Edit','pencil',t('Edit','Изменить'),''))+
    card('Team','users',t('Employees','Сотрудники')+' · '+org.people.length,btn('Employee','user-plus',org.people.length?t('Add','Добавить'):t('Add employee','Добавить сотрудника'),''))+
    card('Sign','pen-line',t('Signature','Подпись'),' ',drawing(true))+
    card('Stamp','stamp',t('Seal','Печать'),' ',drawing(false))
   list.insertAdjacentHTML('afterend','<small class="orgHint">'+t('Only authorized images · PNG or JPEG up to 10 MB. Images can be extracted from a signed PDF.','Только разрешённые изображения · PNG или JPEG до 10 МБ. Картинку из PDF можно извлечь.')+'</small>'+docsPanel)
   content.append(content.querySelector('.sdTools'))
   const mini=(id,i,label)=>'<button type="button" class="orgIcon" id="sd'+id+'" title="'+x(label)+'" aria-label="'+x(label)+'">'+icon(i)+'</button>'
   list=el('Details')
   const values=Object.entries(org).filter(([k,v])=>k!=='id'&&typeof v==='string'&&v)
   const pairs=values.map(([k,v])=>{
    const warn=pdfContract.fields[k]&&issues(d.issue(k,v))
    return '<div class="sdPair"><small>'+x(label(k))+'</small><span>'+x(v)+(warn?'<em>'+x(warn)+'</em>':'')+'</span></div>'
   })
   add('<div class="orgScroll">'+pairs.join('')+'</div>')
   on('Edit',()=>form(false,org))
   list=el('Team')
   on('Employee',()=>form(true))
   if(!org.people.length){
    add('<p>'+t('Add an employee to reuse their name, role and signature in documents.','Имя, должность и подпись сотрудника можно будет подставлять в документы.')+'</p>')
   }else{
    add('<div id="sdRoster" class="orgScroll"></div>')
    list=el('Roster')
    org.people.forEach((p,i)=>{
     const name=text(p,'name'),position=text(p,'position'),full=d.staffLabel(p,org.people,en(),true)
     const plain=[name,position].filter(Boolean).join(' · ')
     const number=full.startsWith(plain+' · №')?full.slice(plain.length+3):''
     const role=[number,position||p.email].filter(Boolean).join(' · ')
     add('<div class="orgRow"><button type="button" id="sdE'+i+'" title="'+x(t('Edit ','Изменить ')+full)+'"><span class="orgAvatar" aria-hidden="true">'+x(name.split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase())+'</span><span><b>'+x(name)+'</b>'+(role?'<small>'+x(role)+'</small>':'')+'</span>'+icon('pencil')+'</button>'+mini('D'+i,'trash-2',t('Remove ','Удалить ')+full)+'</div>')
     on('E'+i,()=>form(true,p))
     on('D'+i,()=>{
      if(org.business?.routes?.some(r=>!r.closed&&!r.rejected&&r.steps.some(s=>s.person===p.id))){
       msg(t('Finish or stop the active approval before removing this employee.','Сначала завершите или остановите согласование с этим сотрудником.'))
       return
      }
      const signed=org.files.some(f=>f.person===p.id&&f.kind==='signature')
      const ask=signed?t('Remove this employee and their stored signature from this PC?','Удалить сотрудника и сохранённое изображение подписи с этого ПК?'):t('Remove this employee?','Удалить сотрудника?')
      if(confirm(ask+'\n\n'+full))run('removePerson',{person:p.id,confirm:true},null,'Employee')
     })
    })
   }
   function renderSign(){
    const person=org.people.find(p=>p.id===signer)||org.people[0]
    list=el('Sign')
    list.querySelector('.orgBody')?.remove()
    add('<div class="orgBody" id="sdSignerBox"></div>')
    list=el('SignerBox')
    if(!person){
     add('<p>'+t('Select an employee first.','Подпись привязывается к сотруднику.')+'</p>'+btn('SignerAdd','pen-line',t('Set up signature','Настроить подпись')))
     on('SignerAdd',()=>form(true,null,null,true))
    }else{
     add(org.people.length>1?'<select id="sdSigner" aria-label="'+t('Signer','Кто подписывает')+'">'+picker+org.people.map(p=>staffOption(p,org.people)).join('')+'</select>':'<b class="orgOwner" title="'+x(text(person,'name'))+'">'+x(text(person,'name'))+'</b>')
     if(el('Signer')){
      el('Signer').value=person.id
      el('Signer').title=d.staffLabel(person,org.people,en())
      el('Signer').onchange=e=>{
       const node=e.currentTarget
       if(!currentControl('Signer',node)||!org.people.some(p=>p.id===node.value)){
        node.value=person.id
        return
       }
       signer=node.value;renderSign();paint();el('Signer').focus({preventScroll:true})
      }
     }
     asset(person,org.people.indexOf(person))
    }
   }
   renderSign()
   list=el('Stamp')
   add('<div class="orgBody"><b class="orgOwner" title="'+x(orgLabel(org))+'">'+x(orgLabel(org))+'</b></div>')
   list=list.querySelector('.orgBody')
   asset(null,'Seal')
   list=el('Papers')
   // Keep the folder and search on the current card only. Never search file contents.
   if(papers.owner!==org.id)papers={owner:org.id,folder:'charter',query:'',page:0}
   const limit=5,tools=docs.length>limit
   if(!tools){papers.page=0;papers.query=''}
   const heading=t('Documents','Документы')+' · '+docs.length
   const search=t('File name or folder','Название файла или папки')
   add('<div class="sdActions"><strong>'+icon('folder')+heading+'</strong>'+
    '<label class="sdFolder"><span>'+t('Save in','В папку')+'</span><select id="sdGroup" aria-label="'+t('Folder for new files','Папка для новых файлов')+'">'+picker+Object.entries(groups).map(([k,v])=>option(k,v)).join('')+'</select></label>'+
    btn('AddFile','paperclip',t('Attach file','Прикрепить файл'))+'</div>')
   el('Group').value=papers.folder
   el('Group').onchange=e=>{
    const node=e.currentTarget
    if(!currentControl('Group',node)||!Object.hasOwn(groups,node.value)){node.value=papers.folder;return}
    papers.folder=node.value
   }
   on('AddFile',()=>hasSpace()&&run('attach',{group:papers.folder},()=>{
    papers.page=0;papers.query=''
   },'AddFile'))
   if(tools){
    add('<div class="sdPaperTools"><label>'+icon('search')+'<input id="sdDocumentSearch" type="search" maxlength="155" autocomplete="off" spellcheck="false" placeholder="'+t('File or folder','Файл или папка')+'" aria-label="'+search+'" value="'+x(papers.query)+'"></label>'+
     '<div class="sdPaperNav"><small role="status" id="sdFileRange"></small>'+
     mini('FilePrev','chevron-left',t('Previous documents','Предыдущие документы'))+
     mini('FileNext','chevron-right',t('Next documents','Следующие документы'))+'</div></div>')
   }
   const sorted=docs.slice().sort((a,b)=>(b.when||0)-(a.when||0))
   add('<div id="sdFileRows"'+(tools?' class="sdPages"':'')+'></div>')
   function paintFiles(){
    const terms=d.norm(papers.query).split(/\s+/u).filter(Boolean)
    const visible=terms.length?sorted.filter(f=>{
     const haystack=d.norm(f.name+' '+captions.get(f.id).short)
     return terms.every(q=>haystack.includes(q))
    }):sorted
    papers.page=Math.max(0,Math.min(papers.page,Math.ceil(visible.length/limit)-1))
    const start=papers.page*limit,rows=visible.slice(start,start+limit)
    if(tools){
     el('FileRange').textContent=visible.length?(start+1)+'–'+(start+rows.length)+t(' of ',' из ')+visible.length:'0'+t(' of ',' из ')+docs.length
     el('FilePrev').disabled=!start
     el('FileNext').disabled=start+rows.length>=visible.length
    }
    el('FileRows').innerHTML=rows.map(f=>{
     const {short,detail,label}=captions.get(f.id)
     // Preserve the extension and common version suffixes even on narrow screens.
     const tail=f.name.match(/(?:[-_ ](?:v?\d{1,6}|\(\d{1,3}\)))?(?:\.pdf)?\.[a-z0-9]{1,8}$/iu)
     const name=tail&&tail.index?'<span>'+x(f.name.slice(0,tail.index))+'</span><span>'+x(tail[0])+'</span>':x(f.name)
     return '<div class="sdPaper">'+icon('file-text')+'<div><b title="'+x(f.name)+'">'+name+'</b><small title="'+x(detail)+'">'+x(short)+'</small></div>'+
      mini('Get'+f.id,'download',t('Save copy · ','Сохранить копию · ')+label)+
      mini('Del'+f.id,'trash-2',t('Remove · ','Убрать · ')+label)+'</div>'
    }).join('')
    if(tools&&!rows.length)el('FileRows').textContent=t('Try part of the name or clear the search.','Введите часть названия или очистите поиск.')
    for(const f of rows){
     on('Get'+f.id,()=>run('export',{id:f.id},null,'Get'+f.id))
     del('Del'+f.id,'removeFile',{id:f.id})
    }
    paint()
   }
   if(tools){
    const input=el('DocumentSearch')
    input.onkeydown=e=>{
     if(e.key==='Escape'&&input.value&&currentControl('DocumentSearch',input)){
      e.preventDefault();e.stopPropagation()
      input.value='';input.dispatchEvent(new Event('input',{bubbles:true}))
     }
    }
    input.oninput=()=>{
     if(!currentControl('DocumentSearch',input))return
     papers.query=input.value;papers.page=0;paintFiles()
    }
    for(const [key,dir] of [['FilePrev',-1],['FileNext',1]])on(key,()=>{
     papers.page+=dir;paintFiles()
     if(el(key).disabled)reveal(dir>0?'FilePrev':'FileNext')
    })
   }
   paintFiles()
   content.insertAdjacentHTML('beforeend','<div class="orgFoot"><small>'+icon('lock-keyhole')+' '+t('Encrypted on this PC','Зашифровано на этом ПК')+' · '+(state.guest?t('Guest','Гость'):'Singular ID')+'</small>'+btn('Delete','trash-2',t('Delete organization','Удалить организацию'),'')+'</div>')
   del('Delete','removeOrg',{})
   paint()
  }
  run('list',{},()=>{
   if(origin?.importDetails||origin?.business&&!state.orgs.length&&!drafts.length)queueMicrotask(()=>{
    if(token!==epoch||stopped||!hub.isConnected||!modal.open||lock)return
    form(false)
    if(origin.importDetails){
     const f=el('Form'),direct=newCardRequest(origin.request)
     if(origin.returnRequest)f.dataset.requestEntry='yes'
     setupFind(f,direct===null?origin.request:'')
     // A return from PDF or a second Add must not repeat this one-time request.
     origin={...origin,importDetails:false,request:'',spokenVariant:false}
     if(direct){
      el('Wanted').value=direct
      if(fillCard(f,[{key:'company',value:direct}],t('You can add other details later','Остальные данные можно добавить позже'),t('Name from your request','Название из вашей команды'))){
       const field=el('_company')
       if(!el('Fields').hidden){el('Expand')?.click();field.focus({preventScroll:true})}
       else el('Existing')?.focus({preventScroll:true})
      }
     }
    }
   })
  })
 }
 // Only an explicit create-card request with an unambiguous name may prefill
 // the editable form. This path does not search the disk or commit any data.
 function newCardRequest(request){
  if(typeof request!=='string'||request.length>200||/[\p{Cc}\p{Cf}<>\\\/]/u.test(request))return null
  const s=request.normalize('NFKC').replace(/\s+/gu,' ').trim().replace(/[, ]+(?:пожалуйста|please)[.!]?$/iu,'').replace(/[.!]$/u,'')
  const prefix=/^(?:(?:пожалуйста|please)[ ,]+)?(?:(?:добавь|добавить|внеси|хочу добавить)(?: в бизнес)? (?:новую )?(?:организацию|компанию)|(?:добавь|создай|создать) (?:новую )?карточку (?:компании|организации)|(?:add|create) (?:a |an )?(?:new )?(?:organization|organisation|company(?: card)?))(?=$|[:, ])/iu
  const start=prefix.exec(s)
  if(!start)return null
  const rest=s.slice(start[0].length).replace(/^[:,\s]+/u,'').replace(/ (?:в (?:раздел )?бизнес|в список организаций|to business)$/iu,'')
  if(!rest||/^(?:в (?:раздел )?бизнес|to business)$/iu.test(rest))return ''
  const name=rest.replace(/^(?:с названием|под названием|called|named) /iu,'')
  if(name.length>112||/(?:^| )(?:оплати|отправь|удали|найди|переведи|подпиши|внеси|зарегистрируй|заполни|по|из|для|в|на|и|send|pay|delete|register|in|for|from|and)(?: |$)/iu.test(name))return null
  if(/^[«“"][\p{L}\d][\p{L}\d .’'&-]{1,98}[»”"]$/u.test(name))return name.slice(1,-1)
  if(/^(?:(?:ооо|ао|пао|зао|оао|тоо|ип) (?:[«“"]?[\p{L}\d][\p{L}\d .’'&-]{1,95}[»”"]?)|[a-z0-9][a-z0-9 .’'&-]{1,94} (?:llc|ltd|fzco|fze|llp|inc))$/iu.test(name))return name
  return null
 }
 function companyName(request){
  if(typeof request!=='string')return ''
  const s=request.replaceAll('№',' ').normalize('NFKC').replace(/\s+/gu,' ').trim()
  if(/[\\/\p{Cf}\p{Cc}]/u.test(s))return ''
  const ids=Array.from(s.matchAll(/(?:^|\s)(?:инн|огрн(?:ип)?|tax id)[:\s]+((?:\d[\s-]?){7,15}\d)(?![\s-]?\d|\p{L})/giu))
  if(ids.length>1)return ''
  if(ids.length)return ids[0][1].replace(/\D/g,'')
  const after=s.match(/(?:реквизит(?:ы|ов|ами)?|данные компании|(?:company|bank) details)(?=$|[\s,:—-])[\s,:—-]*(.*)$/iu)
  if(!after)return ''
  // Only strip location words from the request. They never grant a new search root.
  const location=/(?:(?:у меня )?(?:на (?:этом |мо[её]м )?(?:компьютере|пк|рабочем столе|диске)|в (?:моих )?(?:документах|загрузках|файлах)|из (?:моих )?(?:документов|загрузок|файлов)|в папке(?: [«"]?(?:загрузки|документы|downloads|documents)[»"]?)?)|on (?:my |this )?(?:pc|computer|desktop)|(?:in|from) (?:my |the )?(?:downloads|documents)(?: folder)?)(?=$|[\s,.!?])/iu
  const tail=/(?:(?:и )?(?:добавь|внеси|сохрани|загрузи|импортируй|найди|заполни|создай|добавить|сохранить|внести|создать)|в (?:организации|бизнес|раздел)|and (?:save|add|import|create|fill))(?=$|[\s,.!?])/iu
  const lead=/^(?:(?:для|компании|организации|фирмы|for|of|the company|по инн|инн|огрн|tax id|пожалуйста|please)[:№,\s]+)+/iu
  let v=after[1].replace(/[,\s]+(?:пожалуйста|please)[.?!\s]*$/iu,'').replace(lead,'')
  const prefix=location.exec(v)
  if(prefix?.index===0)v=v.slice(prefix[0].length).replace(/^[\s,]+/u,'').replace(lead,'')
  // Keep complete quoted names even if a name itself contains command words.
  const quoted=v.match(/^((?:(?:ооо|зао|ао|оао|пао|тоо|ип|llc|ltd) )?[«"“][^»"”]{1,108}[»"”])/iu)
  const split=new RegExp('(?:\\s+|,\\s*)(?:'+location.source+'|'+tail.source+')','iu')
  const keep=quoted?.[0].length||0
  v=(v.slice(0,keep)+v.slice(keep).split(split,1)[0]).replace(/[,\s.;!?]+$/u,'').trim()
  if(/^(?:[«"“].*[»"”]|'.*')$/u.test(v))v=v.slice(1,-1).trim()
  return /[\\/:]|\p{Cc}/u.test(v)||v.length>112?'':v
 }
 function route(text){
  if(typeof text!=='string'||text.length>600)return false
  const s=text.normalize('NFKC').toLowerCase().replace(/ё/g,'е').trim()
  if(/(?:^|[^\p{L}])(?:не|нет|без|удали|отправь|оплати|заплати|переведи|don't|not|delete|send|pay)(?=[^\p{L}]|$)/u.test(s))return false
  if(/(?:^|[^\p{L}])(?:в интернете|в сети|на сайте|онлайн|парол[ьяи]|пин код|секретный ключ|passwords?|online|on the web|on (?:the )?website)(?=[^\p{L}]|$)/u.test(s))return false
  if(newCardRequest(text)!==null)return true
  if(!/^(?:(?:пожалуйста|please|можешь|помоги)[,\s]+)*(?:найди|добавь|внеси|импортируй|загрузи|поищи|найти|добавить|find|search|add|import|load)\s/u.test(s))return false
  return /(?:^|[^\p{L}])(?:реквизит(?:ы|ов|ами)?|данные компании|company details|bank details)(?=$|[^\p{L}])/u.test(s)
 }
 return {route,companyName,open,link,api,text,issues,label,option,reset}
})()
