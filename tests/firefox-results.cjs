const http=require('node:http'),fs=require('node:fs')
const startFirefox=require('./firefox-bin.cjs')
const {page,course}=require('./results-fixture.cjs')
const script=fs.readFileSync('../dist/njupt-miuix.user.js','utf8')
function test(){
  const report=t=>fetch('/result?data='+encodeURIComponent(JSON.stringify(t)))
  window.addEventListener('load',async()=>{
    try{
      const grade=document.querySelector('#grade').contentDocument
      const offers=document.querySelector('#offers').contentDocument
      const delay=t=>new Promise(done=>setTimeout(done,t))
      const data=()=>grade.querySelector('.ny-output')?.shadowRoot
      for(let i=0;i<40&&(data()?.querySelectorAll('.record').length!==9||offers.querySelectorAll('.kc_head').length<10);i++)await delay(150)
      const root=grade.querySelector('#njupt-miuix').shadowRoot
      const cards=data().querySelectorAll('.record').length===9&&data().querySelectorAll('.rowtitle strong.failed').length===2
      const wrap=[...data().querySelectorAll('.rowtitle strong')].every(n=>{
        const rect=n.getBoundingClientRect()
        return rect.left>=0&&rect.right<=grade.documentElement.clientWidth+1&&n.offsetHeight<48&&n.scrollWidth<=n.clientWidth+1
      })
      const list=[...root.querySelectorAll('.grade-switch button')].find(n=>n.textContent.trim()==='列表')
      list.click()
      for(let i=0;i<40&&data().querySelectorAll('.grade-row').length!==9;i++)await delay(100)
      const rows=[...data().querySelectorAll('.grade-row')]
      const metrics={cards,wrap,rows:rows.length===9,filled:rows[1]?.style.getPropertyValue('--ny-fill')==='62.5%',red:!!rows[3]?.matches('.failed'),
       queried:grade.defaultView.requests===1,all:root.querySelector('.gpa-main strong').textContent==='2.59',
       noCourseGpa:!offers.querySelector('#njupt-miuix').shadowRoot.querySelector('.grade-summary,.gpa-main,.grade-unavailable')&&!offers.querySelector('iframe[name=ny-gpa-source]'),
       loaded:offers.querySelectorAll('.kc_head').length===10&&offers.defaultView.enroll===0,
       overflow:offers.documentElement.scrollWidth<=offers.documentElement.clientWidth+1,
       prerequisite:offers.querySelectorAll('[data-ny-catalog-part=prerequisite]').length===2}
      report(metrics)
    }catch(err){report({error:String(err)})}
  })
}
const runner='<!doctype html><html><body style="margin:0"><iframe id="grade" width="390" height="880" src="/grade"></iframe><iframe id="offers" width="390" height="880" src="/offers"></iframe><script>('+test.toString()+')()</script></body></html>'
let browser
function done(){clearTimeout(timer);server.closeAllConnections();server.close();browser?.kill()}
const server=http.createServer((req,res)=>{
 if(req.url.startsWith('/result?')){
  const data=JSON.parse(new URL(req.url,'http://localhost').searchParams.get('data'))
  console.log('Firefox',data)
  process.exitCode=Object.values(data).every(v=>v===true)?0:1
  res.end('ok')
  setTimeout(done,30)
 }else if(req.url==='/script.js'){res.setHeader('Content-Type','application/javascript; charset=utf-8');res.end(script)}
 else if(['/grade','/offers'].includes(req.url)){res.setHeader('Content-Type','text/html; charset=utf-8');res.end((req.url==='/grade'?page():course()).replace('<body>','<body><script src="/script.js"></script>'))}
 else if(req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(runner)}
 else {res.statusCode=404;res.end()}
})
const timer=setTimeout(()=>{process.exitCode=1;console.error('Firefox timeout');done()},17000)
server.listen(0,'127.0.0.1',()=>{
 browser=startFirefox('http://127.0.0.1:'+server.address().port+'/')
 browser.once('exit',()=>{if(server.listening){process.exitCode=1;done()}})
})
