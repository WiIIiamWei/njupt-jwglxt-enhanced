const assert=require('node:assert/strict')
const fs=require('node:fs')
module.exports=async function downloadICS(page){
  const pending=page.waitForEvent('download',{timeout:6000})
  await page.getByRole('button',{name:'下载 ICS',exact:true}).click()
  const file=await pending
  assert.match(file.suggestedFilename(),/\.ics$/)
  const raw=fs.readFileSync(await file.path(),'utf8')
  assert(raw.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n'))
  assert(raw.endsWith('END:VCALENDAR\r\n'))
  for(const line of raw.split('\r\n')){
    assert(!/[\r\n\uFFFD]/.test(line))
    assert(Buffer.byteLength(line)<=75,line)
  }
  return raw.replace(/\r\n /g,'')
}
