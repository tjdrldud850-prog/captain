// 배우는 방법을 잘못 따라 해도 안전한가 · 벌점이 엉뚱한 사람에게 붙지 않는가
import http from 'node:http'
import { Captain } from './captain.mjs'
const J = (w, o, c = 200) => { w.writeHead(c, { 'content-type': 'application/json' }); w.end(JSON.stringify(o)) }
const site = http.createServer(async (r, w) => {
  for await (const _ of r); const u = new URL(r.url, 'http://x'), m = +(r.headers.authorization || '').slice(1) || 0, p = u.pathname; let x
  if (x = /^\/open\/(\d+)$/.exec(p)) return J(w, { id: +x[1], owner_id: +x[1] % 10, text: '메모' + x[1] })          // 로그인도 안 보는 구멍
  if (x = /^\/posts\/(\d+)$/.exec(p)) return J(w, { id: +x[1], title: '글' + x[1] })
  if (p === '/quests') return J(w, { list: [{ id: 1, name: '퀘스트' }] })
  if (p === '/app.js') { w.writeHead(200, { 'content-type': 'text/javascript' }); return w.end('let a=1') }
  if (p === '/search' || p === '/count') return J(w, { ok: 1 })
  if (!m) return J(w, {}, 401)
  if (p === '/me') return J(w, { id: m, email: `m${m}@example.com` })
  if (x = /^\/notes\/(\d+)$/.exec(p)) return J(w, { id: +x[1], owner_id: +x[1] % 10, text: '메모' + x[1] })
  if (x = /^\/club\/(\d+)$/.exec(p)) return J(w, { id: +x[1], title: '회원만 보는 글' })
  J(w, {}, 404)
}); await new Promise(k => site.listen(8681, '127.0.0.1', k))
const c = new Captain({ target: 'http://127.0.0.1:8681', port: 8682 }); await c.start()
const get = async (i, p, method = 'GET') => { const r = await fetch('http://127.0.0.1:8682' + p, { method, headers: i ? { authorization: 'U' + i } : {} }); await r.text(); return r.status }
const learn = async (a, b) => { c.mode = 'learn'; c.seen = []; c.reset(); for (const [w, i, l] of [['A', 1, a], ['B', 2, b]]) { c.who = w; for (const p of ['/me', ...l]) await get(i, p) } c.who = null; const L = await c.learn(); c.mode = 'guard'; return L.ask.map(x => x.sig) }
let bad = 0; const is = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++; console.log(ok ? '  맞음' : '  틀림', name, ok ? '' : JSON.stringify(got) + ' ≠ ' + JSON.stringify(want)) }
for (const d of ['notes', 'open']) for (const [n, a, b] of [['각자 자기 것', [11], [12]], ['둘이 같은 것', [11], [11]], ['서로 다 봄', [11, 12], [11, 12]], ['한쪽만 더 봄', [11, 12], [12]]]) {
  const q = await learn(a.map(x => `/${d}/${x}`), b.map(x => `/${d}/${x}`)); is(`${d} ${n}: 묻는다`, q, [`/${d}/{}`]); is(`${d} ${n}: 셋째 손님 것은 막고 제 것은 통과`, [await get(1, `/${d}/13`), await get(3, `/${d}/13`)], [403, 200])
}
is('회원만 보는 글은 묻고', await learn(['/club/5'], ['/club/5']), ['/club/{}']); is('대답 전에는 잡아 둔다', await get(3, '/club/6'), 403); c.answer('/club/{}', true); is('예라고 하면 연다', await get(3, '/club/6'), 200)
await learn(['/open/11'], ['/open/11']); for (const k of [13, 14, 15, 16, 17, 18]) await get(2, '/open/' + k); is('대답 전에는 막아도 벌점이 없다', [await get(2, '/open/13'), await get(2, '/notes/12'), await get(2, '/me')], [403, 200, 200])
c.answer('/open/{}', false); for (const k of [13, 14, 15, 16, 17, 18]) await get(2, '/open/' + k); is('아니요라고 한 뒤에는 벌점이 쌓인다', c.locked([...c.bad.keys()].find(k => k[0] === 'u')), true); c.reset()
{ c.mode = 'learn'; c.seen = []; for (const [w, i] of [['A', 1], ['B', 2]]) { c.who = w; await get(i, '/me'); await get(i, '/notes/1' + i) } c.who = null; const [x, y] = await Promise.all([c.learn(), c.learn()]); is('두 번 눌러도 한 번만 배운다', [x.ok, y.why, !!c.rules.R['/notes/{}']], [true, 'busy', true]) }
is('둘이 같이 본 공개 글 · 목록과 코드 파일은 안 묻는다', await learn(['/posts/1', '/app.js?v=a1', '/quests?galaxy=g1&tz=9'], ['/posts/1', '/app.js?v=b2', '/quests?galaxy=g1&tz=9']), []); is('다른 공개 글도 열린다', await get(3, '/posts/8'), 200)
await learn(['/notes/11'], ['/notes/12']); c.answer('/notes/{}', false); for (let k = 0; k < 6; k++) await get(2, `/p/x${k}%5C..%5Cy`)
is('수상한 주소 벌점은 그 손님에게', [await get(2, '/notes/12'), await get(1, '/notes/11')], [403, 200]); is('같은 곳의 비회원은 멀쩡', [await get(0, '/search', 'POST'), await get(0, '/count', 'POST')], [200, 200])
c.reset(); for (let k = 0; k < 6; k++) await get(2, `/notes/${k + 2}3`, 'POST'); is('남의 것 고치려던 벌점도 그 손님에게', [await get(2, '/notes/12'), await get(1, '/notes/11'), await get(0, '/count', 'POST')], [403, 200, 200])
c.reset(); for (let k = 0; k < 8; k++) await get(0, `/p/x${k}%5C..%5Cy`); is('비회원 하나가 비회원 전부를 잠그지 못한다', [await get(0, '/search', 'POST'), await get(1, '/notes/11')], [200, 200])
console.log('틀린 것', bad); process.exit(bad ? 1 : 0)
