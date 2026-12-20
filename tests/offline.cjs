const {chromium, webkit} = require('playwright')
const assert = require('node:assert/strict')
const {readFile} = require('node:fs/promises')
const {createServer} = require('node:http')
const {extname,join} = require('node:path')
const {once} = require('node:events')
const {gunzipSync} = require('node:zlib')
const {guides,topics} = JSON.parse(gunzipSync(require('node:fs').readFileSync(join(__dirname,'../docs/library.bin'))))

const mime = {'.bin':'application/octet-stream','.html':'text/html','.js':'text/javascript','.css':'text/css',
  '.svg':'image/svg+xml','.json':'application/json','.webmanifest':'application/manifest+json',
  '.png':'image/png','.webp':'image/webp','.woff2':'font/woff2'}
let interrupted = false
const server = createServer(async (req,res) => {
  try {
    const path = new URL(req.url,'http://localhost').pathname
    assert.ok(path.startsWith('/wikistrip/'))
    const file = path.slice(11) || 'index.html'
    const buffer = await readFile(join(__dirname,'../docs',file))
    res.setHeader('Content-Type',mime[extname(file)])
    res.setHeader('Cache-Control','no-store')
    res.end(interrupted && file === 'assets/512.png' ? 'broken' : buffer)
  } catch { res.writeHead(404).end() }
})
async function check(engine, url) {
  const browser = await engine.launch()
  try {
    const ctx = await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
    let page = await ctx.newPage()
    page.setDefaultTimeout(12000)
    page.on('pageerror', console.error)
    await page.goto(url)
    await page.waitForSelector('#download small')
    await page.waitForSelector('.topic')
    console.log(engine.name(),await page.locator('#download').innerText())
    assert.equal(await page.locator('.topic').count(),topics.length)
    await page.fill('#query','boil')
    await page.click('a[href="#guide/boil"]')
    await page.click('.save')
    await page.click('.back')
    await page.waitForSelector('#query')
    assert.equal(await page.inputValue('#query'),'boil')
    await page.click('#clear')
    if (!process.env.LIVE) {
      interrupted = true
      await page.click('#download')
      await page.waitForSelector('text=Retry download')
      interrupted = false
    }
    await page.evaluate(() => {
      window.progressValues = []
      const el = document.querySelector('progress')
      new MutationObserver(()=>window.progressValues.push(el.value)).observe(el,{attributes:true})
    })
    await page.click('#download')
    await page.waitForSelector('text=Ready offline',{timeout:45000})
    const progress = await page.evaluate(()=>window.progressValues)
    assert.ok(progress.includes(100) && progress.some(n=>n>0 && n<100))
    await page.close()
    await ctx.setOffline(true)
    page = await ctx.newPage()
    page.setDefaultTimeout(12000)
    page.on('pageerror',console.error)
    await page.goto(url)
    await page.waitForSelector('text=Ready offline')
    await page.click('nav a[href="#saved"]')
    await page.click('a[href="#guide/boil"]')
    assert.match(await page.locator('.prose').innerText(),/cannot make water containing fuel/)
    assert.match(await page.locator('.credit').innerText(),/CDC/)
    await page.click('nav a[href="#library"]')
    await page.click('[href="#tool/units"]')
    await page.selectOption('#family',{label:'Temperature'})
    await page.fill('#value','100')
    assert.match(await page.locator('#result').innerText(),/212/)
    await page.selectOption('#from',{label:'°F'})
    await page.fill('#value','32')
    assert.equal(await page.locator('.conversion b').first().textContent(),'0')
    await page.click('.back')
    await page.click('[href="#tool/timing"]')
    assert.match(await page.locator('#result').innerText(),/45 min/)
    await page.click('.back')
    await page.click('[href="#tool/morse"]')
    assert.equal(await page.locator('.signal').innerText(),'... --- ...')
    await page.click('.back')
    await page.click('[href="#tool/numbers"]')
    await page.fill('#country','Japan')
    assert.match(await page.locator('#result').innerText(),/119/)
    assert.equal(await page.locator('#result section').count(),1)
    await page.click('.back')
    await page.click('a[href="#topic/13"]')
    await page.selectOption('#language','Spanish')
    assert.ok(await page.locator('.rows .row').count()>4)
    await page.click('a[href="#guide/say-spanish-basics"]')
    assert.ok(await page.locator('.pairs dd').count()>4)
    await page.click('.back')
    await page.waitForSelector('#language')
    assert.equal(await page.inputValue('#language'),'Spanish')
    await page.click('nav a[href="#library"]')
    await page.click('.heading a')
    assert.equal(await page.locator('.row').count(),40)
    await page.click('#more')
    assert.equal(await page.locator('.row').count(),80)
    // Render the entire collection into an isolated DOM. Avoid thousands of history events.
    const audit=await page.evaluate(()=>{
      const template=document.createElement('template')
      let count=0
      for(const g of guides){
        template.innerHTML=reader(g)
        if(!template.content.querySelector('.credit a[href^="https://"]') ||
          !template.content.querySelector('.prose')?.textContent ||
          template.content.querySelector('script,iframe,[onclick],a[href^="javascript:"]'))throw Error(g.id)
        count++
      }
      return count
    })
    assert.equal(audit,guides.length)
    for(const [id] of guides.filter((g,i)=>guides.findIndex(row=>row[3]===g[3])===i)){
      await page.goto(url+'#guide/'+id)
      await page.waitForSelector('.prose')
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),id)
    }
    await page.click('nav a[href="#library"]')
    await page.click('.heading a')
    await page.click('#theme')
    await page.reload()
    await page.waitForSelector('html.dark .rows')
    await page.fill('#query','compass')
    assert.ok(await page.locator('.row').count() > 1)
    console.log(engine.name(),'passed: progress, offline start, saved,',guides.length,'readers, search, dark mode')
  } finally { await browser.close() }
}
;(async () => {
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const url = process.env.LIVE || 'http://127.0.0.1:'+server.address().port+'/wikistrip/'
  for (const engine of [chromium,webkit]) {
    if (!process.env.ENGINE || process.env.ENGINE===engine.name()) await check(engine,url)
  }
})().catch(error=>{console.error(error);process.exitCode=1}).finally(()=>server.close())
