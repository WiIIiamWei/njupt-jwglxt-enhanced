const fs=require('node:fs')
const assert=require('node:assert/strict')
const {chromium,firefox}=require(process.env.PW_PATH||'playwright')
const {markup}=require('./evaluation-fixture.cjs')

const script=fs.readFileSync('../dist/njupt-miuix.user.js','utf8')

// Authentic school CSS rules from zftal-ui.css & jquery.jqgrid.css that caused
// light surfaces, clipped action pills, nested scrollbars and locked column resize.
const schoolLeakCSS=`
  .sl_all_bg{padding:10px 15px;background:#fff}
  .sl_all_bg .sl_all_form{padding:10px 10px 5px;border:1px solid #e6e6e6}
  .sl_all_bg .sl_aff_btn{margin:0 0 15px;border:1px solid #e6e6e6;border-top:0;text-align:right;background:#f4f4f4;padding:5px 0}
  .ui-jqgrid .ui-jqgrid-labels{border-bottom:0;background-color:#f9f9f9!important;padding:0!important}
  .ui-jqgrid .ui-pager-control{border-top:1px solid #e1e1e1!important}
  .ui-jqgrid .ui-jqgrid-resize-ltr{width:10px;position:absolute;z-index:99;right:0;top:0;height:35px!important;cursor:col-resize}
  .ui-jqgrid-view .mCSB_horizontal.mCSB_inside>.mCSB_container{margin-bottom:10px}
  .mCustomScrollBox{position:relative;overflow:hidden;height:100%;max-width:100%}
  .mCSB_scrollTools_horizontal{height:12px;background:#eee;display:block}
  .ui-jqgrid-view .tablehead-first-fixed{position:sticky!important;left:0;z-index:1;background-color:#f9f9f9;border-right:1px solid #e1e1e1!important}
  .ui-jqgrid-view .table-first-fixed{position:sticky!important;left:0;z-index:0;background-color:#fff;border-right:1px solid #e1e1e1!important}
  .ui-jqgrid-view .tablehead-second-fixed{position:sticky!important;left:40px;z-index:1;background-color:#f9f9f9;border-right:1px solid #e1e1e1!important}
  .ui-jqgrid-view .table-second-fixed{position:sticky!important;left:40px;z-index:0;background-color:#fff;border-right:1px solid #e1e1e1!important}
`

const evalReadonlyHTML=markup
  .replace('</style>',schoolLeakCSS+'</style>')
  .replace(
    /<div class="panel-body" id="qs">[\s\S]*?<\/div><div class="panel-footer" id="pyDiv">[\s\S]*?<\/div>/,
    `<div class="panel-body" id="qs">
      <blockquote><p>学习收获</p></blockquote>
      <table class="table table-bordered table-xspj"><tbody><tr class="tr-xspj">
        <td><span class="red">*</span> 通过这门课程的学习，我收获很大，较好地达成了课程的知识、能力教学目标。</td>
        <td>完全认同</td>
      </tr></tbody></table>
      <blockquote><p>意见和建议</p></blockquote>
      <table class="table table-bordered table-xspj"><tbody><tr class="tr-xspj">
        <td>你对这门课和教师的意见和建议</td>
        <td><div class="input-xspj"><div class="form-group" id="emptySubjective" style="border:1px solid #fff;color:#34495e"></div></div></td>
      </tr></tbody></table>
    </div>
    <div class="panel-footer" id="pyDiv">
      <p>评语：</p>
      <div class="input-xspj"><div class="form-group" id="readonlyComment" style="border:1px solid #fff;color:#34495e">无评语!</div></div>
    </div>`
  )

