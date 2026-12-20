// Start from the published 48-guide commit. Requires full git history.
const {chromium,webkit}=require('playwright')
const fs=require('node:fs')
const {execFileSync}=require('node:child_process')
const {createServer}=require('node:http')
const {once}=require('node:events')
const {join}=require('node:path')
const mime={html:'text/html',js:'text/javascript',css:'text/css',json:'application/json',
  woff2:'font/woff2',svg:'image/svg+xml',webmanifest:'application/manifest+json',webp:'image/webp',png:'image/png'}
const files=new Map(execFileSync('git',['ls-tree','-r','--name-only','802663a','docs'],{encoding:'utf8'})
  .trim().split('\n').map(file=>[file,execFileSync('git',['show','802663a:'+file])]))
let old
const server=createServer((req,res)=>{
  const path=join('docs',new URL(req.url,'http://localhost').pathname)
  const file=path==='docs/'?'docs/index.html':path
  const data=old?files.get(file):fs.existsSync(file)&&fs.statSync(file).isFile()&&fs.readFileSync(file)
  if(!data){res.writeHead(404).end();return}
  res.writeHead(200,{'Content-Type':mime[file.split('.').pop()]||'application/octet-stream','Cache-Control':'no-store'}).end(data)
})
;(async()=>{
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  for(const engine of [chromium,webkit]){
    old=true
    const ctx=await engine.launchPersistentContext('')
    try {
      const page=await ctx.newPage()
      page.setDefaultTimeout(20000)
      await page.goto('http://127.0.0.1:'+server.address().port+'/')
      await page.waitForSelector('#download small')
      await page.click('[data-id="boil"]')
      await page.click('#download')
      await page.waitForSelector('text=Ready offline')
      old=false
      await page.evaluate(async()=>await (await navigator.serviceWorker.ready).update())
      await page.waitForSelector('text=Update library')
      await page.click('#download')
      await page.waitForSelector('[href="#tool/morse"]')
      await page.waitForSelector('text=Ready offline')
      await ctx.setOffline(true)
      await page.reload()
      await page.click('nav a[href="#saved"]')
      await page.click('a[href="#guide/boil"]')
      await page.waitForSelector('.credit')
      console.log(engine.name(),'upgrade passed')
    } finally {await ctx.close()}
  }
})().catch(error=>{console.error(error);process.exitCode=1}).finally(()=>server.close())
