import {createApp,h,ref} from 'vue'
import {MiuixButton} from 'miuix-vue'
import theme from 'miuix-vue/style.css'
import collapseCSS from './query-collapse.css'
import {isPrimaryFrame} from './miuix-helpers.js'

const globalCSS='html[data-nymx=on] body [data-ny-extra-field][data-ny-extra-field][data-ny-extra-field]:not([data-ny-extra-shown]){display:none!important}'
const excludedRoot='.modal,.ui-dialog,.layui-layer,[role=dialog],dialog,.ny-preview-host,#njupt-miuix,.ny-filter-title,.ny-sheet-bar,.ny-sheet-mask,.ny-collapse-bar'
const containerSelector='.query-panel .panel-body,form,.searchbox,.searchBox,.form-horizontal,.form-inline,.query-form'
const wrapSelector='.col-md-4,.col-md-3,.col-md-6,.col-sm-4,.col-sm-6,.col-sm-3,.col-sm-8,.col-sm-9,.col-lg-4,.col-lg-3'
const controlSelector='select,textarea,input:not([type=hidden]):not([type=button]):not([type=submit]):not([type=reset]):not([type=image]),.chosen-container,.select2-container'
const actionSelector='#search_go,#btn_search,.btn-query,[type=submit],[type=reset],.sl_aff_btn,.sl_bar_btn'
const visible=el=>!!el&&el.getClientRects().length>0&&getComputedStyle(el).visibility!=='hidden'
const clean=value=>String(value??'').replace(/\s+/g,' ').replace(/[:：]$/,'').trim()
const ignoredOption=/^(?:全部|不限|请选择|--|—|-)$/

function isFilterGroup(group){
  if(group.matches('.sl_aff_btn,.sl_bar_btn')||group.querySelector(actionSelector))return false
  if(!group.querySelector(controlSelector))return false
  const buttons=[...group.querySelectorAll('button,a.btn,input[type=button]')]
  if(buttons.some(b=>/^(?:查\s*询|检\s*索|搜\s*索|重\s*置|清\s*空)$/.test(clean(b.value||b.textContent))))return false
  return true
}

function blocked(){
  const root=document.documentElement
  const kind=root.dataset.nybiz||''
  if(root.hasAttribute('data-ny-retake'))return true
  if(kind==='course'||kind==='room'||kind==='evaluate')return true
  if(document.querySelector('#ajaxForm1 .table-xspj,#ajaxForm1 #qs,.panel-pjdx'))return true
  return false
}

function fire(el,type){
  el.dispatchEvent(new Event(type,{bubbles:true}))
  if(type==='change'&&el.tagName==='SELECT'){
    try{
      const jq=window.jQuery
      if(jq&&jq.fn&&jq.fn.chosen)jq(el).trigger('chosen:updated')
      if(jq&&jq.fn&&jq.fn.select2)jq(el).trigger('change.select2')
    }catch{}
  }
}

function extractChips(groups){
  const chips=[],seen=new Set()
  for(const group of groups){
    const labelEl=group.querySelector('.control-label,label')
    const name=clean(labelEl?.textContent)||clean(group.getAttribute('data-ny-field'))||'条件'
    const add=(value,clear)=>{
      const text=clean(value)
      if(!text)return
      const key=name+'|'+text
      if(seen.has(key))return
      seen.add(key)
      chips.push({name,value:text,clear})
    }
    for(const el of group.querySelectorAll('select')){
      if(el.matches('[multiple]')){
        for(const option of el.selectedOptions){
          if(!option.value||ignoredOption.test(clean(option.text)))continue
          add(option.text,()=>{option.selected=false;fire(el,'change')})
        }
        continue
      }
      const option=el.selectedOptions[0]
      if(!option)continue
      const text=clean(option.text)
      if(!text||!option.value||ignoredOption.test(text))continue
      const options=[...el.options]
      const resetIndex=options.findIndex(o=>!o.disabled&&(!o.value||ignoredOption.test(clean(o.text))))
      const fallbackIndex=resetIndex>=0?resetIndex:options.findIndex(o=>o.defaultSelected&&!o.disabled)
      if(fallbackIndex<0||el.selectedIndex===fallbackIndex)continue
      add(text,()=>{el.selectedIndex=fallbackIndex;fire(el,'input');fire(el,'change')})
    }
    for(const el of group.querySelectorAll('input:not([type=hidden]):not([type=radio]):not([type=checkbox]):not([type=file]):not([type=submit]):not([type=button]):not([type=reset])')){
      if(el.disabled)continue
      const value=clean(el.value)
      if(!value)continue
      add(value,()=>{el.value='';fire(el,'input');fire(el,'change')})
    }
    for(const el of group.querySelectorAll('input[type=checkbox]:checked,input[type=radio]:checked')){
      if(el.disabled)continue
      const label=el.closest('label')||el.labels?.[0]
      const value=clean(label?.textContent)||clean(el.value)||'已选'
      add(value,()=>{el.checked=false;fire(el,'change')})
    }
  }
  return chips
}