const bookCols=[
  '','操作','预订状态','学年','学期','课程号','课程名称','课程性质',
  '教材编号','教材名称','教材作者','出版社','版本号','ISBN','预订时间','来源','是否选课'
]
const bookRows=[
  ['GL1002T0C','创新与创业管理B（在线）','限选','20220431','创业管理理论与实践','赵波','高等教育出版社','2','978-7-04-058987-0','','计划指定','是'],
  ['SY1004F4S','电工电子实验（二）','','20221503','电工电子实验技术（下）','张瑛 孙科学 朱振华','人民邮电出版社','2','978-7-115-55847-3','','计划指定','是'],
  ['LX1031F4S','概率统计和随机过程','','20231515','概率统计与随机过程','石爱菊等','人民邮电出版社','3','978-7-115-62887-9','','计划指定','是'],
  ['DG1010X0S','数字电路与逻辑设计A','','20241515','数字电路与系统设计（慕课版）','黄丽亚','人民邮电出版社','2','978-7-115-64914-0','','计划指定','是'],
  ['TX105212S','数字信号处理','','20240452','数字信号处理','吴镇扬','高等教育出版社','4','978-7-04-061808-2','','计划指定','是'],
  ['TX109002S','数字信号处理（双语）','','20182118','数字信号处理-基于计算机的方法(第四版)（英文版）','Sanjit K.Mitra','电子工业出版社','2','978-7-121-33909-7','','计划指定','否'],
  ['JS1006TXS','微型计算机原理与接口技术','','20200216','微型计算机原理与接口技术（慕课版）','孙力娟','清华大学出版社','1','978-7-302-54193-6','','计划指定','是'],
  ['JS1006TXS','微型计算机原理与接口技术','','20200201','微型计算机原理与接口技术','陈燕俐','清华大学出版社','2','978-7-302-42201-3','','计划指定','是']
]

