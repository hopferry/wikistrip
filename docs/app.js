'use strict'
const $ = selector => document.querySelector(selector)
const icon = name => `<svg aria-hidden="true"><use href="./assets/icons.svg#${name}"/></svg>`
document.querySelectorAll('[data-icon]').forEach(node => node.outerHTML = icon(node.dataset.icon))

function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem('wikistrip.' + key)) ?? fallback }
  catch { return fallback }
}
function write(key, data) {
  try { localStorage.setItem('wikistrip.' + key, JSON.stringify(data)) }
  catch { alert('Device storage is unavailable. Changes only last for this visit.') }
}
function theme(dark) {
  document.documentElement.classList.toggle('dark', dark)
  $('#theme').innerHTML = icon(dark ? 'sun' : 'moon')
  $('#theme').ariaLabel = 'Switch to ' + (dark ? 'light' : 'dark') + ' mode'
  $('meta[name=theme-color]').content = dark ? '#14221e' : '#fbfaf5'
}
theme(read('dark', false))
$('#theme').onclick = () => {
  const dark = !document.documentElement.classList.contains('dark')
  theme(dark)
  write('dark', dark)
}
function connection() {
  $('#connection').textContent = navigator.onLine ? 'Online' : 'Offline'
  $('#connection').classList.toggle('off', !navigator.onLine)
}
addEventListener('online', connection)
addEventListener('offline', connection)
connection()

const query = $('#query'), content = $('#content'), intro = $('#intro')
const saved = new Set(read('saved', []))
const topicIcons = ['heart-pulse','droplets','tent','compass','cloud-lightning','wrench']
const featured = ['boil','bleeding','lost','blackout']
let topics, sources, guides, route, current, installPrompt
const count = n => n + (n === 1 ? ' guide' : ' guides')
const back = (href='library', label='Library') => `<a class="back" href="#${href}">${icon('arrow-left')}${label}</a>`
const external = (url,label) => `<a target="_blank" rel="noopener noreferrer" href="${url}">${label} ${icon('external-link')}</a>`

