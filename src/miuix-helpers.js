import {createApp,h,ref,onMounted,onUpdated,nextTick} from 'vue'
import {MiuixTabRow,MiuixSearchBar,MiuixSnackbarHost,showSnackbar} from 'miuix-vue'

export {showSnackbar}

export function installSnackbarHost(){
  if(document.querySelector('#ny-snackbar-host'))return
  const node=document.createElement('div')
  node.id='ny-snackbar-host'
  node.style.display='contents'
  document.body.appendChild(node)
  createApp({render:()=>h(MiuixSnackbarHost)}).mount(node)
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
