import {h} from 'vue'
import {savedMonday,parseMonday} from './semester.js'
import {schoolSite} from './site.js'
import {schoolMondays,loadMondays} from './ics-dates.js'
import {weekRule,matchesWeek} from './teaching-week.js'
import {choice,toggle} from './ics-dialog.js'
import {asCalendar,readCourseLists} from './course-list.js'
import {scheduleEditor} from './periods.js'

const iso=day=>new Date(day*86400000).toISOString().slice(0,10)
const clock=/^(?:[01]\d|2[0-3]):[0-5]\d$/
const text=el=>String(el?.value||el?.textContent||'').trim()
const get=(doc,s)=>text(doc.querySelector(s))
function exportTerm(doc){
  const values='#xnm,select[aria-label=学年],select[name=xnm],input[name=xnm],#xn'
  const sem='#xqm,select[aria-label=学期],select[name=xqm],input[name=xqm],#xq'
  const raw=get(doc,values).match(/20\d{2}/)?.[0]
  const code=get(doc,sem).replace(/^第([一二12])学期$/,'$1')
  const part=({'3':1,'12':2,'16':3,'1':1,'2':2,'一':1,'二':2})[code]
  const banner=[...doc.querySelectorAll('.index_xl,.index_grxx,.current-term,.semester,.term-info,.kb-title,.xnxq,.term-name,.navbar-header,.school-calendar')].map(text).join(' ')
  const label=banner.match(/(20\d{2})\s*[-—–]\s*20\d{2}\s*(?:学年)?\s*[-第]?\s*([12一二])\s*(?:学期)?/)
  const year=Number(raw||label?.[1])
  const half=part||({'一':1,'二':2,'1':1,'2':2})[label?.[2]]
  return {year,half}
}

// Some weekly queries only label the option with a number, without a date range.
function exportWeek(model,doc){
  if(model.selectedWeek)return model.selectedWeek
  if(!model.datedGrid||doc.querySelector('input[name=radio1]:checked')?.value==='2')return null
  const selector=doc.querySelector('select#zs,select[name=zs]')
  const number=Number(selector?.selectedOptions[0]?.textContent.trim().match(/^第?\s*(\d{1,2})(?:周|\s|$)/)?.[1]||selector?.value)
  return Number.isInteger(number)&&number>0&&number<=53?number:0
}

export function listExport(){
  const rows=readCourseLists(document)
  const model=asCalendar(null,rows)||{events:[],periods:new Map(),count:0,other:rows.map(r=>[r.name])}
  return timetableExport(model,scheduleEditor()(model).timeline,true)
}

