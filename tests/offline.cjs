const {chromium, webkit} = require('playwright')
const assert = require('node:assert/strict')
const {readFile} = require('node:fs/promises')
const {createServer} = require('node:http')
const {extname,join} = require('node:path')
const {once} = require('node:events')
const {guides} = require('../docs/library.json')

const mime = {'.html':'text/html','.js':'text/javascript','.css':'text/css',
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
    console.log(engine.name(),await page.locator('#download').innerText())
    assert.equal(await page.locator('.topic').count(),6)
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
    assert.match(await page.locator('ol').innerText(), /vigorous rolling boil/)
    await page.click('nav a[href="#library"]')
    await page.click('.heading a')
    assert.equal(await page.locator('.row').count(),guides.length)
    for (const [id,,,source,,...steps] of guides) {
      // Leave room for back/forward operations under WebKit’s History API rate limit.
      if (engine === webkit) await page.waitForTimeout(220)
      await page.click('a[href="#guide/'+id+'"]')
      assert.equal(await page.locator('li').count(),steps.length,source)
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),id)
      await page.click('.back')
      await page.waitForSelector('.rows')
    }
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