const booksHTML=(withFrozenOverlay=false)=>`<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>教材预订</title>
  <style>
    *{box-sizing:border-box}
    body{margin:0;font:14px system-ui}
    .ui-jqgrid-view{position:relative}
    .frozen-div{position:absolute;left:0;top:0;background:#f9f9f9}
    .frozen-bdiv{position:absolute;left:0;top:42px;background:#fff}
    .glyphicon{display:inline-block;width:14px;height:14px;border-radius:50%;border:1.5px solid #d9534f;font-style:normal;font-size:10px;line-height:11px;text-align:center}
    ${schoolLeakCSS}
  </style>
</head>
<body class="sl_all_bg">
  <form class="form-horizontal sl_all_form" id="searchForm">
    <div class="row">
      <div class="col-sm-3"><div class="form-group"><label class="control-label">学年</label><select class="form-control"><option>2026-2027</option></select></div></div>
      <div class="col-sm-3"><div class="form-group"><label class="control-label">学期</label><select class="form-control"><option>2</option></select></div></div>
    </div>
  </form>
  <div class="row sl_aff_btn" id="searchBoxBar">
    <div class="col-sm-10" style="text-align:left"><span style="color:red">教材预订退订操作时间：2026-12-25 12:00:00至2027-01-04 12:00:00</span></div>
    <div class="col-sm-2"><button type="button" id="search_go" class="btn btn-primary">查 询</button></div>
  </div>
  <div class="ui-jqgrid" id="gbox_tabGrid">
    <div class="ui-jqgrid-view" id="gview_tabGrid">
      <div class="ui-state-default ui-jqgrid-hdiv">
        <div class="ui-jqgrid-hbox">
          <table class="ui-jqgrid-htable" style="width:1920px;table-layout:fixed">
            <thead>
              <tr class="ui-jqgrid-labels">
                ${bookCols.map((name,i)=>`<th id="tabGrid_${i}" class="${!withFrozenOverlay&&(i===0?'tablehead-first-fixed':i===1?'tablehead-second-fixed':'')||''}" style="width:${i===0?36:i===1?64:115}px">`+
                  (i?`<span class="ui-jqgrid-resize ui-jqgrid-resize-ltr">&nbsp;</span>`:'')+
                  `<div class="ui-jqgrid-sortable" onclick="window.headerSorts=(window.headerSorts||0)+1">${name||'<input type="checkbox" aria-label="全选">'}</div></th>`).join('')}
              </tr>
            </thead>
          </table>
        </div>
      </div>
      <div class="ui-jqgrid-bdiv mCustomScrollbar" style="height:230px;width:1920px">
        <div class="mCustomScrollBox mCS-light mCSB_horizontal mCSB_inside">
          <div class="mCSB_container" style="position:relative;left:0;width:1920px">
            <table class="ui-jqgrid-btable" id="tabGrid" style="width:1920px;table-layout:fixed">
              <tbody>
                <tr class="jqgfirstrow">
                  ${bookCols.map((_,i)=>`<td style="height:0;width:${i===0?36:i===1?64:115}px"></td>`).join('')}
                </tr>
                ${bookRows.map((r,ri)=>{
                  const cells=[
                    `<input type="checkbox" aria-label="选行${ri}">`,
                    `<a href="#" class="clj" onclick="window.ordered=(window.ordered||0)+1;return false"><i class="glyphicon">✓</i>预订</a>`,
                    '未订','2026-2027','2',...r
                  ]
                  return `<tr class="jqgrow">${cells.map((c,ci)=>`<td class="${!withFrozenOverlay&&(ci===0?'table-first-fixed':ci===1?'table-second-fixed':'')||''}">${c}</td>`).join('')}</tr>`
                }).join('')}
              </tbody>
            </table>
          </div>
          <div class="mCSB_scrollTools mCSB_scrollTools_horizontal"><div class="mCSB_dragger"></div></div>
        </div>
      </div>
      ${withFrozenOverlay?`
      <div class="frozen-div ui-state-default ui-jqgrid-hdiv" style="width:90px">
        <table class="ui-jqgrid-htable" style="width:90px;table-layout:fixed">
          <thead><tr class="ui-jqgrid-labels">
            <th style="width:36px"><div class="ui-jqgrid-sortable"><input type="checkbox" aria-label="冻结全选"></div></th>
            <th id="frozen_cz" style="width:54px"><span class="ui-jqgrid-resize ui-jqgrid-resize-ltr">&nbsp;</span><div class="ui-jqgrid-sortable">操作</div></th>
          </tr></thead>
        </table>
      </div>
      <div class="frozen-bdiv ui-jqgrid-bdiv" style="width:90px;height:210px">
        <table class="ui-jqgrid-btable" id="tabGrid_frozen" style="width:90px;table-layout:fixed">
          <tbody>
            <tr class="jqgfirstrow"><td style="height:0;width:36px"></td><td style="height:0;width:54px"></td></tr>
            ${bookRows.map((_,ri)=>`<tr class="jqgrow"><td class="table-first-fixed"><input type="checkbox" aria-label="冻选${ri}"></td><td><a href="#" class="clj" onclick="window.ordered=(window.ordered||0)+1;return false"><i class="glyphicon">✓</i>预订</a></td></tr>`).join('')}
          </tbody>
        </table>
      </div>`:''}
    </div>
    <div class="ui-jqgrid-pager" id="pager">
      <div class="ui-pager-control">
        <table class="ui-pg-table"><tbody><tr>
          <td></td>
          <td id="pager_center"><table class="ui-pg-table"><tbody><tr>
            <td id="first_p" class="ui-pg-button ui-state-disabled"></td>
            <td id="prev_p" class="ui-pg-button ui-state-disabled"></td>
            <td><input class="ui-pg-input" value="1"> 共 1 页</td>
            <td id="next_p" class="ui-pg-button ui-state-disabled"></td>
            <td id="last_p" class="ui-pg-button ui-state-disabled"></td>
            <td><select class="ui-pg-selbox"><option>15</option></select></td>
          </tr></tbody></table></td>
          <td><div class="ui-paging-info">1 - 8　共 8 条</div></td>
        </tr></tbody></table>
      </div>
    </div>
  </div>
</body>
</html>`

