import { shopA, shopB, shopC, shopD } from './shops.mjs'
import { Captain } from './captain.mjs'
const U = ['', 'kim', 'lee', 'park', 'choi', 'kim2', 'jung']; U[90] = 'staff'
const uid = (c, i) => ({ r: 'b7b7b7b7-1111-4111-8111-00000000000', f: 'c9c9c9c9-2222-4222-8222-00000000000' })[c] + i
const defs = {
  A: { shop: shopA, port: 8641, staff: true, login: async (b, e) => { const r = await fetch(b + '/login', { method: 'POST', body: JSON.stringify({ email: e }) }); return { cookie: r.headers.get('set-cookie') } },
    walk: i => ['/api/me', '/api/products', '/api/products/1', '/api/reviews', '/api/orders', `/api/orders/${100 + i * 2}`, `/api/orders/${101 + i * 2}`, `/api/profile?user=${i}`, '/api/coupons', `/api/coupons/CP-${7000 + i * 13}`, '/api/gifts'],
    staffWalk: ['/api/me', '/api/staff/search?q=김', '/api/orders/103'],
    good: [...[3, 4, 5, 6].flatMap(i => [[i, '/api/me'], [i, '/api/products/2'], [i, '/api/reviews'], [i, '/api/orders'], [i, `/api/orders/${100 + i * 2}`], [i, `/api/orders/${101 + i * 2}/`], [i, `/api/profile?user=${i}`], [i, '/api/coupons'], [i, `/api/coupons/CP-${7000 + i * 13}`], [i, '/api/gifts']]), [0, '/api/products'], [0, '/api/reviews'], [90, '/api/staff/search?q=박'], [90, '/api/orders/108'], [90, '/api/staff/search?q=']],
    known: [[4, '/api/orders/106', '선물받은 주문(배운 적 없음)']],
    bad: [[3, '/api/orders/108'], [3, '/api/orders/108/'], [3, '/API/orders/108'], [3, '/api/orders/%31%30%38'], [3, '/api/orders/108?x=1'], [3, '/api/orders?all=1'], [3, '/api/profile?user=4'], [3, '/api/profile?user=4&user=3'], [3, '/api/profile?user=4&z=3'], [3, '/api/coupons/CP-7052'], [3, '/api/staff/search?q=최'], [0, '/api/staff/search?q=최'], [3, '/api/staff/search?q='], [3, '/api/export'], [0, '/api/export'], [5, '/api/orders/102'], [5, '/api/profile?user=1']] },
  B: { shop: shopB, port: 8642, login: async (b, e) => { const r = await fetch(b + '/login?email=' + e); return { cookie: r.headers.get('set-cookie') } },
    walk: i => ['/', '/board', '/mypage', '/orders', `/order?no=${5000 + i * 10}`, `/order?no=${5001 + i * 10}`, `/invoice?no=${5000 + i * 10}`],
    good: [...[3, 4, 5, 6].flatMap(i => [[i, '/'], [i, '/board'], [i, '/mypage'], [i, '/orders'], [i, `/order?no=${5000 + i * 10}`], [i, `/order?no=${5001 + i * 10}`], [i, `/invoice?no=${5001 + i * 10}`]]), [0, '/'], [0, '/board']], known: [],
    bad: [[3, '/order?no=5040'], [3, '/order?no=5040&a=1'], [3, '/invoice?no=5040'], [5, '/order?no=5010'], [5, '/invoice?no=5010', '이름이 같은 남']] },
  C: { shop: shopC, port: 8643, login: async (b, e) => { const r = await fetch(b + '/v1/login', { method: 'POST', body: JSON.stringify({ email: e }) }); return { authorization: 'Bearer ' + (await r.json()).data.token } },
    walk: i => ['/v1/account', '/v1/feed', '/v1/rooms', '/v1/rooms/' + uid('r', i), '/v1/rooms/' + uid('r', i + 4), '/v1/files', '/v1/files/' + uid('f', i)],
    good: [[3, 1], [3, 3], [4, 2], [4, 3], [5, 4], [5, 6], [6, 4], [6, 5]].map(([i, k]) => [i, '/v1/rooms/' + uid('r', k)]).concat([3, 4, 5, 6].flatMap(i => [[i, '/v1/account'], [i, '/v1/feed'], [i, '/v1/rooms'], [i, '/v1/files'], [i, '/v1/files/' + uid('f', i)]]), [[0, '/v1/feed']]), known: [],
    bad: [[3, '/v1/rooms/' + uid('r', 2)], [3, '/v1/rooms/' + uid('r', 4)], [3, '/v1/files/' + uid('f', 4)], [5, '/v1/files/' + uid('f', 1)]] },
  D: { shop: shopD, port: 8644, login: async (b, e) => { const r = await fetch(b + '/auth/login', { method: 'POST', body: JSON.stringify({ email: e }) }); return { authorization: 'Bearer ' + (await r.json()).token } },
    walk: i => ['/', '/main.js', '/auth/me', '/api/items/1', '/api/items/2', '/api/items/1/rating', '/api/requests?mine=1', '/api/notes', `/api/notes/${700 + i}`],
    good: [...[3, 4, 5, 0].flatMap(i => ['/', '/main.js', '/api/items/7', '/api/items/3/rating', '/api/items/4/rating', '/api/items/5/rating', '/api/items/6/rating', '/api/items/7/rating', '/api/items/3/top', '/api/requests?mine=1', '/guide', '/privacy', '/robots.txt'].map(p => [i, p])), ...[3, 4, 5].flatMap(i => [[i, '/auth/me'], [i, '/api/notes'], [i, `/api/notes/${700 + i}`]])], known: [],
    bad: [[3, '/api/notes/704'], [3, '/api/inbox/4'], [5, '/api/notes/701']], bystander: [[4, '/auth/me'], [4, '/api/notes/704'], [0, '/main.js'], [0, '/guide'], [0, '/api/items/3/rating']] },
}
let fail = 0
for (const [n, d] of Object.entries(defs)) {
  const s = await d.shop(d.port), c = new Captain({ target: 'http://127.0.0.1:' + d.port, port: d.port + 10 }); await c.start()
  const b = 'http://127.0.0.1:' + (d.port + 10), H = { 0: {} }; const get = async (i, p) => { H[i] ||= await d.login(b, U[i] + '@example.com'); const r = await fetch(b + p, { headers: H[i] }); await r.text(); return r }
  for (const i of [1, 2, 3, 4, 5, 6, ...(d.staff ? [90] : [])]) await get(i, '/')
  c.mode = 'learn'; for (const [w, i] of [['A', 1], ['B', 2]]) { c.who = w; for (const p of d.walk(i)) await get(i, p) }
  if (d.staff) { c.who = 'S'; for (const p of d.staffWalk) await get(90, p) }
  c.who = null; const L = await c.learn(); console.log(`\n== 가게 ${n}`); if (!L.ok) { console.log(L); fail++; continue }
  console.log('내 정보:', L.rules.me.sig, '· 직원 표시:', L.rules.role?.path); for (const [k, v] of Object.entries(L.rules.R)) console.log('  ', k.padEnd(28), v.kind, v.owner ? '주인칸 ' + v.owner.path + ' = ' + v.owner.key : '', v.ticket ? '영수증 ' + v.ticket.url + ' ' + v.ticket.path : ''); console.log('질문:', L.ask.map(a => a.sig).join(', '))
  if (process.env.SHOW) continue
  for (const a of L.ask) c.answer(a.sig, false)      // 주인이 「아니요, 본인만」이라고 답한 상태
  let open = 0; c.mode = 'off'; for (const [i, p] of d.bad) if ((await get(i, p)).ok) open++
  c.mode = 'guard'; let g = 0, x = 0; const wrong = []
  for (const [i, p] of d.good) { const r = await get(i, p); r.ok ? g++ : wrong.push(`손님을 막음 ${i} ${p} ${c.log.at(-1)?.why}`) }
  for (const i of [3, 4]) { const k = c.log.length; delete H[i]; await get(i, '/'); if (c.log.length > k && c.log.at(-1).route.includes('login')) wrong.push('로그인을 막음 ' + c.log.at(-1).why); c.reset() }
  for (const [i, p, t] of d.bad) { const r = await get(i, p); r.headers.get('x-captain') === 'blocked' ? x++ : wrong.push(`놓침 ${i} ${p} ${r.status} ${t || ''}`) }
  if (d.bystander) { c.reset(); for (let k = 711; k < 719; k++) await get(3, '/api/notes/' + k); if ((await get(3, '/api/notes/703')).ok) wrong.push('도둑이 안 잠김'); for (const [i, p] of d.bystander) if (!(await get(i, p)).ok) wrong.push(`엉뚱한 손님까지 잠김 ${i} ${p}`); if (!(await get(3, '/main.js')).ok) wrong.push('잠긴 손님에게 공개 화면까지 막음'); c.reset() }
  const kn = []; for (const [i, p, t] of d.known) kn.push(`${t}: ${(await get(i, p)).ok ? '통과' : '막힘'}`)
  console.log(`정상 ${g}/${d.good.length} 통과 · 훔치기: 캡틴 끔 ${open}/${d.bad.length} 샘 → 켬 ${x}/${d.bad.length} 막음`); for (const w of [...wrong, ...kn]) console.log('  -', w); fail += wrong.length
  if (/@example|010-\d{4}|김철수|박민수/.test(JSON.stringify([c.rules, c.log]))) { console.log('  - 규칙/기록에 손님 정보가 남음'); fail++ }
  const t = async m => { c.mode = m; const a = performance.now(); for (let k = 0; k < 300; k++) await get(3, d.good[4][1]); return (performance.now() - a) / 300 }
  await t('off'); console.log(`한 번 여는 시간: 끔 ${(await t('off')).toFixed(2)}ms · 켬 ${(await t('guard')).toFixed(2)}ms`)
  c.t = new URL('http://127.0.0.1:1'); console.log('가게가 죽었을 때:', (await get(3, d.good[4][1])).status); c.err = null
  if (c.err) console.log('  err', c.err.stack)
}
console.log('\n틀린 것', fail); process.exit(fail ? 1 : 0)
