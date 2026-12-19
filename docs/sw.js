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
  const response = await caches.match(pointer,{cacheName:prefix})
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
    let response = await fetch(target,{cache:'force-cache'})
    if (!response.ok || await digest(await response.clone().arrayBuffer()) !== hash) {
      response = await fetch(target,{cache:'reload'})
      if (!response.ok || await digest(await response.clone().arrayBuffer()) !== hash) throw Error(path)
    }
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
