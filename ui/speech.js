'use strict'
const $=sel=>document.querySelector(sel),api=window.dictation
const action=$('#action'),retry=$('#retry'),text=$('#preview'),tip=$('#tip'),time=$('#time')
let target='',en=false,phase='idle',rec=null,mode=''
const t=(english,russian)=>en?english:russian
const cancel=()=>{clearTimeout(hold?.timer);hold=null;cleanup();api.control('cancel').catch(()=>{})}
let endpoint=null,summary=null
const sound=$('#sound')
sound.onclick=async event=>{
 if(!event.isTrusted||sound.hidden||sound.disabled)return
 sound.disabled=true
 try{await api.control('settings')}catch{tip.textContent=t('Open Settings → System → Sound.','Откройте Параметры → Система → Звук.')}
 finally{sound.disabled=false}
}
const canvas=$('canvas'),pen=canvas.getContext('2d'),levels=Array(65).fill(0)
function draw(level=0){
 levels.shift();levels.push(level)
 pen.clearRect(0,0,860,88)
 pen.strokeStyle=getComputedStyle(document.documentElement).getPropertyValue('--gold')
 pen.lineCap='round';pen.lineWidth=7
 levels.forEach((v,i)=>{
  const h=Math.max(.4,Math.min(37,Math.sqrt(v)*62)),x=10+i*13.1
  pen.globalAlpha=.3+Math.min(.7,v*7)
  pen.beginPath();pen.moveTo(x,44-h);pen.lineTo(x,44+h);pen.stroke()
 })
}
const words=()=>text.innerText.trim()
// A visible, opt-in local action. The editable transcript and journal never
// receive these guesses. A partial can only suggest a search, never save a card.
function localDetails(value,interim=''){
 const simple=s=>typeof s==='string'&&s.length<=190&&!/[^\p{L}\p{N} .№«»",’'&()-]/u.test(s)?s.trim().replace(/ +/g,' '):''
 const parse=s=>{
  const line=simple(s)
  if(!line||/(?:^|[^\p{L}])(?:не|ни|нет|без|нельзя|отмена|отмени|забудь|стоп|отправ\p{L}*|оплат\p{L}*|заплат\p{L}*|перев\p{L}*|подпиш\p{L}*|удал\p{L}*|передай|парол\p{L}*|пин|секрет\p{L}*|ключ\p{L}*|онлайн|интернет\p{L}*|сайте|сети|ссылк\p{L}*|запиши|процитируй|скажи|пример|фразу|историю|расскажи|дневник|письмо|почту|говорил|сказал)(?=$|[^\p{L}])/iu.test(line))return null
  const match=line.match(/^(?:[\p{L}]{1,12}[ ,]+){0,2}((?:найди|найти|поищи) (?:мне )?(?:на (?:этом |мо[её]м )?(?:компьютере|пк|диске|рабочем столе) |в (?:загрузках|документах) )?(?:реквизиты|данные компании)) (.{3,100})$/iu)
  if(!match||/(?:^| )(?:поищи|найди|найти|реквизиты)(?: |$)/iu.test(match[2]))return null
  return {verb:match[1],name:match[2]}
 }
 const final=parse(value)
 if(!final)return ''
 const prev=parse(interim)
 // Foreign legal endings sometimes turn into a trailing Russian conjunction
 // or possessive pronoun on Stop. Require shared words and an actual earlier
 // hypothesis from the SAME recording. Never trim a quoted name, ID or number.
 if(prev&&prev.verb===final.verb&&prev.name!==final.name&&
    /^[а-яё -]+$/iu.test(final.name+prev.name)&&
    / (?:своего|свою|своём|своем|своих|своей|его|и он|и она|я уже|потом)$/iu.test(final.name)&&
    !/ (?:ооо|зао|пао|ао|ип|тоо|инн|огрн|эл эл си|фзко|фзсо|фзе)(?= |$)/iu.test(' '+final.name+' '+prev.name)){
  const common=prev.name.split(' ').some(w=>w.length>=4&&final.name.split(' ').includes(w))
  if(common&&prev.name.length<final.name.length&&prev.name.split(' ')[0].length>=3)
   return prev.verb+' '+prev.name
 }
 return final.verb+' '+final.name
}
let interimDetails='',lookup='',localOnly=false,reviewOnly=false
function refreshDetails(edited=false){
 if(company){companyActions(edited);return}
 if(reviewOnly)return
 const button=$('#submit'),summary=$('#lookup')
 const direct=!journalLimit&&target&&phase==='done'&&usable()&&globalThis.haosShortcut?.(words())
 if(direct){
  if(edited)delaySend()
  lookup='';localOnly=true;summary.hidden=true;summary.textContent=''
  document.body.classList.remove('lookup')
  button.hidden=false;button.disabled=performance.now()<sendAfter
  button.title=button.textContent=t('Open · ','Открыть · ')+t(direct.en,direct.ru)
  $('#state').textContent=t('Local shortcut','Команда на ПК')
  tip.textContent=t('Only opens the section. No AI request.','Откроется раздел. Запрос к ИИ не нужен.')
  return
 }
 const next=!journalLimit&&target&&phase==='done'&&usable()?localDetails(words(),edited?'':interimDetails):''
 if(edited)interimDetails=''
 if(edited&&!!lookup!==!!next)delaySend()
 lookup=next
 if(lookup)localOnly=true
 const variant=lookup&&lookup!==words()
 summary.hidden=!variant
 if(variant)summary.tabIndex=0
 else summary.removeAttribute('tabindex')
 summary.textContent=variant?t('Suggested command · “','Вариант команды · «')+lookup+t('”','»'):''
 document.body.classList.toggle('lookup',!!lookup)
 if(!lookup){
  if(localOnly){button.hidden=true;$('#state').textContent=t('Review the text','Проверьте текст')}
  return
 }
 button.hidden=false
 button.disabled=performance.now()<sendAfter
 button.title=t('Search local PDFs and Word documents','Найти в PDF и Word на этом ПК')
 button.textContent=t('Search PC','Найти на ПК')
 button.setAttribute('aria-describedby',variant?'lookup tip':'tip')
 $('#state').textContent=t('Find company details','Поиск реквизитов')
 tip.textContent=t('Local PDF and Word files in Documents, Downloads and Desktop.','Поиск в PDF и Word на ПК. Документы, Загрузки и Рабочий стол.')
}
function companyActions(edited=false){
 if(edited)interimDetails=''
 const raw=words(),button=$('#submit'),summary=$('#lookup')
 const command=reviewOnly?'':localDetails(raw,interimDetails)
 const variant=!!command&&raw!==command
 lookup=variant?command:''
 summary.hidden=!variant
 summary.textContent=variant?t('Search for · “','Искать по команде · «')+command+t('”','»'):''
 if(variant)summary.tabIndex=0
 else summary.removeAttribute('tabindex')
 document.body.classList.toggle('lookup',variant)
 button.hidden=reviewOnly
 button.textContent=t('Search PC','Найти на ПК')
 button.title=t('Look in local PDF and Word files','Искать в PDF и Word на этом ПК')
 button.setAttribute('aria-describedby',variant?'lookup tip':'tip')
 const valid=usable()&&!/[\p{Cc}\p{Cf}]/u.test(raw)
 action.disabled=!valid
 button.disabled=!valid||raw.replace(/[^\p{L}\p{N}]/gu,'').length<3||performance.now()<sendAfter
 action.textContent=t('Insert','Вставить')
 if(!reviewOnly)$('#state').textContent=t('Check the company name','Проверьте название')
 tip.textContent=!valid?t('One line, up to 190 characters.','Одна строка, до 190 символов.'):
  reviewOnly?t('Speech interrupted. Check the name, then insert it in the search field.','Диктовка прервалась. Проверьте название и вставьте его в поиск.'):
  t('PDF and Word in Documents, Downloads and Desktop. No automatic saving.','PDF и Word в Документах, Загрузках и на Рабочем столе. Без автосохранения.')
}
function delaySend(){
 const b=$('#submit')
 b.disabled=true;sendAfter=performance.now()+650
 setTimeout(()=>{if(phase==='done'&&!b.hidden&&performance.now()>=sendAfter){if(company)companyActions();else b.disabled=!usable()}},670)
}

let company=false
let journalLimit=0,journalWordLimit=0
const wordLimit=()=>company?190:!journalLimit?5000:/^[.,!?…:;)»”\]]/u.test(words())?journalLimit:journalWordLimit
const usable=()=>words().length>0&&words().length<=wordLimit()
function journalTip(){
 const n=words().length,limit=wordLimit()
 const note=n>limit?t('Shorten the text · ','Сократите текст · '):reviewOnly?t('Check the partial phrase · ','Проверьте часть фразы · '):t('Journal only · ','Только в дневник · ')
 tip.textContent=note+n+' / '+limit
}
text.addEventListener('input',()=>{
 if(phase!=='done')return
 action.disabled=!usable()
 $('#submit').disabled=!usable()||performance.now()<sendAfter
 if(journalLimit)journalTip()
 else if(!usable())tip.textContent=t('Enter up to 5,000 characters.','Введите текст до 5 000 символов.')
 else if(reviewOnly)tip.textContent=t('Insert to keep editing the draft.','Вставьте текст, чтобы продолжить работу с черновиком.')
 else tip.textContent=t('You can edit the text here.','Можно исправить текст прямо здесь.')
 refreshDetails(true)
})
let sendAfter=0
function display(op,value){
 if(op==='tiny'){$('#chip').textContent='TinyASR · RU';return}
 if(op==='input'){endpoint=value;return}
 if(op==='ready'||op==='starting'){summary=null;endpoint=null}
 if(op==='company'){company=value===true;$('#title').textContent=t('Company','Компания');return}
 if(op==='journal'){[journalWordLimit,journalLimit]=value;$('#title').textContent=t('Journal entry','Фраза в дневник');return}
 if(op==='target'){target=typeof value==='string'?value.slice(0,160):'';return}
 if(op==='lang'){en=value==='en';document.documentElement.lang=en?'en':'ru';$('#title').textContent=t('Voice typing','Диктовка');$('#chip').textContent=t('RU · On this PC','RU · На ПК');$('#cancel span').textContent=$('#cancel').title=t('Cancel','Отмена');return}
 if(op==='light'){document.documentElement.classList.toggle('light',value===true);draw();return}
 if(op==='partial'){
  if(!journalLimit&&(target||company)&&['recording','processing'].includes(phase)&&value)interimDetails=value
  if(phase==='recording'&&value){text.textContent=value;text.classList.add('received');text.scrollTop=text.scrollHeight}
  return
 }
 const offline=t('Audio stays in memory on this PC. Nothing is sent or saved.','Звук остаётся в памяти ПК. Аудиофайл не создаётся.')
 const entries={
  missing:value==='retry'?
   [t('Download interrupted','Модуль не установлен'),t('Check your internet connection and make sure you have 160 MB of free space. Retry now or continue typing.','Проверьте подключение к интернету и свободное место на диске (160 МБ). Можно повторить загрузку или вернуться к вводу текста.'),t('No audio was recorded.','Запись не начиналась.'),'install',t('Retry download','Повторить загрузку')]:
   [t('Set up offline dictation','Настроить диктовку на ПК'),t('Download Vosk once to dictate in Russian without internet. About 60 MB to download from PyPI and Hugging Face or Alpha Cephei, 160 MB on disk.','Для диктовки на русском один раз скачайте Vosk. Дальше интернет не нужен. Загрузка с PyPI и Hugging Face или Alpha Cephei — 60 МБ, на диске — 160 МБ.'),t('The microphone stays off until you click Record.','Микрофон включится только после нажатия «Начать запись».'),'install',t('Download · 60 MB','Скачать · 60 МБ')],
  repair:value==='retry'?
   [t('Repair interrupted','Не удалось восстановить модуль'),t('Check your connection and make sure you have 160 MB of free space. The previous copy is unchanged.','Проверьте подключение к интернету и свободное место на диске (160 МБ). Предыдущая копия осталась на месте.'),t('Recording has not started.','Запись не начиналась.'),'repair',t('Retry download','Повторить загрузку')]:
   [t('Speech files failed verification','Модуль не прошёл проверку'),t('Download a verified copy of Vosk from PyPI and Hugging Face or Alpha Cephei. Your existing files will stay in place. About 160 MB of free space required.','Скачайте новую копию Vosk с PyPI и Hugging Face или Alpha Cephei. Мы проверим её и сохраним отдельно. Понадобится 160 МБ свободного места.'),t('Recording has not started.','Запись не начиналась.'),'repair',t('Repair · 60 MB','Восстановить · 60 МБ')],
  blocked:[t('Voice files unavailable','Нет доступа к модулю речи'),t('No safe location for another copy. Check access to the SingularHAOS-Models folder or contact support. Your files are unchanged.','Свободная папка для новой копии недоступна. Проверьте доступ к папке SingularHAOS-Models или обратитесь в поддержку. Файлы остались на месте.'),t('Recording has not started.','Запись не начиналась.'),'retry',t('Check again','Проверить снова')],
  installing:[t('Downloading','Загрузка модуля'),t('Verifying the speech engine and model.','Проверяем библиотеку и модель распознавания.'),t('You can cancel the download.','Можно отменить загрузку.')],
  loading:[t('Preparing…','Подготовка…'),t('Checking the local model.','Проверяем локальную модель.'),offline],
  ready:[t('Ready to record','Можно начинать'),t('Click Record, or hold it while you speak. You can also hold Space. Wait for “Listening” before speaking in Russian. Up to one minute.','Нажмите «Начать запись» или удерживайте кнопку либо пробел. Дождитесь «Слушаю» и говорите по-русски до минуты.'),offline,'arm',t('Record','Начать запись')],
  muted:[t('Microphone muted in Windows','Микрофон выключен в Windows'),t('Use the microphone mute key, or open Sound settings and unmute the microphone under Input. Then check again.','Нажмите клавишу с перечёркнутым микрофоном или включите микрофон в настройках звука в разделе «Ввод». Затем нажмите «Проверить снова».'),t('Recording is off. Input volume ','Запись не началась. Громкость входа ')+value+'%.','check',t('Check again','Проверить снова')],
  zero:[t('Input volume is zero','Громкость микрофона на нуле'),t('Open Sound settings, raise the microphone level under Input, then check again.','Откройте настройки звука и увеличьте громкость микрофона в разделе «Ввод». Затем нажмите «Проверить снова».'),t('Recording has not started.','Запись не началась.'),'check',t('Check again','Проверить снова')],
  checking:[t('Checking microphone…','Проверяем микрофон…'),t('Reading the mute switch.','Проверяем, включён ли звук в Windows.'),t('No audio capture.','Без записи.')],
  starting:[t('Starting microphone…','Включаем микрофон…'),t('Waiting for audio input.','Ждём доступа к микрофону.'),offline],
  recording:[t('Listening…','Слушаю…'),t('Speak in Russian. Text will appear here.','Говорите по-русски. Здесь появится текст.'),t('Recording stops after one minute or when you leave the window.','Запись остановится через минуту или при переходе в другое окно.'),'finish',t('Stop','Остановить')],
  processing:[t('Transcribing…','Завершаем расшифровку…'),text.textContent,offline],
  done:[t('Review the text','Проверьте текст'),value,t('Edit here, then insert into your draft.','Исправьте текст здесь и вставьте в черновик.'),'use',t('Insert text','Вставить текст')],
  silent:[t('No speech detected','Не разобрали речь'),t('Check your input device in Windows under System → Sound → Input. Speak a little closer to the microphone.','Проверьте устройство в Windows в разделе «Система → Звук → Ввод». Попробуйте говорить ближе к микрофону.'),offline,'retry',t('Try again','Повторить')],
  denied:[t('No microphone input','Микрофон недоступен'),t('Search for “Microphone” in Windows Settings. Allow microphone access for desktop apps. Then retry.','В параметрах Windows найдите «Микрофон». Разрешите доступ классическим приложениям и повторите запись.'),offline,'retry',t('Retry','Повторить')],
  failed:[t('Voice module unavailable','Модуль недоступен'),t('The module could not start or recording stopped. Retry or continue typing.','Модуль не запустился или запись прервалась. Попробуйте ещё раз или введите текст с клавиатуры.'),offline,'retry',t('Retry','Повторить')]
 }
 if(op==='silent'&&summary){
  const [heading,body]=endpoint?.standard?.muted&&endpoint?.communications?.muted?
   [t('Muted in Windows','Микрофон выключен в Windows'),t('Unmute the microphone in Sound settings, then retry.','Включите микрофон в настройках звука и повторите запись.')]:
   !summary.signal?[t('No input signal','Нет сигнала с микрофона'),t('Open Sound settings. Under Input, select the microphone and check its volume.','Проверьте клавишу микрофона. В настройках звука выберите устройство ввода и проверьте громкость.')]:
   summary.samples<10000?[t('Recording too short','Запись слишком короткая'),t('Wait for Listening and speak a complete phrase.','Дождитесь «Слушаю…» и произнесите фразу целиком.')]:
   [t('Audio received, no words recognised','Звук есть, слова не распознаны'),t('Try a Russian sentence in a quiet place. Keep speaking until the first words appear.','Произнесите фразу на русском без фонового шума. Дождитесь первых слов в окне.') ]
  const duration=(summary.samples/16000).toFixed(1)+t(' s',' с')
  entries.silent=[heading,body,summary.input+' · '+duration+' · '+(summary.level?t('Peak RMS ','Уровень до ')+Math.round(20*Math.log10(summary.level))+t(' dBFS',' дБFS'):t('Silence','Тишина')),'retry',t('Try again','Повторить')]
 }
 if(op==='denied'&&value==='lost'){
  entries.denied[0]=t('Microphone disconnected','Пропал звук с микрофона')
  entries.denied[1]=t('Reconnect the microphone or choose another input in Sound settings. Then try again.','Подключите микрофон или выберите другой в настройках звука. Затем повторите запись.')
 }
 if(op==='denied'&&value==='timeout'){
  entries.denied[0]=t('Microphone did not respond','Микрофон не отвечает')
  entries.denied[1]=t('Check microphone access and the input selected in Windows, then try again.','Проверьте доступ к микрофону и устройство ввода в Windows. Затем попробуйте ещё раз.')
 }
 if(op!=='review'&&!entries[op])return
 reviewOnly=op==='review'
 if(reviewOnly){
  op='done'
  entries.done[0]=t('Dictation interrupted','Диктовка прервалась')
  entries.done[2]=t('Only part of the phrase may be here. Edit the text or record again.','Часть фразы могла потеряться. Исправьте текст или запишите ещё раз.')
  interimDetails=''
 }
 const chip=$('#chip')
 chip.disabled=company||!!journalLimit||!['ready','missing','blocked','repair','failed','denied','silent','muted','zero'].includes(op)
 chip.title=chip.disabled?'':t('Choose another voice input method','Выбрать другой способ диктовки')
 chip.setAttribute('aria-label',chip.textContent+(chip.disabled?'':' · '+chip.title))
 sound.hidden=!['ready','silent','denied','muted','zero'].includes(op)
 sound.textContent=t('Sound settings','Настройки звука')
 sound.title=t('Select an input device in Windows','Выбрать микрофон в Windows')
 $('#cancel span').textContent=$('#cancel').title=op==='installing'?t('Cancel download','Отменить загрузку'):
  ['missing','failed','repair','blocked'].includes(op)?t('Type instead','К клавиатуре'):t('Cancel','Отмена')
 const [heading,body,info,next,label]=entries[op]
 phase=op
 if(op!=='done'){
  if(!['processing','recording'].includes(op))interimDetails=''
  lookup='';localOnly=false;$('#lookup').hidden=true;$('#lookup').textContent='';document.body.classList.remove('lookup')
 }
 if(!['recording','starting'].includes(op))cleanup()
 if(!['recording','processing','silent','done'].includes(op)){levels.fill(0);draw()}
 $('#state').textContent=heading
 text.contentEditable=op==='done'?'plaintext-only':'false'
 text.setAttribute('aria-label',op==='done'||op==='recording'||op==='processing'?t('Dictated text','Текст диктовки'):heading)
 text.setAttribute('role',op==='done'?'textbox':'region')
 text.spellcheck=false
 text.textContent=body;text.classList.toggle('received',op==='done');text.scrollTop=0
 tip.textContent=info
 if(op!=='recording')time.textContent=op==='installing'?value+'%':''
 $('progress').hidden=op!=='installing'
 if(op==='installing')$('progress').value=value
 action.hidden=!next;action.disabled=false;mode=next
 action.textContent=label||''
 action.toggleAttribute('data-capture',['ready','starting','recording'].includes(op))
 if(op==='starting'){
  action.textContent=t('Starting…','Включаем…')
  action.hidden=false;action.disabled=true
 }
 text.classList.toggle('ready',op==='ready')
 if(op==='ready'){
  const main=document.createElement('strong'),key=document.createElement('kbd')
  key.textContent=t('Space','Пробел')
  main.append(t('Hold ','Удерживайте '),key,t(' or the Record button',' или кнопку записи'))
  const note=document.createElement('span')
  note.textContent=t('Or click Record once. Wait for “Listening”, then speak in Russian for up to one minute.','Можно просто нажать «Начать запись». Дождитесь «Слушаю» и говорите по-русски до минуты.')
  if(company)note.textContent=t('Say the name in Russian or say “Найди реквизиты…” followed by the company name.','Назовите компанию или скажите «Найди реквизиты…» и её название.')
  text.replaceChildren(main,note)
 }
 const held=hold?.down&&op==='recording'
 action.toggleAttribute('data-holding',!!held)
 if(held){
  action.textContent=t('Release to stop','Отпустите')
  $('#state').textContent=t('Listening…','Слушаю…')
 }
 if(op==='ready')action.setAttribute('aria-keyshortcuts','Space')
 else action.removeAttribute('aria-keyshortcuts')
 const inputIssue=['muted','zero','silent','denied'].includes(op)
 document.body.classList.toggle('input-issue',inputIssue)
 if(op==='done'){
  text.setAttribute('aria-describedby','state tip')
  text.setAttribute('aria-multiline','true')
  action.setAttribute('aria-describedby','tip')
 }else{
  text.removeAttribute('aria-describedby')
  text.removeAttribute('aria-multiline')
  // Never read a live transcript as a Stop button's description.
  action.setAttribute('aria-describedby',op==='recording'?'state':'state preview tip')
 }
 retry.hidden=op!=='done';$('#retry span').textContent=retry.title=t('Record again','Записать ещё')
 if(op==='done')action.disabled=!usable()
 if(journalLimit&&op==='done'){
  journalTip()
  action.textContent=t('Insert in journal','Вставить в дневник')
 }
 const send=$('#submit')
 send.hidden=reviewOnly||op!=='done'||!target
 send.disabled=false
 send.removeAttribute('aria-describedby')
 if(!send.hidden){
  send.textContent=t('Send','Отправить')
  send.setAttribute('aria-describedby','tip')
  // A rapid second click on Stop must not hit Send in the new footer.
  delaySend()
  const model=target.split(' · ').slice(1).join(' · ')||target
  send.title=t('Send request','Отправить запрос')+' · '+model
  tip.textContent=t('Edit here or send to “','Исправьте текст здесь или отправьте в режиме «')+model+t('”.','».')
  action.textContent=t('Insert','Вставить')
  refreshDetails()
 }
 if(company&&op==='done'){
  if(!reviewOnly)delaySend()
  companyActions()
 }
 const main=$('main')
 if(op!=='installing')main.scrollTop=0
 // A disabled or hidden control loses focus as the recognizer changes phase.
 // Keep Cancel or other controls selected when the user has tabbed there.
 const focus=document.activeElement
 if(![document.body,document.documentElement,action,text].includes(focus)&&!focus?.hidden)return
 if(op==='done'){
  // Tab moves on to the footer. Enter edits text, never sends or saves it.
  text.focus({preventScroll:true})
  const sel=window.getSelection()
  if(sel){sel.selectAllChildren(text);sel.collapseToEnd()}
  text.scrollTop=text.scrollHeight
 }else if(next&&!action.disabled)action.focus({preventScroll:true})
}
function cleanup(){
 if(!rec)return
 const prev=rec;rec=null
 summary={level:prev.max||0,samples:prev.samples||0,input:prev.label||t('Microphone','Микрофон'),signal:!!prev.signal}
 clearInterval(prev.tick);clearTimeout(prev.flush)
 if(prev.track)prev.track.onended=null
 if(prev.node)prev.node.removeEventListener('processorerror',prev.onError)
 prev.stream?.getTracks().forEach(track=>track.stop())
 if(prev.node){prev.node.port.onmessage=null;prev.node.disconnect()}
 prev.context?.close().catch(()=>{})
}
function finish(interrupted=false){
 const r=rec
 if(!r||r.stopping||phase!=='recording')return
 action.disabled=true;r.stopping=true;r.interrupted=interrupted
 clearInterval(r.tick)
 r.node.port.postMessage('stop')
 r.stream.getTracks().forEach(track=>track.stop())
 r.flush=setTimeout(()=>flushed(r),600)
}
function flushed(r){
 if(rec!==r||!r.stopping)return
 cleanup()
 api.control(r.interrupted?'interrupted':'finish').catch(cancel)
}
function lost(r){
 if(rec!==r||r.stopping)return
 if(phase==='recording')return finish(true)
 cleanup()
 api.control('unavailable','lost').catch(cancel)
}
async function record(){
 const r=rec={start:performance.now(),level:0}
 try{
  const stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1},video:false})
  if(r!==rec){stream.getTracks().forEach(track=>track.stop());return}
  r.stream=stream
  const track=r.track=stream.getAudioTracks()[0]
  if(!track||track.readyState!=='live')return lost(r)
  track.onended=()=>lost(r)
  r.label=(track.label||t('Microphone','Микрофон')).replace(/^(Default|По умолчанию)\s*[-–]\s*/i,'').slice(0,42)
  r.samples=r.max=0
  const ctx=r.context=new AudioContext({sampleRate:16000})
  if(ctx.sampleRate!==16000)throw Error()
  await ctx.audioWorklet.addModule('speech-worklet.js')
  if(r!==rec)return
  r.node=new AudioWorkletNode(ctx,'local-voice')
  r.onError=()=>lost(r)
  r.node.addEventListener('processorerror',r.onError)
  r.node.port.onmessage=({data})=>{
   if(r!==rec)return
   if(data==='end'){flushed(r);return}
   if(!data.byteLength)return
   r.lastFrame=performance.now()
   let sum=0
   for(const sample of new Int16Array(data))sum+=(sample/32768.0)**2
   r.level=Math.sqrt(2*sum/data.byteLength)
   r.max=Math.max(r.max,r.level);r.samples+=data.byteLength/2
   if(r.level>.002&&!r.signal){r.signal=true;tip.textContent=r.label+t(' · Signal detected',' · Звук есть')}
   api.pcm(data)
  }
  // Do not announce Listening while the device is still opening. A track
  // can disappear during getUserMedia, addModule, resume or the IPC round trip.
  const source=ctx.createMediaStreamSource(stream)
  await ctx.resume()
  if(rec!==r)return
  if(track.readyState!=='live'||ctx.state!=='running')return lost(r)
  if(!await api.control('started'))throw Error()
  if(rec!==r||r.stopping)return
  if(track.readyState!=='live')return lost(r)
  tip.textContent=r.label+t(' · Waiting for audio…',' · Ждём звук…')
  source.connect(r.node);r.node.connect(ctx.destination)
  r.start=r.lastFrame=performance.now()
  r.tick=setInterval(()=>{
   if(rec!==r||r.stopping)return
   const now=performance.now()
   // A silent room still supplies PCM frames. Only stop on missing frames,
   // an ended track or a prolonged input outage reported by Chromium.
   r.mutedAt=track.muted?(r.mutedAt||now):0
   if(track.readyState!=='live'||now-r.lastFrame>3200||r.mutedAt&&now-r.mutedAt>3200)return lost(r)
   const elapsed=Math.floor((now-r.start)/1000)
   time.textContent='0:'+String(Math.min(59,elapsed)).padStart(2,'0')+' / 1:00'
   draw(r.level)
   if(elapsed>=60)finish()
   if(elapsed>=4&&!r.signal)tip.textContent=t('No input signal. Check the microphone in Windows.','Нет сигнала. Проверьте микрофон в настройках Windows.')
  },100)
 }catch{
  if(rec!==r)return
  cleanup();await api.control('unavailable').catch(cancel)
 }
}
// A click still toggles. Holding Record or the space bar is local to this
// window and never inserts, sends or searches on release.
let hold=null,blockClick=false
const root=document.documentElement
const canHold=()=>phase==='ready'&&mode==='arm'&&!action.disabled&&!action.hidden
function queueHold(pointer){
 if(hold||!canHold())return
 const job=hold={pointer,down:false}
 job.timer=setTimeout(async()=>{
  if(hold!==job||!canHold())return
  if(pointer!==null){
   try{root.setPointerCapture(pointer)}catch{endHold(true);return}
  }
  job.down=true
  if(pointer!==null)blockClick=true
  action.disabled=true
  const ok=await api.control('arm').catch(()=>false)
  if(hold!==job)return
  if(!ok){action.disabled=false;endHold(true);return}
  await record()
 },300)
}
function endHold(interrupted=false){
 const job=hold
 if(!job)return
 hold=null
 clearTimeout(job.timer)
 if(interrupted&&job.pointer!==null)blockClick=true
 if(!job.down)return
 if(job.pointer!==null&&root.hasPointerCapture(job.pointer))root.releasePointerCapture(job.pointer)
 if(phase==='recording'&&rec){finish(interrupted);return}
 // Releasing during the device prompt must never leave a hot microphone.
 if(phase==='starting'||phase==='ready'){
  cleanup()
  api.control('withdraw').catch(cancel)
 }
}
window.addEventListener('pointerdown',e=>{
 if(!e.isTrusted)return
 if(hold){if(e.pointerId!==hold.pointer)endHold(true);return}
 blockClick=false
 if(e.isPrimary&&e.button===0&&e.target===action&&e.detail<=1)queueHold(e.pointerId)
},true)
window.addEventListener('pointermove',e=>{
 if(!hold||hold.pointer!==e.pointerId||hold.down)return
 const r=action.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)endHold(true)
},true)
window.addEventListener('pointerup',e=>{
 if(e.button===0&&hold?.pointer===e.pointerId)endHold()
},true)
for(const type of ['pointercancel','lostpointercapture'])window.addEventListener(type,e=>{
 if(hold?.pointer===e.pointerId)endHold(true)
},true)
window.addEventListener('click',e=>{
 if(blockClick&&e.detail>0){blockClick=false;e.preventDefault();e.stopImmediatePropagation()}
},true)
window.addEventListener('keydown',e=>{
 if(e.code!=='Space'||!e.isTrusted||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.isComposing)return
 if(hold?.pointer===null){e.preventDefault();return}
 if(e.repeat||!canHold()||![document.body,action,root].includes(e.target))return
 // Keep keyboard activation of a focused button as a single press.
 e.preventDefault()
 queueHold(null)
})
window.addEventListener('keyup',e=>{
 if(e.code!=='Space'||hold?.pointer!==null)return
 e.preventDefault()
 const tap=!hold.down&&e.target===action&&canHold()
 endHold()
 if(tap)action.onclick(e)
})

