// Calendar dates and clock values in the portal are always Beijing local time.
const stamp=date=>date.toISOString().replace(/[-:]/g,'').replace(/\.\d+Z$/,'Z')
const utc=(date,time)=>stamp(new Date(date+'T'+time+':00+08:00'))
const escapeText=value=>value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'')
  .replace(/[\\;,]/g,'\\$&').replace(/\r\n?|\n/g,'\\n')

// RFC 5545 counts octets, including the continuation space. Never split a code point.
function fold(line){
  let result='',length=0
  for(const char of line){
    const n=char.codePointAt(0)
    const bytes=n<128?1:n<2048?2:n<65536?3:4
    if(length+bytes>75){result+='\r\n ';length=1}
    result+=char
    length+=bytes
  }
  return result
}

// Stable across page sorting, reminder settings and choices of visible fields.
function uid(key){
  let a=2166136261,b=5381
  for(const c of key){
    const n=c.codePointAt(0)
    a=Math.imul(a^n,16777619)
    b=Math.imul(b,33)^n
  }
  return (a>>>0).toString(36)+'-'+(b>>>0).toString(36)+'@njupt-miuix.local'
}

export function calendarText(events,alarms,now=new Date()){
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//NJUPT Miuix//Schedule//ZH','CALSCALE:GREGORIAN']
  for(const {key,date,start,end,title,room,description} of events){
    lines.push('BEGIN:VEVENT','UID:'+uid(key),'DTSTAMP:'+stamp(now),
      'DTSTART:'+utc(date,start),'DTEND:'+utc(date,end),'SUMMARY:'+escapeText(title))
    if(room)lines.push('LOCATION:'+escapeText(room))
    if(description)lines.push('DESCRIPTION:'+escapeText(description))
    for(const minutes of alarms){
      lines.push('BEGIN:VALARM','TRIGGER:-PT'+minutes+'M','ACTION:DISPLAY','DESCRIPTION:'+escapeText(title),'END:VALARM')
    }
    lines.push('END:VEVENT')
  }
  lines.push('END:VCALENDAR')
  return lines.map(fold).join('\r\n')+'\r\n'
}

export function downloadCalendar(events,alarms,filename){
  const blob=new Blob([calendarText(events,alarms)],{type:'text/calendar;charset=utf-8'})
  const link=document.createElement('a')
  link.download=filename.replace(/[\\/:*?"<>|]/g,'-')+'.ics'
  link.href=URL.createObjectURL(blob)
  document.body.appendChild(link)
  try{link.click()}finally{
    link.remove()
    setTimeout(()=>URL.revokeObjectURL(link.href),60000)
  }
}
