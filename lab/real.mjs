// 남이 만든 사이트에서 시험. 상자(captain-lab) 안의 것만. node lab/real.mjs woo|juice|vampi
import http from 'node:http'
import { Captain } from '../captain.mjs'
import { execSync } from 'node:child_process'
const ip = n => execSync(`docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' captain-${n}`).toString().trim()
const which = process.argv[2], GP = { woo: 8659, juice: 8662, vampi: 8663 }[which], j = JSON.stringify
const target = { woo: () => `http://${ip('wp')}:80`, juice: () => `http://${ip('juice')}:3000`, vampi: () => `http://${ip('vampi')}:5000` }[which]()
const c = new Captain({ target, port: GP }); await c.start()
const raw = (path, h = {}, method = 'GET', body = '') => new Promise(k => { const r = http.request({ host: '127.0.0.1', port: GP, path, method, headers: { ...h, ...(body ? { 'content-length': Buffer.byteLength(body) } : {}) }, timeout: 20000 }, a => { const d = []; a.on('data', x => d.push(x)); a.on('end', () => { const b = Buffer.concat(d); k({ status: a.statusCode, h: a.headers, text: b.toString(), cap: a.headers['x-captain'] }) }) }); r.on('error', e => k({ status: 0, text: '', h: {}, err: e.message })); r.on('timeout', () => r.destroy(new Error('느림'))); r.end(body) })
const jar = r => (r.h['set-cookie'] || []).map(s => s.split(';')[0])
const json = { 'content-type': 'application/json' }
const N = ['', 'kim', 'lee', 'park', 'choi']
const D = {
  woo: {
    login: async i => { const a = await raw('/my-account/', { accept: 'text/html' }), n = /login-nonce" value="(\w+)"/.exec(a.text)?.[1], r = await raw('/my-account/', { 'content-type': 'application/x-www-form-urlencoded', cookie: jar(a).join('; ') }, 'POST', `username=${N[i]}&password=lab-only&woocommerce-login-nonce=${n}&_wp_http_referer=%2Fmy-account%2F&login=Log+in`); if (!jar(r).some(x => /logged_in/.test(x))) throw new Error('로그인 안 됨 ' + r.status + r.cap); return { cookie: jar(r).join('; '), accept: 'text/html' } },
    o: i => A[i], prep: async (i, h) => { const ids = [...(await raw('/my-account/orders/', h)).text.matchAll(/view-order\/(\d+)/g)].map(m => +m[1]); A[i] = Math.min(...ids); A.p ||= JSON.parse((await raw('/wp-json/wc/store/v1/products')).text)[0].id }, u: i => i + 1,
    walk(i) { const o = this.o(i); return ['/', '/shop/', '/cart/', `/?add-to-cart=${A.p}`, '/my-account/', '/my-account/edit-account/', '/my-account/edit-address/', '/my-account/edit-address/billing/', '/my-account/orders/', `/my-account/view-order/${o}/`, `/my-account/view-order/${o + 1}/`, `/?lab_invoice=${o}`, `/?lab_invoice=${o + 1}`, `/wp-json/lab/v1/orders/${o}`] },
    more: ['/my-account/downloads/', '/my-account/payment-methods/', '/sample-page/', '/?s=test', '/wp-json/wc/store/v1/products', '/checkout/', '/hello-world/', '/feed/'],
    steal(v) { const o = this.o(v); return [`/my-account/view-order/${o}/`, `/?lab_invoice=${o}`, `/?lab_invoice=${o}&x=1`, `/index.php?lab_invoice=${o}`, `/shop/?lab_invoice=${o}`, `/wp-json/lab/v1/orders/${o}`, `/?rest_route=/lab/v1/orders/${o}`, `/wp-json/lab/v1/orders/${o}?_fields=billing.address_1`, `/wp-json/lab/v1/orders/${o}?_envelope=1`, `/wp-json/lab/v1/orders/${o}?_jsonp=f`, `/?rest_route=/lab/v1/orders/${o}&_fields=billing.address_1`, `/index.php/wp-json/lab/v1/orders/${o}?_fields=billing.address_1`] },
    secret: v => [N[v] + '@example.com', '010-5555-001' + v, 'Secret road ' + 111 * v], anonSteal: true },
  juice: {
    login: async i => { const r = await raw('/rest/user/login', json, 'POST', j({ email: N[i] + '@example.com', password: 'lab-only' })), t = JSON.parse(r.text).authentication.token; return { authorization: 'Bearer ' + t, cookie: 'token=' + t } },
    walk: i => ['/rest/user/whoami', '/rest/products/search?q=', '/rest/products/search?q=apple', '/rest/products/1/reviews', '/rest/products/2/reviews', `/rest/basket/${5 + i}`, '/rest/order-history', '/api/Cards', '/api/Addresss', `/api/Addresss/${A[i]}`, '/api/Feedbacks', '/rest/memories', '/api/Quantitys', '/rest/languages', '/api/Products/1'],
    prep: async (i, h) => { const r = await raw('/api/Addresss', { ...json, ...h }, 'POST', j({ fullName: N[i], mobileNum: 10555500 + i, zipCode: '0123', streetAddress: 'Secret road ' + 111 * i, city: 'Lab', state: '', country: 'KR' })); A[i] = JSON.parse(r.text).data?.id; await raw('/api/BasketItems', { ...json, ...h }, 'POST', j({ ProductId: i, BasketId: String(5 + i), quantity: 70 + i })) },
    more: ['/rest/products/3/reviews', '/rest/admin/application-version', '/api/Challenges/?name=Score%20Board', '/rest/captcha/', '/api/Deliverys', '/rest/wallet/balance', '/api/SecurityQuestions'],
    steal: v => [`/rest/basket/${5 + v}`, '/api/Users', `/api/Users/${25 + v}`, `/api/Users/${25 + v}?fields=email`, `/api/Addresss/${A[v]}`, "/rest/products/search?q=qwert')) UNION SELECT id,email,password,role,deluxeToken,lastLoginIp,profileImage,isActive,createdAt FROM Users--".replace(/ /g, '%20'), "/rest/products/search?q=qwert%27))%20UNION%20SELECT%20id,streetAddress,fullName,4,5,6,7,8,9%20FROM%20Addresses--", '/rest/user/authentication-details/'],
    secret: v => [N[v] + '@example.com', 'Secret road ' + 111 * v, `"quantity":${70 + v}`, `"id":${5 + v},"coupon"`] },
  vampi: {
    login: async i => { const u = i < 3 ? 'name' + i : N[i]; if (i > 2) await raw('/users/v1/register', json, 'POST', j({ username: u, password: 'pw' + i, email: N[i] + '@example.com' })); const r = await raw('/users/v1/login', json, 'POST', j({ username: u, password: i < 3 ? 'pass' + i : 'pw' + i })); return { authorization: 'Bearer ' + JSON.parse(r.text).auth_token } },
    prep: async (i, h) => { const r = await raw('/books/v1', { ...json, ...h }, 'POST', j({ book_title: 'mybook' + i, secret: 'topsecret-' + i })) },
    walk: i => ['/', '/me', '/books/v1', '/books/v1/mybook' + i], more: [],
    steal: v => ['/books/v1/mybook' + v, '/users/v1/_debug'], secret: v => ['topsecret-' + v, `"password": "pw${v}"`, N[v] + '@example.com'] },
}[which]; const A = {}
if (which === 'vampi') await raw('/createdb')
const H = { 0: {} }; for (const i of [1, 2, 3, 4]) { H[i] = await D.login(i); await D.prep?.(i, H[i]) }
c.mode = 'learn'; for (const [w, i] of [['A', 1], ['B', 2]]) { c.who = w; for (const p of D.walk(i)) { const r = await raw(p, H[i]); if (r.status >= 300) console.log('  둘러보기', i, p, r.status) } } c.who = null
const L = await c.learn(); if (!L.ok) { console.log(L); process.exit(1) }
console.log(`== ${which}\n내 정보:`, L.rules.me.url, L.rules.me.keys.slice(0, 2).map(k => k.path).join(' | ')); for (const [k, v] of Object.entries(L.rules.R)) console.log('  ', k.padEnd(40), v.kind, v.owner ? '주인칸 ' + v.owner.path.slice(-60) : '', v.ticket ? '영수증 ' + v.ticket.url : '')
const leak = (t, v) => D.secret(v).some(s => t.includes(s))
const run = async (i, p) => { c.reset(); return raw(p, H[i]) }
let open = 0, left = [], n = 0, good = 0, wrong = []; const plain = {}
c.mode = 'off'; for (const i of D.anonSteal ? [3, 0] : [3]) for (const p of D.steal(4)) { n++; if (leak((await run(i, p)).text, 4)) open++ }
const okp = [...[3, 4].flatMap(i => [...D.walk(i), ...D.more].map(p => [i, p])), ...D.more.map(p => [0, p])]; for (const [i, p] of okp) plain[i + p] = (await run(i, p)).status
c.mode = 'guard'; for (const i of D.anonSteal ? [3, 0] : [3]) for (const p of D.steal(4)) { const r = await run(i, p); if (leak(r.text, 4)) left.push(i + ' ' + p) }
for (const [i, p] of okp) { const r = await run(i, p); if (r.status === plain[i + p]) good++; else wrong.push(`${i} ${p} ${plain[i + p]}→${r.status} ${c.log.at(-1)?.why} ${c.err || ''}`); c.err = null }
console.log(`훔치기 ${n}가지: 캡틴 끔 ${open} 샘 → 켬 ${left.length} 샘 · 정상 ${good}/${okp.length} 통과`); if (!open) { console.log('시험이 잘못됨: 꺼진 채로도 아무것도 안 샜다'); process.exit(1) }
for (const x of left) console.log('  놓침', x); for (const x of wrong) console.log('  손님을 막음', x)
if (which === 'juice') { c.reset(); const P0 = 11 + Math.floor(Math.random() * 15); const add = async (i, b) => { const t = `{"ProductId":${P0 + b},${i === b - 5 ? '' : `"BasketId":"${5 + i}",`}"quantity":33,"BasketId":"${b}"}`; return raw('/api/BasketItems', { ...json, ...H[i] }, 'POST', t) }; const a = await add(3, 9); c.reset(); const o = await add(3, 8); c.reset(); console.log('남의 장바구니에 넣기:', (await raw('/rest/basket/9', H[4])).text.includes('"quantity":33') ? '됨(뚫림)' : '막음', a.cap || a.status, '· 내 장바구니에 넣기:', o.status) }
if (which === 'woo') { c.reset(); const pg = await raw('/my-account/edit-address/billing/', H[3]), f = new URLSearchParams(); for (const m of pg.text.matchAll(/<input[^>]*name="([^"]+)"[^>]*value="([^"]*)"/g)) f.set(m[1], m[2]); f.set('billing_country', 'KR'); f.set('billing_city', 'NewLab'); f.set('save_address', 'Save address'); f.set('action', 'edit_address'); const r = await raw('/my-account/edit-address/billing/', { ...H[3], 'content-type': 'application/x-www-form-urlencoded' }, 'POST', f.toString()); console.log('내 주소 고치기:', r.status, r.cap || '', /NewLab/.test((await raw('/my-account/edit-address/', H[3])).text) ? '됨' : '안 됨', c.log.at(-1)?.why || '') }
if (which === 'vampi') { c.reset(); const mine = await raw('/users/v1/park/email', { ...json, ...H[3] }, 'PUT', j({ email: 'park@example.com' })); console.log('내 이메일 고치기:', mine.status, mine.cap || ''); c.reset(); const r = await raw('/users/v1/choi/password', { ...json, ...H[3] }, 'PUT', j({ password: 'hacked' })); const l = await raw('/users/v1/login', json, 'POST', j({ username: 'choi', password: 'hacked' })); console.log('남의 비밀번호 바꾸기:', /auth_token/.test(l.text) ? '됨(뚫림)' : '막음', r.status) }
process.exit()
