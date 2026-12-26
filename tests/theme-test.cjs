const fs=require('node:fs')
const assert=require('node:assert/strict')
const {chromium,firefox}=require(process.env.PW_PATH||'playwright')
const script=fs.readFileSync('../dist/njupt-miuix.user.js','utf8')
const school='http://jwglxt.njupt.edu.cn'
const vpn='https://vpn.njupt.edu.cn:8443/http/webvpn35f994eca13c99939dc072124de9e7e8d058298921ede2bb096b0d45fab5cbe1'
const login=`<!doctype html><meta charset="utf-8">
  <style>*{box-sizing:border-box}body{margin:0;padding-right:0!important}
  .container_1170{width:1170px!important;margin:auto}.sl_log_rt form{background:white}</style>
  <body style="background:#fafafa">
  <div class="container container_1170">
    <div class="sl_log_top"><div class="logo_1"><img><span id="xtmc">教务管理系统</span></div></div>
    <div class="sl_log_bor4">
      <div class="sl_log_lf"><img src="/assets/images/login_bg_pic.jpg"></div>
      <div class="sl_log_rt"><form><h5>用户登录</h5>
        <p id="tips" class="sl_danger" hidden>请输入用户名</p>
        <div class="form-group"><div class="input-group"><input class="form-control" placeholder="用户名"></div></div>
        <button id="dl" class="btn btn-primary" type="button">登 录</button>
        <div hidden id="qrcode-img"></div>
      </form></div>
    </div>
  </div>`
const query=`<!doctype html><meta charset="utf-8"><title>报名申请</title>
  <style>.ui-jqgrid .loading{position:absolute;background:white;color:#333}
    .popover-title,.ui-datepicker .ui-state-default,.select2-results__option[aria-selected=true]{background:#eee}
    .bootbox .loading-spinner span{color:#31708f}</style>
  <button id="search_go" class="btn-primary">查询</button>
  <div class="ui-jqgrid"><div class="loading ui-state-default ui-state-active" style="display:none" id="load_tabGrid">正在请求数据...</div></div>
  <table class="table"><thead><tr><th>项目名称</th><th>状态</th></tr></thead>
    <tbody><tr class="danger"><td><a href="#details">课程替代</a></td><td>未通过</td></tr></tbody></table>
  <script>
    document.querySelector('#search_go').onclick=()=>document.querySelector('#load_tabGrid').style.display='block'
  </script>`
const books=`<!doctype html><meta charset="utf-8"><title>教材预订</title>
  <style>
    .widget-backdrop,.widget-backdrop-loading{position:absolute!important;inset:0;text-align:center}
    .widget-backdrop{background:#fdfdfd;z-index:1045}
    .widget-backdrop.in{filter:blur(10px);opacity:.6!important}
    .widget-backdrop-loading{z-index:1046}
    .widget-backdrop-loading .msg{font:bold 24px serif;color:#333;text-shadow:1px 0 1px #333}
  </style>
  <div class="panel" style="padding:20px">
    <p>教材名称：通信原理</p><button class="btn btn-primary">预订</button> <button class="btn btn-default">退订</button>
  </div>
  <div class="modal bootbox-confirm" style="display:none;z-index:1050"><div class="modal-dialog"><div class="modal-content">
    <div class="modal-body"></div><div class="modal-footer"><button id="no">取消</button><button id="yes">确定</button></div>
  </div></div></div>
  <template id="busy">
    <div class="widget-backdrop in"></div><div class="widget-backdrop-loading">
      <div class="image" style="margin-top:40vh"><i class="icon-spinner"></i></div><div class="msg">正在处理中....</div>
    </div>
  </template>
  <script>
    const modal=document.querySelector('.modal')
    for(const button of document.querySelectorAll('.panel button'))button.onclick=()=>{
      modal.querySelector('.modal-body').textContent='确定'+button.textContent+'勾选的教材吗？'
      modal.style.display='block'
    }
    document.querySelector('#no').onclick=()=>modal.style.display='none'
    document.querySelector('#yes').onclick=()=>{
      modal.style.display='none'
      document.body.append(document.querySelector('#busy').content.cloneNode(true))
      window.firstPaint=[...document.querySelectorAll('.widget-backdrop,.widget-backdrop-loading')].map(el=>getComputedStyle(el).filter)
    }
  </script>`
const popup=`<div class="ui-datepicker"><table class="ui-datepicker-calendar">
  <thead><tr><th>一</th><th>二</th></tr></thead><tbody>
  <tr><td><a class="ui-state-default">1</a></td><td><a class="ui-state-default ui-state-active">2</a></td></tr></tbody>
  </table></div>
  <div class="select2-container"><div class="select2-results__option" aria-selected="true">专业选修课</div></div>
  <div class="popover"><div class="popover-title">选课说明</div></div>`
