'use strict'
const singularID=(()=>{
 const t=(en,ru)=>globalThis.haosEN?en:ru
 const box=()=>document.querySelector('dialog[open] #sharedId')
 const badge=g=>`<span class="sid-icon">${icon(g)}</span>`
 const button=(op,label,primary=false)=>`<button type="button" class="${primary?'primary':'outline'}" data-sid="${esc(op)}">${label}</button>`
 const link=(op,label)=>button(op,esc(label)+icon('arrow-up-right'))
 const capsule=(op,g,h,p)=>button(op,`${badge(g)}<span><b>${esc(h)}</b><small${op==='devices'?' data-transfer-note':''}>${esc(p)}</small></span>${icon('chevron-right')}`)
 const qr=()=>capsule('devices','qr-code',t('Send files','Передать файлы'),deviceHub.subtitle())
 const busyCopy=()=>t('Opening your account…','Открываем аккаунт…')
 const issue=text=>`<div class="sid-alert" role="alert">${icon('info')}<span>${esc(text)}</span></div>`
 const session=()=>typeof privateSessionData==='function'&&privateSessionData()
 const warning=()=>issue(t('Save your work first. Switching accounts clears your current prompt, attachments and replies.','Сохраните работу. При смене аккаунта очистятся запрос, вложения и ответы этого сеанса.'))
 let current=null,task='',lastLight,updating=false,leaving=false,starting=false
 let code='',attempt=0,until=0,loginNote='',pollTimer,ticker
 let serial=0,epoch=0,flight=null,timer,writing=null,pending={},writeFailed=false

 function welcome(g,h,p,extra=''){
  return `<div class="sid-welcome">${badge(g)}<strong>${esc(h)}</strong><p>${esc(p)}</p>${extra}</div>`
 }
 function signIn(){
  if(code)return welcome('monitor-check',t('Match the code in your browser','Сверьте код в браузере'),
    t('Confirm sign-in only if both codes match. Never share this code.','Подтвердите вход, только если коды совпадают. Никому не сообщайте код.'),
    `<b class="sid-pin" dir="ltr">${esc(code)}</b><small id="sidUntil"></small>`+button('cancel',t('Cancel sign-in','Отменить вход')))
  if(starting)return welcome('globe',t('Opening your browser…','Открываем браузер…'),t('Return here to compare the codes.','Вернитесь сюда, чтобы сверить коды.'))
  if(current?.expired)return welcome('clock-3',t('Session expired','Сеанс истёк'),t('Sign in again to resume sync on this PC.','Войдите снова, чтобы возобновить синхронизацию на ПК.'),button('out',t('Back to sign-in','Вернуться ко входу'),true))
  return (loginNote?issue(loginNote):'')+'<div class="sid-guest">'+welcome('monitor-smartphone',t('One account across devices','Один аккаунт на всех устройствах'),
   t('Sign in with the same email on your phone and PC.','На телефоне и ПК войдите с одной почтой.'),
   button('start',t('Sign in with Google or email','Войти через Google или почту')+icon('arrow-up-right'),true))+
   `<div class="sid-info"><b>${t('After sign-in','После входа')}</b>${[
   ['monitor-smartphone',t('See connected devices','Подключённые устройства')],
   ['notebook-pen',t('Keep notes and settings in sync','Общие заметки и настройки')],
   ['layers',t('Resume AI tasks on your other device','Продолжение задач с ИИ')]
  ].map(([g,h])=>'<div>'+badge(g)+esc(h)+'</div>').join('')}<small>${t('Your personal journal stays on this device.','Личный дневник остаётся на этом устройстве.')}</small></div>
  <div class="sid-footer">${capsule('pcCode','key-round',t('Enter a PC code','Ввести код для ПК'),t('If you got one on the website','Если получили его на сайте'))}</div></div>`
 }
 function updateStatus(root){
  const el=root?.querySelector('#sidStatus'),c=current
  if(!el||!c)return
  const status=writeFailed?t('Not saved on this PC','Не сохранено на ПК'):
   c.conflict?t('Review changes','Сверьте изменения'):
   c.status==='incomplete'?t('Sync interrupted','Синхронизация прервана'):
   c.status==='invalid'?t('Review your entries','Проверьте записи'):
   c.status?t('Offline · local copy','Нет связи · локальная копия'):
   !c.enabled?t('Sync paused','Синхронизация на паузе'):
   c.dirty||writing?t('Saving…','Сохраняем…'):
   c.ts?t('Synced at ','Обновлено в ')+new Date(c.ts).toLocaleTimeString(globalThis.haosEN?'en-GB':'ru-RU',{hour:'2-digit',minute:'2-digit'}):
   t('Syncing…','Синхронизация…')
  if(el.textContent!==status)el.textContent=status
  el.classList.toggle('synced',!!(c.enabled&&c.ts&&!c.dirty&&!writing&&!c.conflict&&!c.status&&!writeFailed))
  const notice=root.querySelector('#sidWrite')
  if(notice)notice.hidden=!writeFailed
  const reload=root.querySelector('[data-sid=sync]')
  if(reload){
   const retry=c.status==='incomplete'&&!writeFailed&&!c.conflict
   reload.disabled=!!flight
   reload.classList.toggle('retry',retry)
   reload.querySelector('span').hidden=!retry
   const label=retry?t('Retry sync','Повторить синхронизацию'):t('Refresh account','Обновить аккаунт')
   if(reload.ariaLabel!==label)reload.title=reload.ariaLabel=label
  }
 }
 function overview(c){
  const explanation=c.enabled?t('Language, theme and notebook sync automatically.','Язык, тема и блокнот обновляются на всех устройствах.'):
   t('Turn on sync to share your notebook and settings.','Включите синхронизацию блокнота и настроек.')
  const details=`<details class="sid-scope"><summary>${t('What stays on this device?','Что остаётся на устройстве?')}</summary>
   <p>${t('Your journal and birth chart stay on this device. Export an encrypted backup from Personal Journal before switching devices.','Дневник и натальная карта хранятся только здесь. Перед сменой устройства сохраните зашифрованную копию в разделе «Личный дневник».')}</p>
   <p>${t('Files and photos do not sync through Singular ID. You can send selected files using a QR code.','Singular ID не синхронизирует файлы и фото. Выбранные файлы можно передать по QR-коду.')}</p>
   <p>${t('Continuity has its own setting for projects and AI conversations under Resume a task.','Для проектов и переписки с ИИ есть отдельная настройка Continuity в разделе «Продолжить задачу».')}</p>
   </details>`
  const devices=c.devices||[],tasks=c.draft?.tasks||[]
  const jump=(tab,g,title,line)=>'<button type="button" data-tab="'+tab+'">'+badge(g)+'<span><b>'+esc(title)+'</b><small>'+esc(line)+'</small></span>'+icon('chevron-right')+'</button>'
  const summary=devices.slice(0,2).map(d=>d.label||t('Device','Устройство')).join(' · ')
  const number=tasks.filter(v=>!v.done).length
  return `<div class="sid-sync"><div><b>${t('Sync on this PC','Синхронизация на ПК')}</b><p>${explanation}</p></div>
   ${button('toggle',c.enabled?t('Pause','На паузу'):t('Enable','Включить'),!c.enabled)}</div>
   <div class="sid-footer sid-tiles">
   ${jump('list','monitor-smartphone',t('Connected devices','Подключённые устройства')+' · '+devices.length,summary||t('Connect a phone','Подключить телефон'))}
   ${c.enabled?jump('book','notebook-pen',t('Notes and tasks','Заметки и задачи'),number?t('Open tasks · ','Открытых задач · ')+number:t('Open notebook','Открыть блокнот')):''}
   ${c.enabled?capsule('continuity','layers-3',t('Resume a task','Продолжить задачу'),t('Projects and AI chats','Проекты и чаты с ИИ')):''}${qr()}</div>${details}`
 }
 function deviceList(list){
  const rows=list.slice().sort((a,b)=>Number(!!b.current)-Number(!!a.current)).map(k=>{
   const image=k.current||['pc','desktop','windows'].includes(k.kind)?'monitor':['mobile','android'].includes(k.kind)?'smartphone':'monitor-smartphone'
   const name=k.label||t('Device','Устройство')
   return `<div class="sid-device">${badge(image)}<span><b dir="auto">${esc(name)}</b>${k.current?`<small>${t('This PC','Этот ПК')}</small>`:''}</span>
    <small>${k.sync===false?t('Paused','На паузе'):k.sync===true?t('Sync on','Синхронизация вкл.'):'—'}</small></div>`
  }).join('')
  return `<div class="sid-devices"><div class="sid-list" tabindex="0" aria-label="${t('Connected devices','Подключённые устройства')}">${rows||`<p>${t('Device list unavailable. Try refreshing.','Список устройств недоступен. Попробуйте обновить.')}</p>`}</div>
   <p>${t('To add a phone, sign in to HAOS on Android with the same email.','Чтобы добавить телефон, войдите в HAOS на Android с этой же почтой.')}</p>${link('portal',t('Manage on the website','Управлять на сайте'))}</div>`
 }
 function taskLine(k,root){
  if(root.rename?.id===k.id){
   return '<div class="sid-task sid-edit"><input type="text" id="sidTitle" maxlength="120" aria-label="'+t('Task title','Текст задачи')+'" value="'+esc(root.rename.value)+'">'+button('applyTitle',icon('check'))+button('stopTitle',icon('x'))+'</div>'
  }
  return '<div class="sid-task"><label><input type="checkbox" data-check="'+esc(k.id)+'" '+(k.done?'checked':'')+'><span dir="auto">'+esc(k.title)+'</span></label>'+button('rename'+k.id,icon('pencil'))+button('del'+k.id,icon('x'))+'</div>'
 }
 function notebook(d,root){
  const empty=t('New task','Новая задача')
  const total=d.tasks.length,done=d.tasks.filter(k=>k.done).length
  const add=total<32?`<div class="sid-entry"><input maxlength="120" id="sidTask" aria-label="${empty}" placeholder="${empty}" value="${esc(task)}">${button('add',icon('plus')+t('Add','Добавить'))}</div>`:`<small>${t('32 tasks reached. Remove one to add another.','В блокноте 32 задачи. Удалите одну, чтобы добавить другую.')}</small>`
  const undo=root.removed&&total<32&&!d.tasks.some(k=>k.id===root.removed.item.id)?
   `<div class="sid-undo" role="status"><span>${t('Removed','Удалено')} · ${esc(root.removed.item.title)}</span>${button('undo',icon('undo-2')+t('Undo','Вернуть'))}</div>`:''
  return `<div class="sid-notebook">
   <label>${t('Project','Проект')}<input id="sidProject" maxlength="90" placeholder="${t('Optional','Можно пропустить')}" value="${esc(d.project)}"></label>
   <div class="sid-notes"><label for="sidNext">${t('Notes','Заметки')}</label><small id="sidChars">${d.next.length} / 600</small>
    <textarea id="sidNext" dir="auto" rows="2" maxlength="600" placeholder="${t('Leave yourself a note','Оставьте себе заметку')}">${esc(d.next)}</textarea></div>
   <div class="sid-tasks"><b>${t('Tasks','Задачи')}</b><small>${done} / ${total}</small></div>
   ${total?`<div class="sid-list">${d.tasks.map(k=>taskLine(k,root)).join('')}</div>`:''}
   ${undo}${add}</div>`
 }
 function differences(c){
  const left=c.draft,right=c.conflict.data,full=c.conflict.conflicts.includes('capacity')
  const label=(v,dict)=>dict[v]||v
  const themes={dark:t('Dark','Тёмная'),light:t('Light','Светлая'),system:t('System','Системная')}
  const langs={auto:t('Automatic','Автоматически'),ru:'Русский',en:'English'}
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
  const card=(d,isLocal)=>{
   const title=isLocal?t('This PC','Этот ПК'):t('Cloud','Облако')
   const fields=[
    ['project',t('Project','Проект'),d.project],['next',t('Notes','Заметки'),d.next],
    ['tasks',t('Tasks','Задачи'),d.tasks.map(k=>(k.done?'✓ ':'• ')+k.title).join('\n')],
    ['theme',t('Theme','Тема'),label(d.theme,themes)],['language',t('Language','Язык'),label(d.language,langs)]
   ]
   const changes=fields.filter(([key])=>!same(left[key],right[key]))
   return `<section><b>${icon(isLocal?'monitor':'cloud')}${title}</b><div class="sid-version" tabindex="0" aria-label="${title}">${(changes.length?changes:fields).map(([,name,value])=>`<div><small>${name}</small><div dir="auto">${esc(value||'—')}</div></div>`).join('')}</div>
   ${isLocal?(full?'':button('mine',t('Merge my changes','Сохранить мои правки'))):button('theirs',t('Use cloud version','Взять из облака'))}</section>`
  }
  return `<div class="sid-compare"><p>${full?t('The combined list exceeds 32 tasks. Copy anything you want to keep before replacing this PC’s version.','Вместе больше 32 задач. Перед заменой версии на ПК скопируйте нужное.'):t('Merge to keep local edits wherever both versions differ.','При объединении в спорных полях останутся правки с этого ПК.')}</p>
   <div>${card(left,true)}${card(right,false)}</div><small>${t('The cloud version will replace unsynced changes on this PC.','Версия из облака заменит несинхронизированные правки на ПК.')}</small></div>`
 }
 function ask(which){
  const out=which==='out'
  return `<div class="sid-ask">${badge(out?'log-out':'cloud-download')}<strong>${out?t('Sign out on this PC?','Выйти на этом ПК?'):t('Replace local changes?','Заменить правки на ПК?')}</strong>
   <p>${out?t('Unsynced changes and the current session will be cleared on this PC.','На этом ПК очистятся несинхронизированные правки и текущий сеанс.'):t('Unsynced edits on this PC will be lost. The cloud copy will remain.','Несинхронизированные правки на ПК будут потеряны. Останется копия из облака.')}</p>
   <div>${button('stay',t('Cancel','Отмена'))}${button('accept',out?t('Sign out','Выйти'):t('Replace','Заменить'))}</div></div>`
 }
 function account(c,root){
  const devices=c.devices||[],showBook=c.enabled&&!c.conflict
  const modes=[['home',t('Overview','Обзор')],['list',t('Devices','Устройства')+' · '+devices.length]]
  if(showBook)modes.push(['book',t('Notebook','Блокнот')])
  if(!modes.some(([id])=>id===root.tab))root.tab='home'
  const id=root.tab
  const body=id==='list'?deviceList(devices):id==='book'?notebook(c.draft,root):c.conflict?differences(c):overview(c)
  return `<div class="sid-head"><span class="sid-initial">${esc([...(c.email||'S')][0].toUpperCase())}</span><div><strong dir="auto">${esc(c.email||'Singular ID')}</strong><small id="sidStatus" role="status"></small></div>${button('sync',icon('refresh-cw')+'<span hidden>'+t('Retry','Повторить')+'</span>')}</div>
   <div class="sid-alert" role="alert" id="sidWrite" hidden>${icon('info')}<span>${t('Could not save edits. Keep HAOS open and retry.','Не удалось сохранить правки. Оставьте HAOS открытым и повторите.')}</span>${button('retryWrite',t('Retry','Повторить'))}</div>
   ${root.confirming?ask(root.confirming):`<div role="tablist" aria-label="Singular ID"><!-- local views -->${modes.map(([tab,text])=>`<button type="button" id="sidTab-${tab}" role="tab" aria-controls="sidPanel" data-tab="${tab}" aria-selected="${tab===id}" tabindex="${tab===id?0:-1}">${icon(({home:'layout-grid',list:'monitor-smartphone',book:'notebook-pen'})[tab])}${text}</button>`).join('')}</div>
    <div id="sidPanel" role="tabpanel" aria-labelledby="sidTab-${id}">${body}</div>
    ${id==='home'?`<div class="sid-exit">${button('out',icon('log-out')+t('Sign out on this PC','Выйти на этом ПК'))}</div>`:''}`}`
 }

 const same=(root)=>root&&box()===root
 const commands=(root,id)=>[...root.querySelectorAll('button[data-sid]')].find(b=>b.dataset.sid===id)
 function pick(root,name){
  if(!root)return
  const next=commands(root,name)
  if(next&&!next.disabled)next.focus({preventScroll:true})
 }
 function showFailure(root,text){
  if(!same(root))return
  root.busy=false
  root.loading=true
  root.innerHTML=welcome('cloud-off',t('Can’t open Singular ID','Не удалось открыть Singular ID'),text,button('retry',t('Retry','Повторить'),true))
  paint()
 }
 function render(force=false){
  const root=box()
  if(!root||root.loading||leaving)return
  const c=current,old=root.ownerKey===c?.key
  if(!old){
   root.tab='home';root.confirming='';root.error=''
   root.removed=null
  }
  if(!old||!c?.enabled||c?.expired||c?.conflict)root.rename=null
  if(root.rename&&!c?.draft?.tasks.some(k=>k.id===root.rename.id)){
   root.rename=null;root.error=t('Task no longer available.','Задача больше недоступна.')
  }
  if(root.confirming==='theirs'&&!c?.conflict)root.confirming=''
  const signature=JSON.stringify([c?.signed,c?.expired,c?.email,c?.enabled,c?.draft,c?.devices,c?.conflict,code,starting,loginNote,root.tab,root.confirming,root.error])
  updateStatus(root)
  const previous=document.activeElement
  if(!force&&old&&(signature===root.signature||
   (!c?.expired&&c?.enabled&&!c?.conflict&&root.contains(previous)&&previous.matches('textarea,input:not([type=checkbox])'))))return
  const keepScope=old&&root.querySelector('.sid-scope')?.open,scopeFocus=old&&previous?.matches('.sid-scope summary')
  const held=old&&root.contains(previous)
  const scroll=old?modal.scrollTop:0,pos=old?root.querySelector('.sid-list')?.scrollTop:0
  root.ownerKey=c?.key
  root.classList.toggle('sid-hasConflict',!!c?.conflict)
  root.signature=signature
  const view=code||starting||!c?.signed||c?.expired?signIn():account(c,root)
  root.innerHTML=(!code&&session()&&(!c?.signed||root.confirming==='out'||c?.expired)?warning():'')+
    (root.error?issue(root.error):'')+view
  const scope=root.querySelector('.sid-scope')
  if(scope&&keepScope)scope.open=true
  if(scope&&scopeFocus)scope.querySelector('summary').focus({preventScroll:true})
  for(const b of root.querySelectorAll('button[data-sid]')){
   if(b.dataset.sid.startsWith('del'))b.title=b.ariaLabel=t('Remove task','Удалить задачу')+' · '+b.closest('.sid-task').querySelector('label span').textContent
   if(b.dataset.sid.startsWith('rename')){
    b.title=b.ariaLabel=t('Edit task','Изменить задачу')+' · '+b.closest('.sid-task').querySelector('label span').textContent
    b.disabled=!!root.rename
   }
   if(b.dataset.sid==='applyTitle'){
    b.title=b.ariaLabel=t('Save task','Сохранить задачу')
    b.disabled=!root.rename?.value.trim()
   }
   if(b.dataset.sid==='stopTitle')b.title=b.ariaLabel=t('Cancel editing','Отменить редактирование')
   if(b.dataset.sid==='add')b.disabled=!task.trim()
  }
  const list=root.querySelector('.sid-list')
  if(list&&pos)list.scrollTop=pos
  if(c?.signed)updateStatus(root)
  paint();modal.scrollTop=scroll
  if(held){
   const target=previous.id?document.getElementById(previous.id):previous.dataset.check?
    [...root.querySelectorAll('input[data-check]')].find(el=>el.dataset.check===previous.dataset.check):
    previous.dataset.sid?commands(root,previous.dataset.sid):null
   if(root.contains(target||null)&&!target.disabled){
    target.focus({preventScroll:true})
    if(target.matches('textarea,input:not([type=checkbox])')&&previous.value===target.value){
     target.setSelectionRange(previous.selectionStart,previous.selectionEnd)
    }
   }
  }
 }
 function detach(){
  if(typeof deviceHub!=='undefined')deviceHub.reset?.()
  epoch++;serial++;attempt++
  clearTimeout(timer);clearTimeout(ticker);clearTimeout(pollTimer)
  current=writing=flight=null
  code=task=loginNote='';pending={};writeFailed=starting=false
  projectName=''
  if(typeof continuity!=='undefined')continuity.poll(null)
 }
 function changed(){
  if(typeof resetRequestSession==='function')resetRequestSession()
  if(typeof agentMemory!=='undefined')agentMemory.boot()
 }
 function receive(next){
  if(!next||typeof next.signed!=='boolean')throw Error('No profile')
  const other=current&&(current.key!==next.key||!!current.signed!==!!next.signed||!!current.expired!==!!next.expired)
  if(other){detach();changed();if(typeof prefAccountChanged==='function')prefAccountChanged(next.signed&&!next.expired,next.key)}
  current=next
  if(box())box().error=''
  render(!!other)
 }
 // Keep unsaved fields until their write is acknowledged. A failed write must
 // not be overwritten by a timer, a focus refresh or a second edit.
 function flush(){
  if(writing)return writing
  if(!Object.keys(pending).length||writeFailed)return Promise.resolve()
  const owner=epoch,key=current?.key
  const work=async()=>{
   while(owner===epoch&&Object.keys(pending).length){
    const delta=pending;pending={}
    try{
     const next=await call('connect','idEdit',{key,delta})
     if(next?.key!==key||!next?.signed)throw Error('Stale owner')
    }catch{
     if(owner===epoch){
      pending={...delta,...pending}
      writeFailed=true
      if(!box())toast(t('Open Singular ID to retry saving your changes.','Откройте Singular ID и повторите сохранение.'))
     }
     return
    }
   }
  }
  const run=work().finally(()=>{
   if(writing!==run)return
   writing=null;updateStatus(box())
  })
  writing=run
  return run
 }
 function queue(delta){
  if(!current?.key||!current.enabled||current.conflict||current.expired||leaving)return Promise.resolve()
  serial++
  current.draft={...current.draft,...delta};current.dirty=true
  pending={...pending,...delta}
  updateStatus(box())
  clearTimeout(timer)
  timer=setTimeout(()=>sync(),850)
  return flush()
 }
 async function apply(c){
  if(!c.enabled||c.dirty||!c.ts||c.conflict||c.status)return
  const {theme,language}=c.draft
  const light=theme==='system'?matchMedia('(prefers-color-scheme: light)').matches:theme==='light'
  if(state.light!==light){
   updating=true
   try{
    lastLight=state.light=light
    document.body.classList.toggle('light',light);save()
    const select=document.getElementById('theme')
    if(typeof prefThemeChanged==='function')prefThemeChanged(light)
    else if(select)select.selectedIndex=Number(light)
   }finally{updating=false}
  }
  if(typeof HaosLocale!=='undefined'&&window.nova?.language&&language!==(localStorage.getItem('haos.language.v1')||'auto')){
   const result=await window.nova.language(language)
   if(current!==c||result?.error||c.dirty||leaving)return
   localStorage.setItem('haos.language.v1',language)
   toast(t('Language will change on restart.','Язык сменится при перезапуске.'))
  }
 }
 async function sync(op='idState',extra={}){
  if(code||starting||leaving||writeFailed)return
  const owner=epoch
  if(flight){
   const previous=await flight
   if(owner!==epoch||code||starting||leaving||writeFailed)return
   if(op==='idState'&&previous)return previous
   if(flight)return sync(op,extra)
  }
  const before=serial
  const run=(async()=>{
   await flush()
   if(owner!==epoch||before!==serial||writeFailed||code||starting||leaving)return
   const c=await call('connect',op,{defaults:{theme:state.light?'light':'dark',language:HaosLocale.preference},...extra})
   if(owner!==epoch||before!==serial||code||starting||leaving)return
   receive(c)
   await apply(c)
   if(current!==c||code||leaving)return
   if(typeof continuity!=='undefined')continuity.poll(c)
   if(c.dirty&&!c.conflict&&!c.status&&c.enabled&&!extra.retry){
    clearTimeout(timer)
    timer=setTimeout(()=>sync('idState',{retry:true}),1100)
   }
   return c
  })().catch(()=>{
   if(owner!==epoch||before!==serial||leaving)return
   const root=box()
   if(current?.signed)current.status='offline'
   if(root){
    root.error=t('Could not refresh the account. Retry when connected.','Не удалось обновить аккаунт. Проверьте подключение и повторите.')
    if(!current?.signed)showFailure(root,root.error)
    else render(true)
   }
  }).finally(()=>{
   if(flight===run){flight=null;updateStatus(box())}
  })
  flight=run;updateStatus(box())
  return run
 }
 function tick(){
  clearTimeout(ticker)
  const field=box()?.querySelector('#sidUntil')
  if(!field||!code)return
  const remaining=Math.max(0,Math.ceil((until-Date.now())/1000))
  field.textContent=t('Time left ','Осталось ')+Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0')
  if(remaining)ticker=setTimeout(tick,1000)
 }
 async function claim(token){
  if(!code||attempt!==token)return
  let claimed=false,missed=false
  if(Date.now()<until){
   try{claimed=await call('connect','idClaim')}catch{missed=true}
  }
  if(!code||attempt!==token)return
  if(claimed===true){
   detach();changed()
   if(typeof prefAccountChanged==='function')prefAccountChanged(true)
   const root=box()
   if(root)root.innerHTML=`<p role="status">${busyCopy()}</p>`
   await sync()
   return
  }
  if(Date.now()>=until){
   attempt++;code='';clearTimeout(ticker)
   loginNote=t('Sign-in code expired. Start again for a new code.','Срок кода истёк. Начните вход заново, чтобы получить новый код.')
   render(true);pick(box(),'start')
   return
  }
  const root=box()
  if(root){
   const text=missed?t('Waiting for a connection. We’ll check again.','Ждём подключения. Проверим ещё раз автоматически.'):''
   if(root.error!==text){root.error=text;render(true);tick()}
  }
  pollTimer=setTimeout(()=>claim(token),Math.min(4000,until-Date.now()))
 }
 async function begin(){
  if(code||starting||leaving||current?.signed)return
  clearTimeout(pollTimer)
  const token=++attempt
  serial++;starting=true;loginNote=''
  const end=Date.now()+600000
  render(true)
  try{
   const pin=await call('connect','idStart')
   if(token!==attempt)return
   if(typeof pin!=='string'||!/^[0-9a-f]{6}$/i.test(pin))throw Error('Missing code')
   code=pin;until=end
  }catch{
   if(token!==attempt)return
   loginNote=t('Could not start sign-in. Please try again.','Не удалось начать вход. Повторите попытку.')
  }
  if(token!==attempt)return
  starting=false;render(true)
  if(code){tick();void claim(token)}
 }
 async function logout(){
  if(leaving)return
  leaving=true;serial++
  clearTimeout(timer)
  const root=box()
  if(root)root.innerHTML=`<p role="status">${t('Signing out…','Выходим…')}</p>`
  await flush()
  try{
   await call('connect','forget')
  }catch{
   leaving=false
   if(box()){box().error=t('Could not sign out. Please retry.','Выйти не удалось. Повторите попытку.');box().confirming=''}
   render(true)
   return
  }
  detach();leaving=false
  changed();render(true)
  if(typeof prefAccountChanged==='function')prefAccountChanged(false)
 }

 function tasks(root,op){
  if(!current?.enabled||current.conflict||current.expired)return
  const before=current.draft.tasks
  let items=before.slice(),focus=''
  if(op.startsWith('rename')){
   const row=before.find(k=>op==='rename'+k.id)
   if(!row||root.rename)return
   root.rename={id:row.id,base:row.title,value:row.title}
   render(true)
   const input=root.querySelector('#sidTitle')
   input?.focus({preventScroll:true});input?.select()
   return
  }
  if(root.rename&&['applyTitle','stopTitle'].includes(op)){
   const {id,base,value}=root.rename,at=items.findIndex(k=>k.id===id)
   const name=value.trim()
   if(op==='applyTitle'&&(!name||name.length>120))return
   if(op==='applyTitle'&&name!==base){
    if(at<0||items[at].title!==base){
     root.error=t('This task changed on another device. Your edit was not saved.','Задача изменилась на другом устройстве. Ваша правка не сохранена.')
    }else{
     items[at]={...items[at],title:name}
     queue({tasks:items})
    }
   }
   root.rename=null;render(true)
   if(at>=0)pick(root,'rename'+id)
   return
  }
  const index=items.findIndex(k=>op==='del'+k.id||op==='check'+k.id)
  if(op==='add'&&task.trim()&&items.length<32){
   const id=Array.from(crypto.getRandomValues(new Uint8Array(8)),x=>x.toString(16).padStart(2,'0')).join('')
   items.push({id,title:task.trim(),done:false});task=''
   if(items.length===32)root.removed=null
  }else if(op==='undo'&&root.removed&&items.length<32){
   const {index:at,item}=root.removed
   if(items.some(k=>k.id===item.id))return
   items.splice(at,0,item);root.removed=null;focus=item.id
  }else if(index>=0&&op.startsWith('del')){
   root.removed={index,item:items[index]}
   items.splice(index,1)
  }else if(index>=0&&op.startsWith('check')){
   items[index]={...items[index],done:!items[index].done}
   focus=items[index].id
  }else return
  queue({tasks:items});render(true)
  const list=root.querySelector('.sid-list')
  if(op==='add'&&list)list.scrollTop=list.scrollHeight
  if(op.startsWith('del'))pick(root,'undo')
  else if(op==='add'&&root.querySelector('#sidTask'))root.querySelector('#sidTask').focus()
  else{
   const row=[...root.querySelectorAll('input[data-check]')].find(el=>el.dataset.check===(focus||items.at(-1)?.id))
   row?.focus({preventScroll:op.startsWith('check')})
  }
 }
 function toggleTab(root,tab){
  if(root.confirming||root.busy||root.tab===tab)return
  root.tab=tab;root.error=''
  render(true)
  modal.scrollTop=0
  root.querySelector('[aria-selected=true]')?.focus({preventScroll:true})
 }
 async function action(root,op){
  root.error=''
  if(op==='retry')return open()
  if(op==='start')return begin()
  if(op==='cancel'){
   attempt++;serial++;code='';clearTimeout(ticker);clearTimeout(pollTimer)
   try{await call('connect','idCancel')}finally{render(true);void sync()}
   return
  }
  if(op==='devices')return deviceHub.open()
  if(op==='pcCode')return accountAction('code')
  if(op==='continuity'){
   const tab=root.tab,source=current?.key,y=modal.scrollTop
   return continuity.open({back:async()=>{
    if(!source||source!==current?.key){modal.close();return}
    const opening=open(),target=box()
    await opening
    if(!target||!same(target)||source!==current?.key)return
    if(target.tab!==tab&&['home','list','book'].includes(tab))toggleTab(target,tab)
    modal.scrollTop=y
    commands(target,'continuity')?.focus({preventScroll:true})
   }})
  }
  if(op==='portal')return call('connect','portal')
  if(op==='retryWrite'||op==='sync'){
   if(writeFailed){writeFailed=false;await flush()}
   return sync()
  }
  if(!current?.signed)return
  if(op==='out'||op==='theirs'){
   if(op==='out'&&current.expired)return logout()
   root.confirming=op;render(true);pick(root,'stay')
   return
  }
  if(op==='stay'){
   const previous=root.confirming
   root.confirming='';render(true);pick(root,previous)
   return
  }
  if(op==='accept'&&root.confirming){
   op=root.confirming
   root.confirming=''
   if(op==='out')return logout()
  }
  const key=current.key
  if(op==='toggle'){
   await flush()
   if(writeFailed){pick(root,'retryWrite');return}
   if(!same(root)||current?.key!==key)return
   await sync('idToggle',{key,enabled:!current.enabled})
   if(same(root))pick(root,'toggle')
   return
  }
  if((op==='mine'||op==='theirs')&&current.conflict){
   const next=await sync('idResolve',{key,local:op==='mine'})
   if(next?.key===key&&!next.conflict)await sync()
   if(same(root))root.querySelector('[aria-selected=true]')?.focus({preventScroll:true})
   return
  }
  tasks(root,op)
 }
 function bind(root){
  const usable=()=>same(root)&&!root.loading&&!leaving&&root.ownerKey===current?.key
  const lifetime=new MutationObserver(()=>{
   if(same(root))return
   lifetime.disconnect()
   root.onclick=root.oninput=root.onkeydown=root.onfocusout=null
   root.signature=root.ownerKey=root.removed=root.rename=null;root.replaceChildren()
  })
  lifetime.observe(modal,{childList:true,attributes:true,attributeFilter:['open']})
  root.onclick=async e=>{
   const b=e.target.closest('button')
   if(!b||b.disabled||root.busy||!same(root))return
   if(b.dataset.sid==='retry')return open()
   if(!usable())return
   if(b.dataset.tab)return toggleTab(root,b.dataset.tab)
   const op=b.dataset.sid
   if(!op)return
   root.busy=true
   root.setAttribute('aria-busy','true')
   b.setAttribute('aria-disabled','true')
   try{await action(root,op)}
   catch{
    if(same(root)){
     root.error=t('Could not complete the action. Please retry.','Действие не выполнено. Повторите попытку.')
     render(true)
    }
   }finally{
    root.busy=false
    root.removeAttribute('aria-busy');b.removeAttribute('aria-disabled')
    if(same(root))updateStatus(root)
   }
  }
  root.oninput=e=>{
   if(!usable())return
   const f=e.target
   if(f.id==='sidTitle'&&root.rename){
    root.rename.value=f.value
    commands(root,'applyTitle').disabled=!f.value.trim()
   }else if(f.id==='sidTask'){
    task=f.value
    commands(root,'add').disabled=!task.trim()
   }else if(f.dataset.check)tasks(root,'check'+f.dataset.check)
   else if(f.id==='sidProject'||f.id==='sidNext'){
    if(f.id==='sidNext')root.querySelector('#sidChars').textContent=f.value.length+' / 600'
    queue({[f.id==='sidProject'?'project':'next']:f.value})
   }
  }
  root.onkeydown=e=>{
   if(!usable()||e.isComposing||e.defaultPrevented)return
   if(root.rename&&root.tab==='book'&&(e.key==='Escape'||e.target.id==='sidTitle'&&e.key==='Enter')){
    e.preventDefault();e.stopPropagation()
    if(!e.repeat&&!root.busy)commands(root,e.key==='Escape'?'stopTitle':'applyTitle')?.click()
   }else if(e.key==='Escape'&&root.confirming){
    e.preventDefault()
    commands(root,'stay')?.click()
   }else if(e.target.id==='sidTask'&&e.key==='Enter'){
    e.preventDefault()
    if(!e.repeat&&!root.busy)tasks(root,'add')
   }else if(e.target.dataset.tab&&['ArrowRight','ArrowLeft','Home','End'].includes(e.key)){
    const tabs=[...root.querySelectorAll('[role=tab]')],index=tabs.indexOf(e.target)
    const delta=e.key==='ArrowRight'?1:-1
    const target=e.key==='Home'?0:e.key==='End'?tabs.length-1:(index+delta+tabs.length)%tabs.length
    e.preventDefault()
    toggleTab(root,tabs[target].dataset.tab)
   }
  }
  root.onfocusout=e=>{
   // Avoid rebuilding the row between pointerdown on a control and its click.
   if(root.contains(e.relatedTarget))return
   setTimeout(()=>{if(usable()&&!root.busy&&!code&&!starting)render()},0)
  }
 }
 async function open(section='home'){
  pop('Singular ID',`<section id="sharedId"><div class="sid-loading" role="status" aria-busy="true">${badge('monitor-smartphone')}${busyCopy()}</div></section>`)
  const root=box()
  if(!root)return
  Object.assign(root,{tab:'home',error:'',confirming:'',loading:false,ownerKey:current?.key})
  bind(root)
  if(leaving){root.textContent=t('Signing out…','Выходим…');return}
  if(code||starting){render(true);tick();return}
  root.loading=true
  const owner=epoch
  let timeout
  try{
   await flush()
   if(!same(root)||leaving)return
   const before=serial
   const local=await Promise.race([
    call('connect','idLocal'),
    new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Timeout')),6500)})
   ])
   if(!same(root)||leaving)return
   root.loading=false
   if(before!==serial||owner!==epoch||code||starting){render(true);return}
   if(writeFailed&&current?.key&&local?.key===current.key){render(true);return}
   receive(local)
   if(section==='list'&&current?.signed&&!current.expired&&same(root))toggleTab(root,'list')
   void sync()
  }catch{
   root.loading=false
   if(same(root)&&!leaving)showFailure(root,t('Try opening your account again.','Попробуйте открыть аккаунт ещё раз.'))
  }finally{clearTimeout(timeout)}
 }
 window.addEventListener('DOMContentLoaded',()=>{
  if(platform.demo)return
  lastLight=state.light
  sync()
  setInterval(()=>{if(!document.hidden&&current?.signed&&!current.expired)sync()},25000)
  window.addEventListener('focus',()=>{if(!code&&!starting)sync()})
 })
 return {open,queue,hasDraft:()=>Boolean(task.trim()||writeFailed||writing||Object.keys(pending).length),theme(light){if(lastLight!==undefined&&lastLight!==light&&!updating)queue({theme:light?'light':'dark'});lastLight=light},
  reset(){detach();render(true);void sync()}}
})()
