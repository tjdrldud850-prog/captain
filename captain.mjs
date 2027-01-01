// 캡틴 첫 시험판 — 사이트 앞에 서서, 나가는 정보의 주인과 로그인한 사람을 맞춰 본다.
// 배운 규칙에는 손님 정보가 남지 않는다(어느 칸을 보라는 것만). 기록에도 값은 안 적는다.
import http from 'node:http'
import zlib from 'node:zlib'
import { createHash } from 'node:crypto'
import { promisify } from 'node:util'
const gzip = promisify(zlib.gzip)
// 이메일 · 휴대전화(+82 포함) · 주민번호. 길이를 묶어 둔 것은 긴 글로 느리게 만드는 공격 때문이다
const PII = /(?<![\w.+-])[\w.+-]{1,64}@[\w-]{1,63}(?:\.[\w-]{1,63}){0,3}\.[a-zA-Z]{2,24}(?![\w-])|(?<!\d)(?:\+?82[-. ]?\(?0?\)?|0)1[016789][-. ]?\d{3,4}[-. ]?\d{4}(?!\d)|(?<!\d)\d{6}-[1-4]\d{6}(?!\d)/g
const VAR = s => /\d/.test(s) && !/^v\d+$/.test(s)
const SKIP = /log-?out|sign-?out|delete|remove|cancel|탈퇴|삭제/i
const SAFE = /^(page|p|size|per_?page|limit|offset|cursor|sort|order_?by|dir|lang|locale|_|t|v|utm_\w+|fbclid|gclid)$/i
const SEARCH = /^(s|q|query|search|keyword|kw|word|검색어?)$/i
const OWNER = /(^|[._\]])(user|owner|member|customer|account|buyer)(_?id|_?no|_?uuid)?$/i
const Z = { maxOutputLength: 20e6 }, MANY = 50000, MAX = 20e6, LOCK_AT = 5, LOCK_MS = 10 * 60e3
const MAIL = /^[\w.+-]{1,64}@[\w-]+(\.[\w-]+)*\.[a-z]{2,24}$/i
const norm = s => String(s).replace(/\s+/g, ' ').trim()
const hash = s => createHash('sha256').update(String(s)).digest('hex').slice(0, 16)
// 같은 번호를 다르게 적은 것을 하나로
const same = m => m.includes('@') ? m.toLowerCase() : m.replace(/[^\d]/g, '').replace(/^820?/, '0')
const pii = v => [...new Set((String(v).match(PII) || []).map(same))]

