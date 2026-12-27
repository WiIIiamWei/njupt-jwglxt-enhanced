import {createApp,h,ref,onMounted,onUpdated,nextTick} from 'vue'
import {MiuixTabRow,MiuixSearchBar,MiuixSnackbarHost,MiuixFloatingActionButton,showSnackbar} from 'miuix-vue'
import theme from 'miuix-vue/style.css'

export {showSnackbar}

export function installSnackbarHost(){
  if(document.querySelector('#ny-snackbar-host'))return
  const node=document.createElement('div')
  node.id='ny-snackbar-host'
  node.style.display='contents'
  document.body.appendChild(node)
  createApp({render:()=>h(MiuixSnackbarHost)}).mount(node)
}

async function writeClipboard(text){
  try{
    if(navigator.clipboard&&navigator.clipboard.writeText){
      await navigator.clipboard.writeText(text)
      return true
    }
  }catch{}
  try{
    const area=document.createElement('textarea')
    area.value=text
    area.setAttribute('readonly','')
    area.style.cssText='position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0'
    const host=document.body||document.documentElement
    host.appendChild(area)
    const selection=document.getSelection()
    const previous=selection&&selection.rangeCount?selection.getRangeAt(0):null
    area.select()
    const ok=document.execCommand('copy')
    area.remove()
    if(previous&&selection){selection.removeAllRanges();selection.addRange(previous)}
    return ok
  }catch{return false}
}

export async function copyText(value,label=''){
  const text=String(value??'').trim()
  if(!text)return false
  const ok=await writeClipboard(text)
  const preview=text.length>52?text.slice(0,52)+'…':text
  showSnackbar({
    message:(ok?'已复制：':'复制失败，请手动选择文本：')+(label?label+' ':'')+preview,
    actionLabel:ok?'知道了':undefined,
    duration:ok?'short':'long'
  })
  return ok
}

const fabCSS=`
:host{display:contents}
.ny-fab{position:fixed;right:22px;bottom:24px;z-index:1100;opacity:0;transform:translateY(14px) scale(.92);pointer-events:none;transition:opacity .18s ease,transform .18s ease}
.ny-fab.shown{opacity:1;transform:none;pointer-events:auto}
.ny-fab .m-fab{--m-fab-min-width:52px;--m-fab-min-height:52px;--m-fab-color:var(--ny-primary,var(--m-color-primary));color:#fff;box-shadow:0 10px 30px #00000033}
.ny-fab .m-fab svg{display:block}
@media(max-width:700px){.ny-fab{right:16px;bottom:84px}}
@media print{.ny-fab{display:none}}
`

