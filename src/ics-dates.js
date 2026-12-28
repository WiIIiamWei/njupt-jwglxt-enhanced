import {scan} from './menu.js'
import {siteRoot,sameSite,sitePath} from './site.js'
import {weeklyURL,weekRanges} from './weekly-grid.js'

const path='/kbcx/xskbcxZccx_cxXskbcxIndex.html'
function sourceURL(){
  try{
    if(sameSite(top.location)){
      const url=weeklyURL(scan(top.document).items)
      if(url)return url
    }
  }catch{} // A cross-origin parent cannot supply the menu.
  return new URL(path.slice(1)+'?layout=default',siteRoot).href
}

export function schoolMondays(doc){
  return new Map(weekRanges(doc).filter(r=>r.number>=1&&(r.start+3)%7===0).map(r=>[r.number,r.start]))
}

// Query only the week selector, without submitting the course search or changing
// the visible page. The portal often opens a different semester by default.
export async function loadMondays(root,site,signal){
  const frame=document.createElement('iframe')
  frame.name='ny-week-source'
  frame.hidden=true
  frame.title='读取导出学期的教学周'
  const deadline=performance.now()+7000
  async function waitFor(read){
    while(!signal.aborted&&performance.now()<deadline){
      const result=read()
      if(result)return result
      await new Promise(resolve=>setTimeout(resolve,100))
    }
    return null
  }
  const abort=()=>frame.remove()
  signal.addEventListener('abort',abort,{once:true})
  try{
    frame.src=sourceURL()
    root.appendChild(frame)
    const doc=await waitFor(()=>{
      const d=frame.contentDocument
      return d?.readyState==='complete'&&d.location.href!=='about:blank'&&d
    })
    if(!doc||!sameSite(doc.location)||sitePath(doc.location).toLowerCase()!==path.toLowerCase())return null
    const year=()=>doc.querySelector('select#xnm,select[name=xnm]')
    const term=()=>doc.querySelector('select#xqm,select[name=xqm]')
    const yearOf=o=>Number(o?.value.match(/20\d{2}/)?.[0])
    const halfOf=o=>({'3':1,'12':2,'16':3,'1':1,'2':2})[o?.value]
    const choose=option=>{
      option.selected=true
      option.closest('select').dispatchEvent(new doc.defaultView.Event('change',{bubbles:true}))
    }
    const targetYear=[...year()?.options||[]].find(o=>!o.disabled&&yearOf(o)===site.year)
    if(!targetYear)return null
    if(!targetYear.selected)choose(targetYear)
    // Changing the year may replace the entire semester selector. Old week dates
    // can remain visible until a second, asynchronous request completes.
    const from=site.half===1?Date.UTC(site.year,6,1):Date.UTC(site.year+1,site.half===3?4:0,1)
    const until=site.half===1?Date.UTC(site.year+1,0,1):Date.UTC(site.year+1,site.half===3?8:5,1)
    return await waitFor(()=>{
      if(yearOf(year()?.selectedOptions[0])!==site.year)return null
      const target=[...term()?.options||[]].find(o=>!o.disabled&&halfOf(o)===site.half)
      if(!target)return null
      if(!target.selected){choose(target);return null}
      const dates=schoolMondays(doc)
      if(!dates.size)return null
      const [n,day]=dates.entries().next().value
      const first=(day-7*(n-1))*86400000
      return first>=from&&first<until?dates:null
    })
  }finally{
    signal.removeEventListener('abort',abort)
    frame.remove()
  }
}
