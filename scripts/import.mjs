// Build an edition from publisher snapshots. No guide prose is stored in this script.
import fs from 'node:fs'
import {load} from 'cheerio'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const dir = process.argv[2]
if (!dir) throw Error('Usage: node scripts/import.mjs <source cache>')
const read = path => fs.readFileSync(path, 'utf8')
const json = path => JSON.parse(read(path))
const topics = ['First aid','Food & water','Shelter & fire','Navigation','Weather','Practical skills','Emergency plans','Medicine','Repairs','Gardening','Communications','Science & maths','Technology','Languages','Health']
const sources = json('imports/sources.json')
const guides = [], proofs = {}, tools = {numbers:[],morse:{}}
const hash = str => createHash('sha256').update(str).digest('hex')
const urls = json('imports/urls.json')
const text = str => str.replace(/\s+/gu,' ').trim()
const slug = str => str.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
const canonical = ($,fallback) => $('link[rel=canonical]').attr('href') || fallback
const data = key => {
  const file = dir+'/cache/'+key
  if(!fs.existsSync(file)) return
  const raw = read(file)
  const $ = load(raw)
  $('script,style,nav,figure,figcaption,video,audio,form,.mw-editsection,.noprint,.reference,.mw-ref,.mw-empty-elt,.mw-file-element,.hatnote,.navbox,.metadata,.printfooter,.noindex,.sr-only,.visually-hidden').remove()
  $('br').replaceWith(' ')
  const rev = raw.match(/wgRevisionId":(\d+)/)?.[1]
  const link = canonical($,urls[key]).split('#')[0]
  return {$, url:rev ? link+'?oldid='+rev : link, title:text($('h1').first().text()), rev}
}
function add(id,topic,title,publisher,url,blocks,keywords='',credit=null) {
  if (!blocks.length) return
  assert.ok(sources[publisher] && topics.includes(topic) && title && url.startsWith('https://'),id)
  const entry = [id,topics.indexOf(topic),title,publisher,url,keywords,blocks]
  if(credit)entry.push(credit)
  guides.push(entry)
  proofs[id]=hash(JSON.stringify(entry))
}
function blocks($, root, selector='p,li,h2,h3,h4,h5,dt,dd') {
  const result=[]
  root.find(selector).each((_,el)=>{
    const node=$(el)
    if(node.is('p') && node.parents('li,dd').length) return
    const clone=node.clone()
    clone.find('ol,ul,dl').remove()
    const line=text(clone.text())
    if(!line) return
    result.push((/^h\d$|^dt$/.test(el.name)?'# ':el.name==='li'?'• ':'')+line)
  })
  return result
}

// Only <full-summary> from English health topics. Never ingest linked publishers' resources.
const xml=read(dir+'/med.xml')
const aid = 'firstaid cpr bleeding choking woundsandinjuries burns fractures sprainsandstrains heatillness hypothermia animalbites insectbitesandstings ticks spiderbites poisoning shock stroke heartattack anaphylaxis frostbite dislocations concussion drowning dehydration'.split(' ')
const ids={woundsandinjuries:'cuts',sprainsandstrains:'sprain',heatillness:'heatstroke'}
for(const [record] of xml.matchAll(/<health-topic [^>]+language="English"[\s\S]*?<\/health-topic>/g)) {
  const doc=load(record,{xml:true})
  const {title,url}=doc('health-topic').attr()
  const key=url.split('/').pop().split('.')[0]
  const groups=doc('group').map((_,e)=>doc(e).text()).get()
  const first=aid.includes(key)
  const medicine=groups.includes('Drug Therapy') || /medicines|medications|antibiotics|pain relievers|vaccine|immunization/i.test(title)
  if(!first && !medicine && groups.some(g=>/Cancers|Genetics\/Birth Defects/.test(g)))continue
  if(!first && !medicine && !groups.some(g=>/^(Injuries and Wounds|Symptoms|Infections|Mouth and Teeth|Ear, Nose and Throat|Skin, Hair and Nails|Lungs and Breathing|Diabetes Mellitus|Safety Issues|Poisoning, Toxicology, Environmental Health|Mental Health and Behavior|Pregnancy and Reproduction|Food and Nutrition|Digestive System|Bones, Joints and Muscles|Wellness and Lifestyle|Eyes and Vision|Children and Teenagers|Blood, Heart and Circulation)$/.test(g))) continue
  const $=load(doc('full-summary').text())
  const body=blocks($,$('body'))
  if(body.join('').length<170 || /copyright|©/.test(body.join('')))continue
  add(ids[key] || (first?key:'med-'+key),first?'First aid':medicine?'Medicine':'Health',title,'nlm',url,body,doc('also-called').text().trim())
}

// Wikivoyage phrase/translation pairs stay together within their published sections.
for(const key of Object.keys(urls).filter(k=>k.startsWith('lang-'))) {
  const page=data(key)
  if(!page?.rev)continue
  const {$,url}=page
  const language = key.slice(5)
  const used=new Set()
  $('h2,h3,h4,h5').each((_,h)=>{
    const section=text($(h).text())
    if(!/^(Basics|Basic phrases|Problems|Emergencies|Numbers|Time|Clock time|Duration|Days|Months|Transportation|Bus and train|Directions|Lodging|Money|Eating|Shopping|Authority|Driving|Taxi|Dietary requirements|At the airport|On the phone|Telephone and the Internet|Health|Medical help|Colours|Colors)$/i.test(section))return
    const pairs=[]
    const part=$(h).closest('section').clone()
    part.find('section,table').remove()
    part.find('dt').each((i,el)=>{
      const a=text($(el).text()), b=text($(el).nextUntil('dt','dd').map((j,node)=>$(node).text()).get().join(' / '))
      if(a && b && !/^(?:\.+|\?+|…|\(\s*\))$/.test(b) && !/\b(?:TODO|FIXME)\b|ɑ?\[edit\]|https?:|©/.test(b) && a.length<140 && b.length<360) pairs.push([a,b])
    })
    if(pairs.length<5||used.has(slug(section)))return
    used.add(slug(section))
    add('say-'+slug(language+'-'+section),'Languages',language+' · '+section,'voy',url+'#'+encodeURIComponent(h.attribs.id),pairs,language+' phrasebook')
  })
}

const wikipedia=json('imports/wikipedia.json')
const original={Compass:'compass',Magnetic_declination:'declination',Map_scale:'scale',Contour_line:'contours',Topographic_map:'orient'}
for(const [topic,names] of Object.entries(wikipedia)) for(const name of names.split(' ')){
  const page=data('wiki-'+name)
  if(!page?.rev)continue
  const {$,title,url}=page
  if(name==='Morse_code'){
    $('table').filter((i,e)=>/^CategoryCharacterCode/.test(text($(e).text()).replace(/\s/g,''))).first().find('tr').each((i,e)=>{
      const cell=$(e).children().last()
      const ch=cell.prev().text().split(',')[0].trim()
      if(/^[A-Z0-9]$/.test(ch))tools.morse[ch]=[...cell.text().matchAll(/▄+/g)].map(([v])=>v.length===1?'.':'-').join('')
    })
  }
  const lead=$('section[data-mw-section-id="0"]')
  if(name==='Contour_line') lead.find('.mwe-math-element').each((i,el)=>$(el).replaceWith($(el).text()))
  const body=[]
  for(const p of lead.children('p').toArray()){
    if($(p).find('math,.mwe-math-element').length) break
    const line=text($(p).text())
    if(!line || line==='.')continue
    if(/^where |^in which /i.test(line) || (name==='PH' && body.length)) break
    if(/may refer to|can refer to|\[citation needed\]|following:|:$|©|\{\\|\[clarification needed\]/i.test(line))break
    if(body.join('').length+line.length>1900 && body.length)break
    body.push(line)
  }
  if(['Baseplate_compass','Order_of_operations'].includes(name))continue
  if(!title || body.join('').length<145 || guides.some(g=>g[4]===url || g[2]===title && g[3]==='wp'))continue
  add(original[name]||'wiki-'+slug(name),topic,title,'wp',url,body)
}

// Only enumerated practical Q&A, with the API-supplied licence for each half.
const sites={bicycles:'Repairs',diy:'Repairs',lifehacks:'Practical skills',outdoors:'Shelter & fire',cooking:'Food & water',gardening:'Gardening'}
const decode=s=>load(s).text()
for(const [site,selected] of Object.entries(json('imports/answers.json'))){
  const all=json(dir+'/'+site+'.json')
  for(const id of selected){
    const {a,q}=all.find(x=>x.a.answer_id===id)
    const $=load(a.body)
    if(/https?:|©|illustrat|\bpictured\b|\bvideo\b|@|diagram|<img|<blockquote/i.test(a.body))continue
    const credit=[q,a].map(x=>[decode(x.owner.display_name),x.owner.link,x.content_license])
    credit[0].push(q.link)
    add(site+'-'+id,sites[site],decode(q.title),'se','https://'+site+'.stackexchange.com/a/'+id,blocks($,$('body')),q.tags.join(' '),credit)
  }
}
const version=json(dir+'/cache/tldrsha').sha
for(const [os,commands] of Object.entries(json('imports/commands.json'))) for(const cmd of commands.split(' ')){
  const path='pages/'+os+'/'+cmd+'.md'
  if(!fs.existsSync(dir+'/tldr-main/'+path))continue
  const lines=read(dir+'/tldr-main/'+path).split('\n').filter(x=>x&&!/^#|^> (More information|See also|Homepage|Documentation):/.test(x))
  if(['diskutil','systemctl','find','journalctl','chkdsk','assoc','attrib','localectl','timedatectl'].includes(cmd))continue
  if(!lines.some(x=>x.startsWith('`')) || lines.some(x=>/https?:|\bsudo\b|\brm -|password|private key|\.exe\s+\//i.test(x)))continue
  const body=lines.map(line=>line.startsWith('`')?'` '+line.slice(1,-1):line.replace(/^[-\x3e] /,'').replaceAll('`',''))
  add('cmd-'+os+'-'+cmd,'Technology',cmd+' · '+body[0],'tldr','https://github.com/tldr-pages/tldr/blob/'+version+'/'+path,body,os+' command terminal')
}

// Agency pages: preserve paragraph and list order, stop before link directories.
// No third-party graphics, magazine features, embedded tools or syndication.
const cdc = {
  water:['boil','Food & water','Disinfect'],filter:['filter','Food & water'],fridge:['fridge','Food & water'],
  store:['supply','Food & water'],notice:['advisory','Food & water'],food:['cooking','Food & water'],
  hands:['hands','Food & water'],co:['co','Shelter & fire'],smoke:['smoke','Weather'],tick:['ticks','First aid','Tick bite guide']
}
const cut=(lines,end)=> {
  const idx=lines.findIndex(line=>end.test(line))
  return idx<0?lines:lines.slice(0,idx)
}
for(const [key,[id,topic,end='Resources']] of Object.entries(cdc)){
  const {$,url,title}=data(key)
  const root=$('.cdc-dfe-body__center')
  root.find('.dfe-block--keep-reading,.dfe-block--link,.dfe-block--image,.dfe-block--video,.dfe-block--button,.dfe-block--page-related-links, .dfe-block--related-links').remove()
  root.find('.cdc-callout__content,.cdc-actions__item__content').each((i,e)=>{
    if(!$(e).find('p,li').length) $(e).wrapInner('<p></p>')
  })
  const body=cut(blocks($,root),new RegExp('^# '+end+'$')).filter(x=>x!=='# Keep reading')
  add(id,topic,title,'cdc',url,body)
}
const parks = {
  camp:['tent','Shelter & fire'],arrive:['campsite','Shelter & fire'],fire:['campfire','Shelter & fire'],
  cook:['wildlife','Food & water'],lost:['lost','Navigation'],kit:['daypack','Navigation']
}
for(const [key,[id,topic]] of Object.entries(parks)){
  const {$,title,url}=data(key)
  let body=[]
  $('.usa-accordion__content').each((i,e)=>{
    if(!$(e).find('p,li').length)$(e).wrapInner('<p></p>')
  })
  $('.ArticleTextGroup,.usa-accordion').each((i,el)=>{
    const group=$(el)
    group.find('.ImageCaption,.caption,.credit,.ImageCredit, .photo-credit, picture').remove()
    if(group.is('.usa-accordion')){
      body.push(...blocks($,group))
    }else if(key==='kit'||key==='arrive') {
      const b=text(group.text())
      if(b && !/^(For more information|Watch this video|Previous:|Next:)/.test(b))body.push(b.split('Previous: Before the Trip')[0].trim())
    }else {
      group.contents().filter((i,e)=>e.type==='text' && text(e.data).length>18).wrap('<p></p>')
      body.push(...blocks($,group))
    }
  })
  body=body.filter(v=>!/^NPS (?:Photo|Illustration)|^#? *Tags|^# You Might Also|^• Learn what|^Continue reading to|^Click the image|^NPS\/|^Photo by/i.test(v))
  if(key==='camp')body=cut(body,/^# RVs and Campers/)
  if(key==='fire')assert(body.includes('# Putting Out Your Fire'))
  if(key==='lost'){
    const n=body.indexOf('# If You Get Lost')
    assert(n>0)
    add('route',topic,'Prevent Getting Lost or Injured','nps',url,body.slice(0,n))
    body=body.slice(n)
  }
  add(id,topic,title,'nps',url,body)
}
for(const key of 'earthquakes tsunamis hurricanes tornadoes floods volcanoes wildfires winter-weather thunderstorms-lightning drought avalanches power-outages plan kit evacuation shelter safety-skills pets car older-adults disability home-fires'.split(' ')){
  const {$,url,title}=data('ready-'+key)
  const root=$('main article .field--name-body').first()
  root.find('.wp-block-buttons,.wp-block-embed,.wp-block-fema-jump-links,.wp-block-drupalmedia-drupal-media-entity,.media,.wp-block-fema-button,.wp-block-table-of-contents').remove()
  let body=cut(blocks($,root),/^# (?:Additional Resources|Resources|Associated Content|Related Content|Partner Resources|Learn More)/i)
  body=body.filter(x=>!/^Emergency Supply List$|\(PDF\)$|^Watch (?:the |this )?video|^Download (?:the|a) |^Image$|^Related links/i.test(x))
  const id=({earthquakes:'earthquake',tsunamis:'tsunami',tornadoes:'tornado',floods:'flood','power-outages':'blackout',plan:'contacts',kit:'emergency','home-fires':'escape'})[key]||'ready-'+key
  add(id,'Emergency plans',title,'fema',url,body)
}
for(const key of ['storm','watch','rip',...'cold-during wind-during winter-during heat-during heat-illness fog-driving thunderstorm-during winter-before flood-during tsunami-during'.split(' ').map(t=>'nws-'+t)]){
  const {$,url,title}=data(key)
  const root=$('.cms-content').first()
  root.find('aside, .addthis_toolbox, .socialmedia, .tab-link').remove()
  const body=key==='watch'?root.find('table').first().find('tr').toArray().flatMap(el=>['# '+text($(el).children().first().text()),text($(el).children().last().text())]):blocks($,root).map(l=>l.replace(/^# \+/,'# ')).filter(x=>!/^\*\*|^• (?:Weather|Safety|Education) Resources/.test(x))
  if(body.join('').length>240)add(({storm:'lightning','nws-winter-during':'snow','nws-heat-during':'heat',watch:'alerts'})[key]||key,'Weather',title,'nws',url,body)
}
for(const key of Object.keys(urls).filter(k=>k.startsWith('noaa-'))){
  const page=data(key)
  if(!page || page.title==='Page Not Found')continue
  const {title,url,$}=page
  const body=$('.col-md-9 > p').map((i,e)=>text($(e).text())).get().filter(x=>x && !/How to cite|^Author:|^Contact Us|^Last updated|^Download|^Photo:|©/.test(x))
  if(body.join('').length>250&&!guides.some(g=>g[4]===url || g[2]===title && g[3]==='wp'))add(key,'Navigation',title,'noaa',url,body)
}
{
  const {$,url,title}=data('help')
  tools.numbers.push(['United Kingdom',[title],url])
  add('signal','Communications',title,'gov',url,cut(blocks($,$('.gem-c-govspeak').first()),/^# The statistics/))
}
for(const key of Object.keys(urls).filter(k=>k.startsWith('sos-'))){
  const page=data(key)
  if(!page)continue
  const {$,url,title}=page
  const h=$('.gem-c-govspeak h2').filter((i,e)=>/^emergency (?:services|numbers|contacts)/i.test(text($(e).text()))).first()
  if(!h.length)continue
  const lines=h.nextUntil('h2,h3').filter('p,ul,ol').map((_,el)=>$(el).is('p')?text($(el).text()):$(el).find('li').map((i,n)=>text($(n).text())).get()).get().filter(Boolean)
  if(lines.length && /\d{2}/.test(lines.join(' ')))tools.numbers.push([title,lines,url+'#'+h.attr('id')])
}
tools.numbers.sort((a,b)=>a[0].localeCompare(b[0],'en'))
guides.sort((a,b)=>a[1]-b[1]||a[2].localeCompare(b[2],'en'))
for(const [k] of Object.entries(sources))console.log(k,guides.filter(g=>g[3]===k).length)
console.log(guides.length,'entries',tools.numbers.length,'destinations',Object.keys(tools.morse).length,'symbols')
fs.mkdirSync('imports/records',{recursive:true})
for(const [i,t] of topics.entries()){
  fs.writeFileSync('imports/records/'+slug(t)+'.json','[\n'+guides.filter(g=>g[1]===i).map(g=>JSON.stringify(g)).join(',\n')+'\n]\n')
}
fs.writeFileSync('imports/topics.json',JSON.stringify(topics)+'\n')
fs.writeFileSync('imports/tools.json',JSON.stringify(tools,null,1)+'\n')
fs.writeFileSync('imports/checksums.json',JSON.stringify({...proofs,tools:hash(JSON.stringify(tools))},null,1)+'\n')
