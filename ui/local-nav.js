'use strict'
// Strict navigation only. Never infer write operations from the transcript.
;((root)=>{
 const destinations=[
  ['bank','Money','Деньги',/^(?:деньги|финансы|(?:банковск(?:ую|ие) )?выписк[уи]|движение денег|расходы(?: и доходы)?|доходы и расходы|денежный поток|cash flow|money|bank statements?)$/iu],
  ['identity','Singular ID','Singular ID',/^(?:singular id|сингуляр (?:айди|ай ди|id)|(?:мой )?(?:профиль|аккаунт)|my account)$/iu],
  ['devices','Devices','Устройства',/^(?:(?:мои |подключ[её]нные )?устройства|(?:my |connected )?devices)$/iu],
  ['companies','Companies','Организации',/^(?:организации|компании|бизнес|business|companies)$/iu],
  ['today','Today','Сегодня',/^(?:план на сегодня|сводк[ау] на сегодня|сегодня|today)$/iu],
  ['rules','Automations','Сценарии',/^(?:сценарии|автоматизации|automations)$/iu],
  ['journal','Journal','Дневник',/^(?:(?:личный )?дневник|фраз[ау] дня|journal)$/iu]
 ]
 function parse(text){
  if(typeof text!=='string'||text.length>90||/[\p{Cf}\p{Cc}]/u.test(text))return null
  const q=text.normalize('NFKC').trim().replace(/ +/g,' ').replace(/[.?!]+$/u,'').trim()
   .replace(/^(?:пожалуйста,? |please )?/iu,'').replace(/^(?:(?:покажи|открой|открыть) (?:мне )?|перейди в |(?:open|show) (?:me )?)/iu,'')
  const r=destinations.find(v=>v[3].test(q))
  return r?{id:r[0],en:r[1],ru:r[2]}:null
 }
 root.haosShortcut=parse
})(globalThis)
