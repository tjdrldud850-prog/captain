#!/usr/bin/env node
// node app.mjs [--gate 8650] [--panel 8640] [--listen 127.0.0.1] [--behind-proxy] [--log block.log]
import http from 'node:http'
import fs from 'node:fs'
import { Captain } from './captain.mjs'
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]?.startsWith('--') || process.argv[i + 1] === undefined ? true : process.argv[i + 1] }
const GATE = +arg('gate', 8650), PANEL = +arg('panel', 8640), LISTEN = arg('listen', '127.0.0.1'), LOG = arg('log'), FILE = arg('config', 'captain.json')
const page = fs.readFileSync(new URL('./panel.html', import.meta.url))
let c = null, demo = null, ask = [], total = 0
const save = () => { if (!demo && c) fs.writeFileSync(FILE, JSON.stringify({ target: c.t.href, mode: c.mode === 'learn' ? 'off' : c.mode, rules: c.rules }, null, 1), { mode: 0o600 }) }
async function open(target) {
  if (c) await new Promise(k => { c.s.close(k); c.s.closeAllConnections?.() })
  const n = new Captain({ target, port: GATE, listen: LISTEN, behindProxy: !!arg('behind-proxy') })
  n.onEvent = (e, ip) => { total++; if (LOG) fs.appendFile(LOG, `${new Date(e.at).toISOString()} ${e.blocked ? 'BLOCK' : 'WATCH'} ${ip} ${e.route}\n`, () => {}) }
  await n.start(); c = n; ask = []; total = 0
}
const pending = () => ask = c?.rules ? Object.keys(c.rules.R).filter(k => c.rules.R[k].pending).map(sig => ask.find(a => a.sig === sig) || { sig, url: null }) : []
async function startDemo() {
  const { shopA } = await import('./shops.mjs'); if (!demo) demo = { s: await shopA(0), H: {} }
  await open('http://127.0.0.1:' + demo.s.address().port); const B = 'http://127.0.0.1:' + GATE
  const go = async (n, p) => (await fetch(B + p, { headers: demo.H[n] })).text()
  for (const n of ['kim', 'lee', 'park', 'staff']) demo.H[n] = { cookie: (await fetch(B + '/login', { method: 'POST', body: JSON.stringify({ email: n + '@example.com' }) })).headers.get('set-cookie') }
  c.mode = 'learn'; for (const [w, n, i] of [['A', 'kim', 1], ['B', 'lee', 2]]) { c.who = w; for (const p of ['/api/me', '/api/products', '/api/reviews', '/api/orders', `/api/orders/${100 + i * 2}`, `/api/orders/${101 + i * 2}`, `/api/profile?user=${i}`]) await go(n, p) }
  c.who = 'S'; for (const p of ['/api/me', '/api/staff/search?q=김']) await go('staff', p)
  c.who = null; await c.learn(); c.mode = 'off'
}
const TRY = { mine: ['park', '/api/orders/106'], item: ['park', '/api/products'], staff: ['staff', '/api/staff/search?q=최'], order: ['park', '/api/orders/108'], prof: ['park', '/api/profile?user=4'], fake: ['park', '/api/staff/search?q='], all: ['park', '/api/export'] }
const state = () => ({ on: !!c, demo: !!demo, target: demo ? null : c?.t.href, gate: GATE, mode: c?.mode || 'off', who: c?.who || null, busy: !!c?.busy, seen: c ? ['A', 'B', 'S'].map(w => new Set(c.seen.filter(x => x.who === w && x.method === 'GET').map(x => x.url)).size) : [0, 0, 0],
  doors: c?.rules ? Object.entries(c.rules.R).map(([sig, r]) => ({ sig, kind: r.kind, hole: !!r.hole })) : null, ask, total, log: c ? c.log.slice(-30).reverse() : [] })
const ACT = {
  setup: async b => { const u = new URL(/^https?:/.test(b.target) ? b.target : 'http://' + b.target); if (u.protocol !== 'http:') throw Error('https'); if (+u.port === GATE || +u.port === PANEL) throw Error('self'); await fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(8000) }); demo?.s.close(); demo = null; await open(u.origin); save() },
  demo: startDemo, leave: async () => { if (c?.busy) throw Error('busy'); demo?.s.close(); demo = null; if (c) { await new Promise(k => { c.s.close(k); c.s.closeAllConnections?.() }); c = null } },
  who: b => { if (c.busy) throw Error('busy'); if (!['A', 'B', 'S'].includes(b.who)) return; if (c.mode !== 'learn') { c.seen = []; c.mode = 'learn' } c.who = b.who },
  learn: async () => { if (c.busy) throw Error('busy'); c.who = null; const r = await c.learn(); if (!r.ok) throw Error('nome'); ask = r.ask; c.mode = 'watch'; c.log = []; save() },
  door: b => { c.answer(String(b.sig), !!b.open); ask = ask.filter(a => a.sig !== b.sig); c.log = c.log.filter(e => e.route !== b.sig || !b.open); save() },
  mode: b => { if (c.rules && ['off', 'watch', 'guard'].includes(b.mode)) { c.mode = b.mode; save() } },
  again: () => { if (c.busy) throw Error('busy'); c.rules = null; c.mode = 'off'; c.seen = []; c.log = []; ask = []; save() },
  try: async b => { const t = demo && TRY[b.k]; if (!t) return; c.reset(); const r = await fetch(`http://127.0.0.1:${GATE}${t[1]}`, { headers: demo.H[t[0]] }), x = r.headers.get('x-captain') === 'blocked'; return { blocked: x, why: x ? c.log.at(-1).why : '', text: JSON.stringify(await r.json(), null, 1) } },
}
http.createServer(async (r, w) => {
  const J = (o, s = 200) => { w.writeHead(s, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); w.end(JSON.stringify(o)) }
  if (!['127.0.0.1:' + PANEL, 'localhost:' + PANEL].includes(r.headers.host)) return J({ error: 'host' }, 403)      // 다른 사이트가 이 화면을 몰래 누르지 못하게
  if (r.url === '/api/state') return J(state())
  const a = /^\/api\/(\w+)$/.exec(r.url)?.[1]
  if (r.method === 'POST' && Object.hasOwn(ACT, a || '')) {
    if (r.headers['x-captain-panel'] !== '1') return J({ error: 'origin' }, 403)
    try { let s = ''; for await (const d of r) { s += d; if (s.length > 1e5) return r.destroy() } if (!c && !['setup', 'demo'].includes(a)) return J({ error: 'start' }, 400); const out = await ACT[a](s ? JSON.parse(s) : {}); return J({ ...state(), out }) } catch (e) { return J({ error: /^(nome|https|self|busy)$/.test(e.message) ? e.message : e.code === 'EADDRINUSE' ? 'port' : 'reach' }, 400) }
  }
  if (r.url !== '/') return J({ error: 'none' }, 404)
  w.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'x-frame-options': 'DENY', 'cache-control': 'no-store' }); w.end(page)
}).listen(PANEL, '127.0.0.1', async () => {
  try { const o = JSON.parse(fs.readFileSync(FILE)); await open(o.target); c.rules = o.rules; c.mode = o.rules ? o.mode : 'off'; pending() } catch {}
  console.log(`Captain panel  http://127.0.0.1:${PANEL}\nCaptain gate   http://${LISTEN}:${GATE}`)
})
