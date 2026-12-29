const fs=require('node:fs'),assert=require('node:assert/strict')
const {chromium,firefox}=require(process.env.PW_PATH||'playwright')
const script=fs.readFileSync('../dist/njupt-miuix.user.js','utf8')
const home='/xtgl/index_initMenu.html',exam='/kwgl/kscx_cxXsksxxIndex.html',study='/xsxy/xsxyqk_cxXsxyqkIndex2.html'
const fixtures={
  [home]:`<!doctype html><nav><ul class="navbar-nav"><li><a class="dropdown-toggle">信息查询</a><ul class="dropdown-menu">
    <li><a href="/grade">学生成绩查询</a></li><li><a href="${exam}">考试信息查询</a></li></ul></li></ul></nav>`,
  '/grade':'<!doctype html><title>学生成绩查询</title><input type="search" id="original">',
  [exam]:fs.readFileSync('exam-schedule-fixture.html','utf8'),
  [study]:fs.readFileSync('study-progress-fixture.html','utf8')
}

;(async()=>{
  const browser=process.argv.includes('--firefox')?await firefox.launch():await chromium.launch({executablePath:process.env.CHROME_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
  try{
    const p=await browser.newPage()
    p.setDefaultTimeout(4000)
    await p.route('**/*',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:fixtures[new URL(r.request().url()).pathname]||''}))
    await p.addInitScript(()=>{
      // The school's document delegate sees the shadow host, not the search input.
      document.addEventListener('keydown',e=>{
        if(e.key==='Backspace'&&!e.target.matches('input,textarea'))e.preventDefault()
      })
    })
    await p.addInitScript({content:script})
    const open=path=>p.goto('https://fixture.invalid'+path)
    const search=p.locator('.m-search-bar__input'),links=p.locator('.link')
    async function edit(input,text){
      await input.fill(text+'x')
      await input.press('Backspace')
      assert.equal(await input.inputValue(),text)
    }
    await open(home)
    await edit(search,'成绩')
    assert.deepEqual(await links.allTextContents(),['学生成绩查询'])
    await search.press('ArrowLeft')
    await search.press('Backspace')
    assert.equal(await search.inputValue(),'绩')
    await search.press('Delete')
    assert.equal(await links.count(),2)
    await search.fill('考试')
    await search.press('ControlOrMeta+a')
    await search.press('Backspace')
    assert.equal(await search.inputValue(),'')
    assert.equal(await links.count(),2)

    await open('/grade')
    await edit(search,'考试')
    assert.equal(await p.locator('.direct-found').innerText(),'考试信息查询')
    await search.press('Escape')
    assert.equal(await search.inputValue(),'')
    await edit(p.locator('#original'),'原表')
    await open(exam)
    await edit(p.getByRole('searchbox',{name:'筛选考试'}),'数学')
    await open(study)
    await p.getByRole('button',{name:/课程明细/}).click()
    await edit(p.getByRole('searchbox',{name:'搜索课程、课程号或模块'}),'数学')
    console.log('PASS search editing with school Backspace guard:',browser.version())
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