export function routeOf(url) {
  url = url.replace(/^[a-z]+:\/\/[^/?#]*/i, ''); const cut = url.indexOf('?'); let p = cut < 0 ? url : url.slice(0, cut), odd = false
  for (let i = 0; i < 3 && /%/.test(p); i++) { try { const d = decodeURIComponent(p); if (i && d !== p) odd = true; p = d } catch { odd = true; break } }
  if (/[\\;\x00-\x1f]|%|\/\.{1,2}(\/|$)/.test(p)) odd = true              // 평범한 손님은 이런 주소를 안 쓴다
  const raw = p.replace(/\/+/g, '/').replace(/(.)\/$/, '$1').split('/'), ids = []
  const seg = raw.map(s => VAR(s) ? (ids.push(s.toLowerCase()), '{}') : s.toLowerCase())
  const q = [...new URLSearchParams(cut < 0 ? '' : url.slice(cut + 1))].filter(([, v]) => v !== '').map(([k, v]) => [k.toLowerCase(), v.toLowerCase()])
  const names = [...new Set(q.map(([k]) => k))].sort()
  return { path: seg.join('/'), sig: seg.join('/') + (names.length ? '?' + names.join('&') : ''), ids: [...ids, ...q.map(([, v]) => v)], names, raw, odd, q }
}
const entity = s => s.replace(/&#x([0-9a-f]{1,6});?/gi, (_, h) => cp(parseInt(h, 16))).replace(/&#(\d{1,7});?/g, (_, d) => cp(+d)).replace(/&(amp|commat|period|hyphen|nbsp|lt|gt|quot);/g, (_, n) => ({ amp: '&', commat: '@', period: '.', hyphen: '-', nbsp: ' ', lt: '<', gt: '>', quot: '"' })[n])
const cp = n => n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ''
// 글로 읽을 수 있으면 글로. 이름표(content-type)는 믿지 않는다
export function readText(buf, type = '') {
  const cs = /charset=["']?([\w-]+)/i.exec(type)?.[1]
  if (cs && !/utf-?8/i.test(cs)) try { return new TextDecoder(cs).decode(buf) } catch { return null }
  try { const t = new TextDecoder('utf-8', { fatal: true }).decode(buf); if (!/\0/.test(t.slice(0, 4000))) return t; return null } catch {}
  if (/text|html|json|xml|csv/.test(type)) { const m = /charset=["']?([\w-]+)/i.exec(buf.subarray(0, 2000).toString('latin1'))?.[1]; try { return new TextDecoder(m || 'euc-kr').decode(buf) } catch {} }
  return null
}
// 답을 「칸 이름 + 값」으로 편다. group = 목록의 몇 번째 것인가
export function leaves(text, type) {
  const out = [], add = (path, val, group, arr) => { val = norm(val); if (val) out.push({ path, val, group, arr }) }
  const parts = (path, v, g, a) => { add(path, v, g, a); const s = norm(v).replace(/^[^:：]{1,15}[:：]\s*/, ''); if (s !== norm(v)) add(path + '~', s, g, a); for (const m of norm(v).match(PII) || []) if (m !== norm(v)) add(path + '~' + (m.includes('@') ? 'mail' : 'num'), m, g, a) }
  const walk = (o, path, g, a) => {
    if (Array.isArray(o) && !o.length) out.push({ path: path + '[]', val: '', group: g, arr: a, empty: true })
    else if (Array.isArray(o)) o.forEach((x, i) => x && typeof x === 'object' ? walk(x, path + '[]', g + '/' + i, path + '[]') : walk(x, path + '[]', g, a))
    else if (o && typeof o === 'object') for (const k in o) walk(o[k], path + '.' + k, g, a)
    else if (o !== null && typeof o !== 'boolean') parts(path, o, g, a)
  }
  if (/json/.test(type) || /^\s*[\[{]/.test(text)) {
    try {
      walk(JSON.parse(text), '$', '', ''); return out
    } catch {}
  }
  if (/html/.test(type)) {
    const st = []
    const script = code => {
      const a = code.search(/[{[]/), b = Math.max(code.lastIndexOf('}'), code.lastIndexOf(']'))
      if (a >= 0 && b > a) try { return walk(JSON.parse(code.slice(a, b + 1)), 'script$', '', '') } catch {}
      for (const m of pii(code.replace(/\\u([0-9a-f]{4})/gi, (_, h) => cp(parseInt(h, 16))))) add('script~', m, '', '')
    }
    for (const m of text.replace(/<script([^>]*)>([\s\S]*?)<\/script>/gi, (_, h, code) => { script(code); return '' }).replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<!--([\s\S]*?)-->/g, (_, c) => { parts('메모', entity(c), '', ''); return '' }).matchAll(/<\/?([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>|([^<]+)/g)) {
      if (m[3]) parts(st.join('>'), entity(m[3]), '', '')
      else if (m[0][1] === '/') { const i = st.map(s => s.split('.')[0]).lastIndexOf(m[1].toLowerCase()); if (i >= 0) st.length = i }
      else {
        const t = m[1].toLowerCase(), c = /class="([^"]*)"/.exec(m[2])?.[1]; const k = (c || '').split(/\s+/).filter(x => x && !/\d/.test(x)).slice(0, 2).join(' '), me = t + (k ? '.' + k : '')
        const h = /href="([^"]*)"/.exec(m[2])?.[1]; if (h) for (const id of routeOf(h).ids) add([...st, me].join('>') + '@href', id, '', '')
        for (const v of m[2].matchAll(/([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) { const val = entity(v[2] ?? v[3]); if (v[1] === 'value') parts([...st, me].join('>') + '@value' + (/name=["']?([\w-]+)/.exec(m[2])?.[1] || ''), val, '', ''); else if (!/^(class|href|src|style|id)$/.test(v[1]) || /@|%40|tel:/.test(val)) for (const x of (val.replace('%40', '@').match(PII) || [])) add([...st, me].join('>') + '@' + v[1], x, '', '') }
        if (!/^(br|img|input|meta|link|hr)$/.test(t) && !/\/$/.test(m[2])) st.push(me)
      }
    }
    return out
  }
  for (const line of text.split('\n')) for (const [i, c] of line.split(/[,\t]/).entries()) parts('text#' + i, c, '', '')
  return out
}

export class Captain {
  constructor({ target, port, listen = '127.0.0.1', behindProxy = false }) { this.listen = listen; this.behindProxy = behindProxy; this.t = new URL(target); this.port = port; this.mode = 'off'; this.rules = null; this.seen = []; this.log = []; this.who = null; this.cache = new Map(); this.bad = new Map(); this.onEvent = null; this.strict = true }
  reset() { this.cache.clear(); this.bad.clear() }
  ask(path, headers, method = 'GET', body) {
    const timeout = this.busy ? 60000 : 15000
    const h = { ...headers, host: headers.host || this.t.host, 'accept-encoding': 'identity' }   // 가게 이름(host)은 손님이 친 그대로
    for (const k of ['if-none-match', 'if-modified-since', 'range', 'connection', 'transfer-encoding', 'content-length', 'expect', 'upgrade', 'x-original-url', 'x-rewrite-url', 'x-http-method-override', 'x-http-method', 'x-method-override']) delete h[k]
    if (body?.length) h['content-length'] = body.length
    return new Promise((ok, no) => {
      const q = http.request({ host: this.t.hostname, port: this.t.port, path, method, headers: h, timeout }, r => { const b = []; let size = 0; r.on('data', d => { if ((size += d.length) > MAX) { q.destroy(new Error('너무 큼')); return } b.push(d) }); r.on('end', () => {
        let buf = Buffer.concat(b); const e = r.headers['content-encoding']
        try { if (e === 'gzip') buf = zlib.gunzipSync(buf, Z); else if (e === 'br') buf = zlib.brotliDecompressSync(buf, Z); else if (e === 'deflate') buf = zlib.inflateSync(buf, Z); else if (e && e !== 'identity') return no(new Error('모르는 포장')); if (e) delete r.headers['content-encoding'] } catch (x) { return no(x) }
        ok({ status: r.statusCode, headers: r.headers, buf, type: r.headers['content-type'] || '' }) }); r.on('error', no) })
      q.on('timeout', () => q.destroy(new Error('느림'))); q.on('error', no); if (body?.length) q.write(body); q.end()
    })
  }
  static bare(h) { const o = {}; for (const k in h) if (/^(host|accept|accept-language|user-agent)$/.test(k)) o[k] = h[k]; return o }
  static clean(h) { const o = { ...h }; for (const k of ['content-type', 'content-length', 'referer', 'origin']) delete o[k]; return o }
  start() { return new Promise((k, no) => { this.s = http.createServer((r, w) => this.handle(r, w)).listen(this.port, this.listen, k).on('error', no) }) }
  async handle(r, w) {
    try {
      const b = []; let size = 0; for await (const d of r) { if ((size += d.length) > 50e6) throw new Error('너무 큼'); b.push(d) }
      const body = Buffer.concat(b), live = this.mode === 'watch' || this.mode === 'guard', guard = this.mode === 'guard', rt = routeOf(r.url)
      const stop = (why, html, soft) => {
        this.note(r, rt, why, guard, soft); if (!guard) return false
        w.writeHead(403, { 'content-type': (html ? 'text/html' : 'application/json') + '; charset=utf-8', 'cache-control': 'no-store', 'x-captain': 'blocked' })
        w.end(html ? '<!doctype html><meta charset="utf-8"><title>내보내지 않았습니다</title><p>본인 정보가 아니라서 내보내지 않았습니다.<br>Not released: this does not belong to you.</p>' : JSON.stringify({ error: 'not_yours', message: '본인 정보가 아니라서 내보내지 않았습니다. / Not released: this does not belong to you.' })); return true
      }
      const wantsHtml = /html/.test(r.headers.accept || '')
      if (live && (rt.odd || !/^(GET|HEAD|OPTIONS)$/.test(r.method))) r.cap = this.tag(r, await this.identity(r.headers))
      if (live && rt.odd && stop('수상한 주소 꼴', wantsHtml)) return
      // 남의 것을 고치거나 지우려는 요청은 가게에 넘기기 전에 본다
      if (live && !/^(GET|HEAD|OPTIONS)$/.test(r.method)) { const v = await this.before(r, rt, body.toString()); if (!v.ok && stop(v.why, wantsHtml, v.soft)) return }
      const a = await this.ask(r.url, r.headers, r.method, body), h = { ...a.headers }; delete h['transfer-encoding']; delete h['content-length']; delete h.connection
      if (a.headers['set-cookie'] || !/^(GET|HEAD|OPTIONS)$/.test(r.method)) this.cache.clear()
      const text = readText(a.buf, a.type)
      if (this.mode === 'learn' && this.who && a.status < 300 && text !== null) this.seen.push({ who: this.who, method: r.method, url: r.url, headers: Captain.clean(r.headers), ls: leaves(text, a.type).slice(0, MANY) })
      if (live) { const v = await this.judge(r, rt, a, text, body.toString()); if (!v.ok && stop(v.why, /html/.test(a.type), v.soft)) return }
      let out = a.buf; const ae = r.headers['accept-encoding'] || ''
      if (live && text !== null && out.length > 1400 && r.method !== 'HEAD' && a.status === 200 && /\bgzip\b/.test(ae)) { out = await gzip(out, { level: 5 }); h['content-encoding'] = 'gzip'; h.vary = h.vary ? h.vary + ', Accept-Encoding' : 'Accept-Encoding'; if (h.etag && !/^W\//.test(h.etag)) h.etag = 'W/' + h.etag }
      w.writeHead(a.status, h); w.end(r.method === 'HEAD' ? undefined : out)
    } catch (e) { this.err = e; try { if (!w.headersSent) w.writeHead(503, { 'x-captain': 'error' }); w.end() } catch {} }
  }
  // 누구인지 모르면 접속한 곳으로 센다
  tag(r, who) { const k = this.rules?.me.keys[0]?.path; return who?.[k] ? 'u' + hash(who[k]) : 'i' + hash(this.from(r)) }
  // 앞에 다른 서버가 서 있으면(--behind-proxy) 그 서버가 적어 준 손님 주소를 쓴다
  from(r) { return (this.behindProxy && String(r.headers['x-forwarded-for'] || '').split(',').pop().trim()) || r.socket.remoteAddress }
  note(r, rt, why, blocked, soft) {
    const e = { at: Date.now(), route: rt.sig.slice(0, 200), why, blocked, who: r.cap || 'i' + hash(this.from(r)) }
    this.log.push(e); if (this.log.length > 1000) this.log.shift(); this.onEvent?.(e, this.from(r))
    if (!soft && !/잠긴 손님|아직 안 배운|못 보던 조건/.test(why)) this.mark(e.who, rt.ids.join() + rt.path)
  }
  mark(tag, what) { const now = Date.now(); if (this.bad.size > 5000) this.bad.clear(); const m = this.bad.get(tag) || new Map(); for (const [k, t] of m) if (now - t > LOCK_MS) m.delete(k); if (m.size < 100) m.set(hash(what), now); this.bad.set(tag, m); return m.size }
  locked(tag) { const m = this.bad.get(tag), now = Date.now(); return !!m && [...m.values()].filter(t => now - t < LOCK_MS).length >= LOCK_AT }

  // ── 배우기: 시험 손님 A · B(있으면 직원 S)가 둘러본 것만 보고 규칙을 만든다
  async learn() { if (this.busy) return { ok: false, why: 'busy' }; this.busy = true; try { return await this.study() } finally { this.busy = false } }
  async study() {
    const G = this.seen.filter(x => x.method === 'GET').map(x => ({ ...x, r: routeOf(x.url) })), by = {}
    for (const x of G) (by[x.r.sig] ||= []).push(x)
    const of = (l, w) => l.filter(x => x.who === w), R = {}, ask = []
    const open = new Set(), va = new Set(G.filter(x => x.who === 'A').flatMap(x => x.ls.flatMap(z => pii(z.val)))), vb = new Set(G.filter(x => x.who === 'B').flatMap(x => x.ls.flatMap(z => pii(z.val)))); for (const m of va) if (vb.has(m)) open.add(hash(m))   // 둘 다에게 보인 연락처 = 가게 연락처
    // 1) 「나는 누구」를 알려 주는 화면 찾기
    const found = []
    for (const [sig, l] of Object.entries(by)) {
      const a = of(l, 'A')[0], b = of(l, 'B')[0]; if (!a || !b || a.r.ids.length || a.url !== b.url) continue
      const keys = []
      const once = (l, p) => l.filter(z => z.path === p).length === 1                 // 여러 번 나오는 칸(링크 목록 따위)은 사람을 가리키지 않는다
      for (const x of a.ls) { if (x.group || x.path.includes('[]') || x.path.includes('@href') || !once(a.ls, x.path) || !once(b.ls, x.path)) continue; const y = b.ls.find(y => y.path === x.path); if (y.val === x.val) continue
        const rank = MAIL.test(x.val) && MAIL.test(y.val) ? 3 : /(^|[._])(id|uuid|uid|no)$|user_?id|member/i.test(x.path) ? 3 : PII.test(x.val) ? 1.5 : /name|nick|이름/i.test(x.path) ? 1 : 0.2; PII.lastIndex = 0
        keys.push({ path: x.path, rank, A: x.val, B: y.val }) }
      const score = keys.reduce((s, k) => s + (k.rank >= 1 ? k.rank : 0), 0)
      if (score) found.push({ sig, url: a.url, keys: keys.filter(k => k.rank >= 1).sort((a, b) => b.rank - a.rank || /id|no$/i.test(b.path) - /id|no$/i.test(a.path)), score, sample: { a, b, s: of(l, 'S')[0] } })
    }
    // 정말 그 사람을 알려 주는지 다시 물어본다: 손님마다 늘 같은 답이고, 로그인을 안 하면 안 나와야 한다
    const peek = async (url, h) => { const c = await this.ask(url, h).catch(() => null); return c && c.status < 300 ? leaves(readText(c.buf, c.type) || '', c.type) : [] }
    let best = null
    for (const f of found.sort((a, b) => b.score - a.score)) {
      const [la, lb, ln] = [await peek(f.url, f.sample.a.headers), await peek(f.url, f.sample.b.headers), await peek(f.url, Captain.bare(f.sample.a.headers))], v = (l, k) => l.find(z => z.path === k.path)?.val
      f.keys = f.keys.filter(k => v(la, k) === k.A && v(lb, k) === k.B && v(ln, k) !== k.A && v(ln, k) !== k.B)
      if (f.keys.some(k => k.rank >= 1.5)) { best = f; break }
    }
    if (!best) return { ok: false, why: '「내 정보」 화면을 못 찾았어요' }
    let role = null; const { a: sa, b: sb, s: ss } = best.sample
    if (ss) for (const x of ss.ls) { const a = sa.ls.find(y => y.path === x.path), b = sb.ls.find(y => y.path === x.path); if (a && b && a.val === b.val && a.val !== x.val) { role = { path: x.path, val: x.val }; break } }
    // 2) 문마다 성격 정하기
    for (const [sig, l] of Object.entries(by)) {
      const A = of(l, 'A'), B = of(l, 'B'), S = of(l, 'S')
      if (!A.length && !B.length) { R[sig] = { kind: role ? 'staff' : 'unknown' }; continue }
      const sameView = (x, y) => JSON.stringify(x.ls.filter(z => !isLayout(z)).map(z => [z.path, z.val])) === JSON.stringify(y.ls.filter(z => !isLayout(z)).map(z => [z.path, z.val]))
      const isLayout = z => /header|nav/.test(z.path)
      const shared = A.filter(x => B.some(y => y.url === x.url)), pairSame = shared.length && shared.every(x => sameView(x, B.find(y => y.url === x.url)))
      // 번호 붙은 문을 둘이 똑같이 열었을 때: 그렇다고 누구나 봐도 되는 것은 아니다
      const both = [...A, ...B].filter(x => x.r.ids.length && shared.some(y => y.url === x.url))
      if (both.length && shared.length === A.length || both.length && B.every(y => A.some(x => x.url === y.url))) {
        let own = null
        for (const k of best.keys.filter(k => k.rank === 3)) for (const path of new Set(both.flatMap(x => x.ls.map(z => z.path)))) {
          if (own || path.includes('[]') || !(OWNER.test(path) || MAIL.test(k.A))) continue
          const vals = x => x.ls.filter(z => z.path === path).map(z => z.val), all = [...A, ...B]
          if (all.every(x => vals(x).length && vals(x).every(v => v === k.A || v === k.B)) && shared.every(x => String(vals(x)) === String(vals(B.find(y => y.url === x.url))))) own = { path, key: k.path, score: 3, weak: false }
        }
        if (own) { R[sig] = { kind: 'owned', owner: own, ticket: null, staff: !!S.length && !!role, hole: true, paths: [...new Set([...A, ...B].flatMap(x => x.ls.filter(z => pii(z.val).length).map(z => z.path)))] }; R[sig].pending = true; ask.push({ sig, url: both[0].url }); continue }
        // 주인 칸이 없는데 로그인해야만 열리면, 대답을 듣기 전까지 잡아 둔다
        const closed = await this.ask(both[0].url, Captain.bare(both[0].headers)).then(x => x.status >= 300, () => true)
        if (closed && !both[0].ls.some(z => z.empty)) { R[sig] = { kind: 'unknown', hole: true }; R[sig].pending = true; ask.push({ sig, url: both[0].url }); continue }
      }
      const hollow = A.some(x => x.ls.some(z => z.empty)) && A[0]?.r.ids.length > 0
      if (pairSame && shared.length === A.length && !hollow) { R[sig] = { kind: A.some(x => x.ls.some(z => !z.empty)) && !A.some(x => x.ls.some(z => z.empty && /^\$(\.(data|items|list|results?|rows|records|content))?\[\]$/.test(z.path))) ? 'public' : 'unknown', paths: [...new Set(A.flatMap(x => x.ls.filter(z => pii(z.val).length).map(z => z.path)))] }; continue }   // 둘 다 빈 목록이면 아직 모른다
      if (A.length && B.length && A[0].r.ids.length && shared.length === A.length && B.every(y => A.some(x => x.url === y.url))) {
        const bare = [...A, ...B].some(x => x.ls.some(z => z.empty)) ? [...new Set(A.map(x => hash(x.r.ids.join())))] : null      // 빈 목록이었으면 그 조건 그대로일 때만
        R[sig] = { kind: 'common', only: bare }; continue
      }
      const self = !A[0]?.r.ids.length && !B[0]?.r.ids.length
      // 서로 바꿔 열어 보기(내 시험 계정 둘끼리, 보기만): 안 바뀌는 칸이 그 물건의 주인 칸
      const cross = []
      if (!self) for (const [x, o] of [...A.map(x => [x, B[0] || G.find(g => g.who === 'B')]), ...B.map(x => [x, A[0] || G.find(g => g.who === 'A')])]) {
        if (SKIP.test(x.url) || shared.some(s => s.url === x.url) || !o) continue
        const c = await this.ask(x.url, o.headers).catch(() => null); cross.push({ x, open: !!c && c.status < 300, ls: c && c.status < 300 ? leaves(readText(c.buf, c.type) || '', c.type).slice(0, MANY) : null })
      }
      const cand = []
      const own = [...A, ...B].filter(x => !shared.some(s => s.url === x.url) || self)
      for (const path of new Set(own.flatMap(x => x.ls.map(z => z.path)))) for (const k of best.keys) {
        const ok = own.length && own.every(x => hit(x.ls, path, k[x.who])) && cross.every(c => !c.ls || hit(c.ls, path, k[c.x.who]))
        const some = own.some(x => x.ls.some(z => z.path === path))
        if (!ok || !some) continue
        const hint = /user|owner|member|customer|account|buyer|uuid|author|회원|주문자/i.test(path), tiny = /^\d{1,3}$/.test(k.A)
        cand.push({ path, key: k.path, score: k.rank + (hint ? 1 : 0) - (tiny && !hint ? 2.5 : 0), weak: k.rank < 2 })
      }
      cand.sort((a, b) => b.score - a.score)
      let owner = cand[0]?.score > 0 ? cand[0] : null
      if (self && (sig === best.sig || (owner && !owner.path.includes('[]')))) owner = null
      // 영수증: 이 번호가 본인 목록 어디에 적혀 있었나
      let ticket = null
      if (!self) for (const [s2, l2] of Object.entries(by)) { if (s2 === sig || l2[0].r.ids.length) continue
        for (const path of new Set(l2.flatMap(x => x.ls.map(z => z.path)))) {
          const good = (x) => l2.some(y => y.who === x.who && y.ls.some(z => z.path === path && x.r.ids.includes(z.val.toLowerCase())))
          const leak = (x) => l2.some(y => y.who !== x.who && y.who !== 'S' && y.ls.some(z => z.path === path && x.r.ids.includes(z.val.toLowerCase())))
          if (own.length && own.every(good) && !own.some(leak)) { ticket = { url: l2[0].url, path }; break } }
        if (ticket) break }
      const paths = [...new Set(own.flatMap(x => x.ls.filter(z => pii(z.val).length).map(z => z.path)))]
      R[sig] = { kind: self ? 'self' : 'owned', paths, owner, ticket, staff: !!S.length && !!role, hole: cross.some(c => c.open) }
      if (!self && A.length && [...A, ...B].every(x => /\.(js|mjs|css|png|jpe?g|webp|svg|gif|ico|woff2?)$/.test(x.r.path)) && !owner) { R[sig] = { kind: 'public', paths }; continue }
      if (!self && R[sig].hole) { R[sig].pending = true; ask.push({ sig, url: (A[0] || B[0]).url }) }
      if (!self && !owner && !ticket) R[sig].kind = 'unknown'
    }
    this.rules = { me: { url: best.url, sig: best.sig, keys: best.keys.map(k => ({ path: k.path, rank: k.rank })) }, role, R, open: [...open] }; this.seen = []
    return { ok: true, ask, rules: this.rules }
    function hit(ls, path, val) { const g = groups(ls, path); return g.length > 0 && g.every(v => has(v, path, val)) }
  }
  answer(sig, yes) { if (!yes && this.rules.R[sig]) delete this.rules.R[sig].pending; if (yes) this.rules.R[sig] = { kind: 'public', paths: null } }

  async identity(headers) {
    const h = Captain.clean(headers), key = hash(JSON.stringify(Object.entries(h).filter(([k]) => !/^(user-agent|accept.*|sec-.*|cache-control|pragma|host|dnt|priority)$/.test(k)).sort())), c = this.cache.get(key); if (c && Date.now() - c.at < 5000) return c.v
    const a = await this.ask(this.rules.me.url, { ...h, accept: this.rules.me.accept || h.accept || '*/*' }), v = {}; let r = null
    if (a.status < 300) { const ls = leaves(readText(a.buf, a.type) || '', a.type); for (const k of this.rules.me.keys) { const x = ls.find(z => z.path === k.path); if (x) { v[k.path] = x.val; r = v } } if (this.rules.role) v.__role = ls.find(z => z.path === this.rules.role.path)?.val; v.__all = new Set(ls.flatMap(z => pii(z.val))) }
    if (this.cache.size > 2000) this.cache.clear(); this.cache.set(key, { at: Date.now(), v: r }); return r
  }
  find(rt, html) {
    const { R } = this.rules; if (R[rt.sig]) return { rule: R[rt.sig], extra: [] }
    const params = k => (k.split('?')[1] || '').split('&').filter(Boolean), extra = k => rt.names.filter(n => !params(k).includes(n) && !SAFE.test(n) && !(html && SEARCH.test(n)))
    const at = p => Object.keys(R).filter(k => k.split('?')[0] === p && (R[k].kind === 'staff' || params(k).every(n => rt.names.includes(n)))).sort((a, b) => /owned|staff/.test(R[b].kind) - /owned|staff/.test(R[a].kind) || params(b).length - params(a).length)[0]
    let k = at(rt.path); if (k) return { rule: R[k], extra: extra(k) }
    for (let n = 1; n < rt.raw.length - 1; n++) { k = at('/' + rt.path.split('/').slice(n + 1).join('/')); if (k && /owned|staff/.test(R[k].kind)) return { rule: R[k], extra: extra(k) } }   // 앞에 뭘 붙인 뒷길
    return { extra: [] }
  }
  // 고치기 · 지우기: 가게에 넘기기 전에, 그 물건을 이 손님 눈으로 한 번 열어 본다
  async before(r, rt, body) {
    const look = async url => { const a = await this.ask(url, { ...Captain.clean(r.headers), accept: '*/*' }); return a.status < 300 ? { a, text: readText(a.buf, a.type) } : null }
    for (let n = rt.raw.length; n > 1; n--) {                                  // /orders/108/cancel → /orders/108 이 내 것인가
      const path = rt.raw.slice(0, n).join('/'), g = routeOf(path), { rule } = this.find(g)
      if (rule?.kind === 'owned') { const x = await look(encodeURI(path)); return x ? this.judge(r, g, x.a, x.text, '', true) : { ok: true } }
      if (rule || n < 3 || rt.raw.length - n > 2 || SKIP.test(path)) continue
      const x = await look(encodeURI(path)); if (!x || x.text === null || /html/.test(x.a.type)) continue
      const ls = leaves(x.text, x.a.type), f = [...new Set(ls.flatMap(z => pii(z.val)))]; if (!f.length || ls.some(z => z.arr)) continue
      const mine = (await this.identity(r.headers))?.__all || new Set(); if (f.every(m => !mine.has(m) && !this.rules.open.includes(hash(m)))) return { ok: false, why: '남의 것을 고치려 함' }
    }
    // 본문에 적힌 번호: BasketId: 9 → /rest/basket/9 이 내 것인가
    const pairs = []; try { const o = JSON.parse(body, (k, v) => { if (v !== null && typeof v !== 'object') pairs.push([k, String(v)]); return v }); void o } catch { for (const p of new URLSearchParams(body)) pairs.push(p) }
    if (/json/.test(r.headers['content-type'] || '')) for (const m of body.matchAll(/"([\w-]{1,40})"\s*:\s*"?([\w-]{1,64})"?/g)) pairs.push([m[1], m[2]])   // 같은 이름을 두 번 적어 속이는 것까지
    const done = new Set()
    for (const [k, v] of pairs) { const w = k.toLowerCase().replace(/[_-]?(id|no|uuid|key)$/, ''); if (w === k.toLowerCase() || w.length < 3 || done.size > 20) continue
      for (const sig of Object.keys(this.rules.R)) { const seg = sig.split('/'); if (this.rules.R[sig].kind !== 'owned' || seg.at(-1) !== '{}' || seg.at(-2).replace(/e?s$/, '') !== w.replace(/e?s$/, '') || done.has(sig + v)) continue
        done.add(sig + v); const url = sig.replace('{}', encodeURIComponent(v)); if (url.includes('{}')) continue; const x = await look(url); if (!x) continue
        const g = await this.judge(r, routeOf(url), x.a, x.text, '', true); if (!g.ok) return { ok: false, why: '남의 것에 끼워 넣으려 함' } } }
    return { ok: true }
  }
  // 로그인하지 않은 사람에게도 똑같이 보이는가
  async asStranger(r, a, text, ls, who) {
    if (!who) return true
    const n = await this.ask(r.url, Captain.bare(r.headers)); if (n.status !== a.status) return false
    if (n.buf.equals(a.buf)) return true
    const t = readText(n.buf, n.type); if (text === null || t === null) return false
    const me = await this.ask(this.rules.me.url, { ...Captain.clean(r.headers), accept: '*/*' }), seen = new Set([...leaves(t, n.type), ...leaves(readText(me.buf, me.type) || '', me.type)].map(z => z.val))
    return ls.every(z => z.empty || z.path.startsWith('머리글') || seen.has(z.val) || (/@value/.test(z.path) && /^[0-9a-f]{8,}$/.test(z.val)))
  }
  async judge(r, rt, a, text, body, pre) {
    const { role, open } = this.rules, ls = text === null ? [] : leaves(text, a.type), ok = { ok: true }; let soft = false; const no = why => ({ ok: false, why, soft })
    const { rule, extra } = this.find(rt, /html/.test(a.type)); soft = !!rule?.pending      // 주인이 아직 대답 안 한 문: 막기는 하되 벌점은 없다
    const get = pre || /^(GET|HEAD)$/.test(r.method), okay = new Set(open)
    // 모두에게 같은 화면은 연락처가 없으면 누구인지 물을 것도 없다
    if (get && !pre && rule?.kind === 'public' && a.status === 200 && !a.headers['set-cookie'] && (!rule.paths || (text !== null && !/\\u00|&#|%40/.test(text) && !pii(text).length && !pii(Object.values(a.headers).join(' ')).length))) return ok
    const who = await this.identity(r.headers), tag = r.cap = this.tag(r, who), mine = who?.__all || new Set(), isStaff = !!role && who?.__role === role.val
    for (const [k, v] of Object.entries(a.headers)) if (k !== 'set-cookie') ls.push({ path: '머리글.' + k, val: String(v).replace(/%40/g, '@'), group: '', arr: '' })
    // 지금 막 로그인했으면 새 열쇠로 누구인지 다시 본다
    if (a.headers['set-cookie'] && !pre) { const jar = new Map([...(r.headers.cookie || '').split(/;\s*/).filter(Boolean), ...[].concat(a.headers['set-cookie']).map(x => x.split(';')[0])].map(x => [x.split('=')[0], x])); for (const m of (await this.identity({ ...r.headers, cookie: [...jar.values()].join('; ') }))?.__all || []) mine.add(m) }
    const foreign = skip => [...new Set(ls.filter(z => !skip?.(z)).flatMap(z => pii(z.val)))].filter(m => !mine.has(m) && !okay.has(hash(m)))
    if (isStaff && (!rule || rule.staff || /staff|unknown/.test(rule.kind))) return ok
    if (a.status >= 300 || a.status < 200) return foreign().length ? no('오류 · 이동 화면에 남의 연락처') : ok
    if (get && rule?.kind === 'public') {
      if (!rule.paths) return ok
      const f = foreign(z => rule.paths.includes(z.path)); if (f.length >= 3) return no('공개 화면에 남의 연락처가 무더기')
      for (const m of f) if (this.mark('p' + tag, m) >= LOCK_AT) return no('공개 화면에서 연락처를 모으고 있음')
      return ok
    }
    let same; const bareSame = async () => same ??= await this.asStranger(r, a, text, ls, who)
    if (who && this.locked(tag) && !/^(text\/(css|javascript)|application\/javascript|image\/|font\/)/.test(a.type) && !(get && !foreign().length && await bareSame())) return no('잠긴 손님')
    if (get && rule?.kind === 'common' && (!rule.only || rule.only.includes(hash(rt.ids.join())))) return foreign().length ? no('못 보던 칸에 남의 연락처') : ok
    if (rule?.kind === 'staff') return no('직원만 보는 곳')
    if (get && (rule?.kind === 'owned' || rule?.kind === 'self')) {
      const odd = extra.length && (!/html/.test(a.type) || rt.q.some(([k, v]) => extra.includes(k) && /\d/.test(v)))
      if (!who) return rule.kind === 'self' && !odd && !foreign().length ? ok : no('로그인한 사람을 모름')
      const self = rule.kind === 'self'; let pass = false
      if (rule.owner && !(rule.owner.weak && rule.ticket)) { const g = groups(ls.filter(z => !z.path.startsWith('머리글')), rule.owner.path, self); pass = (g.length || self) && g.every(v => has(v, rule.owner.path, who[rule.owner.key])) }
      if (!pass && rule.ticket) { const t = await this.ask(rule.ticket.url, { ...Captain.clean(r.headers), accept: '*/*' }); if (t.status < 300) { const have = new Set(leaves(readText(t.buf, t.type) || '', t.type).filter(z => z.path === rule.ticket.path).map(z => z.val.toLowerCase())), need = rt.ids.filter(i => !rt.q.some(([k, v]) => v === i && SAFE.test(k))); pass = need.length > 0 && need.every(i => have.has(i)) } }
      if (self && !rule.owner) { if (odd) return no('본인 목록에 못 보던 조건'); pass = true }
      if (!pass) return no('주인이 아님')
      return foreign(z => rule.paths?.includes(z.path)).length ? no('못 보던 칸에 남의 연락처') : ok      // 내 것 옆에 남의 것을 끼워 파는 경우
    }
    // 처음 보는 문
    const f = foreign(), sent = new Set(get ? [] : pii(body))
    const aimed = rt.ids.filter(i => !rt.q.some(([k, v]) => v === i && SAFE.test(k))).length > 0
    if (f.some(m => !sent.has(m))) {
      // 안내문에 적힌 가게 연락처: 아무도 안 가리키고, 로그인 안 해도 같고, 한두 개뿐이면 봐준다. 모으기 시작하면 막는다
      if (!(get && !aimed && f.length <= 2 && await bareSame())) return no('처음 보는 문에서 남의 연락처')
      for (const m of f) if (this.mark('p' + tag, m) >= LOCK_AT) return no('공개 화면에서 연락처를 모으고 있음')
      return ok
    }
    if (f.length && this.mark('e' + tag, f[0]) >= 3) return no('연락처를 넣어 가며 캐고 있음')
    const key = this.rules.me.keys.find(k => k.rank === 3 && !/@|mail/i.test(k.path)), id = key && who?.[key.path], own = ls.filter(z => OWNER.test(z.path) && /\d/.test(z.val))
    if (id && own.some(z => z.val !== id && !z.path.includes('[]')) && !(get && await bareSame())) return no('처음 보는 문에서 남의 물건')
    if (!get || !who || !this.strict) return ok
    // 로그인 없이도 똑같이 보이면 공개 화면. 로그인해야만 보이는데 배운 적 없으면 본인 것이라는 증거가 있을 때만 내보낸다
    // 아무도 가리키지 않는 문(번호도 조건도 없음)은 노릴 수가 없다. 단, 남의 주인 표시가 섞여 있으면 안 된다
    if (!aimed && text !== null && !(id && own.some(z => z.val !== id))) return ok
    if (text === null && /^(image|audio|video|font)\//.test(a.type) && !rt.ids.length) return ok
    if (id && own.length && !/html/.test(a.type) && own.every(z => z.val === id) && [...new Set(own.map(z => z.path))].every(p => groups(ls.filter(z => !z.path.startsWith('머리글')), p, true).every(v => v.length))) return ok
    if (await bareSame()) return ok
    return no('아직 안 배운 개인 화면')
  }
}
// 목록 칸(members[])은 하나라도, 나머지는 전부 본인이어야 한다
const has = (v, path, val) => val !== undefined && v.length > 0 && (path.endsWith('[]') ? v.includes(val) : v.every(x => x === val))
// 목록이면 물건마다 따로, 하나면 통째로 묶어서 그 칸의 값들을 돌려준다
function groups(ls, path) {
  const arr = ls.find(z => z.path === path)?.arr ?? (path.includes('[].') ? path.slice(0, path.lastIndexOf('[].') + 2) : '')
  const g = new Map(); for (const z of ls) { if ((z.arr || '') !== arr) continue; if (!g.has(z.group)) g.set(z.group, []); if (z.path === path) g.get(z.group).push(z.val) }
  return [...g.values()]
}