// A zoomed-in window can scroll its guidance below the editable text.
const scrollArea=$('main')
const updateTipStop=()=>{
 const overflow=scrollArea.scrollHeight>scrollArea.clientHeight+1
 if(overflow)tip.tabIndex=0
 else tip.removeAttribute('tabindex')
}
const zoomObserver=new ResizeObserver(updateTipStop)
for(const node of [scrollArea,...scrollArea.children])zoomObserver.observe(node)
api.listen(display)
action.onclick=async event=>{
 if(!event.isTrusted||action.disabled||action.hidden||event.detail>1)return
 const op=mode
 if(op==='finish')return finish()
 action.disabled=true
 if(await api.control(op,op==='use'?words():undefined).catch(()=>false)){if(op==='arm')await record()}
 else action.disabled=false
}
$('#submit').onclick=async event=>{
 const b=event.currentTarget
 if(!event.isTrusted||b.disabled||b.hidden||(!target&&!company)||phase!=='done'||reviewOnly)return
 b.disabled=true
 if(company){
  const source=words()
  if(usable()&&(!lookup||lookup===localDetails(source,interimDetails))){
   await api.control('company-search',{source,variant:lookup}).catch(()=>{})
  }
  b.disabled=false
  return
 }
 // No fall-through from a local search to sending the text to a provider.
 if(globalThis.haosShortcut?.(words())){await api.control('navigate',words()).catch(()=>{})}
 else if(lookup){
  if(lookup===localDetails(words(),interimDetails))await api.control('lookup',{source:words(),request:lookup}).catch(()=>{})
 }else if(!localOnly)await api.control('submit',words()).catch(()=>{})
 b.disabled=false
}
$('#chip').onclick=e=>{
 if(e.isTrusted&&!journalLimit&&!e.currentTarget.disabled)api.control('options').catch(()=>{})
}
retry.onclick=e=>{if(e.isTrusted&&e.detail<=1&&!retry.hidden)api.control('retry').catch(cancel)}
$('#cancel').onclick=cancel
window.addEventListener('pagehide',()=>{clearTimeout(hold?.timer);hold=null;cleanup()})
window.addEventListener('blur',()=>{
 if(hold)endHold(true)
 else if(phase==='starting')cancel()
 else finish()
})
window.onkeydown=e=>{if(e.key==='Escape')cancel();else if(e.key==='Enter'&&e.repeat&&e.target.closest?.('button'))e.preventDefault()}
draw()
api.control('init')