const background=locator=>locator.evaluate(el=>getComputedStyle(el).backgroundColor)
const spinner=locator=>locator.evaluate(el=>getComputedStyle(el,'::before').animationName)

async function verifyLogin(page){
  for(const origin of [school,vpn]){
    await page.goto(origin+'/xtgl/login_slogin.html')
    assert.equal(await page.locator('#xtmc').textContent(),'教务系统')
    assert.equal(await page.locator('#ny-login-style').count(),1)
    assert.equal(await page.locator('#njupt-miuix,[data-nymx]').count(),0)
    const logo=page.locator('.logo_1 .ny-emblem svg')
    assert.equal(await logo.locator('path').count(),3)
    assert.equal(await logo.evaluate(svg=>getComputedStyle(svg).fill),'rgb(255, 255, 255)')
    assert.equal(await background(logo),'rgba(0, 0, 0, 0)')
    assert.equal(await page.locator('.sl_log_lf').isVisible(),false)
    assert.equal(await background(page.locator('.sl_log_bor4')),'rgb(34, 36, 42)')
    assert.equal(await background(page.locator('#qrcode-img')),'rgb(255, 255, 255)')
    const card=await page.locator('.sl_log_bor4').boundingBox()
    assert(card.x>=15 && card.x+card.width<=305)
    await page.locator('#dl').evaluate(n=>n.insertAdjacentHTML('beforebegin',`
      <div class="form-group" id="yzmDiv" style="display:none">
        <div class="input-group"><input id="yzm" class="form-control" placeholder="验证码">
        <span class="input-group-addon"><img id="yzmPic" width="94" height="36" alt="刷新验证码"></span></div>
      </div>`))
    assert(await page.locator('#yzm').isHidden())
    await page.locator('#yzmDiv').evaluate(n=>{
      n.style.display='block'
      n.querySelector('img').onclick=()=>n.dataset.refreshed='yes'
    })
    const field=await page.locator('#yzm').boundingBox()
    const captcha=await page.locator('#yzmPic').boundingBox()
    assert(field.width>=90 && captcha.x+captcha.width<=card.x+card.width)
    assert(field.x+field.width<=captcha.x || field.y+field.height<=captcha.y)
    await page.locator('#yzmPic').click()
    assert.equal(await page.locator('#yzmDiv').getAttribute('data-refreshed'),'yes')
    await page.emulateMedia({colorScheme:'light'})
    assert.equal(await logo.evaluate(svg=>getComputedStyle(svg).fill),'rgb(11, 49, 144)')
    assert.equal(await background(page.locator('.sl_log_bor4')),'rgb(255, 255, 255)')
    await page.emulateMedia({colorScheme:'dark'})
  }
}

async function verifyProcessing(page){
  await page.goto(school+'/jcydgl/xsjcyd_cxJcydIndex.html')
  const mask=page.locator('.widget-backdrop'),message=page.locator('.widget-backdrop-loading .msg')
  const order=page.getByRole('button',{name:'预订',exact:true})
  await order.click()
  await page.locator('#no').click()
  assert.equal(await mask.count(),0)
  for(const dark of [true,false]){
    await page.setViewportSize({width:dark?1200:360,height:640})
    await page.emulateMedia({colorScheme:dark?'dark':'light',reducedMotion:dark?'no-preference':'reduce'})
    const button=dark?order:page.getByRole('button',{name:'退订',exact:true})
    const rect=await button.boundingBox()
    await button.click()
    await page.locator('#yes').click()
    assert.deepEqual(await page.evaluate(()=>window.firstPaint),['opacity(0)','opacity(0)'])
    await mask.evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)))
    assert.equal(await mask.evaluate(el=>getComputedStyle(el).filter),'none')
    assert.equal(await background(mask),dark?'rgba(2, 5, 10, 0.6)':'rgba(22, 41, 67, 0.333)')
    assert.equal(await background(message),dark?'rgb(34, 36, 42)':'rgb(255, 255, 255)')
    assert.equal(await spinner(message),dark?'ny-spin':'none')
    assert.equal(await message.innerText(),'正在处理中....')
    await page.mouse.click(rect.x+rect.width/2,rect.y+rect.height/2)
    assert(await page.locator('.modal').isHidden(),'the processing mask must still block a second order')
    await page.screenshot({path:dark?'books-dark.png':'books-light.png'})
    await page.locator('.widget-backdrop,.widget-backdrop-loading').evaluateAll(nodes=>nodes.forEach(n=>n.remove()))
  }
}