export function timetableExport(model,timeline,loadedList=false){
  const doc=model.table?.ownerDocument||document
  const site=exportTerm(doc)
  const selectedWeek=exportWeek(model,doc)
  const single=selectedWeek!==null
  const label=site.year&&site.half?site.year+'-'+(site.year+1)+'学年第'+site.half+'学期':''
  const saved=savedMonday(site)
  const local=schoolMondays(doc)
  const pageStart=doc.querySelector('#xqksrq,#kxrq,#xqkssj,#xqksrqStr,[name=xqksrq],#firstWeekStart,[data-first-monday]')
  const published=(pageStart?.value||pageStart?.dataset.firstMonday||pageStart?.textContent||'').trim()
  const date=published.match(/^(\d{4})[-年/.](\d{1,2})[-月/.](\d{1,2})/)
  const fallback=saved??(date?parseMonday([date[1],date[2].padStart(2,'0'),date[3].padStart(2,'0')].join('-')):null)
  const courses=model.events.map(e=>({...e,rules:weekRule(e.rawWeeks)??weekRule(e.weeks)}))
  const limits=courses.flatMap(e=>e.rules?.map(r=>r.last)||[])
  const openEnded=limits.includes(Infinity)
  const last=Math.max(0,...limits.filter(Number.isFinite))
  function dates(mondays){
    const anchor=mondays.has(1)?1:mondays.has(selectedWeek)?selectedWeek:Math.min(...mondays.keys())
    const first=mondays.size?mondays.get(anchor)-7*(anchor-1):fallback
    const monday=first===null?'':iso(first)
    return {mondays,monday,initial:monday,last:Math.max(last,...mondays.keys(),openEnded&&!mondays.size?20:0)}
  }
  const lookup=!!(schoolSite&&label&&!model.datedGrid&&(!local.size||local.size<last||!local.has(1)))
  const rangeLabel=loadedList?'已加载列表 · 全部周次':'整个学期'
  const monthDay=value=>Number(value.slice(5,7))+'月'+Number(value.slice(8))+'日'
  return {
    title:'导出课程日历',
    defaults:{...dates(local),loading:lookup,week:selectedWeek??0,room:true,teacher:true,period:true,alarms:'15'},
    async load(s,root,signal){
      if(!s.loading)return
      const remote=await loadMondays(root,site,signal).catch(()=>null)
      if(signal.aborted)return
      if(remote)Object.assign(s,dates(new Map([...local,...remote])))
      s.loading=false
    },
    summary(s,events,error){
      const start=events[0]?.date,end=events.at(-1)?.date
      const span=start&&start.slice(0,4)===end.slice(0,4)?monthDay(start)+' 至 '+monthDay(end):start+' 至 '+end
      const scope=single?'仅导出当前查询的第 '+(selectedWeek||'?')+' 周':s.week?'第 '+s.week+' 周':rangeLabel
      return h('div',{class:'ics-course-summary','aria-live':'polite'},[
        h('div',[label,scope].filter(Boolean).join(' · ')),
        h('strong',error||'共 '+new Set(events.map(e=>e.title)).size+' 门课程 · '+events.length+' 条日程'),
        start?h('small',span+' · 北京时间'):null
      ])
    },
    fields(s){
      const options=Array.from({length:Math.max(20,last,...s.mondays.keys())},(_,i)=>[i+1,'第 '+(i+1)+' 周'])
      return [
        choice('课前提醒',[['','不提醒'],['5','提前 5 分钟'],['10','提前 10 分钟'],['15','提前 15 分钟'],['30','提前 30 分钟'],['60','提前 1 小时']],s.alarms,v=>s.alarms=v),
        s.loading?null:h('details',{class:'ics-advanced',open:!s.initial},[
          h('summary','高级设置'),
          single?null:choice('导出范围',[[0,rangeLabel],...options],s.week,v=>s.week=+v),
          h('label',{class:'ics-row'},['第一教学周周一',h('input',{type:'date',value:s.monday,onInput:e=>s.monday=e.target.value})]),
          h('small',s.monday!==s.initial?'本次校正仅用于导出':s.mondays.size?'按学校公布的教学周日期导出，缺失周次按周一推算':
            saved!==null?'使用首页保存的开学日':fallback!==null?'使用页面开学日':'未读取到教学周日期，请手动选择第一周的星期一。'),
          openEnded&&!s.week?h('label',{class:'ics-row'},['每周课程截止周',h('input',{type:'number',min:1,max:53,value:s.last,onInput:e=>s.last=+e.target.value})]):null,
          h('div',{class:'ics-checks'},[toggle('上课地点',s,'room'),toggle('任课教师',s,'teacher'),toggle('周次和节次',s,'period')])
        ])
      ]
    },
    preview(s){
      if(s.loading)return {error:'正在读取学校教学周…'}
      if(single&&!selectedWeek)return {error:'无法确认查询周次，请重新选择教学周并查询。'}
      const startDay=parseMonday(s.monday)
      if(startDay===null)return {error:'请选择有效的星期一。'}
      if(openEnded&&!s.week&&(!Number.isInteger(s.last)||s.last<1||s.last>53))return {error:'截止周应为 1 至 53 之间的整数。'}
      // Carry a published break forward when later weeks are missing.
      const starts=[startDay-7]
      for(let n=1;n<=53;n++){
        const official=s.monday===s.initial?s.mondays.get(n):null
        starts.push(official??starts[n-1]+7)
      }
      const events=[],skipped=model.other.map(row=>row[0]+' · 未安排固定节次')
      let reference=false
      for(const e of courses){
        if(!single&&!e.rules){skipped.push(e.title+' · 周次不明 '+(e.weeks||''));continue}
        const start=timeline[e.from]?.start,end=timeline[e.to]?.end
        // Only unbounded expressions such as 每周 use the editable cutoff.
        const rules=single?null:e.rules.map(r=>r.last===Infinity&&!s.week?{...r,last:s.last}:r)
        const until=s.week||Math.max(...rules.map(r=>r.last))
        for(let n=s.week||1;n<=until;n++){
          if(!single&&!matchesWeek(rules,n))continue
          if(!clock.test(start)||!clock.test(end)||end<=start){
            skipped.push(e.title+' · 第 '+e.from+'–'+e.to+' 节时间无效')
            break
          }
          const date=iso(starts[n]+e.d)
          const description=[s.teacher&&e.teacher&&'任课教师：'+e.teacher,
            s.period&&'第'+n+'教学周 · 第'+(e.from===e.to?e.from:e.from+'–'+e.to)+'节'].filter(Boolean).join('\n')
          reference ||= timeline[e.from].reference||timeline[e.to].reference
          events.push({key:JSON.stringify(['course',e.title,date,e.from,e.to,e.teacher,e.room]),
            title:e.title,date,start,end,room:s.room?e.room:'',description})
        }
      }
      return {events,skipped,warning:reference?'部分课程使用参考时间，请按校区作息核对，必要时先校正节次。':'',
        filename:['南邮课表',label,loadedList?'已加载列表':'',s.week?'第'+s.week+'周':'全部教学周'].filter(Boolean).join('-')}
    }
  }
}
