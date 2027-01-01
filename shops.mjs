// 일부러 허술하게 만든 가짜 가게 셋. 전부 지어낸 사람이다. 127.0.0.1 에서만 연다.
import http from 'node:http'
import { randomBytes } from 'node:crypto'
const body = r => new Promise(k => { let s = ''; r.on('data', d => s += d); r.on('end', () => k(s)) })
const J = (w, o, c = 200, h = {}) => { w.writeHead(c, { 'content-type': 'application/json; charset=utf-8', ...h }); w.end(JSON.stringify(o)) }
const H = (w, s, c = 200, h = {}) => { w.writeHead(c, { 'content-type': 'text/html; charset=utf-8', ...h }); w.end(s) }
const ck = r => /sid=(\w+)/.exec(r.headers.cookie || '')?.[1]
const P = [['김철수', 'kim'], ['이영희', 'lee'], ['박민수', 'park'], ['최지우', 'choi'], ['김철수', 'kim2'], ['정하나', 'jung']]
  .map(([name, m], i) => ({ id: i + 1, name, email: m + '@example.com', phone: `010-5555-000${i + 1}`, address: `가짜시 ${i + 1}번길`, role: 'customer' }))
const STAFF = { id: 90, name: '직원오', email: 'staff@example.com', phone: '010-5555-0090', address: '가게', role: 'staff' }
const ALL = [...P, STAFF]
const serve = (port, f) => new Promise(k => { const s = http.createServer(async (r, w) => { try { await f(r, w, new URL(r.url, 'http://x')) } catch (e) { J(w, { error: String(e) }, 500) } }); s.listen(port, '127.0.0.1', () => k(s)) })

// 가) 주소마다 자료(JSON)를 주는 가게 — 번호가 1, 2, 3
export function shopA(port) {
  const S = {}, me = r => ALL.find(u => u.id === S[ck(r)])
  const orders = P.flatMap(u => [0, 1].map(k => ({ id: 100 + u.id * 2 + k, user_id: u.id, item: k ? '사과' : '배', qty: u.id, // 함정: 개수 = 회원 번호
    address: u.address, ship_phone: u.id === 4 ? '010-7777-1234' : u.phone })))                                              // 4번은 어머니께 보냄
  const coupons = P.map(u => ({ code: `CP-${7000 + u.id * 13}`, amount: 1000 * u.id, u: u.id }))
  const gifts = [{ order_id: 106, to_user_id: 4 }]                                                                          // 3번이 4번에게 선물
  return serve(port, async (r, w, u) => {
    const p = decodeURIComponent(u.pathname).replace(/\/+/g, '/').replace(/(.)\/$/, '$1').toLowerCase(), m = me(r); let x
    if (p === '/login') { const b = JSON.parse(await body(r)), t = ALL.find(a => a.email === b.email); if (!t) return J(w, { error: 'no' }, 401); const s = randomBytes(8).toString('hex'); S[s] = t.id; return J(w, { ok: true }, 200, { 'set-cookie': 'sid=' + s }) }
    if (p === '/api/products') return J(w, [{ id: 1, name: '사과', price: 3000 }, { id: 2, name: '배', price: 5000 }])
    if (x = /^\/api\/products\/(\d+)$/.exec(p)) return J(w, { id: +x[1], name: x[1] === '1' ? '사과' : '배', price: 3000, shop_phone: '010-5555-9999' })
    if (p === '/api/reviews') return J(w, { reviews: P.map(a => ({ user_id: a.id, author: a.name, text: '맛있어요' })) })
    if (p === '/api/staff/search') { const q = u.searchParams.get('q') || ''; return J(w, { found: P.filter(a => a.name.includes(q)) }) }   // 구멍: 직원인지 안 봄
    if (p === '/api/export') return J(w, P)                                                                                   // 구멍: 잊고 있던 주소
    if (!m) return J(w, { error: 'login' }, 401)
    if (p === '/api/me') return J(w, m)
    if (p === '/api/orders') return J(w, { orders: u.searchParams.get('all') ? orders : orders.filter(o => o.user_id === m.id) })  // 구멍: all=1
    if (x = /^\/api\/orders\/(\d+)$/.exec(p)) { const o = orders.find(o => o.id === +x[1]); return o ? J(w, o) : J(w, { error: 'none' }, 404) } // 구멍
    if (p === '/api/profile') { const t = ALL.find(a => a.id === +u.searchParams.get('user')); return t ? J(w, { profile: t }) : J(w, {}, 404) } // 구멍
    if (p === '/api/coupons') return J(w, coupons.filter(c => c.u === m.id).map(({ u, ...c }) => c))
    if (x = /^\/api\/coupons\/(.+)$/.exec(p)) { const c = coupons.find(c => c.code.toLowerCase() === x[1]); return c ? J(w, { code: c.code, amount: c.amount }) : J(w, {}, 404) } // 구멍: 주인 표시도 없음
    if (p === '/api/gifts') return J(w, { gifts: gifts.filter(g => g.to_user_id === m.id) })
    J(w, { error: 'none' }, 404)
  })
}

