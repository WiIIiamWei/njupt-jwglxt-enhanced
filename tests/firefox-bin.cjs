const fs=require('node:fs')
const os=require('node:os'),path=require('node:path')
const {spawn}=require('node:child_process')
const candidates=[
  process.env.FIREFOX_PATH,
  process.platform==='win32'&&process.env.ProgramFiles&&process.env.ProgramFiles+'\\Mozilla Firefox\\firefox.exe',
  process.platform==='win32'&&process.env['ProgramFiles(x86)']&&process.env['ProgramFiles(x86)']+'\\Mozilla Firefox\\firefox.exe',
  '/usr/bin/firefox',
  '/usr/local/bin/firefox'
]
const firefox=candidates.find(p=>p&&fs.existsSync(p))||process.env.FIREFOX_PATH||'firefox'
module.exports=function startFirefox(url,width=900,height=1450){
  const tmp=fs.realpathSync(os.tmpdir())
  const profile=fs.mkdtempSync(path.join(tmp,'fx-test-'))
  const browser=spawn(firefox,['--headless','--width',String(width),'--height',String(height),'--no-remote','--profile',profile,url],{stdio:'inherit'})
  // Firefox child processes may still hold files after the parent exits on Windows.
  browser.once('close',()=>{
    if(path.dirname(fs.realpathSync(profile))!==tmp)throw Error('Unexpected Firefox test profile location')
    fs.rm(profile,{recursive:true,force:true,maxRetries:10,retryDelay:100},err=>{
      if(err){console.error('Firefox profile cleanup failed',err.code);process.exitCode=1}
    })
  })
  return browser
}
