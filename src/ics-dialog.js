import {h,shallowRef,reactive} from 'vue'
import {MiuixButton as Button} from 'miuix-vue'
import {downloadCalendar} from './ics.js'

export function choice(label,options,value,change){
  return h('label',{class:'ics-row'},[label,h('select',{value,onChange:e=>change(e.target.value)},
    options.map(([id,name])=>h('option',{value:id},name)))])
}
export function toggle(label,state,field){
  return h('label',[h('input',{type:'checkbox',checked:state[field],onChange:e=>state[field]=e.target.checked}),label])
}

// Take a snapshot on click so background grid updates cannot change a pending download.
export function calendarAction(){
  const active=shallowRef(null)
  const close=()=>active.value=null
  return (prepare,caption='导出日历 ICS')=>{
    const open=()=>{
      const config=prepare()
      active.value={...config,state:reactive(config.defaults),controller:new AbortController()}
    }
    const button=h(Button,{onClick:open},()=>caption)
    if(!active.value)return button
    const {state,title,fields,preview,summary,load,controller}=active.value
    const {events=[],skipped=[],warning,error,filename}=preview(state)
    const sorted=[...new Map(events.map(e=>[e.key,e])).values()].sort((a,b)=>
      a.date.localeCompare(b.date)||a.start.localeCompare(b.start))
    const save=()=>{
      if(!sorted.length||error)return
      try{
        downloadCalendar(sorted,state.alarms.split(',').map(Number).filter(Boolean),filename)
        close()
      }catch{state.failure='无法生成文件，请检查时间或重试。'}
    }
    return [button,h('dialog',{class:'ics-dialog','aria-label':title,onClose:close,
      onVnodeMounted:({el})=>{
        el.showModal()
        load?.(state,el.getRootNode(),controller.signal)
      },
      onVnodeBeforeUnmount:()=>controller.abort()},[
      h('h2',title),summary?.(state,sorted,error),...fields(state),
      summary?null:h('div',{class:'ics-summary','aria-live':'polite'},[
        error||'预计导出 '+sorted.length+' 条日程',
        sorted.length?h('small',sorted[0].date+' 至 '+sorted.at(-1).date+' · 北京时间'):null
      ]),
      warning?h('p',{class:'ics-warning'},warning):null,
      skipped.length?h('details',[h('summary','跳过 '+skipped.length+' 条记录，查看原因'),
        h('ul',skipped.map(reason=>h('li',reason)))]):null,
      state.failure?h('p',{role:'alert'},state.failure):null,
      h('div',{class:'ics-actions'},[
        h(Button,{onClick:close},()=>'取消'),
        h(Button,{type:'primary',disabled:!!error||!sorted.length,onClick:save},()=>'下载 ICS')
      ])
    ])]
  }
}