async function runForBrowser(label,browserType,launchOptions){
  const browser=await browserType.launch({headless:true,...launchOptions})
  try{
    const page=await browser.newPage({viewport:{width:2000,height:960},colorScheme:'dark'})
    page.setDefaultTimeout(5500)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))

    let currentBody=evalReadonlyHTML
    await page.route('**/*',route=>{
      if(route.request().resourceType()!=='document')return route.abort()
      return route.fulfill({contentType:'text/html; charset=utf-8',body:currentBody})
    })
    await page.addInitScript({content:'window.GM_getValue=(k,d)=>k==="njupt:usageNotice:1"?true:d;window.GM_setValue=()=>{};\n'+script})

    // 1. Verify Student Evaluation dark & light modes (header pills + read-only comments)
    await page.goto('http://jwglxt.njupt.edu.cn/xspjgl/xspj_cxXspjIndex.html?doType=details&gnmkdm=N401605&layout=default')
    await page.locator('[data-ny-eval-grid]').waitFor()
    const evalDark=await page.evaluate(()=>{
      const labelsBg=getComputedStyle(document.querySelector('[data-ny-eval-grid] tr.ui-jqgrid-labels')).backgroundColor
      const emptySub=getComputedStyle(document.getElementById('emptySubjective'))
      const comment=getComputedStyle(document.getElementById('readonlyComment'))
      const star=getComputedStyle(document.querySelector('.table-xspj .red'))
      return {
        labelsBg,
        emptyBorder:emptySub.borderTopWidth,
        commentBorder:comment.borderTopWidth,
        commentBg:comment.backgroundColor,
        commentColor:comment.color,
        starColor:star.color
      }
    })
    assert.equal(evalDark.labelsBg,'rgba(0, 0, 0, 0)',label)
    assert.equal(evalDark.emptyBorder,'0px',label)
    assert.equal(evalDark.commentBorder,'0px',label)
    assert.equal(evalDark.commentBg,'rgb(48, 52, 62)',label)
    assert.equal(evalDark.commentColor,'rgb(206, 215, 230)',label)
    assert.equal(evalDark.starColor,'rgb(255, 155, 168)',label)

    await page.emulateMedia({colorScheme:'light'})
    const evalLight=await page.evaluate(()=>{
      const comment=getComputedStyle(document.getElementById('readonlyComment'))
      return {bg:comment.backgroundColor,color:comment.color}
    })
    assert.equal(evalLight.bg,'rgb(240, 243, 248)',label)
    assert.equal(evalLight.color,'rgb(69, 87, 112)',label)
    await page.emulateMedia({colorScheme:'dark'})

    // 2. Verify Textbook Ordering (CSS sticky mode) in dark & light modes, narrow scroll & drag-resize
    currentBody=booksHTML(false)
    await page.goto('http://jwglxt.njupt.edu.cn/jcydgl/xsjcyd_cxJcydIndex.html?gnmkdm=N253547&layout=default')
    await page.locator('#tabGrid[data-ny-layout=engine]').waitFor()
    await page.waitForTimeout(150)

    const booksState=await page.evaluate(()=>{
      const bar=getComputedStyle(document.getElementById('searchBoxBar'))
      const noticeColor=getComputedStyle(document.querySelector('#searchBoxBar span')).color
      const evenCb=getComputedStyle(document.querySelector('#tabGrid tr.jqgrow:nth-of-type(2) td.table-first-fixed')).backgroundColor
      const oddCb=getComputedStyle(document.querySelector('#tabGrid tr.jqgrow:nth-of-type(3) td.table-first-fixed')).backgroundColor
      const pagerBorder=getComputedStyle(document.querySelector('#pager .ui-pager-control')).borderTopWidth
      const mcsDisplay=getComputedStyle(document.querySelector('.mCSB_scrollTools')).display
      const bdiv=document.querySelector('.ui-jqgrid-bdiv')
      const btable=document.getElementById('tabGrid')
      const actionTd=document.querySelector('#tabGrid tr.jqgrow td:nth-child(2)').getBoundingClientRect()
      const actionLink=document.querySelector('#tabGrid tr.jqgrow td:nth-child(2) a.clj').getBoundingClientRect()
      const secondStickyLeft=getComputedStyle(document.querySelector('#tabGrid tr.jqgrow td.table-second-fixed')).left
      const firstWidth=Math.round(document.querySelector('.ui-jqgrid-labels th:nth-child(1)').getBoundingClientRect().width)
      return {
        barBg:bar.backgroundColor,
        noticeColor,
        oddCb,
        evenCb,
        pagerBorder,
        mcsDisplay,
        noVerticalScroll:bdiv.scrollHeight<=bdiv.clientHeight+2,
        allEightRowsVisible:document.querySelectorAll('#tabGrid tr.jqgrow').length===8&&
          document.querySelector('#tabGrid tr.jqgrow:last-child').getBoundingClientRect().bottom<=bdiv.getBoundingClientRect().bottom+2,
        fitsDesktopWidth:btable.offsetWidth<=bdiv.clientWidth+2,
        actionFitsCell:actionLink.left>=actionTd.left&&actionLink.right<=actionTd.right,
        actionWidth:Math.round(actionTd.width),
        secondStickyLeft,
        expectedStickyLeft:firstWidth+'px'
      }
    })
    assert.equal(booksState.barBg,'rgb(34, 36, 42)',label)
    assert.equal(booksState.noticeColor,'rgb(255, 155, 168)',label)
    assert.equal(booksState.oddCb,'rgb(34, 36, 42)',label)
    assert.equal(booksState.evenCb,'rgb(28, 30, 36)',label)
    assert.equal(booksState.pagerBorder,'0px',label)
    assert.equal(booksState.mcsDisplay,'none',label)
    assert.equal(booksState.noVerticalScroll,true,label)
    assert.equal(booksState.allEightRowsVisible,true,label)
    assert.equal(booksState.fitsDesktopWidth,true,label)
    assert.equal(booksState.actionFitsCell,true,label)
    assert.equal(booksState.secondStickyLeft,booksState.expectedStickyLeft,label)

    // Click action pill and checkbox to ensure interactive controls work cleanly
    await page.locator('#tabGrid tr.jqgrow a.clj').first().click()
    await page.getByLabel('选行0').check()
    assert.equal(await page.evaluate(()=>window.ordered),1,label)
    assert.equal(await page.getByLabel('选行0').isChecked(),true,label)

    // Drag-resize "操作" +65px wider, then -30px narrower
    const handle=page.locator('#tabGrid_1 .ui-jqgrid-resize')
    const hBox=await handle.boundingBox()
    const beforeW=booksState.actionWidth
    await page.mouse.move(hBox.x+hBox.width/2,hBox.y+hBox.height/2)
    await page.mouse.down()
    await page.mouse.move(hBox.x+hBox.width/2+65,hBox.y+hBox.height/2,{steps:8})
    await page.mouse.up()
    await page.waitForTimeout(80)

    const afterWiden=await page.evaluate(()=>{
      const th=document.getElementById('tabGrid_1').getBoundingClientRect()
      const td=document.querySelector('#tabGrid tr.jqgrow td:nth-child(2)').getBoundingClientRect()
      document.querySelector('#tabGrid tr.jqgrow td:nth-child(3)').textContent='已订'
      return {thW:Math.round(th.width),tdW:Math.round(td.width),dx:Math.abs(th.x-td.x),sorts:window.headerSorts||0}
    })
    await page.waitForTimeout(80)
    assert(Math.abs(afterWiden.thW-(beforeW+65))<=2,`${label}: expected ~${beforeW+65}, got ${afterWiden.thW}`)
    assert(Math.abs(afterWiden.thW-afterWiden.tdW)<=1,label)
    assert(afterWiden.dx<=1,`${label}: sticky header/body dx=${afterWiden.dx}`)
    assert.equal(afterWiden.sorts,0,label)

    const hBox2=await handle.boundingBox()
    await page.mouse.move(hBox2.x+hBox2.width/2,hBox2.y+hBox2.height/2)
    await page.mouse.down()
    await page.mouse.move(hBox2.x+hBox2.width/2-30,hBox2.y+hBox2.height/2,{steps:6})
    await page.mouse.up()
    await page.waitForTimeout(80)
    const narrowedW=await page.evaluate(()=>Math.round(document.getElementById('tabGrid_1').getBoundingClientRect().width))
    assert(Math.abs(narrowedW-(afterWiden.thW-30))<=2,`${label}: expected ~${afterWiden.thW-30}, got ${narrowedW}`)

    // Narrow viewport horizontal scroll: verify header & sticky columns stay aligned!
    await page.setViewportSize({width:960,height:800})
    await page.waitForTimeout(120)
    const scrolled=await page.evaluate(()=>{
      const bdiv=document.querySelector('.ui-jqgrid-bdiv')
      bdiv.scrollLeft=220
      bdiv.dispatchEvent(new Event('scroll'))
      const hdiv=document.querySelector('.ui-jqgrid-hdiv')
      const th0=document.getElementById('tabGrid_0').getBoundingClientRect()
      const td0=document.querySelector('#tabGrid tr.jqgrow td:nth-child(1)').getBoundingClientRect()
      const th1=document.getElementById('tabGrid_1').getBoundingClientRect()
      const td1=document.querySelector('#tabGrid tr.jqgrow td:nth-child(2)').getBoundingClientRect()
      const th5=document.getElementById('tabGrid_5').getBoundingClientRect()
      const td5=document.querySelector('#tabGrid tr.jqgrow td:nth-child(6)').getBoundingClientRect()
      return {
        hScroll:hdiv.scrollLeft,
        bScroll:bdiv.scrollLeft,
        dx0:Math.abs(th0.x-td0.x),
        dx1:Math.abs(th1.x-td1.x),
        dx5:Math.abs(th5.x-td5.x)
      }
    })
    assert.equal(scrolled.hScroll,scrolled.bScroll,label)
    assert(scrolled.dx0<=1&&scrolled.dx1<=1&&scrolled.dx5<=1,`${label}: scrolled alignment ${JSON.stringify(scrolled)}`)

    // 3. Also verify jqGrid frozenColumns (.frozen-div / .frozen-bdiv) variant + drag-resize
    await page.setViewportSize({width:2000,height:960})
    currentBody=booksHTML(true)
    await page.goto('http://jwglxt.njupt.edu.cn/jcydgl/xsjcyd_cxJcydIndex.html?gnmkdm=N253547&layout=default&frozen=1')
    await page.locator('#tabGrid_frozen').waitFor()
    await page.waitForTimeout(150)

    const frozenCheck=await page.evaluate(()=>{
      const fTd=document.querySelector('#tabGrid_frozen tr.jqgrow td:nth-child(2)').getBoundingClientRect()
      const fLink=document.querySelector('#tabGrid_frozen tr.jqgrow td:nth-child(2) a.clj').getBoundingClientRect()
      const fCbBg=getComputedStyle(document.querySelector('#tabGrid_frozen tr.jqgrow:nth-of-type(3) td.table-first-fixed')).backgroundColor
      const fBdiv=document.querySelector('.frozen-bdiv')
      return {
        fits:fLink.left>=fTd.left&&fLink.right<=fTd.right,
        width:Math.round(fTd.width),
        fCbBg,
        noOverflowScroll:getComputedStyle(fBdiv).overflow==='hidden'
      }
    })
    assert.equal(frozenCheck.fits,true,label)
    assert.equal(frozenCheck.fCbBg,'rgb(34, 36, 42)',label)
    assert.equal(frozenCheck.noOverflowScroll,true,label)

    const fHandle=page.locator('#frozen_cz .ui-jqgrid-resize')
    const fBox=await fHandle.boundingBox()
    await page.mouse.move(fBox.x+fBox.width/2,fBox.y+fBox.height/2)
    await page.mouse.down()
    await page.mouse.move(fBox.x+fBox.width/2+50,fBox.y+fBox.height/2,{steps:6})
    await page.mouse.up()
    await page.waitForTimeout(80)
    const afterFrozenDrag=await page.evaluate(()=>({
      frozenW:Math.round(document.getElementById('frozen_cz').getBoundingClientRect().width),
      mainW:Math.round(document.getElementById('tabGrid_1').getBoundingClientRect().width)
    }))
    assert(Math.abs(afterFrozenDrag.frozenW-(frozenCheck.width+50))<=2,label)
    assert.equal(afterFrozenDrag.frozenW,afterFrozenDrag.mainW,label)

    assert.deepEqual(errors,[],label)
    console.log(`PASS [${label}] evaluation dark/light mode, textbook ordering surfaces, sticky & frozen columns, non-clipped action pills, single scroll and column drag-resize`)
  }finally{
    await browser.close()
  }
}

;(async()=>{
  await runForBrowser('chrome',chromium,{
    executablePath:process.env.CHROME_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
  })
  if(process.env.TEST_FIREFOX==='1'||process.env.FIREFOX_PATH){
    await runForBrowser('firefox',firefox,{
      executablePath:process.env.FIREFOX_PATH||undefined
    })
  }
})().catch(e=>{console.error(e);process.exitCode=1})