export function installBackToTop(){
  if(window!==window.top||document.querySelector('#ny-fab-host'))return
  const host=document.createElement('div')
  host.id='ny-fab-host'
  host.style.display='contents'
  document.documentElement.appendChild(host)
  const root=host.attachShadow({mode:'open'})
  const style=document.createElement('style')
  style.textContent=theme+'\n'+fabCSS
  const mount=document.createElement('div')
  root.append(style,mount)
  const shown=ref(false)
  const homeMain=()=>document.querySelector('#njupt-miuix')?.shadowRoot?.querySelector('main')||null
  function scrollTop(){
    const main=homeMain()
    if(main&&main.scrollHeight>main.clientHeight+10)return main.scrollTop
    return window.scrollY||document.documentElement.scrollTop||document.body?.scrollTop||0
  }
  function position(){
    const next=scrollTop()>480
    if(shown.value!==next)shown.value=next
  }
  window.addEventListener('scroll',position,{passive:true})
  document.addEventListener('scroll',position,{capture:true,passive:true})
  const timer=setInterval(position,400)
  createApp({render(){
    return h('div',{class:['ny-fab',{shown:shown.value}]},[
      h(MiuixFloatingActionButton,{
        'aria-label':'回到顶部',
        title:'回到顶部',
        onClick:()=>{
          const main=homeMain()
          shown.value=false
          if(main&&main.scrollHeight>main.clientHeight+10)main.scrollTo({top:0,behavior:'smooth'})
          else window.scrollTo({top:0,behavior:'smooth'})
          setTimeout(position,500)
        }
      },()=>h('svg',{viewBox:'0 0 24 24',width:24,height:24,fill:'none',stroke:'currentColor','stroke-width':2.2,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':true},h('path',{d:'M12 19V5M6 11l6-6 6 6'})))
    ])
  }}).mount(mount)
  return ()=>clearInterval(timer)
}

function measureLabel(text){
  let width=0
  for(const ch of String(text||''))width+=ch.codePointAt(0)>255?14.5:8.5
  return width
}

export const SegmentedTabRow={
  name:'SegmentedTabRow',
  props:{
    tabs:{type:Array,default:()=>[]},
    modelValue:{type:Number,default:0},
    ariaLabel:{type:String,default:''}
  },
  emits:['update:modelValue'],
  setup(props,{emit}){
    const root=ref(null)
    function syncButtons(){
      const el=root.value
      if(!el)return
      const buttons=el.querySelectorAll('.m-tab-row__item')
      buttons.forEach((btn,i)=>{
        if(btn.getAttribute('role')==='tab')btn.removeAttribute('role')
        btn.removeAttribute('aria-selected')
        btn.setAttribute('aria-pressed',String(i===props.modelValue))
      })
    }
    onMounted(()=>{syncButtons();nextTick(syncButtons)})
    onUpdated(syncButtons)
    return ()=>{
      const count=props.tabs.length||1
      const maxText=Math.max(0,...props.tabs.map(measureLabel))
      const perTab=Math.max(68,Math.ceil(maxText+28))
      const ideal=count*perTab+(count-1)*5+10
      return h('div',{
        ref:root,
        class:'seg ny-tab-row',
        role:props.ariaLabel?'group':undefined,
        'aria-label':props.ariaLabel||undefined,
        style:{width:`min(100%, ${ideal}px)`}
      },[
        h(MiuixTabRow,{
          contour:true,
          tabs:props.tabs,
          modelValue:props.modelValue,
          'onUpdate:modelValue':i=>emit('update:modelValue',i)
        })
      ])
    }
  }
}

export const AccessibleSearchBar={
  name:'AccessibleSearchBar',
  props:{
    modelValue:{type:String,default:''},
    label:{type:String,default:'搜索'},
    ariaLabel:{type:String,default:''},
    cancelText:{type:String,default:'取消'}
  },
  emits:['update:modelValue','search'],
  setup(props,{emit}){
    const root=ref(null)
    const expanded=ref(false)
    function syncInput(){
      const input=root.value?.querySelector('.m-search-bar__input')
      const name=props.ariaLabel||props.label
      if(input&&name&&input.getAttribute('aria-label')!==name)input.setAttribute('aria-label',name)
    }
    onMounted(syncInput)
    onUpdated(syncInput)
    return ()=>h('div',{ref:root,class:'ny-search-wrap'},[
      h(MiuixSearchBar,{
        modelValue:props.modelValue,
        expanded:expanded.value,
        label:props.label,
        cancelText:props.cancelText,
        'onUpdate:modelValue':v=>emit('update:modelValue',v),
        'onUpdate:expanded':v=>{expanded.value=v},
        onSearch:v=>emit('search',v)
      })
    ])
  }
}

export const DialogBody={
  name:'DialogBody',
  props:{
    dialogLabel:{type:String,default:''},
    className:{type:String,default:''}
  },
  setup(props,{slots}){
    const box=ref(null)
    function syncDialog(){
      const dialog=box.value?.closest('[role=dialog]')
      if(dialog&&props.dialogLabel&&dialog.getAttribute('aria-label')!==props.dialogLabel){
        dialog.setAttribute('aria-label',props.dialogLabel)
      }
    }
    onMounted(syncDialog)
    onUpdated(syncDialog)
    return ()=>h('div',{ref:box,class:props.className||undefined},slots.default?.())
  }
}
