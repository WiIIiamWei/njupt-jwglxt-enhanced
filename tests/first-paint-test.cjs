const fs=require('node:fs'),assert=require('node:assert/strict')
const {chromium,firefox}=require(process.env.PW_PATH||'playwright')
const script=fs.readFileSync('../dist/njupt-miuix.user.js','utf8')
const origin='https://fixture.invalid'
const home='/xtgl/index_initMenu.html'
const menu=`<nav><ul class="navbar-nav"><li><a class="dropdown-toggle">信息查询</a><ul class="dropdown-menu">
  <li><a href="/late">考试信息查询</a></li><li><a href="/normal">查询空闲教室</a></li>
  <li><a href="/native">个人信息维护</a></li></ul></li></ul></nav>`

;(async()=>{
  const useFirefox=process.argv.includes('--firefox')
  const browser=useFirefox?await firefox.launch():await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
  try{
    const p=await browser.newPage({colorScheme:'dark'})
    p.setDefaultTimeout(3500)
    const errors=[],image=Promise.withResolvers()
    let parser
    p.on('pageerror',e=>errors.push(e.message))
    await p.clock.install()
    await p.route('**/*',async r=>{
      const path=new URL(r.request().url()).pathname
      if(path==='/userscript.js')return r.fulfill({contentType:'application/javascript; charset=utf-8',body:script})
      if(path==='/block.js'){
        await parser.promise
        return r.fulfill({contentType:'application/javascript',body:''})
      }
      if(path==='/slow.png'){
        await image.promise
        return r.fulfill({status:204})
      }
      const tail=r.request().frame()===p.mainFrame()?'<script src="/block.js"></script>':path==='/native'?'':'<img src="/slow.png">'
      // Firefox can run addInitScript on the provisional empty window only.
      // Load the script in the actual child document, before its body parses.
      const head=useFirefox&&path==='/normal'?'<script src="/userscript.js"></script>':''
      return r.fulfill({contentType:'text/html; charset=utf-8',body:`<!doctype html><title>教务查询</title>${head}<body style="background:red">
        <div id="original">学校原页面</div>${path===home?menu:''}${tail}`})
    })
    await p.addInitScript({content:`if(location.origin==='${origin}'&&(window===top||(${!useFirefox}&&location.pathname==='/normal'))){\n${script}\n}`})
    const original=p.locator('#original')
    const painted=()=>original.evaluate(el=>el.checkVisibility({opacityProperty:true,visibilityProperty:true}))
    for(const path of ['/sso/login','/print','/request',home]){
      parser=Promise.withResolvers()
      await p.goto(origin+path,{waitUntil:'commit'})
      await original.waitFor({state:'attached'})
      if(path===home||path==='/request'){
        assert.equal(await painted(),false,'the parser must not expose the original page')
        assert((await original.boundingBox()).width>0,'the school can still measure its controls')
        const background=()=>p.evaluate(()=>getComputedStyle(document.documentElement).backgroundColor)
        assert.equal(await background(),'rgb(18, 19, 22)')
        if(path==='/request'){
          await p.clock.fastForward(5000)
          assert(await painted(),'a stalled parser must not leave a blank page')
        }else{
          await p.emulateMedia({colorScheme:'light'})
          assert.equal(await background(),'rgb(245, 246, 249)')
        }
      }else assert(await painted(),'authentication and print pages remain visible')
      parser.resolve()
      await p.waitForLoadState('domcontentloaded')
    }
    const open=title=>p.locator('.link').filter({hasText:title}).click()
    const late=p.locator('iframe[title="考试信息查询"]')
    await open('考试信息查询')
    await late.contentFrame().locator('#original').waitFor({state:'attached'})
    assert(await late.isHidden(),'a late userscript must not expose the native frame')
    await p.locator('.navitem').first().click()
    await open('查询空闲教室')
    const normal=p.locator('iframe[title="查询空闲教室"]')
    await normal.waitFor()
    await normal.contentFrame().locator('#njupt-miuix h1').waitFor()
    await p.locator('.work-tab').filter({hasText:'考试信息查询'}).locator('button').first().click()
    assert(await late.isHidden(),'a pending tab stays covered when selected again')
    assert(await p.locator('.work-status').isVisible())
    await p.frame({url:origin+'/late'}).addScriptTag({content:script})
    await late.waitFor()
    await late.contentFrame().locator('#njupt-miuix h1').waitFor()
    assert(await p.locator('.work-status').isHidden(),'mount should not wait for slow images')
    image.resolve()
    await p.locator('.navitem').first().click()
    await open('个人信息维护')
    await p.frameLocator('iframe[title="个人信息维护"]:visible').locator('#original').waitFor()
    assert.deepEqual(errors,[])
    console.log('PASS first paint, theme, timeout, exclusions, concurrent tabs, late and missing injection')
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
