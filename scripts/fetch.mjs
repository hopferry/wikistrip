// Optional refresh. Run in a NEW directory and inspect the diff before publishing.
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {join,resolve} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'

const root=resolve(process.argv[2]||'.')
if (fs.existsSync(root)) throw Error('Supply a new cache directory outside the project')
fs.mkdirSync(join(root,'cache'),{recursive:true})
const read=path=>JSON.parse(fs.readFileSync(path))
const write=(name,data)=>fs.writeFileSync(join(root,name),JSON.stringify(data))
function fetchFile(url,name) {
  const file=join(root,name)
  if(!file.startsWith(root+'/')||!url.startsWith('https://'))throw Error(name)
  execFileSync('curl',['-fsSL','--max-time','120','--retry','2','--compressed',
    '-A','Wikistrip/1.0 (https://github.com/hopferry/wikistrip)',url,'-o',file])
  return file
}
const urls=read('imports/urls.json')
const med=fetchFile('https://medlineplus.gov/xml.html','catalog.html')
const xml=fs.readFileSync(med,'utf8').match(/https:\/\/medlineplus.gov\/xml\/mplus_topics_[0-9-]+\.xml/)[0]
fetchFile(xml,'med.xml')
console.log('Review the MedlinePlus edition date before publishing',xml)
const version='71af1ff7c6c17a5772814ad16de9275c2111805d'
const archive=fetchFile('https://codeload.github.com/tldr-pages/tldr/tar.gz/'+version,'commands.tar.gz')
execFileSync('tar',['-C',root,'-xzf',archive,'tldr-'+version+'/pages'])
fs.renameSync(join(root,'tldr-'+version),join(root,'tldr-main'))
write('cache/tldrsha',{sha:version})
for(const [site,ids] of Object.entries(read('imports/answers.json'))) {
  async function api(kind,ids) {
    const url='https://api.stackexchange.com/2.3/'+kind+'/'+ids.join(';')+'?pagesize=100&site='+site+(kind==='answers'?'&filter=withbody':'')
    const result=read(fetchFile(url,site+'-'+kind+'.json'))
    await wait(1000*(result.backoff||1))
    return result.items
  }
  const answers=await api('answers',ids)
  const questions=await api('questions',answers.map(a=>a.question_id))
  write(site+'.json',answers.map(a=>({a,q:questions.find(q=>q.question_id===a.question_id)})))
}
for(const [key,url] of Object.entries(urls)) {
  if(key==='tldrsha')continue
  fetchFile(url,'cache/'+key)
  await wait(1000)
}