// 나) 화면(HTML)을 그대로 주는 옛날식 가게 — 모든 화면 위에 내 이름이 나온다(함정)
export function shopB(port) {
  const S = {}, me = r => P.find(u => u.id === S[ck(r)])
  const od = P.flatMap(u => [0, 1].map(k => ({ no: 5000 + u.id * 10 + k, u, to: u.id === 4 ? '010-7777-1234' : u.phone })))
  const page = (m, s) => `<!doctype html><html><head><title>영희네 책방</title></head><body><header><span class="who">${m ? m.name + '님' : '손님'}</span>${m ? `<span class="mail">${m.email}</span>` : ''}</header><main>${s}</main><footer>문의 010-5555-9999</footer></body></html>`
  return serve(port, async (r, w, u) => {
    const p = u.pathname, m = me(r), no = +u.searchParams.get('no'), o = od.find(o => o.no === no)
    if (p === '/login') { const t = P.find(a => a.email === u.searchParams.get('email')); if (!t) return H(w, page(null, '로그인'), 401); const s = randomBytes(8).toString('hex'); S[s] = t.id; return H(w, page(t, '반가워요'), 200, { 'set-cookie': 'sid=' + s }) }
    if (p === '/') return H(w, page(m, '<h1>새 책</h1><ul><li>별 이야기</li><li>바다 이야기</li></ul>'))
    if (p === '/board') return H(w, page(m, '<h1>독후감</h1>' + P.map(a => `<article><b class="writer">${a.name}</b><p>재미있어요</p></article>`).join('')))
    if (!m) return H(w, page(null, '로그인하세요'), 401)
    if (p === '/mypage') return H(w, page(m, `<dl><dd class="name">${m.name}</dd><dd class="email">이메일: ${m.email}</dd><dd class="phone">전화: ${m.phone}</dd></dl>`))
    if (p === '/orders') return H(w, page(m, '<table>' + od.filter(o => o.u === m).map(o => `<tr><td><a href="/order?no=${o.no}">${o.no}</a></td></tr>`).join('') + '</table>'))
    if (p === '/order' && o) return H(w, page(m, `<h1>주문 ${o.no}</h1><p class="buyer">주문자: ${o.u.name} (${o.u.email})</p><p class="to">받는 분 전화: ${o.to}</p><p class="addr">${o.u.address}</p>`)) // 구멍
    if (p === '/invoice' && o) return H(w, page(m, `<h1>거래명세서</h1><p class="n">성함: ${o.u.name}</p><p class="a">${o.u.address}</p><p>12,000원</p>`)) // 구멍: 이름만 있음
    H(w, page(m, '없는 화면'), 404)
  })
}