function bookmark(g) {
  const active = saved.has(g.id)
  return `<button class="save" data-id="${g.id}" aria-label="${active ? 'Unsave' : 'Save'} ${g.title}" aria-pressed="${active}">${icon('bookmark')}</button>`
}
document.addEventListener('click', event => {
  const button = event.target.closest('.save')
  if (!button) return
  const id = button.dataset.id
  if (saved.has(id)) saved.delete(id)
  else saved.add(id)
  write('saved', [...saved])
  if (route === 'saved') return list()
  button.outerHTML = bookmark(guides.find(g => g.id === id))
  $(`[data-id="${id}"]`).focus({preventScroll:true})
})
function rows(items) {
  return `<div class="rows">${items.map(g => `<div class="row">
    <a href="#guide/${g.id}">${icon(topicIcons[g.topic])}<span>${g.title}<small>${topics[g.topic]}</small></span></a>
    ${bookmark(g)}</div>`).join('')}</div>`
}
function home() {
  return `<div class="heading"><h2>Browse by topic</h2>
    <a class="textlink" href="#all">All ${count(guides.length)} ${icon('arrow-right')}</a></div>
    <div class="grid">${topics.map((name,i) => `<a class="topic" href="#topic/${i}">
      <span class="art" style="--pos:${i%3*50}% ${i<3?0:100}%"></span>
      <span><strong>${name}</strong><small>${count(guides.filter(g => g.topic === i).length)}</small></span>
      ${icon('chevron-right')}</a>`).join('')}</div>
    <div class="heading"><h2>Quick reference</h2></div>
    ${rows(featured.map(id => guides.find(g => g.id === id)))}`
}
function list() {
  const words = query.value.toLowerCase().trim().split(/\s+/).filter(Boolean)
  $('#clear').hidden = !query.value
  $('kbd').hidden = !!query.value
  if (!words.length && route === 'library') {
    content.innerHTML = home()
    return
  }
  let matches = guides.filter(g => (route !== 'saved' || saved.has(g.id)) &&
    (route !== 'topic' || g.topic === current) && words.every(w => g.text.includes(w)))
  const score = g => words.reduce((n,w) => n + (g.title.toLowerCase().includes(w) ? 3 : g.tags.includes(w) ? 2 : 0), 0)
  if (words.length) matches.sort((a,b) => score(b)-score(a))
  content.innerHTML = matches.length ? `
    <div class="heading"><h2>${words.length ? 'Search results' : count(matches.length)}</h2>
    ${words.length ? `<span class="count">${count(matches.length)}</span>` : ''}</div>${rows(matches)}` :
    `<div class="empty">${icon(words.length ? 'search':'bookmark')}<h2>${words.length?'No matches':'No saved guides yet'}</h2>
    ${words.length?'Try a shorter search or a different keyword.':'Tap the bookmark on a guide to keep it here.'}
    <a class="textlink" href="#all">Browse all guides ${icon('arrow-right')}</a></div>`
}
function reader(g) {
  const [name,url] = sources[g.source]
  return `<article class="reader">
    ${back(history.state?.origin || 'topic/'+g.topic, history.state?.label || topics[g.topic])}
    <a class="tag" href="#topic/${g.topic}">${icon(topicIcons[g.topic])}${topics[g.topic]}</a>
    <div class="titlebar"><h1>${g.title}</h1>${bookmark(g)}</div>
    ${g.topic === 0 ? '<p class="notice">In an emergency, call local emergency services and follow the dispatcher’s instructions. This is a quick reference for adults.</p>' : ''}
    <ol>${g.steps.map(step => `<li>${step}</li>`).join('')}</ol>
    <p class="source">Further reading online · ${external(url,name)}</p>
    ${name.startsWith('UK') ? '<p class="source">Contains public sector information licensed under the <a href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/">Open Government Licence v3.0</a>.</p>' : ''}
    <p class="source">Independent summary · <a href="#about">Sources and limitations</a></p></article>`
}
function about() {
  return `<article class="reader">${back()}<h1>About Wikistrip</h1>
    <p>A pocket library of ${count(guides.length)} for everyday problems, outdoor trips and emergencies. Search and bookmarks work on your device. No account or tracking.</p>
    <h2>Install on your phone</h2>
    <p><b>iPhone</b> · In Safari, open Share and choose Add to Home Screen. Turn on Open as Web App if shown, then tap Add.</p>
    <p><b>Android</b> · In Chrome, open the ⋮ menu, choose Add to Home screen and select Install.</p>
    <button class="primary" id="install" ${installPrompt?'':'hidden'}>${icon('smartphone')}Install Wikistrip</button>
    <h2>Take everything offline</h2>
    <p>Open Wikistrip from your home screen while connected. On the <a href="#library">Library</a> tab tap <b>Download library</b>. Wait for <b>Ready offline</b>, then try opening it in airplane mode.</p>
    <p>All guides, search, fonts and artwork are included. External links need internet. Clearing site data or running low on storage can remove downloads. Check before you travel.</p>
    <h2>Sources and limitations</h2>
    <p class="notice">Wikistrip is a general reference. It has no live warnings or maps. The guides have not had independent clinical review. Seek professional help in an emergency and follow local instructions.</p>
    <p>Each guide links to further reading. Sources include the US National Park Service, National Weather Service, US Geological Survey, CDC, UK public sector guidance and MedlinePlus. The summaries are written independently.</p>
    <p>Links and references do not imply endorsement by any agency, including CDC, ATSDR, HHS or the US Government. Original CDC guidance is available free from ${external('https://www.cdc.gov/','CDC')}.</p>
    <p>Contains public sector information licensed under the ${external('https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/','Open Government Licence v3.0')}.</p>
    <p>${external('https://github.com/hopferry/wikistrip','Source code and credits')}</p></article>`
}
addEventListener('beforeinstallprompt', event => {
  event.preventDefault()
  installPrompt = event
  if ($('#install')) $('#install').hidden = false
})
addEventListener('click', async event => {
  if (!event.target.closest('#install') || !installPrompt) return
  await installPrompt.prompt()
  installPrompt = null
  if ($('#install')) $('#install').hidden = true
})

