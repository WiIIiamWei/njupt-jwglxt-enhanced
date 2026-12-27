const fs=require('node:fs')
const candidates=[
  process.env.FIREFOX_PATH,
  process.platform==='win32'&&process.env.ProgramFiles&&process.env.ProgramFiles+'\\Mozilla Firefox\\firefox.exe',
  process.platform==='win32'&&process.env['ProgramFiles(x86)']&&process.env['ProgramFiles(x86)']+'\\Mozilla Firefox\\firefox.exe',
  '/usr/bin/firefox',
  '/usr/local/bin/firefox'
]
module.exports=candidates.find(p=>p&&fs.existsSync(p))||process.env.FIREFOX_PATH||'firefox'
