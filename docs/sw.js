// Release 571f9f63b796ccb9
'use strict'
importScripts('./files.js')
const prefix = 'wikistrip:' + self.registration.scope
const edition = prefix + ':' + VERSION
const pointer = new URL('active-library', self.registration.scope).href
const total = FILES.reduce((n,f) => n + f[1], 0)
const url = path => new URL(path, self.registration.scope).href
const digest = async data => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),
  x => x.toString(16).padStart(2,'0')).join('')

self.addEventListener('install', e => e.waitUntil(self.skipWaiting()))
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))

// Only a complete edition is visible to readers, including during an update.
async function active() {
  const store = await caches.open(prefix)
  const response = await store.match(pointer)
  return response && response.json()
}
async function status() {
  const previous = await active()
  let ready = false
  if (previous) {
    const cache = await caches.open(previous.name)
    const keys = new Set((await cache.keys()).map(req => req.url))
    ready = previous.paths.every(path => keys.has(url(path)))
  }
  return {ready,bytes:SIZE,update:!!previous && previous.name !== edition}
}
async function storeEdition(send) {
  const previous = await active()
  const cache = await caches.open(edition)
  let done = 0
  for (const [path,bytes,hash] of FILES) {
    const target = url(path)
    // Reuse the HTTP cache on a first download, but never accept stale bytes.
    let response
    for (const mode of ['force-cache','reload']) {
      const candidate = await fetch(target,{cache:mode})
      if (!candidate.ok) continue
      const reader = candidate.clone().body.getReader()
      const parts = []
      let received = 0
      while (true) {
        const chunk = await reader.read()
        if (chunk.done) break
        parts.push(chunk.value)
        received += chunk.value.length
        if (bytes > 250000) send(Math.min(99,Math.floor((done+Math.min(bytes,received))*100/total)))
      }
      if (received === bytes && await digest(await new Blob(parts).arrayBuffer()) === hash) {
        response = candidate
        break
      }
    }
    if (!response) throw Error(path)
    await cache.put(target,response)
    done += bytes
    send(Math.min(99,Math.floor(done*100/total)))
  }
  const meta = await caches.open(prefix)
  await meta.put(pointer, Response.json({name:edition,paths:FILES.map(f=>f[0])}))
  const result = await status()
  if (!result.ready) throw Error('Storage incomplete')
  send(100)
  if (previous && previous.name !== edition) {
    await caches.delete(previous.name)
    result.updated = true
  }
  return result
}
let saving
const listeners = new Set()
self.addEventListener('message', e => {
  const port = e.ports[0]
  if (!port) return
  e.waitUntil((async () => {
    try {
      if (e.data === 'download') {
        listeners.add(port)
        saving ??= storeEdition(progress => listeners.forEach(p=>p.postMessage({progress})))
          .finally(() => { saving = null })
        port.postMessage(await saving)
      } else port.postMessage(await status())
    } catch (error) {
      console.error(error)
      port.postMessage({failed:true})
    } finally { listeners.delete(port) }
  })())
})
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return
  e.respondWith((async () => {
    try {
      const current = await active()
      if (current) {
        const key = e.request.mode === 'navigate' ? url('index.html') : e.request
        const hit = await caches.match(key,{cacheName:current.name,ignoreSearch:true})
        if (hit) return hit
      }
    } catch (error) { console.warn(error) }
    return fetch(e.request)
  })())
})
