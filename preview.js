'use strict'
const entries = [
  ['2026-12-18','Аренда',-4250000],
  ['2026-12-15','Оплата проекта',12000000],
  ['2026-12-08','Услуги связи',-190000],
  ['2026-11-19','Аренда',-4250000],
  ['2026-11-10','Аванс',3200000]
].map(([when,memo,value],i)=>({when,memo,amount:Math.abs(value),kind:value<0?'out':'in',unit:'RUB',hash:String(i)}))
const el=id=>document.getElementById(id)
const rub=value=>value.toLocaleString('ru-RU')+' ₽'
function render(){
  const bank=entries.filter(row=>row.when.slice(5,7)===el('month').value)
  const [v]=singularDay.ledger([{business:{bank}}]).totals
  el('plus').textContent=rub(v.in/100n)
  el('minus').textContent=rub(v.out/100n)
  el('delta').textContent=rub((v.in-v.out)/100n)
  el('rows').replaceChildren(...bank.map(row=>{
    const item=document.createElement('div'), label=document.createElement('span')
    const date=document.createElement('small'), value=document.createElement('b')
    item.className='row'
    date.textContent=row.when.split('-').reverse().join('.')
    label.append(row.memo,date)
    value.textContent=(row.kind==='out'?'−':'+')+rub(row.amount/100)
    item.append(label,value)
    return item
  }))
}
el('month').onchange=render
render()
