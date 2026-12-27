const fs=require('node:fs'),assert=require('node:assert/strict')
const {chromium}=require(process.env.PW_PATH||'playwright')
const src=fs.readFileSync('../dist/njupt-miuix.user.js','utf8')
const evalFixture=require('./evaluation-fixture.cjs').markup
const {page:gradePage}=require('./results-fixture.cjs')

const gm=`window.GM_getValue=(k,d)=>k==='njupt:usageNotice:1'?true:k==='menuQuietUntil'?Date.now()+1e9:d;window.GM_setValue=()=>{};`
const menu=`sessionStorage.setItem('njupt:menu:8',JSON.stringify([{key:'study',title:'学生学业情况查询',path:'信息查询',group:'信息查询'},{key:'exam',title:'考试信息查询',path:'信息查询',group:'信息查询'}]));`

const mk=(name,weeks='1-16周',room='教二 307',teacher='陈老师')=>'<div class="kbcontent"><span class="title">'+name+'</span><br>'+weeks+'<br><font title="上课地点">'+room+'</font><br><font title="授课教师">'+teacher+'</font></div>'
const clocks=['08:00-08:45','08:50-09:35','09:50-10:35','10:40-11:25','13:45-14:30','14:35-15:20','15:50-16:35','16:40-17:25','17:40-18:25','18:30-19:15']
const cells=[
 [mk('高等数学','1-16周','教二 201','王老师'),null,mk('大学英语','1-16周','教三 405','周老师'),null,mk('已结束的课','1-6周'),null,null],
 [null,null,null,null,null,null,null],
 [mk('通信原理','1-16周','教二 309','张老师'),null,null,mk('信号与系统','1-16周','教三 305','陆老师'),null,null,null],
 [mk('数字电路','1-8周','教四 108','吴老师'),null,null,null,mk('正在上的课','1-16周'),null,null],
 [null,null,mk('程序设计实验','1-16周(单)','实验楼 302','李老师'),null,mk('即将开始的课','1-16周'),null,null]
]
const table='<table class="timetable"><thead><tr><th>节次</th>'+[...'一二三四五六日'].map(x=>'<th>周'+x+'</th>').join('')+'</tr></thead><tbody>'+cells.map((row,i)=>'<tr><th>第'+(i*2+1)+'节 '+clocks[2*i]+'</th>'+row.map(x=>'<td rowspan="2">'+(x||'')+'</td>').join('')+'</tr><tr><th>第'+(i*2+2)+'节 '+clocks[2*i+1]+'</th></tr>').join('')+'</tbody></table>'

const homeHTML='<!doctype html><html lang="zh"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>教学管理信息服务平台</title><style>body{margin:0;font:15px system-ui}</style></head><body><nav><ul class="navbar-nav"><li><a href="#a">个人课表查询</a></li><li><a href="#b">学生成绩查询</a></li><li><a href="#c">考试信息查询</a></li><li><a href="#d">自主选课</a></li></ul></nav><input type="hidden" id="xnm" value="2026"><input type="hidden" id="xqm" value="3"><span id="dqzc">第 16 教学周</span>'+table+'</body></html>'
const weekHTML='<!doctype html><html lang="zh"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>个人课表查询</title><style>body{margin:0;font:14px system-ui}form{display:flex;gap:12px;padding:10px}</style></head><body><form class="form-horizontal">学年<select aria-label="学年"><option>2026-2027</option></select>学期<select aria-label="学期"><option>第二学期</option></select></form>'+table+'</body></html>'
const booksHTML='<!doctype html><html lang="zh"><head><meta charset="utf-8"><title>教材预订</title><style>body{margin:0;font:14px system-ui}</style></head><body><div class="ui-jqgrid"><div class="ui-jqgrid-view"><table class="ui-jqgrid-htable"><thead><tr class="ui-jqgrid-labels"><th>教材名称</th><th>ISBN</th><th>出版社</th><th>课程号</th></tr></thead></table><table class="ui-jqgrid-btable"><tbody><tr class="jqgrow"><td>数据结构（C语言版）</td><td>978-7-04-058987-0</td><td>高等教育出版社</td><td>CS1001</td></tr><tr class="jqgrow"><td>通信原理</td><td>978-7-115-55847-3</td><td>人民邮电出版社</td><td>TE2002</td></tr><tr class="jqgrow"><td>概率统计与随机过程</td><td>978-7-115-62887-9</td><td>人民邮电出版社</td><td>MA3003</td></tr></tbody></table></div></div></body></html>'

;(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
 const errors=[]
 try{
  async function capture(name,html,path,{wait,clock,fixture}={}){
   const p=await browser.newPage({viewport:{width:1440,height:900}})
   p.setDefaultTimeout(6000)
   p.on('pageerror',e=>errors.push(name+': '+e.message))
   await p.route('**/*',r=>r.request().resourceType()==='document'?r.fulfill({contentType:'text/html; charset=utf-8',body:html}):r.fulfill({status:204,body:''}))
   if(clock)await p.clock.setFixedTime(new Date(clock))
   await p.addInitScript({content:gm+'\n'+menu+'\n'+src})
   await p.goto('https://fixture.invalid'+path)
   if(wait)await wait(p)
   await p.waitForTimeout(500)
   for(const mode of ['light','dark']){
    await p.emulateMedia({colorScheme:mode})
    await p.mouse.move(1,1)
    await p.waitForTimeout(420)
    await p.screenshot({path:'preview-'+name+'-'+mode+'.png',animations:'disabled'})
   }
   await p.close()
   console.log('captured',name)
  }
  await capture('home',homeHTML,'/xtgl/index_initMenu.html',{clock:'2026-12-18T08:30:00Z',wait:p=>p.locator('.weekly .week-course').first().waitFor()})
  await capture('week',weekHTML,'/kbcx/xskbcx_cxXskbcxIndex.html',{wait:async p=>{await p.locator('#njupt-miuix h1').waitFor();await p.locator('.calendar button.course').first().waitFor()}})
  await capture('grade',gradePage(false),'/cjcx/cjcx_cxDgXscj.html',{wait:p=>p.locator('.grade-row').nth(8).waitFor()})
  await capture('exam',fs.readFileSync('./exam-schedule-fixture.html','utf8'),'/kwgl/kscx_cxXsksxxIndex.html?gnmkdm=N358105&layout=default',{clock:'2027-01-06T03:00:00Z',wait:p=>p.locator('#ny-exam-view-host .mini-course').first().waitFor()})
  await capture('study',fs.readFileSync('./study-progress-fixture.html','utf8'),'/xsxy/xsxyqk_cxXsxyqkIndex2.html?echarts=1&gnmkdm=N105515&layout=default',{clock:'2027-01-06T03:00:00Z',wait:p=>p.locator('#ny-study-view-host .study-tree').waitFor()})
  await capture('evaluation',evalFixture,'/xspjgl/xspj_cxXspjIndex.html',{wait:async p=>{await p.locator('.ny-eval-scale').first().waitFor();await p.locator('.ny-eval-progress-host').waitFor()}})
  await capture('books',booksHTML,'/jczy/jczy_cxJczyIndex.html',{wait:p=>p.locator('.record').first().waitFor()})
  assert.deepEqual(errors,[])
  console.log('PASS T06 preview screenshots (7 pages x light/dark)')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
