const fs=require('node:fs'),assert=require('node:assert/strict')
const {chromium,firefox}=require(process.env.PW_PATH||'playwright')
const src=fs.readFileSync('../dist/njupt-miuix.user.js','utf8')
const evalFixture=require('./evaluation-fixture.cjs').markup
const gm=`window.GM_getValue=(k,d)=>k==='njupt:usageNotice:1'?true:k==='menuQuietUntil'?Date.now()+1e9:d;window.GM_setValue=()=>{};`

async function runSuite(label,browserType,launchOptions){
 const browser=await browserType.launch({headless:true,...launchOptions})
 const errors=[]
 const newPage=async(html,path,{clock,viewport={width:1440,height:900}}={})=>{
  const p=await browser.newPage({viewport})
  p.setDefaultTimeout(4500)
  p.on('pageerror',e=>errors.push(path+': '+(e.stack||e.message)))
  await p.route('**/*',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:html}))
  if(clock)await p.clock.install({time:new Date(clock)})
  await p.addInitScript({content:gm+'\n'+src})
  await p.goto('https://fixture.invalid'+path)
  return p
 }
 const field=(id,label,control,extra='')=>'<div class="col-md-4" id="c'+id+'"><div class="form-group" id="g'+id+'"><label class="control-label">'+label+'</label>'+control+extra+'</div></div>'
 try{
  // A. Multi-field query form collapse, chips, action-group preservation and native event preservation
  const formFields=[
   field(1,'学年','<select class="form-control" id="s1" aria-label="学年"><option value="">全部</option><option value="2026">2026-2027</option></select>'),
   field(2,'培养层次','<select class="form-control" id="s2" aria-label="培养层次"><option value="1">本科</option><option value="2">研究生</option></select>'),
   field(3,'课程号','<input class="form-control" id="f3" aria-label="课程号">'),
   field(4,'课程名称','<input class="form-control" id="f4" aria-label="课程名称">'),
   field(5,'教材名称','<input class="form-control" id="f5" aria-label="教材名称">'),
   field(6,'学院','<input class="form-control" id="f6" aria-label="学院">'),
   field(7,'专业','<input class="form-control" id="f7" aria-label="专业">'),
   field(8,'ISBN','<input class="form-control" id="f8" aria-label="ISBN">'),
   '<div class="col-md-4" id="cBtn"><div class="form-group" id="gBtn"><button type="button" class="btn btn-primary" id="search_go">查询</button></div></div>'
  ].join('')
  const collapseHTML='<!doctype html><html lang="zh"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>教材预订</title><style>body{margin:0;font:14px system-ui}.form-group{margin:8px 0}.row{display:flex;flex-wrap:wrap}.col-md-4{width:33.333%;padding:0 8px;box-sizing:border-box}</style></head><body><form class="form-horizontal sl_all_form" id="searchForm"><div class="row">'+formFields+'</div></form><script>window.inputs=0;window.changes=0;document.getElementById("searchForm").addEventListener("input",()=>inputs++);document.getElementById("searchForm").addEventListener("change",()=>changes++)</script></body></html>'
  const p=await newPage(collapseHTML,'/jczy/jczy_cxJczyIndex.html')
  await p.locator('#njupt-miuix h1').waitFor()
  const bar=p.locator('.ny-collapse-bar')
  await bar.waitFor()
  const toggle=bar.getByRole('button',{name:/展开更多筛选/})
  await toggle.waitFor()
  assert.match(await toggle.innerText(),/展开更多筛选 \(3\)/)
  assert.match(await bar.evaluate(el=>el.shadowRoot.textContent),/未填写条件/)
  assert.equal(await p.locator('#search_go').isVisible(),true)
  assert.equal(await p.locator('#g5').isVisible(),true)
  assert.equal(await p.locator('#g6').isVisible(),false)
  assert.equal(await p.locator('#c6').isVisible(),false)
  assert(await p.evaluate(()=>document.getElementById('f3').closest('#g3')!==null&&document.getElementById('f3').parentElement.id==='g3'))
  await p.evaluate(()=>{document.getElementById('f6').outerHTML='<select class="form-control" id="s6" aria-label="学院"><option value="">全部</option><option value="cs">计算机学院</option></select>'})
  await p.locator('#f3').fill('CS001')
  await bar.getByText('CS001').waitFor()
  assert(await p.evaluate(()=>inputs>=1))
  await bar.getByRole('button',{name:/清除条件 课程号 CS001/}).click()
  assert.equal(await p.locator('#f3').inputValue(),'')
  await p.locator('#s1').selectOption('2026',{force:true})
  await bar.getByText('2026-2027').waitFor()
  const before=await p.evaluate(()=>changes)
  await bar.getByRole('button',{name:/清除条件 学年 2026-2027/}).click()
  assert.equal(await p.locator('#s1').inputValue(),'')
  assert((await p.evaluate(()=>changes))>before)
  await toggle.click()
  assert.equal(await p.locator('#g6').isVisible(),true)
  assert.equal(await p.locator('#g8').isVisible(),true)
  await p.locator('#g6 .ny-choice-host').waitFor()
  await bar.getByRole('button',{name:'收起筛选'}).click()
  assert.equal(await p.locator('#g6').isVisible(),false)
  assert.equal(await p.locator('#search_go').isVisible(),true)
  await p.close()
  console.log(`PASS [${label}] T05 query collapse, condition chips, action button protection and Choice sync`)

  // B. Home dashboard live/upcoming class badges and back-to-today
  const mk=(name,weeks='1-16周')=>'<div class="kbcontent"><span class="title">'+name+'</span><br>'+weeks+'<br><font title="上课地点">教二 307</font><br><font title="授课教师">陈老师</font></div>'
  const clocks=['08:00-08:45','08:50-09:35','09:50-10:35','10:40-11:25','13:45-14:30','14:35-15:20','15:50-16:35','16:40-17:25','17:40-18:25','18:30-19:15']
  const cells=[
   [null,null,null,null,mk('已结束的课'),null,null],
   [null,null,null,null,null,null,null],
   [null,null,null,null,null,null,null],
   [mk('其他天的课'),null,null,null,mk('正在上的课'),null,null],
   [null,null,null,null,mk('即将开始的课'),null,null]
  ]
  const table='<table class="timetable"><thead><tr><th>节次</th>'+[...'一二三四五六日'].map(x=>'<th>周'+x+'</th>').join('')+'</tr></thead><tbody>'+cells.map((row,i)=>'<tr><th>第'+(i*2+1)+'节 '+clocks[2*i]+'</th>'+row.map(x=>'<td rowspan="2">'+(x||'')+'</td>').join('')+'</tr><tr><th>第'+(i*2+2)+'节 '+clocks[2*i+1]+'</th></tr>').join('')+'</tbody></table>'
  const homeHTML='<!doctype html><html lang="zh"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>教学管理信息服务平台</title></head><body><nav><ul class="navbar-nav"><li><a href="#a">个人课表查询</a></li></ul></nav><input type="hidden" id="xnm" value="2026"><input type="hidden" id="xqm" value="3"><span id="dqzc">第 16 教学周</span>'+table+'</body></html>'
  const h=await newPage(homeHTML,'/xtgl/index_initMenu.html',{clock:'2026-12-18T08:30:00Z'})
  await h.locator('.weekly').waitFor()
  const live=h.locator('.week-course').filter({hasText:'正在上的课'})
  await live.locator('.class-badge.tone-live').waitFor()
  assert.equal(await live.locator('.class-badge').innerText(),'正在上课')
  const soon=h.locator('.week-course').filter({hasText:'即将开始的课'})
  await soon.locator('.class-badge.tone-soon').waitFor()
  assert.equal(await soon.locator('.class-badge').innerText(),'即将开始 · 70 分钟后')
  assert.equal(await h.locator('.week-course').filter({hasText:'已结束的课'}).locator('.class-badge').count(),0)
  await h.locator('.week-pick button').first().click()
  await h.locator('.week-total').getByRole('button',{name:'回到今天'}).waitFor()
  assert.equal(await h.locator('.week-course').filter({hasText:'正在上的课'}).count(),0)
  await h.locator('.week-total').getByRole('button',{name:'回到今天'}).click()
  await live.locator('.class-badge.tone-live').waitFor()
  const searchInput=h.locator('.m-search-bar__input')
  assert.equal(await searchInput.getAttribute('aria-label'),'搜索全部教务功能')
  await searchInput.focus()
  const cancelBtn=h.locator('.m-search-bar__cancel')
  await cancelBtn.waitFor()
  await searchInput.fill('课表')
  await cancelBtn.click()
  assert.equal(await searchInput.inputValue(),'')
  await cancelBtn.waitFor({state:'detached'})
  await h.evaluate(()=>{window.GM_getValue=(k,d)=>k==='njupt:usageNotice:1'?true:d})
  await h.evaluate(()=>document.querySelector('.navbar-nav').insertAdjacentHTML('beforeend','<li><span role="link" data-route="unknown">新业务入口</span></li>'))
  const dialog=h.getByRole('dialog',{name:'脚本可能已过时'})
  await dialog.waitFor()
  await h.waitForTimeout(350)
  const dbox=await dialog.boundingBox()
  assert(Math.abs(dbox.x+dbox.width/2-720)<24&&dbox.y>100,`dialog must be centered, got ${JSON.stringify(dbox)}`)
  assert.equal(await h.locator('.m-dialog__content').count(),1)
  assert.match(await dialog.innerText(),/新业务入口/)
  await h.keyboard.press('Escape')
  await dialog.waitFor({state:'detached'})
  await h.emulateMedia({colorScheme:'dark'})
  assert.equal(await h.locator('.weekly .m-card').first().evaluate(n=>getComputedStyle(n).backgroundColor),'rgb(36, 36, 36)')
  await h.emulateMedia({colorScheme:'light'})
  await h.setViewportSize({width:390,height:844})
  await h.evaluate(()=>document.querySelector('.navbar-nav').insertAdjacentHTML('beforeend','<li><a>信息维护</a><ul class="dropdown-menu"><li><a href="/xtgl/profile.html">个人信息维护</a></li></ul></li>'))
  await h.locator('.link').filter({hasText:'个人信息维护'}).waitFor()
  assert.equal(await h.locator('.shared-rail').isVisible(),false)
  const navTabs=h.locator('.mobile-navbar .m-navigation-bar__item')
  const checkNavGeometry=async(vw,vh)=>{
   const boxes=await navTabs.evaluateAll(list=>list.map(n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}}))
   assert.equal(boxes.length,4)
   for(let i=0;i<boxes.length;i++){
    assert(boxes[i].x>=-1&&boxes[i].right<=vw+1,`nav item ${i} off-screen at ${vw}x${vh}: ${JSON.stringify(boxes[i])}`)
    assert(boxes[i].y>=vh-80&&boxes[i].bottom<=vh+1,`nav item ${i} not at bottom at ${vw}x${vh}: ${JSON.stringify(boxes[i])}`)
    assert(boxes[i].w>=60&&boxes[i].h>=48,`nav item ${i} too small at ${vw}x${vh}: ${JSON.stringify(boxes[i])}`)
    if(i>0)assert(boxes[i].x>=boxes[i-1].right-1,`nav item ${i} overlaps previous: ${JSON.stringify(boxes)}`)
   }
  }
  await checkNavGeometry(390,844)
  await h.setViewportSize({width:676,height:900})
  assert.equal(await h.locator('.shared-rail').isVisible(),false)
  await checkNavGeometry(676,900)
  if(label==='chrome'){
   await h.emulateMedia({colorScheme:'dark'})
   await h.waitForTimeout(200)
   await h.screenshot({path:'preview-home-portrait-dark.png',animations:'disabled'})
   await h.emulateMedia({colorScheme:'light'})
  }
  await h.setViewportSize({width:390,height:844})
  await navTabs.nth(3).click()
  const catSheet=h.getByRole('dialog',{name:'选择功能分类'})
  await catSheet.waitFor()
  await h.waitForTimeout(350)
  const catBtn=catSheet.locator('.nav-cats button').filter({hasText:'信息维护'})
  const cbox=await catBtn.boundingBox()
  assert(cbox.width>240&&cbox.y>300,`mobile category sheet button layout invalid: ${JSON.stringify(cbox)}`)
  assert.equal(await catBtn.evaluate(n=>getComputedStyle(n).borderTopLeftRadius),'16px')
  await catBtn.click()
  await catSheet.waitFor({state:'detached'})
  assert.equal(await navTabs.nth(3).getAttribute('aria-selected'),'true')
  await navTabs.nth(3).click()
  await catSheet.waitFor()
  await h.keyboard.press('Escape')
  await catSheet.waitFor({state:'detached'})
  await h.locator('.link').filter({hasText:'个人信息维护'}).click()
  await h.locator('.work-frame').waitFor()
  await navTabs.nth(0).click()
  assert.equal(await h.locator('main').isVisible(),true)
  await h.close()
  console.log(`PASS [${label}] T05 dashboard badges, centered MiuixDialog Escape, mobile NavigationBar + BottomSheet and dark rendering`)

  // C. Evaluation sticky progress card and optional auto-scroll switch
  const e=await newPage(evalFixture,'/xspjgl/xspj_cxXspjIndex.html')
  await e.locator('[data-ny-eval-grid]').waitFor()
  const bars=e.getByRole('slider')
  await bars.first().waitFor()
  const progressHost=e.locator('.ny-eval-progress-host')
  await progressHost.waitFor()
  const progressText=await progressHost.evaluate(el=>el.shadowRoot.textContent)
  assert.match(progressText,/已完成 2 \/ 5 题/)
  assert.match(progressText,/评教进度/)
  const sw=e.getByRole('switch',{name:'评分后自动滚至下一未选题'})
  await sw.waitFor()
  assert.equal(await sw.getAttribute('aria-checked'),'false')
  await sw.click()
  assert.equal(await sw.getAttribute('aria-checked'),'true')
  await bars.first().press('End')
  await e.waitForFunction(()=>{
    const slider=document.querySelectorAll('.ny-eval-scale')[2]?.shadowRoot?.querySelector('[role=slider]')
    return slider&&slider.getRootNode().activeElement===slider
  },null,{timeout:3000})
  assert.match(await progressHost.evaluate(el=>el.shadowRoot.textContent),/已完成 3 \/ 5 题/)
  // Published reviews retain their question tables but contain plain text answers.
  await e.evaluate(()=>{
    for(const table of document.querySelectorAll('.table-xspj')){
      table.querySelector('td:last-child').textContent='已评价'
    }
  })
  await progressHost.waitFor({state:'detached'})
  assert.equal(await bars.count(),0)
  assert.deepEqual(await e.evaluate(()=>window.actions),[])
  await e.close()
  console.log(`PASS [${label}] T05 evaluation sticky progress, switch and auto-scroll to next unanswered`)

  // D. Copy button + snackbar + floating back-to-top button
  const booksHTML='<!doctype html><html lang="zh"><head><meta charset="utf-8"><title>教材预订</title><style>body{margin:0;font:14px system-ui;min-height:2200px}</style></head><body><div class="ui-jqgrid"><div class="ui-jqgrid-view"><table class="ui-jqgrid-htable"><thead><tr class="ui-jqgrid-labels"><th>教材名称</th><th>ISBN</th></tr></thead></table><table class="ui-jqgrid-btable"><tbody><tr class="jqgrow"><td>数据结构</td><td>978-7-04-058987-0</td></tr><tr class="jqgrow"><td>通信原理</td><td>978-7-115-55847-3</td></tr></tbody></table></div></div><div style="height:1800px"></div></body></html>'
  const b=await newPage(booksHTML,'/jczy/jczy_cxJczyIndex.html')
  await b.context().grantPermissions(['clipboard-read','clipboard-write']).catch(()=>{})
  await b.locator('#njupt-miuix h1').waitFor()
  const record=b.locator('.record').first()
  await record.waitFor()
  await record.getByRole('button',{name:'复制ISBN'}).click()
  const snack=b.locator('.m-snackbar')
  await snack.waitFor()
  assert.match(await snack.innerText(),/已复制：ISBN 978-7-04-058987-0/)
  assert.equal(await b.evaluate(()=>!!document.querySelector('#ny-fab-host')?.shadowRoot?.querySelector('.ny-fab.shown')),false)
  await b.evaluate(()=>window.scrollTo(0,700))
  await b.waitForFunction(()=>!!document.querySelector('#ny-fab-host')?.shadowRoot?.querySelector('.ny-fab.shown'))
  await b.locator('#ny-fab-host').getByRole('button',{name:'回到顶部'}).click()
  await b.waitForFunction(()=>window.scrollY<40,null,{timeout:3000})
  await b.close()
  console.log(`PASS [${label}] T05 copy snackbar and floating back-to-top button`)

  // E. T04 component smoke: MiuixTabRow and MiuixBottomSheet
  const weekHTML='<!doctype html><html lang="zh"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>个人课表查询</title></head><body><form class="form-horizontal">学年<select aria-label="学年"><option>2026-2027</option></select>学期<select aria-label="学期"><option>第二学期</option></select></form>'+table+'</body></html>'
  const w=await newPage(weekHTML,'/kbcx/xskbcx_cxXskbcxIndex.html')
  await w.locator('#njupt-miuix h1').waitFor()
  const tabs=w.locator('.ny-tab-row .m-tab-row__item')
  await tabs.first().waitFor()
  assert.equal(await tabs.count(),3)
  await w.getByRole('button',{name:'日程',exact:true}).click()
  await w.locator('.agenda').waitFor()
  await w.getByRole('button',{name:'列表',exact:true}).click()
  await w.locator('.course-list').waitFor()
  await w.locator('.clock-options').click()
  const sheet=w.getByRole('dialog',{name:'校区作息时间校正'})
  await sheet.waitFor()
  assert.match(await sheet.innerText(),/校区作息时间校正/)
  await w.keyboard.press('Escape')
  await sheet.waitFor({state:'detached'})
  await w.close()

  // F. Workspace nyTab iframe supports query collapse and back-to-top FAB
  const tabHostHTML='<!doctype html><html lang="zh"><head><meta charset="utf-8"><title>容器</title></head><body style="margin:0"><iframe name="nyTab1" src="/jczy/tab.html" style="width:1200px;height:800px;border:0"></iframe></body></html>'
  const tf=await browser.newPage({viewport:{width:1280,height:860}})
  tf.setDefaultTimeout(4500)
  tf.on('pageerror',e=>errors.push('nyTab1: '+(e.stack||e.message)))
  await tf.route('**/*',r=>r.request().url().endsWith('/tab.html')?
   r.fulfill({contentType:'text/html; charset=utf-8',body:collapseHTML}):
   r.fulfill({contentType:'text/html; charset=utf-8',body:tabHostHTML}))
  await tf.addInitScript({content:`if(window.name==='nyTab1'){${gm}\n${src}}`})
  await tf.goto('https://fixture.invalid/host.html')
  const frame=tf.frame({name:'nyTab1'})
  await frame.locator('.ny-collapse-bar').waitFor()
  await frame.locator('#ny-fab-host').waitFor({state:'attached'})
  assert.equal(await frame.locator('#g6').isVisible(),false)
  assert.equal(await frame.locator('#search_go').isVisible(),true)
  await tf.close()

  // G. Real-site UI polish regressions (pager spacing/separators, project card gap, table link shadows, toolbar button gap)
  const polishHTML=`<!doctype html><html lang="zh"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>考级项目报名</title><style>
   body{margin:0;font:14px system-ui}
   .btn-group>.btn{float:left}.btn-group>.btn+.btn{margin-left:-1px}
   .ui-jqgrid-btable a,.ui-jqgrid-btable a.clj{text-shadow:0 2px 4px #fff;box-shadow:0 2px 6px #fff;filter:drop-shadow(0 2px 4px #fff)}
   .col-md-4{float:left;width:33.333%;padding:0}
  </style></head><body>
   <div class="sl_add_btn" style="text-align:right"><div class="btn-toolbar"><div class="btn-group" id="but_ancd">
    <button type="button" class="btn btn-default">申请</button>
    <button type="button" class="btn btn-default">修改</button>
    <button type="button" class="btn btn-default">删除</button>
    <button type="button" class="btn btn-default">撤销申请</button>
   </div></div></div>
   <div class="ui-jqgrid" id="gbox_tabGrid"><div class="ui-jqgrid-view">
    <div class="ui-jqgrid-hdiv"><table class="ui-jqgrid-htable"><thead><tr class="ui-jqgrid-labels"><th>流程跟踪</th><th>项目名称</th><th>成绩明细</th></tr></thead></table></div>
    <div class="ui-jqgrid-bdiv"><table class="ui-jqgrid-btable" id="tabGrid"><tbody>
     <tr class="jqgrow"><td><a href="#" class="clj" id="traceLink">流程跟踪</a></td><td>全国大学英语四级</td><td><a href="#" id="viewLink">查看</a></td></tr>
    </tbody></table></div>
   </div>
   <div class="ui-jqgrid-pager" id="pager"><div class="ui-pager-control"><table class="ui-pg-table"><tbody><tr>
    <td id="pager_left"></td>
    <td id="pager_center"><table class="ui-pg-table"><tbody><tr>
     <td id="first_pager" class="ui-pg-button ui-state-disabled"><span class="ui-icon ui-icon-seek-first"></span></td>
     <td id="prev_pager" class="ui-pg-button ui-state-disabled"><span class="ui-icon ui-icon-seek-prev"></span></td>
     <td class="ui-pg-button ui-state-disabled" id="sep1" style="width:4px"><span class="ui-separator"></span></td>
     <td dir="ltr"><input class="ui-pg-input" value="1"> 共 0 页</td>
     <td class="ui-pg-button ui-state-disabled" id="sep2" style="width:4px"><span class="ui-separator"></span></td>
     <td id="next_pager" class="ui-pg-button"><span class="ui-icon ui-icon-seek-next"></span></td>
     <td id="last_pager" class="ui-pg-button"><span class="ui-icon ui-icon-seek-end"></span></td>
     <td><select class="ui-pg-selbox"><option>15</option></select></td>
    </tr></tbody></table></td>
    <td id="pager_right"><div class="ui-paging-info">1-2 共 2 条</div></td>
   </tr></tbody></table></div></div></div>
  </body></html>`
  const g=await newPage(polishHTML,'/djks/djks_cxDjksIndex.html')
  await g.emulateMedia({colorScheme:'dark'})
  await g.locator('#njupt-miuix h1').waitFor()
  await g.locator('#pager[data-ny-pager]').waitFor()
  assert.equal(await g.locator('#sep1').isVisible(),false)
  assert.equal(await g.locator('#sep2').isVisible(),false)
  const bFirst=await g.locator('#first_pager').boundingBox(),bPrev=await g.locator('#prev_pager').boundingBox()
  const bInput=await g.locator('#pager input.ui-pg-input').boundingBox()
  const bNext=await g.locator('#next_pager').boundingBox(),bLast=await g.locator('#last_pager').boundingBox()
  const bSelect=await g.locator('#pager .ny-choice-host').evaluate(h=>{const r=h.shadowRoot.querySelector('.mi-choice>.m-button').getBoundingClientRect();return {y:r.y,height:r.height,bottom:r.bottom}})
  assert(bPrev.x-(bFirst.x+bFirst.width)>=5,`pager first/prev gap too small: ${bPrev.x-(bFirst.x+bFirst.width)}`)
  assert(bLast.x-(bNext.x+bNext.width)>=5,`pager next/last gap too small: ${bLast.x-(bNext.x+bNext.width)}`)
  for(const [name,box] of [['first',bFirst],['prev',bPrev],['input',bInput],['next',bNext],['last',bLast],['select',bSelect]]){
   assert(Math.abs(box.height-36)<=1,`pager ${name} height mismatch: ${box.height}`)
   assert(Math.abs(box.y-bFirst.y)<=1,`pager ${name} vertical top misaligned: ${box.y} vs ${bFirst.y}`)
  }
  for(const id of ['#traceLink','#viewLink']){
   const shadow=await g.locator(id).evaluate(n=>{const s=getComputedStyle(n);return {t:s.textShadow,b:s.boxShadow,f:s.filter}})
   assert.deepEqual(shadow,{t:'none',b:'none',f:'none'})
  }
  const tBtns=await g.locator('#but_ancd .btn').evaluateAll(list=>list.map(n=>{const r=n.getBoundingClientRect();return {x:r.x,right:r.right}}))
  for(let i=1;i<tBtns.length;i++)assert(tBtns[i].x-tBtns[i-1].right>=6,`toolbar button gap ${i} too small: ${tBtns[i].x-tBtns[i-1].right}`)
  if(label==='chrome')await g.screenshot({path:'preview-polish-dark.png',animations:'disabled'})
  await g.setViewportSize({width:390,height:844})
  await g.evaluate(()=>{
    const bar=document.querySelector('.sl_add_btn .btn-toolbar')
    bar.classList.add('scroll-to-fixed-fixed')
    bar.style.cssText='position:fixed;top:35px;left:30px;width:360px;z-index:1060'
    bar.insertAdjacentHTML('afterend','<div style="height:124px;display:flex;width:360px;float:right"></div>')
    document.querySelector('#gbox_tabGrid').insertAdjacentHTML('beforebegin','<div style="height:1200px"></div>')
    window.scrollTo(0,document.documentElement.scrollHeight)
  })
  await g.locator('.ny-fab.shown').waitFor()
  const toolbar=g.locator('.sl_add_btn .btn-toolbar')
  assert((await toolbar.boundingBox()).y<0,'the school toolbar must scroll away with its row')
  assert.equal(await toolbar.evaluate(n=>n.nextElementSibling.offsetHeight),0)
  const pager=await g.locator('#pager').boundingBox()
  assert(pager.y+pager.height<=(await g.locator('.ny-fab.shown').boundingBox()).y,'back to top covers pager')
  await g.close()
  console.log(`PASS [${label}] T04/T05 tab row, bottom sheet Escape, nyTab iframe and UI polish (pager/links/toolbar)`)

  assert.deepEqual(errors,[])
  console.log(`PASS [${label}] T05 UX enhancements`)
 }finally{await browser.close()}
}

;(async()=>{
 await runSuite('chrome',chromium,{
  executablePath:process.env.CHROME_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
 })
 if(process.env.TEST_FIREFOX==='1'||process.env.FIREFOX_PATH){
  await runSuite('firefox',firefox,{executablePath:process.env.FIREFOX_PATH||undefined})
 }
})().catch(e=>{console.error(e);process.exitCode=1})