async function verifyQuery(page){
  await page.goto(school+'/request')
  const loading=page.locator('#load_tabGrid')
  for(const colorScheme of ['dark','light']){
    await page.emulateMedia({colorScheme})
    await page.locator('#search_go').click()
    await loading.waitFor()
    const box=await loading.boundingBox()
    assert(Math.abs(box.x+box.width/2-160)<1 && box.width<=288)
    assert.equal(await background(loading),colorScheme==='dark'?'rgb(34, 36, 42)':'rgb(255, 255, 255)')
    assert.equal(await spinner(loading),'ny-spin')
    await loading.evaluate(n=>n.style.display='none')
    assert(await loading.isHidden())
  }
  await page.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'})
  await page.setViewportSize({width:1280,height:800})
  const brand=page.locator('.brand')
  assert.match(await brand.innerText(),/^教务系统/)
  assert.equal(await brand.locator('svg').evaluate(n=>getComputedStyle(n).fill),'rgb(255, 255, 255)')
  await page.locator('#search_go').click()
  assert.equal(await spinner(loading),'none')
  await loading.evaluate(n=>n.remove())
  await page.evaluate(()=>document.body.insertAdjacentHTML('beforeend','<div class="blockUI blockMsg"><span>正在请求数据，请稍候...</span></div>'))
  const busy=page.locator('.blockMsg[data-ny-loading]')
  await busy.waitFor()
  assert.equal(await background(busy),'rgb(34, 36, 42)')
  await busy.evaluate(n=>n.textContent='查询完成')
  await busy.waitFor({state:'detached'})
  assert.equal(await page.locator('.blockMsg').textContent(),'查询完成')
  for(const [layer,notice,text] of [['blockUI blockOverlay','blockUI blockMsg','正在保存中...'],['loadmask','loadmask-msg','正在提交，请稍候...']]){
    await page.evaluate(([layer,notice,text])=>{
      document.body.insertAdjacentHTML('beforeend',`<div id="cover" class="${layer}" style="background:white"></div>
        <div id="message" class="${notice}" style="background:white">${text}</div>`)
    },[layer,notice,text])
    assert.equal(await background(page.locator('#cover')),'rgba(2, 5, 10, 0.6)')
    assert.equal(await background(page.locator('#message')),'rgb(34, 36, 42)')
    await page.locator('#cover,#message').evaluateAll(nodes=>nodes.forEach(n=>n.remove()))
  }
  await page.evaluate(html=>document.body.insertAdjacentHTML('beforeend',html),popup)
  await page.locator('.table[data-ny-layout]').waitFor({state:'attached'})
  assert.equal(await page.locator('.ui-datepicker-calendar[data-ny-layout],.ui-datepicker-calendar[data-ny-block]').count(),0)
  assert.equal(await background(page.locator('.ui-state-default').first()),'rgb(34, 36, 42)')
  assert.equal(await background(page.locator('.select2-results__option')),'rgb(33, 57, 92)')
  assert.equal(await background(page.locator('.popover-title')),'rgb(48, 52, 62)')
  const cell=page.locator('.table .danger td').first()
  await cell.hover()
  assert.equal(await background(cell),'rgb(72, 39, 48)')
  await page.evaluate(()=>document.body.insertAdjacentHTML('beforeend',`
    <div class="modal bootbox"><div class="modal-dialog"><div class="modal-content">
    <div class="modal-body"><div class="bootbox-body"><h3 class="loading-spinner"><span>正在请求数据…</span></h3></div></div>
    </div></div></div>`))
  await page.locator('[data-ny-notice=loading]').waitFor()
  assert.equal(await spinner(page.locator('[data-ny-notice-box]')),'none')
  await page.locator('.bootbox-body').evaluate(el=>el.textContent='请求失败，请重试')
  await page.locator('[data-ny-notice=warning]').waitFor()
  assert.equal(await page.locator('[data-ny-notice=loading]').count(),0)
}

;(async()=>{
  const browser=process.argv.includes('--firefox')?await firefox.launch():await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
  try{
    const page=await browser.newPage({viewport:{width:320,height:620},colorScheme:'dark'})
    page.setDefaultTimeout(3500)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('**/*',r=>{
      if(r.request().resourceType()!=='document')return r.abort()
      const url=r.request().url()
      const body=url.endsWith('/login_slogin.html')?login:url.endsWith('/xsjcyd_cxJcydIndex.html')?books:query
      return r.fulfill({contentType:'text/html',body})
    })
    await page.addInitScript({content:'window.GM_getValue=(key,d)=>key==="njupt:usageNotice:1"?true:d;\n'+script})
    await verifyLogin(page)
    await verifyQuery(page)
    await verifyProcessing(page)
    assert.deepEqual(errors,[])
    console.log('PASS',browser.version(),'login, themes, repeated queries, dialogs, textbook confirmations, loading masks and reduced motion')
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
