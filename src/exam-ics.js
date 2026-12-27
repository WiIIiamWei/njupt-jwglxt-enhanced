import {h} from 'vue'
import {choice,toggle} from './ics-dialog.js'

export function examExport(data,filtered,term,now){
  const {items,multiple,page}=data
  const scope=multiple?'本页':'已加载'
  const hasFilter=filtered.length!==items.length
  return {
    title:'导出考试日历',
    defaults:{scope:hasFilter?'filtered':'all',upcoming:false,alarms:'1440,60'},
    fields:s=>[
      h('p',[term,multiple?'仅含第 '+page+' 页，请分别导出其他页。':''].filter(Boolean).join(' · ')),
      choice('导出范围',[['all',scope+'全部考试（'+items.length+'）'],
        ...(hasFilter?[['filtered','筛选结果（'+filtered.length+'）']]:[])],s.scope,v=>s.scope=v),
      toggle('只导出未结束的考试',s,'upcoming'),
      choice('考前提醒',[['','不提醒'],['30','提前 30 分钟'],['60','提前 1 小时'],['1440','提前 1 天'],
        ['1440,60','提前 1 天和 1 小时']],s.alarms,v=>s.alarms=v)
    ],
    preview(s){
      const events=[],skipped=[]
      for(const item of s.scope==='filtered'?filtered:items){
        const {iso:date,start,end}=item.time
        if(!date||!start||!end||end<=start){
          skipped.push(item.title+' · 考试时间不完整或无效（'+item.time.text+'）')
          continue
        }
        if(s.upcoming&&date+'T'+end<=now)continue
        const description=[['座位号',item.seat],['考试类型',item.examName],['考试方式',item.method],['课程代码',item.code],['备注',item.remark]]
          .filter(([,value])=>value).map(([label,value])=>label+'：'+value).join('\n')
        events.push({key:JSON.stringify(['exam',item.title,item.code,item.examName,date,start,item.klass]),
          date,start,end,title:'【考试】'+item.title,room:[item.campus,item.room].filter(Boolean).join(' '),description})
      }
      return {events,skipped,filename:['南邮考试',term,multiple?'第'+page+'页':''].filter(Boolean).join('-')}
    }
  }
}
