import {homepage,siteURL,sitePath,sameSite,schoolSite} from './site.js'
import {scan} from './menu.js'
import emblem from './njupt.svg'
import { h,ref,shallowRef,nextTick } from 'vue'
import { MiuixSearchBar as Search,MiuixButton as Button } from 'miuix-vue'

const catalogKey='njupt:menu:8'
const requestKey='njupt:destination:7'
function read(key,otherwise){
  try{return JSON.parse(sessionStorage.getItem(key))??otherwise}catch{return otherwise}
}
function write(key,value){
  try{sessionStorage.setItem(key,JSON.stringify(value))}catch{}
}
export function remember(items){
  write(catalogKey,items.map(({key,title,path,group})=>({key,title,path,group})))
}
export function resume(items,open){
  const req=read(requestKey,null)
  if(!req || !items.length)return
  write(requestKey,null)
  if(Date.now()-req.time>15000)return
  const selected=items.find(x=>x.key===req.key)
  if(selected)nextTick(()=>open(selected))
}
export function matches(row,query){
  const words=query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const title=(row.path+row.title).toLowerCase().replace(/\s/g,'')
  return words.every(word=>title.includes(word))
}
function safeRoute(src){
  if(!src||/^(#|javascript:|mailto:)/i.test(src.trim()))return null
  const url=siteURL(src)
  if(!url||/login|logout|print|download|\/cas\/|index_initMenu/i.test(sitePath(url)))return null
  return url.href
}
function menuRoute(node){
  if(node.hasAttribute('download')||node.hasAttribute('onclick'))return null
  return safeRoute(node.getAttribute('href'))
}

export function useWorkspace(reset){
  const tabs=shallowRef([]),current=ref('')
  const active=()=>tabs.value.find(t=>t.key===current.value)
  let serial=0
  const select=tab=>{
    current.value=tab.key
    reset()
    // Touching a new frame's window can initialize scripts on about:blank
    // instead of the first same-origin navigation.
    if(tab.status.value!=='ready')return
    nextTick(()=>{
      try{tab.frame?.contentWindow?.dispatchEvent(new Event('resize'))}catch{}
    })
  }
  function remove(tab){
    clearTimeout(tab.timer)
    tabs.value=tabs.value.filter(t=>t!==tab)
    if(current.value===tab.key)current.value=''
  }
  function visit(row){
    const existing=tabs.value.find(t=>t.key===row.key)
    if(existing)return select(existing)
    const src=menuRoute(row.node)
    // A normal link is safe to embed directly. For the school's JavaScript menus,
    // direct only its existing blank-target navigation forms to a named frame.
    const forms=src?[]:[...document.forms].filter(f=>
      f.target==='_blank' && safeRoute(f.getAttribute('action')) &&
      !f.querySelector('input[type=password],input[type=file]') &&
      (f.matches('#form_index,#formMenu,#menuForm,#form1,#form') || f.querySelector('[name=gnmkdm],[name=su],[name=gnmkdmKey]')))
    if(!src&&!forms.length){row.node.click();return}
    const name='nyTab'+(++serial)
    const tab={...row,name,src,status:ref('loading')}
    tab.timer=setTimeout(()=>{tab.status.value='problem'},12000)
    tabs.value=[...tabs.value,tab]
    select(tab)
    if(!src)nextTick(()=>{
      const original=forms.map(f=>[f,f.target])
      try{
        for(const [f] of original)f.target=name
        row.node.click()
      }finally{
        for(const [f,value] of original)if(f.target===name)f.target=value
      }
    })
  }
  function loaded(t,event){
    const doc=event.currentTarget.contentDocument
    if(doc?.URL==='about:blank')return
    const status=doc?.body?'ready':'problem'
    clearTimeout(t.timer)
    // Some userscript managers inject after load. Give them a short window,
    // but still show a usable school page if the script never runs here.
    if(event.type==='load'&&status==='ready'&&t.status.value==='loading'){
      t.timer=setTimeout(()=>{t.status.value='ready'},300)
    }else t.status.value=status
  }
  function render(visible){
    const tab=active()
    return h('div',{class:'work-surface',style:{display:visible?'flex':'none'}},[
      h('div',{class:'work-tabs'},tabs.value.map(t=>h('div',{key:t.key,class:['work-tab',{active:t.key===current.value}]},[
        h('button',{type:'button',onClick:()=>select(t)},t.title),
        h('button',{type:'button','aria-label':'关闭'+t.title,onClick:()=>remove(t)},'×')
      ]))),
      tab?.status.value==='problem'?h('div',{class:'work-status'},[
        '页面尚未显示。',h(Button,{onClick:()=>{
          if(tab.node.isConnected)tab.node.click()
        }},()=>'由学校打开')
      ]):tab?.status.value==='loading'?h('div',{class:'work-status',role:'status'},'正在加载…'):null,
      ...tabs.value.map(t=>h('iframe',{key:t.key,name:t.name,src:t.src||undefined,title:t.title,class:'work-frame',
        ref:el=>{t.frame=el},onLoad:e=>loaded(t,e),onNyReady:e=>loaded(t,e),
        style:{display:current.value===t.key?'block':'none',visibility:t.status.value==='loading'?'hidden':''}}))
    ])
  }
  function list(){
    return tabs.value.length?h('div',{class:'opened'},[h('small','已打开'),...tabs.value.map(t=>h('button',{type:'button',class:'navitem',onClick:()=>select(t),'aria-pressed':current.value===t.key},t.title))]):null
  }
  const title=()=>active()?.title||'教务工作台'
  return {visit,render,list,current,title}
}

// Pages opened by a school script in a new tab can still offer the same menu.
// Only display labels are stored. Links and form data stay on the school page.
export function independentNav(icon){
  const term=ref(''),rows=shallowRef(read(catalogKey,[])),opened=ref(''),mobileOpen=ref(false)
  const favorites=()=>{try{return typeof GM_getValue==='function'?GM_getValue('favorites',[]):[]}catch{return []}}
  function pick(group){
    if(group==='全部功能'){location.assign(homepage);return}
    opened.value=opened.value===group?'':group
  }
  function go(row){
    write(requestKey,{key:row.key,time:Date.now()})
    location.assign(homepage)
  }
  let frame=null,timer=0,poll=0
  function stopLoading(){
    clearTimeout(timer)
    clearInterval(poll)
    frame?.remove()
    frame=null
  }
  function updateRows(){
    const newest=read(catalogKey,[])
    if(Array.isArray(newest)&&newest.length){
      rows.value=newest
      stopLoading()
    }
  }
  function fetchMenu(){
    if(!schoolSite||frame||rows.value.length)return
    // Read the school's menu in place without mounting another workspace.
    const source=document.createElement('iframe')
    frame=source
    source.name='ny-menu-source'
    source.title='教务功能目录'
    source.hidden=true
    source.inert=true
    source.style.setProperty('display','none','important')
    const check=()=>{
      if(frame!==source)return
      const doc=source.contentDocument
      if(!doc?.body||!sameSite(doc.location)||sitePath(doc.location)!==sitePath(new URL(homepage)))return
      const {items}=scan(doc)
      if(!items.length)return
      rows.value=items.map(({key,title,path,group})=>({key,title,path,group}))
      remember(rows.value)
      stopLoading()
    }
    source.addEventListener('load',()=>{
      if(frame!==source)return
      check()
      if(frame===source&&!poll)poll=setInterval(check,350)
    })
    timer=setTimeout(stopLoading,10000)
    source.src=homepage
    document.body.appendChild(source)
  }
  window.addEventListener('storage',e=>{if(e.key===catalogKey)updateRows()})
  window.addEventListener('pagehide',stopLoading)
  window.addEventListener('pageshow',()=>{updateRows();fetchMenu()})
  nextTick(fetchMenu)
  return ()=>{
    const q=term.value.trim()
    const found=rows.value.filter(x=>matches(x,q))
    const groups=[...new Set(rows.value.map(x=>x.group))]
    const starred=rows.value.filter(x=>favorites().includes(x.key))
    const link=x=>h('button',{type:'button',class:'direct-link',onClick:()=>go(x)},[x.title,x.path!==x.group?h('small',x.path):null])
    return h('div',{class:'direct'},[
      h('div',{class:'global-search',onFocusin:fetchMenu,onKeydown:e=>{if(e.key==='Escape')term.value=''}},[
        h(Search,{label:'搜索全部教务功能',cancelText:'取消',modelValue:term.value,'onUpdate:modelValue':v=>{term.value=v;fetchMenu()},onSearch:()=>{if(found.length===1)go(found[0])}}),
        h('button',{class:'mobile-nav',onClick:()=>{mobileOpen.value=!mobileOpen.value;fetchMenu()}},'菜单'),
        q?h('div',{class:'direct-found'},found.length?found.map(link):'未找到匹配的功能'):null
      ]),
      rail({icon,rows:rows.value,favorites:starred,groups,active:opened.value,onPick:pick,direct:true,mobileOpen:mobileOpen.value,
        sub:g=>opened.value===g?(g==='我的收藏'?starred:rows.value.filter(x=>x.group===g)).map(link):null})
    ])
  }
}
export function groupIcon(label){
  for(const [pattern,id] of [[/报名|申请|办理/,'form'],[/维护|个人|学籍/,'user'],[/教材|选课|课程/,'book'],[/查询|检索/,'query'],[/评价|反馈/,'chat']])if(pattern.test(label))return id
  return 'list'
}
export function rail({icon,rows,favorites,groups,active,onPick,opened,direct=false,sub=()=>null,mobileOpen=false}){
  const nav=(label,img,count)=>h('button',{type:'button',class:'navitem','aria-pressed':active===label,onClick:()=>onPick(label)},[icon(img),label,h('small',String(count))])
  return h('aside',{class:['shared-rail',{'direct-rail':direct,revealed:mobileOpen}]},[
    h('div',{class:'brand'},[h('span',{class:'ny-emblem',innerHTML:emblem}),h('div',['教务系统',h('small','南京邮电大学')])]),
    h('nav',[nav('全部功能','all',rows.length),nav('我的收藏','star',favorites.length),sub('我的收藏'),h('hr'),
      ...groups.flatMap(g=>[nav(g,groupIcon(g),rows.filter(x=>x.group===g).length),sub(g)]),opened])
  ])
}