function mountToolbar(form){
  const host=document.createElement('div')
  host.className='ny-collapse-bar'
  const root=host.attachShadow({mode:'open'})
  const style=document.createElement('style')
  style.textContent=theme+'\n'+collapseCSS
  const pane=document.createElement('div')
  root.append(style,pane)
  if(form.matches('table,tbody,thead,tr,ul,ol'))form.before(host)
  else form.prepend(host)
  const hasHeading=/查询条件|筛选/.test(clean(form.previousElementSibling?.matches?.('.panel-heading')?form.previousElementSibling.textContent:''))
  const expanded=ref(false)
  const chips=ref([])
  const extra=ref(0)
  const state={host,expanded,chips,extra,extraEls:[],app:null}
  const app=createApp({render(){
    const list=chips.value
    return h('div',{class:'collapse-card'},[
      h('div',{class:'collapse-head'},[
        hasHeading?null:h('strong','查询条件'),
        h('small',list.length?'已填 '+list.length+' 项':'未填写条件'),
        extra.value?h(MiuixButton,{type:'default','aria-expanded':expanded.value,onClick:()=>{
          expanded.value=!expanded.value
          for(const el of state.extraEls)el.toggleAttribute('data-ny-extra-shown',expanded.value)
        }},()=>expanded.value?'收起筛选':'展开更多筛选 ('+extra.value+')'):null
      ]),
      list.length?h('div',{class:'collapse-chips'},list.map((chip,i)=>h('button',{
        type:'button',key:i,class:'chip',title:'点击清除此条件',
        'aria-label':'清除条件 '+chip.name+' '+chip.value,
        onClick:chip.clear
      },[h('em',chip.name),h('span',chip.value),h('i',{'aria-hidden':'true'},'×')]))):null
    ])
  }})
  app.mount(pane)
  state.app=app
  return state
}

function destroy(state){
  if(!state)return
  for(const el of state.extraEls){delete el.dataset.nyExtraField;el.removeAttribute('data-ny-extra-shown')}
  state.extraEls=[]
  try{state.app?.unmount()}catch{}
  state.host.remove()
}

function update(form,state,groups){
  const expanded=state.expanded.value
  for(const el of state.extraEls){delete el.dataset.nyExtraField;el.removeAttribute('data-ny-extra-shown')}
  state.extraEls=[]
  const extras=groups.slice(5)
  for(const group of extras){
    const wrap=group.closest(wrapSelector)
    const wrappable=wrap&&wrap.querySelectorAll('.form-group').length===1&&
      wrap.querySelectorAll('input:not([type=hidden]),select,textarea,button').length===group.querySelectorAll('input:not([type=hidden]),select,textarea,button').length
    for(const el of wrappable?[group,wrap]:[group]){
      el.dataset.nyExtraField=''
      el.toggleAttribute('data-ny-extra-shown',expanded)
      state.extraEls.push(el)
    }
  }
  state.extra.value=extras.length
  state.chips.value=extractChips(groups)
}

let stopPreviousCollapse=null

export function installQueryCollapse(){
  if(!isPrimaryFrame())return
  stopPreviousCollapse?.()
  const style=document.createElement('style')
  style.textContent=globalCSS
  ;(document.head||document.documentElement).appendChild(style)
  const mounted=new Map()
  let pending=0,disposed=false
  const timers=[]

  function scan(){
    pending=0
    if(disposed||!document.body)return
    if(blocked()){
      for(const state of mounted.values())destroy(state)
      mounted.clear()
      return
    }
    const groups=[...document.querySelectorAll('.form-group')].filter(group=>
      !group.parentElement?.closest('.form-group')&&!group.closest(excludedRoot)&&
      (group.hasAttribute('data-ny-extra-field')||visible(group))&&isFilterGroup(group))
    const byForm=new Map()
    for(const group of groups){
      const form=group.closest(containerSelector)||group.parentElement
      if(!form||form===document.body||form.closest(excludedRoot)||form.matches('table,tbody,thead,tr,ul,ol'))continue
      if(!byForm.has(form))byForm.set(form,[])
      byForm.get(form).push(group)
    }
    for(const [form,state] of mounted){
      if(!form.isConnected||!state.host.isConnected||(byForm.get(form)?.length||0)<6){
        destroy(state)
        mounted.delete(form)
      }
    }
    for(const [form,list] of byForm){
      if(list.length<6)continue
      let state=mounted.get(form)
      if(!state){
        state=mountToolbar(form)
        mounted.set(form,state)
      }
      update(form,state,list)
    }
  }
  function schedule(){if(!disposed&&!pending)pending=requestAnimationFrame(scan)}
  const observer=new MutationObserver(records=>{
    if(records.some(record=>record.type==='attributes'?record.attributeName==='data-nybiz':
      record.target.closest?.('form,.searchbox,.form-horizontal')||
      [...record.addedNodes,...record.removedNodes].some(node=>node.nodeType===1&&(node.matches?.('form,.form-group,.searchbox,.form-horizontal')||node.querySelector?.('form,.form-group')))))schedule()
  })
  observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class','style','hidden','disabled','data-nybiz']})
  for(const type of ['input','change','reset'])document.addEventListener(type,schedule,true)
  const onLoad=()=>scan()
  window.addEventListener('load',onLoad,{once:true})
  stopPreviousCollapse=()=>{
    disposed=true
    if(pending){cancelAnimationFrame(pending);pending=0}
    for(const t of timers)clearTimeout(t)
    observer.disconnect()
    for(const type of ['input','change','reset'])document.removeEventListener(type,schedule,true)
    window.removeEventListener('load',onLoad)
    for(const state of mounted.values())destroy(state)
    mounted.clear()
    style.remove()
  }
  scan()
  for(const ms of [300,1200,3000])timers.push(setTimeout(scan,ms))
}