function render() {
  const [page,id] = location.hash.slice(1).split('/')
  const g = guides.find(g => g.id === id)
  route = ['all','saved','about'].includes(page) || (page === 'topic' && topics[+id]) || (page === 'guide' && g) ? page : 'library'
  current = +id
  const title = {saved:'Saved guides',all:'All guides',topic:topics[current],library:'Your offline library',about:'About',guide:g?.title}[route]
  document.title = title + ' · Wikistrip'
  document.querySelectorAll('nav a').forEach(a => {
    if (a.hash === '#' + (['about','saved'].includes(route) ? route : 'library')) a.setAttribute('aria-current','page')
    else a.removeAttribute('aria-current')
  })
  $('.hero').hidden = route !== 'library'
  $('.search').hidden = ['guide','about'].includes(route)
  query.value = history.state?.search || ''
  intro.innerHTML = ''
  if (route === 'guide') content.innerHTML = reader(g)
  else if (route === 'about') content.innerHTML = about()
  else {
    if (route !== 'library') intro.innerHTML = back() + `<h1>${title}</h1>`
    list()
  }
  window.scrollTo(0,history.state?.scroll || 0)
}
history.scrollRestoration = 'manual'
document.addEventListener('click', event => {
  const a = event.target.closest('a[href^="#"]')
  if (!a || event.metaKey || event.ctrlKey || !guides) return
  event.preventDefault()
  if (a.classList.contains('back') && history.state?.origin) return history.back()
  const state = {}
  if (a.hash.startsWith('#guide/')) {
    history.replaceState({search:query.value,scroll:scrollY},'')
    state.origin = location.hash.slice(1) || 'library'
    state.label = query.value ? 'Search results' : $('#intro h1')?.textContent || 'Library'
  }
  history.pushState(state,'',a.hash)
  render()
})
addEventListener('popstate', () => guides && render())
query.oninput = list
$('#clear').onclick = () => { query.value=''; list(); query.focus() }
document.addEventListener('keydown', e => {
  if ($('.search').hidden) return
  if (e.key === '/' && document.activeElement !== query) { e.preventDefault(); query.focus() }
  if (e.key === 'Escape' && document.activeElement === query) $('#clear').click()
})
async function load() {
  try {
    const response = await fetch('./library.json')
    const data = await response.json()
    topics = data.topics
    sources = data.sources
    guides = data.guides.map(([id,topic,title,source,tags,...steps]) => ({
      id,topic,title,source,tags,steps,text:[title,topics[topic],tags,...steps].join(' ').toLowerCase()
    }))
    render()
  } catch (error) {
    console.error(error)
    content.innerHTML = '<p>Library unavailable. Reconnect and <button class="textlink" id="retry">try again</button></p>'
    $('#retry').onclick = load
  }
}
load()

const download = $('#download'), statusText = $('#message'), progress = $('progress')
let busy = false
function offlineStatus({ready,bytes,update}) {
  if (busy) return
  download.innerHTML = ready && !update ? icon('circle-check')+'Ready offline' :
    icon('download')+(update ? 'Update library':'Download library')+`<small>${Math.ceil(bytes/1000)} KB</small>`
  download.onclick = ready && !update ? () => { location.hash='about' } : saveLibrary
}
function askWorker(type) {
  return new Promise((resolve,reject) => {
    const channel = new MessageChannel()
    const timer = setTimeout(() => reject(new Error('Timed out')), 120000)
    channel.port1.onmessage = ({data}) => {
      if (data.progress != null) {
        progress.value = data.progress
        download.textContent = 'Downloading… ' + data.progress + '%'
      } else {
        clearTimeout(timer)
        channel.port1.close()
        data.failed ? reject(new Error('Download failed')) : resolve(data)
      }
    }
    navigator.serviceWorker.controller.postMessage(type,[channel.port2])
  })
}
async function saveLibrary() {
  download.disabled = busy = true
  statusText.textContent = ''
  $('#meter').hidden = false
  progress.value = 0
  download.textContent = 'Downloading… 0%'
  navigator.storage?.persist?.().catch(()=>{})
  try {
    const result = await askWorker('download')
    await new Promise(resolve => setTimeout(resolve,450))
    busy = false
    offlineStatus(result)
    if (result.updated) location.reload()
  } catch {
    statusText.textContent = 'Download incomplete. Check your connection and free space, then try again.'
    download.innerHTML = icon('refresh-cw')+'Retry download'
  } finally {
    $('#meter').hidden = true
    download.disabled = busy = false
  }
}
async function setup() {
  const refresh = async () => {
    try { offlineStatus(await askWorker('status')) }
    catch { statusText.textContent = 'Cannot check storage. Reload to retry.' }
  }
  try {
    navigator.serviceWorker.addEventListener('controllerchange',refresh)
    await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'})
    if (navigator.serviceWorker.controller) await refresh()
  } catch {
    if (navigator.serviceWorker?.controller) return refresh()
    download.onclick = () => location.reload()
    download.textContent = 'Reload to retry'
    statusText.textContent = 'Offline storage unavailable. Use HTTPS in Safari or Chrome with site storage enabled.'
  }
}
download.onclick = () => { statusText.textContent = 'Preparing offline storage…'; navigator.serviceWorker?.ready.then(() => {
  statusText.textContent = ''
  if (navigator.serviceWorker.controller) saveLibrary()
  else navigator.serviceWorker.addEventListener('controllerchange',saveLibrary,{once:true})
}) }
setup()
