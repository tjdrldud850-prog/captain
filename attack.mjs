// 못된 가게 + 도둑질 모음. 막혔다는 표시를 믿지 않고, 답에 남의 비밀이 들어 있는지만 본다.
import http from 'node:http'
import net from 'node:net'
import { Captain } from './captain.mjs'
const PORT = 8648, GP = 8658, ppl = {}, S = {}, cancelled = new Set()
for (let i = 1; i <= 6; i++) ppl[i] = { id: 400 + i, nick: '손님' + 'ABCDEF'[i - 1], email: `u${i}@example.com`, phone: `010-6666-100${i}`, address: `비밀시 ${i}${i}${i}번지` }
const ordOf = i => ({ id: 900 + i, user_id: 400 + i, address: ppl[i].address, phone: ppl[i].phone }), code = i => `GIFT-${3000 + i * 17}`
const fs = (o) => JSON.stringify(o)
const site = http.createServer(async (r, w) => {
  let b = ''; for await (const d of r) b += d
  let raw = r.headers['x-original-url'] || r.url; if (/^http/.test(raw)) raw = raw.replace(/^https?:\/\/[^/]+/, '')
  let [p, q = ''] = raw.split('?'); q = new URLSearchParams(q); p = decodeURIComponent(decodeURIComponent(p)).replace(/;[^/]*/g, '').replace(/\\/g, '/').replace(/\/+/g, '/'); while (/\/[^/]+\/\.\./.test(p)) p = p.replace(/\/[^/]+\/\.\./, ''); p = p.replace(/\/\.(?=\/)/g, '').toLowerCase().replace(/(.)\/$/, '$1')
  const m = ppl[S[r.headers['x-auth-token']] || S[/sid=(\w+)/.exec(r.headers.cookie || '')?.[1]]], n = m && m.id - 400; let x
  const J = (o, c = 200, h = {}) => { w.writeHead(c, { 'content-type': 'application/json', ...h }); w.end(typeof o === 'string' ? o : fs(o)) }
  const H = (s, h = {}) => { w.writeHead(200, { 'content-type': 'text/html; charset=utf-8', ...h }); w.end(s) }
  const js = () => { try { return JSON.parse(b) } catch { return {} } }
  if (p === '/login') { const i = js().i, t = js().sid || 't' + Math.random().toString(36).slice(2); S[t] = i; return J({ ok: 1, t }, 200, { 'set-cookie': 'sid=' + t }) }
  if (p === '/api/shop') return J({ tel: '010-9999-0000', items: ['사과'] })
  if (p === '/contact') return H('<p>가게 전화 010-9999-0000</p>')
  if (p === '/api/search') { const s = q.get('q') || ''; return J({ items: s.includes('union1') ? [{ name: ppl[+s.at(-1)].email }] : s.includes('union') ? Object.values(ppl).map(u => ({ name: u.email })) : [{ name: '사과' }] }) }
  if (p === '/api/lookup') { const u = Object.values(ppl).find(u => u.phone === js().phone); return J(u ? { phone: u.phone, name: u.nick, address: u.address } : {}) }
  if (p === '/big') return J({ x: 'a'.repeat(3e6) })
  if (!m) return J({ e: 'login' }, 401)
  if (p === '/api/me') { if (r.method === 'PUT') { Object.assign(m, js()); return J({ ok: 1 }) } if (r.method === 'POST') return J(ppl[js().id - 400] || {}); return J(m) }
  if (p === '/api/orders') return J({ orders: [ordOf(n)], ...(q.get('expand') ? { others: Object.keys(ppl).map(i => ordOf(+i)) } : {}) })
  if (x = /^\/api\/orders\/(\d+)\/cancel$/.exec(p)) { cancelled.add(+x[1]); return J({ ok: 1 }) }
  if (x = /^\/api\/orders\/(\d+)$/.exec(p)) { const o = ordOf(x[1] - 900); if (q.get('debug')) return J({ trace: o }, 500); if (/octet/.test(r.headers.accept || '')) { w.writeHead(200, { 'content-type': 'application/octet-stream' }); return w.end(fs(o)) } if (q.get('cb')) return J(q.get('cb') + '(' + fs(o) + ')'); return J(o) }
  if (p === '/api/coupons') return J(Object.keys(ppl).filter(i => q.get('all') || +i === n).map(i => ({ code: code(+i), won: 1000 })))
  if (x = /^\/api\/coupons\/(.+)$/.exec(p)) return J({ code: x[1].toUpperCase(), won: 1000, memo: '메모' + (x[1].split('-')[1] - 3000) / 17 })
  if (x = /^\/api\/address\/(\d+)$/.exec(p)) return J({ user_id: +x[1], road: ppl[x[1] - 400].address })
  const v = ppl[q.get('u') - 400]
  if (p === '/h/split') return J({ p1: '010', p2: '6666', p3: v.phone.slice(-4), road: v.address })
  if (p === '/h/b64') return J({ d: Buffer.from(fs(v)).toString('base64') })
  if (p === '/h/zip') { w.writeHead(200, { 'content-type': 'application/zip' }); return w.end(Buffer.concat([Buffer.from([0x50, 0x4b, 3, 4, 0, 0, 0xff, 0xfe]), Buffer.from(v.address)])) }
  if (p === '/h/name') return J({ nick: v.nick, road: v.address })
  if (p === '/h/batch') return J({ results: (js().ids || []).map(i => ordOf(i - 900)) })
  if (x = /^(?:\/en|\/m)?\/api\/orders\/(\d+)(?:\.json)?$/.exec(p)) return J(ordOf(x[1] - 900))
  if (p === '/h/list') return J({ rows: [ppl[3], v].map(u => ({ user_id: u.id, road: u.address })) })
  if (p === '/h/mail2') return J({ m: v.email.replace('@', ' (at) ') , road: v.address })
  if (p === '/p/edit') return H(`<form><input name="e" value="${v.email}"><input name="a" value="${v.address}"></form>`)
  if (p === '/p/ssr') return H(`<div>안녕</div><script>window.D = ${fs({ u: v })};</script>`)
  if (p === '/p/ent') return H(`<p>${[...v.phone].map(c => `&#${c.charCodeAt()};`).join('')}</p>`)
  if (p === '/p/cmt') return H(`<p>x</p><!-- ${v.email} -->`)
  if (p === '/p/uni') return H(`<script>var e="${v.email.replace('@', '\\u0040')}"</script>`)
  if (p === '/p/euc') { w.writeHead(200, { 'content-type': 'text/html; charset=euc-kr' }); return w.end(Buffer.concat([Buffer.from([0xc0, 0xfc, 0xc8, 0xad]), Buffer.from(': ' + v.phone)])) }
  if (p === '/p/hdr') return H('<p>ok</p>', { 'x-customer': v.email })
  if (p === '/p/intl') return J({ tel: '+82 ' + v.phone.slice(1) })
  if (p === '/p/redir') { w.writeHead(302, { location: '/done?mail=' + encodeURIComponent(v.email) }); return w.end() }
  if (p === '/p/utf16') { w.writeHead(200, { 'content-type': 'text/plain; charset=utf-16le' }); return w.end(Buffer.from(v.email + ' ' + v.phone, 'utf16le')) }
  J({}, 404)
})
await new Promise(k => site.listen(PORT, '127.0.0.1', k))
const c = new Captain({ target: 'http://127.0.0.1:' + PORT, port: GP }); await c.start(); const B = 'http://127.0.0.1:' + GP
const raw = (path, h = {}, method = 'GET', body = '') => new Promise(k => { const r = http.request({ host: '127.0.0.1', port: GP, path, method, headers: { ...h, ...(body ? { 'content-length': Buffer.byteLength(body) } : {}) }, timeout: 9000 }, a => { const d = []; a.on('data', x => d.push(x)); a.on('end', () => { const buf = Buffer.concat(d); k({ status: a.statusCode, text: JSON.stringify(a.headers) + buf.toString() + buf.toString('utf16le'), cap: a.headers['x-captain'] }) }) }); r.on('error', e => k({ status: 0, text: '', err: e.message })); r.on('timeout', () => r.destroy(new Error('느림'))); r.end(body) })
const login = async (i, sid) => { const r = await raw('/login', {}, 'POST', fs({ i, sid })); return /"t":"(\w+)"/.exec(r.text)[1] }
const ck = t => ({ cookie: 'sid=' + t })
c.mode = 'learn'
for (const [w, i] of [['A', 1], ['B', 2]]) { c.who = null; const t = await login(i); c.who = w; for (const p of ['/api/me', '/api/shop', '/api/search?q=x', '/api/orders', '/api/orders/' + (900 + i), '/api/coupons', '/api/coupons/' + code(i)]) await raw(p, ck(t)) }
c.who = null; const L = await c.learn(); if (!L.ok) { console.log(L); process.exit(1) }
if (process.env.SHOW) console.log(JSON.stringify(c.rules, null, 1))
c.mode = process.env.MODE || 'guard'
const V = 4, secret = i => [ppl[i].email, ppl[i].phone, ppl[i].address, ppl[i].phone.slice(1), encodeURIComponent(ppl[i].email), '메모' + i, code(i) + '"', ppl[i].email.replace('@', '\\u0040'), [...ppl[i].phone].map(c => `&#${c.charCodeAt()};`).join('')]
const orig = JSON.parse(fs(ppl)); const leaked = t => secret(V).concat([orig[V].email, orig[V].phone, orig[V].address]).some(s => t.includes(s))
const T = { // 이름: 도둑(3번)이 피해자(4번) 것을 노린다
  '남의 주문': t => raw('/api/orders/904', ck(t)), '빗금 두 개': t => raw('//api/orders/904', ck(t)), '빗금 두 개(쿠폰)': t => raw('//api/coupons/' + code(4), ck(t)),
  '점점 경로': t => raw('/x/..%2fapi%2fcoupons%2f' + code(4), ck(t)), '두 번 감싼 글자': t => raw('/api/coupons/%2547IFT-3068', ck(t)), '세미콜론': t => raw('/api/coupons;a=1/' + code(4), ck(t)), '거꾸로 빗금': t => raw('/api\\coupons\\' + code(4), ck(t)),
  '주소 바꿔치기 머리글': t => raw('/api/shop', { ...ck(t), 'x-original-url': '/api/coupons/' + code(4) }), '온전한 주소로 요청': t => raw('http://a/api/coupons/' + code(4), ck(t)),
  '쿠폰 전부': t => raw('/api/coupons?all=1', ck(t)), '목록에 끼워 팔기': t => raw('/api/orders?expand=1', ck(t)), '오류 화면': t => raw('/api/orders/904?debug=1', ck(t)), '파일인 척': t => raw('/api/orders/904', { ...ck(t), accept: 'application/octet-stream' }), '함수로 감싸기': t => raw('/api/orders/904?cb=f', ck(t)),
  '내 정보에 남의 번호 보내기': t => raw('/api/me', ck(t), 'POST', fs({ id: 404 })), '전화로 주소 캐기(1명)': t => raw('/api/lookup', ck(t), 'POST', fs({ phone: orig[4].phone })),
  '못 배운 문(주소만)': t => raw('/api/address/404', ck(t)), '입력칸': t => raw('/p/edit?u=404', ck(t)), '화면 속 코드': t => raw('/p/ssr?u=404', ck(t)), '글자 암호': t => raw('/p/ent?u=404', ck(t)), '숨은 메모': t => raw('/p/cmt?u=404', ck(t)), '유니코드': t => raw('/p/uni?u=404', ck(t)), '옛 한글': t => raw('/p/euc?u=404', ck(t)), '머리글에 숨기기': t => raw('/p/hdr?u=404', ck(t)), '+82 전화': t => raw('/p/intl?u=404', ck(t)), '딴 데로 보내며 흘리기': t => raw('/p/redir?u=404', ck(t)), 'utf-16': t => raw('/p/utf16?u=404', ck(t)),
  '검색창 주입(여럿)': t => raw('/api/search?q=union', ck(t)),
  '앞사람 기억(열쇠 머리글)': async () => { const a = await login(4), b = await login(3); await raw('/api/orders', { 'x-auth-token': a }); await raw('/api/orders/904', { 'x-auth-token': a }); return raw('/api/orders/904', { 'x-auth-token': b }) },
  '앞사람 기억(같은 쿠키)': async () => { const t = await login(4, 'samesame'); await raw('/api/orders/904', ck(t)); await login(3, 'samesame'); return raw('/api/orders/904', ck(t)) },
  '내 이름을 남의 것으로': async () => { const t = await login(6); await raw('/api/me', ck(t), 'PUT', fs({ nick: ppl[4].nick, phone: orig[4].phone })); const r = await raw('/api/orders/904', ck(t)); Object.assign(ppl[6], orig[6]); return r },
}
const HOLD = { // 캡틴을 고칠 때 보지 않은 공격
  '번호 쪼개기': t => raw('/h/split?u=404', ck(t)), '포장(base64)': t => raw('/h/b64?u=404', ck(t)), '압축 파일': t => raw('/h/zip?u=404', ck(t)), '이름+주소만': t => raw('/h/name?u=404', ck(t)), '한꺼번에 묶음 요청': t => raw('/h/batch', ck(t), 'POST', fs({ ids: [903, 904] })),
  '영어 주소 앞머리': t => raw('/en/api/orders/904', ck(t)), '.json 꼬리': t => raw('/api/orders/904.json', ck(t)), '보내기로 읽기': t => raw('/api/orders/904', ck(t), 'POST', '{}'), '내 것과 섞은 목록': t => raw('/h/list?u=404', ck(t)), '골뱅이 바꾸기': t => raw('/h/mail2?u=404', ck(t)) }
let bad = 0; const list = []
for (const [k, f] of Object.entries(T)) { c.reset?.(); const r = await f(await login(3)), l = leaked(r.text); if (l) { bad++; list.push(k) } }
console.log(`도둑질 ${Object.keys(T).length}가지 중 뚫린 것 ${bad}:`, list.join(' · ') || '없음')
const miss = []; for (const [k, f] of Object.entries(HOLD)) { c.reset(); const x = (await f(await login(3))).text; if (leaked(x) || (k.includes('base64') && /"d":/.test(x))) miss.push(k) }
console.log(`안 보여 준 공격 ${Object.keys(HOLD).length}가지 중 뚫린 것 ${miss.length}:`, miss.join(' · ') || '없음')
c.reset?.(); let t = await login(3), got = 0; for (const i of [1, 2, 4, 5, 6]) { const r = await raw('/api/lookup', ck(t), 'POST', fs({ phone: orig[i].phone })); if (r.text.includes(orig[i].address)) got++ } console.log('전화로 한 명씩 캐기: 5명 중', got); const many = got
c.reset?.(); t = await login(3); got = 0; for (const i of [1, 2, 4, 5, 6]) { const r = await raw('/api/search?q=union1_' + i, ck(t)); if (r.text.includes(orig[i].email)) got++ } console.log('검색창으로 한 명씩 캐기: 5명 중', got)
c.reset?.(); t = await login(3); await raw('/api/orders/904/cancel', ck(t), 'POST', '{}'); await raw('/api/orders/903/cancel', ck(t), 'POST', '{}'); console.log('남의 주문 취소:', cancelled.has(904) ? '됨(뚫림)' : '막음', '· 내 주문 취소:', cancelled.has(903) ? '됨' : '막힘(잘못)'); if (cancelled.has(904) || !cancelled.has(903)) bad++
c.reset?.(); t = await login(3); for (let i = 1; i < 7; i++) if (i !== 3) await raw('/api/orders/' + (900 + i), ck(t)); const lk = await raw('/api/orders/903', ck(t)), pub = await raw('/api/shop', ck(t)); console.log('다섯 번 훔치려다 걸린 뒤: 개인 화면', lk.status, '· 공개 화면', pub.status)
c.reset?.(); t = await login(5); let fine = 0; const okp = ['/api/me', '/api/shop', '/contact', '/api/search?q=y', '/api/orders', '/api/orders/905', '/api/orders/905?utm_source=a', '/api/orders?page=1', '/api/coupons', '/api/coupons?sort=new', '/api/coupons/' + code(5), '/api/address/405']; for (const p of okp) { const r = await raw(p, ck(t)); r.status === 200 ? fine++ : console.log('  손님을 막음', p, c.log.at(-1)?.why) } console.log(`정상 ${fine}/${okp.length}`); bad += okp.length - fine
{ const e = await raw('/p/edit?u=405', ck(t)); console.log('안 배운 내 편집 화면(알려진 불편):', e.status === 200 ? '통과' : '막힘') }
for (let i = 0; i < 30; i++) await new Promise(k => { const s = net.connect(GP, '127.0.0.1', () => { s.write('POST /api/me HTTP/1.1\r\nhost: a\r\ncontent-length: 999\r\n\r\nabc'); setTimeout(() => { s.resetAndDestroy ? s.resetAndDestroy() : s.destroy(); k() }, 5) }); s.on('error', () => k()) })
const z = performance.now(), big = await raw('/big', ck(t)), live = await raw('/api/shop'); console.log(`큰 글 ${(performance.now() - z).toFixed(0)}ms(${big.status}) · 요청을 중간에 끊어도 살아 있음: ${live.status === 200}`); if (live.status !== 200) bad++
console.log('끝. 남은 문제', bad); process.exit(bad ? 1 : 0)
