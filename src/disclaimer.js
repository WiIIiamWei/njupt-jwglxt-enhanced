import {schoolSite} from './site.js'
import {createApp,h,ref} from 'vue'
import {MiuixButton,MiuixDialog} from 'miuix-vue'
import {DialogBody} from './miuix-helpers.js'

// Show once per userscript installation, independent of script version. This is deliberately a
// different key and lifecycle from the seven-day menu compatibility warning.
const key='njupt:usageNotice:1'
export function usageNotice(root,read,save){
  if(window!==window.top||!schoolSite)return null
  try{
    if(read(key,false)||typeof GM_getValue!=='function'&&localStorage.getItem(key)==='1')return null
  }catch{}
  const node=document.createElement('div')
  node.className='ny-disclaimer'
  node.style.display='contents'
  root.append(node)
  return new Promise(resolve=>{
    let done=false
    const open=ref(true)
    const app=createApp({render(){
      return h(MiuixDialog,{
        modelValue:open.value,
        title:'使用提示与免责声明',
        closeOnClickModal:false,
        'onUpdate:modelValue':v=>{if(!v)accept()}
      },{
        default:()=>h(DialogBody,{className:'usage-notice',dialogLabel:'使用提示与免责声明'},()=>[
          h('div',{class:'usage-symbol','aria-hidden':'true'},'!'),
          h('p','本脚本由第三方开发，仅用于改善页面显示与操作体验，不能替代学校原版教务系统。'),
          h('p','学校页面变化、网络延迟或脚本解析错误，可能导致显示与实际结果不一致，出现选课未成功、漏选、多选或误退等情况。'),
          h('div',{class:'usage-check'},[
            h('strong','选课后请到原版教务系统核对'),
            h('p','在 Tampermonkey 中停用本脚本，刷新页面，核对已选课程、教学班、志愿顺序和提交状态。最终结果以学校系统记录为准。')
          ]),
          h('p',{class:'usage-liability'},'请自行判断并承担使用风险。在法律允许的范围内，作者对使用本脚本造成的误操作及其后果不承担责任。'),
          h(MiuixButton,{type:'primary',onClick:accept},()=>'我已知晓')
        ])
      })
    }})
    function accept(){
      if(done)return
      done=true
      open.value=false
      app.unmount()
      node.remove()
      resolve()
    }
    app.mount(node)
    // Closing the page without pressing the button still counts as a visit.
    save(key,true)
    try{if(typeof GM_getValue!=='function')localStorage.setItem(key,'1')}catch{}
  })
}