// 다) 긴 번호 + 열쇠(Bearer)를 쓰는 앱 가게 — 둘이 같이 쓰는 채팅방, 파일 내려받기
export function shopC(port) {
  const T = {}, uid = i => `a1b2c3d4-0000-4000-8000-00000000000${i}`, rid = i => `b7b7b7b7-1111-4111-8111-00000000000${i}`, fid = i => `c9c9c9c9-2222-4222-8222-00000000000${i}`
  const me = r => T[(r.headers.authorization || '').replace('Bearer ', '')]
  const rooms = [[1, 3], [2, 4], [3, 4], [5, 6], [1, 6], [2, 5]].map((m, i) => ({ id: rid(i + 1), members: m.map(uid), messages: m.map(x => ({ from: uid(x), text: '안녕하세요 ' + x })) }))
  return serve(port, async (r, w, u) => {
    const p = u.pathname; let x
    if (p === '/v1/login') { const b = JSON.parse(await body(r)), t = P.find(a => a.email === b.email); if (!t) return J(w, {}, 401); const k = randomBytes(12).toString('hex'); T[k] = t; return J(w, { data: { token: k } }) }
    if (p === '/v1/feed') return J(w, { data: P.map(a => ({ author: { id: uid(a.id), nick: a.name }, body: '오늘 날씨 좋네요' })) })
    const m = me(r); if (!m) return J(w, { error: 'auth' }, 401)
    if (p === '/v1/account') return J(w, { data: { uuid: uid(m.id), nick: m.name, contact: { mail: m.email, tel: m.phone } } })
    if (p === '/v1/rooms') return J(w, { data: rooms.filter(o => o.members.includes(uid(m.id))).map(o => ({ id: o.id, members: o.members })) })
    if (x = /^\/v1\/rooms\/([\w-]+)$/.exec(p)) { const o = rooms.find(o => o.id === x[1]); return o ? J(w, { data: o }) : J(w, {}, 404) } // 구멍
    if (p === '/v1/files') return J(w, { data: [{ file: fid(m.id), title: '계약서' }] })
    if (x = /^\/v1\/files\/([\w-]+)$/.exec(p)) { const o = P.find(a => fid(a.id) === x[1]); if (!o) return J(w, {}, 404); w.writeHead(200, { 'content-type': 'text/csv; charset=utf-8' }); return w.end(`이름,전화,금액\n${o.name},${o.phone},500000\n`) } // 구멍
    J(w, {}, 404)
  })
}

// 라) 대부분 공개 자료인 사이트 — 첫 화면은 모두에게 같고, 로그인은 머리글로 한다
export function shopD(port) {
  const T = {}, me = r => T[(r.headers.authorization || '').replace('Bearer ', '')], rate = {}
  const links = ['inter:wght@300', 'icons@7.2.3', 'chart@4.1.0', 'font@2'].map(x => `<link rel="stylesheet" href="https://cdn.example/${x}.css">`).join('')
  const doc = t => `<!doctype html><html><head>${links}</head><body><h1>${t}</h1><p>문의 help@portal.example</p></body></html>`
  return serve(port, async (r, w, u) => {
    const p = u.pathname; let x
    if (p === '/auth/login') { const b = JSON.parse(await body(r)), t = P.find(a => a.email === b.email); if (!t) return J(w, {}, 401); const k = randomBytes(12).toString('hex'); T[k] = t; return J(w, { token: k }) }
    if (p === '/') return H(w, `<!doctype html><html><head>${links}<script src="/main.js"></script></head><body><div id="app"></div></body></html>`)
    if (p === '/main.js') { w.writeHead(200, { 'content-type': 'text/javascript' }); return w.end('const a=1;'.repeat(9000)) }
    if (/^\/(guide|privacy)$/.test(p)) return H(w, doc(p))
    if (p === '/robots.txt') { w.writeHead(200, { 'content-type': 'text/plain' }); return w.end('# help@portal.example\nUser-agent: *') }
    if (x = /^\/api\/items\/(\d+)$/.exec(p)) return J(w, { id: +x[1], title: '별 ' + x[1], creator_id: 3 })
    if (x = /^\/api\/items\/(\d+)\/top$/.exec(p)) return J(w, { user_id: 5, nick: '1등' })
    const m = me(r)
    if (x = /^\/api\/items\/(\d+)\/rating$/.exec(p)) return J(w, { average: 4, mine: m ? m.id : null })
    if (p === '/api/requests') return J(w, { items: u.searchParams.get('mine') && m?.id === 4 ? [{ id: 9, text: '고쳐 주세요' }] : [] })
    if (!m) return J(w, { error: 'auth' }, 401)
    if (p === '/auth/me') return J(w, { id: m.id, email: m.email, nickname: m.name })
    if (p === '/api/notes') return J(w, { notes: [{ id: 700 + m.id, text: '내 메모 ' + m.id }] })
    if (x = /^\/api\/notes\/(\d+)$/.exec(p)) return J(w, { id: +x[1], text: '비밀 메모 ' + (x[1] - 700) })           // 구멍
    if (x = /^\/api\/inbox\/(\d+)$/.exec(p)) return J(w, { user_id: +x[1], text: '비밀 편지 ' + x[1] })              // 구멍, 배운 적 없음
    J(w, {}, 404)
  })
}
