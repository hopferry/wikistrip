'use strict'
// Imported content and query strings are data. Do not render upstream HTML.
const esc = value => String(value).replace(/[&<>"']/g,ch=>({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[ch])
const external = (url,label) => `<a target="_blank" rel="noopener noreferrer" href="${esc(url)}">${esc(label)} ${icon('external-link')}</a>`
const normalized = str => str.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
const publisher = id => sources[id][0]
const licence = id => external(sources[id][2],sources[id][1])
const government = () => `Contains public sector information licensed under the ${licence('gov')}.`
const cdcNote = 'Use of these materials and links does not imply endorsement by CDC, ATSDR, HHS or the US Government.'
function attribution(g) {
  const {url,source,credits}=g
  const main = external(url,publisher(source))
  if (source==='se') {
    return 'Stack Exchange · '+credits.map(([name,profile,cc,link],i)=>
      `${external(link||url,i?'Answer':'Question title')} by ${external(profile,name)} · ${external('https://creativecommons.org/licenses/by-sa/'+cc.split(' ').pop()+'/',cc)}`
    ).join('<br>')+'<br>Text extracted and reformatted. Each part retains its stated licence.'
  }
  if(source==='fcdo'||source==='gov')return main+' · '+government()
  const history=['wp','voy'].includes(source) ? ' · '+external(url.split('?')[0]+'?action=history','Contributor history') : ''
  const team=source==='tldr' ? ' · '+external('https://github.com/tldr-pages/tldr/graphs/contributors','Contributors') : ''
  const note=source==='cdc'?'Free original material developed by CDC. '+cdcNote:
    source==='nlm'?'Health topic summary from the National Library of Medicine, 19 Dec 2026.':
    source==='voy'?'Phrase pairs extracted and reformatted. Same licence as the original.':
    source==='wp'?'Lead excerpt reformatted. Same licence as the original.':
    'Selected text reformatted for offline reading.'
  return main+history+team+' · '+licence(source)+'<br>'+note
}
function bodyOf(g) {
  if(g.source==='voy')return `<dl class="pairs">${g.body.map(([en,phrase])=>`<dt>${esc(en)}</dt><dd dir="auto">${esc(phrase)}</dd>`).join('')}</dl>`
  let bullets=false,html=''
  for (const line of g.body) {
    const type=line.slice(0,2), rest=esc(line.slice(2))
    if(bullets && type!=='• ') { html+='</ul>'; bullets=false }
    if(type==='• ') {
      if(!bullets) html+='<ul>'
      bullets=true
      html+='<li>'+rest+'</li>'
    } else if(type==='# ')html+='<h2>'+rest+'</h2>'
    else if(type==='` ')html+='<pre><code>'+rest+'</code></pre>'
    else html+='<p>'+esc(line)+'</p>'
  }
  return html+(bullets?'</ul>':'')
}
function reader(g) {
  const health=['nlm','cdc'].includes(g.source)
  const caution=health?'US health information. In an emergency, contact local emergency services.':
    g.source==='se'?'Community answer. Check suitability for your equipment and conditions.':
    g.source==='tldr'?'Command examples use {{placeholders}}. Check your platform and options before running commands.':
    ['fema','nps','nws'].includes(g.source)?'US guidance. Follow local alerts, emergency numbers and instructions.':''
  return `<article class="reader">
    ${back(history.state?.origin || 'topic/'+g.topic, history.state?.label || topics[g.topic])}
    <a class="tag" href="#topic/${g.topic}">${icon(topicIcons[g.topic])}${topics[g.topic]}</a>
    <div class="titlebar"><h1>${esc(g.title)}</h1>${bookmark(g)}</div>
    <div class="credit">${attribution(g)}</div>
    ${caution?`<p class="notice">${caution}</p>`:''}
    ${diagram(g.id)}
    <div class="prose">${bodyOf(g)}</div>
    <p class="source">Offline edition · 20 Dec 2026 · <a href="#about">Sources and limitations</a></p></article>`
}

const utilities = {
  numbers:['Emergency numbers','phone-call'], units:['Unit converter','ruler'],
  timing:['Map & travel time','map'], morse:['Morse code','radio']
}
function shortcuts(words=[]) {
  const found=Object.entries(utilities).filter(([,item])=>words.every(w=>normalized(item.join(' ')).includes(w)))
  return found.length?`<div class="shortcuts">${found.map(([id,[name,symbol]])=>`<a href="#tool/${id}">${icon(symbol)}${name}</a>`).join('')}</div>`:''
}
const format = value => Number(value.toPrecision(7)).toLocaleString('en-GB',{maximumSignificantDigits:7})
const scales={
  Length:{metres:1,kilometres:1000,centimetres:.01,miles:1609.344,feet:.3048,inches:.0254},
  Mass:{kilograms:1,grams:.001,pounds:.45359237,ounces:.028349523125},
  Volume:{litres:1,millilitres:.001,'US gallons':3.785411784,'imperial gallons':4.54609},
  Temperature:{'°C':1,'°F':1.8}
}
function showTool(id) {
  const title=utilities[id][0]
  content.innerHTML=`<article class="reader utility">${back()}<h1>${title}</h1><div id="fields"></div>
    <div id="result" aria-live="polite"></div><div class="credit" id="citation"></div></article>`
  const fields=$('#fields'), result=$('#result'), citation=$('#citation')
  if(id==='numbers') {
    fields.innerHTML=`<p class="notice">Snapshot from 20 Dec 2026. Coverage varies by destination. Confirm numbers locally before travel.</p><label>Find a destination<input type="search" id="country" placeholder="Country or territory" autocomplete="off"></label>`
    citation.innerHTML=publisher('fcdo')+' · '+government()
    fields.oninput=()=>{
      let word=normalized($('#country').value.trim())
      const alias={uk:'united kingdom',britain:'united kingdom','united states':'usa',us:'usa',america:'usa'}
      word=alias[word]||word
      const matches=tools.numbers.filter(([name])=>normalized(name).includes(word))
      result.innerHTML=matches.map(([name,lines,url])=>`<section><h2>${esc(name)}</h2>${lines.map(l=>'<p>'+esc(l)+'</p>').join('')}<small>${external(url,'GOV.UK')} · ${licence('fcdo')}</small></section>`).join('')||'<p>No entry available for this destination.</p>'
    }
  }
  if(id==='units'){
    const options=group=>Object.keys(group).map(k=>'<option>'+k+'</option>').join('')
    fields.innerHTML=`<label>Measure<select id="family">${options(scales)}</select></label><div class="pair"><label>Value<input id="value" type="number" inputmode="decimal" step="any" value="1"></label><label>From<select id="from"></select></label></div>`
    citation.innerHTML=external('https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors/nist-guide-si-appendix-b9','NIST · conversion factors')+' · '+external('https://www.nist.gov/pml/owm/si-units-temperature','Temperature')
    fields.oninput=event=>{
      const factors=scales[$('#family').value]
      if(!event||event.target.id==='family')$('#from').innerHTML=options(factors)
      const from=$('#from').value,n=$('#value').valueAsNumber
      const base=from==='°F'?(n-32)/1.8:n*factors[from]
      result.innerHTML=Number.isFinite(base)?Object.entries(factors).map(([unit,factor])=>{
        const converted=unit===from?n:unit==='°F'?base*1.8+32:base/factor
        return `<div class="conversion"><span>${unit}</span><b>${format(converted)}</b></div>`
      }).join(''):'Enter a value.'
    }
  }
  if(id==='timing'){
    fields.innerHTML=`<div class="pair"><label>Map scale 1 to<input id="ratio" type="number" value="25000" min="1"></label>
      <label>Distance on map (cm)<input id="cm" type="number" value="12" step="any" inputmode="decimal"></label></div>
      <label>Speed (km/h)<input id="speed" type="number" value="4" step="any" inputmode="decimal"></label>`
    citation.innerHTML=external('https://www.usgs.gov/educational-resources/finding-your-way-map-and-compass','USGS · Map scale')+' · <a href="#guide/scale">Scale reference</a>'
    fields.oninput=()=>{
      const [ratio,cm,speed]=['ratio','cm','speed'].map(k=>$('#'+k).valueAsNumber)
      const km=cm*ratio/100000, time=Math.round(km/speed*60)
      if(!(ratio>=1 && cm>0 && speed>0 && Number.isSafeInteger(time))) {result.textContent='Enter positive values.';return}
      result.innerHTML=`<div class="ruler" aria-hidden="true"></div><div class="ticks">${[0,.25,.5,.75,1].map(p=>'<small>'+format(km*p)+'</small>').join('')}</div>
        <h2>${format(km)} km · ${Math.floor(time/60)} h ${time%60} min</h2><p>Constant speed estimate. Excludes breaks, elevation and detours.</p>`
    }
  }
  if(id==='morse'){
    const mapping=tools.morse
    fields.innerHTML='<label>Letters and numbers<input type="text" maxlength="80" value="SOS" id="letters"></label>'
    citation.innerHTML=attribution(guides.find(g=>g.id==='wiki-morse-code'))
    fields.oninput=()=>{
      const word=$('#letters').value.toUpperCase().trim()
      const chart=[...word].map(c=>mapping[c]||(/\s/.test(c)?'/':'?')).join(' ')
      result.innerHTML=`<output class="signal">${chart||'…'}</output><div class="alphabet">${Object.keys(mapping).sort((a,b)=>Number(a<='9')-Number(b<='9')||a.localeCompare(b)).map(c=>`<span><b>${c}</b> ${mapping[c]}</span>`).join('')}</div>`
    }
  }
  fields.oninput()
}

// UI diagrams render the definitions from the linked Wikipedia entries.
function diagram(id) {
  if(['compass','wiki-compass-rose','wiki-cardinal-direction'].includes(id)){
    const points=['N','NE','E','SE','S','SW','W','NW']
    return `<figure class="drawing"><svg viewBox="0 0 280 210" role="img" aria-label="Compass rose from north at zero degrees, clockwise to west at 270">
      <circle cx="140" cy="105" r="72"/>${points.map((point,i)=>{
        const a=i*Math.PI/4
        return `<path d="M140 105L140 33" transform="rotate(${i*45} 140 105)" opacity=".35"/>
          <text x="${140+92*Math.sin(a)}" y="${110-92*Math.cos(a)}">${point}</text>`
      }).join('')}
      <path d="M140 39 151 105 129 105Z" stroke="none" fill="var(--accent)"/>
      <path d="M140 171 151 105 129 105Z" stroke="none" fill="currentColor"/>
      </svg></figure>`
  }
  if(['wiki-pythagorean-theorem','wiki-right-triangle'].includes(id))return `
    <figure class="drawing"><svg viewBox="0 0 280 196" role="img" aria-label="Right triangle with legs 3 and 4 and hypotenuse 5">
    <path d="M56 25V151H224Z M56 135H72V151"/><text x="39" y="95">3</text>
    <text x="140" y="174">4</text><text x="154" y="78">5</text></svg>
    <figcaption>3² + 4² = 5²</figcaption></figure>`
  if(['wiki-diameter','wiki-circumference','wiki-pi'].includes(id))return `
    <figure class="drawing"><svg viewBox="0 0 280 190" role="img" aria-label="Diameter across a circle, radius from its centre to its edge">
    <circle cx="140" cy="95" r="77"/><path d="M63 95H217"/><path d="M140 95V18" stroke="var(--accent)" stroke-width="3"/>
    <text x="140" y="118">Diameter</text><text x="170" y="62">Radius</text></svg></figure>`
  return ''
}
