import { h, clock, span, pic, tip, seg } from './kit.js';

const AGES = [['dark', '黑暗'], ['feudal', '封建'], ['castle', '城堡'], ['imperial', '帝王']];
const EARLY = 210, LATE = 420;            // seconds shown either side in the flow chart; further out sits on the edge
const RES = [['food', '食物'], ['wood', '木'], ['gold', '金'], ['stone', '石']];

// ---- when to do what: a range for strong players, dots for the user ---------------------------------------------

const FROM = { feudal_up: '到封', castle_up: '到城', imperial_up: '到帝' };
const signed = t => t < 0 ? '-' + clock(-t) : clock(t);
// A step after an age-up counts from that age-up, so one late age does not make everything after it look late.
const moment = (s, t) => !s.base ? clock(t) : `${FROM[s.base]}${t < 0 ? '前 ' : '後 '}${clock(Math.abs(t))}`;

// How far apart the middle half of the strong players is says how to read a time: close together, everyone does it then; far apart, it depends on the game.
const STEADY = 75, LOOSE = 180;
export const steady = s => s.pro.hi - s.pro.lo <= STEADY, loose = s => s.pro.hi - s.pro.lo >= LOOSE;
const did = s => s.held ?? s.share;

export function flowTable(steps, { one = false, quiet = false } = {}) {
  const groups = [['all', '全部'], ['main', '主線'], ['eco', '經濟'], ['build', '建築'], ['army', '兵和攻防']];
  let pick = 'main';
  const keep = s => pick === 'all' || (pick === 'main' ? did(s) >= .6 || s.group === 'age' : s.group === pick || s.group === 'age');
  const holder = h('div'), best = steps.some(s => s.top != null);
  const draw = () => {
    const rows = steps.filter(keep).filter(s => s.at < 2700);
    const x = d => Math.max(1.2, Math.min(98.8, (d + EARLY) / (EARLY + LATE) * 100));       // distance from the strong players' middle
    const ticks = [[-180, '早 3 分'], [0, '高手'], [180, '晚 3 分'], [360, '晚 6 分']];
    holder.replaceChildren(h('table', { class: 'steps' },
      h('thead', {}, h('tr', {}, h('th', {}, '步驟'), h('th', {}, '高手平常'), best ? h('th', {}, '世界前十') : '', quiet ? '' : h('th', {}, one ? '這場' : '你平常'),
        h('th', { class: 'lane' }, h('div', { style: 'position:relative;height:1.3em' }, ticks.map(([d, n]) => h('span', { class: 'small', style: `position:absolute;left:${x(d)}%;transform:translateX(-50%);white-space:nowrap` }, n)))), h('th', {}, '多少人做'))),
      h('tbody', {}, rows.map(s => {
        const mine = s.me?.mid, open = loose(s), late = !open && mine != null && mine > s.pro.hi + 15, early = !open && mine != null && mine < s.pro.lo - 15;
        return h('tr', {}, h('td', {}, h('span', { class: 'n' }, pic(s.name), s.name)),
          h('td', { class: 'num', 'data-tip': `一半的高手落在 ${signed(s.pro.lo)}～${signed(s.pro.hi)}` + (s.base ? `，照時鐘大約 ${clock(s.at)}` : '') }, h('b', {}, moment(s, s.pro.mid)), h('span', { class: 'soft small' }, ` ${signed(s.pro.lo)}～${signed(s.pro.hi)}`), steady(s) ? h('span', { class: 'fit' }, '照時間') : open ? h('span', { class: 'fit loose' }, '看情況') : ''),
          best ? h('td', { class: 'num top-ten' }, s.top == null ? '' : moment(s, s.top)) : '',
          quiet ? '' : h('td', { class: 'num ' + (late ? 'late' : mine == null ? 'soft' : open ? '' : 'ontime') }, mine == null ? '沒做' : moment(s, mine), late ? h('span', { class: 'small' }, ` 晚 ${span(mine - s.pro.mid)}`) : early ? h('span', { class: 'small' }, ' 較早') : ''),
          h('td', { class: 'lane' }, lane(s, x, one)),
          h('td', { class: 'num soft', style: 'text-align:right' }, Math.round(did(s) * 100) + '%'));
      }))));
  };
  draw();
  return h('div', { class: 'stack', style: 'gap:14px;margin-top:12px' }, h('div', { class: 'row between' }, seg(groups, pick, (g, mark) => { pick = g; mark(g); draw(); }),
    h('div', { class: 'key' }, h('span', {}, h('i', { class: 'k-range' }), '一半高手的範圍'), quiet ? '' : h('span', {}, h('i', { class: 'k-you' }), one ? '這場' : '你的中位數'), one || quiet ? '' : h('span', {}, h('i', { class: 'k-one' }), '你的每一場'))), holder);
}

function lane(s, x, one) {
  const dots = s.points || [], mid = s.pro.mid, at = t => x(t - mid) + '%';
  return h('svg', { width: '100%', height: 30, 'aria-hidden': 'true' },
    h('line', { x1: '0', x2: '100%', y1: 15, y2: 15, stroke: 'var(--hair)' }),
    [180, 360].map(d => h('line', { x1: x(d) + '%', x2: x(d) + '%', y1: 0, y2: 30, stroke: 'var(--hair)' })),
    h('rect', { x: at(s.pro.lo), y: 8, width: Math.max(.8, x(s.pro.hi - mid) - x(s.pro.lo - mid)) + '%', height: 14, rx: 4, fill: 'var(--pro-wash)', stroke: 'var(--pro)', 'data-tip': `高手 ${signed(s.pro.lo)}～${signed(s.pro.hi)}，中間 ${signed(s.pro.mid)}` }),
    h('line', { x1: at(mid), x2: at(mid), y1: 5, y2: 25, stroke: 'var(--pro)', 'stroke-width': 3 }),
    dots.map(([t, id]) => h('circle', { cx: at(t), cy: 15, r: 4, fill: 'var(--you)', opacity: .4, 'data-tip': `${new Date(id * 1000).toLocaleDateString('zh-TW')} ${moment(s, t)}` })),
    s.me ? h('circle', { cx: at(s.me.mid), cy: 15, r: 7, fill: 'var(--you)', stroke: 'var(--sheet)', 'stroke-width': 2, 'data-tip': `${one ? '這場' : '你'} ${moment(s, s.me.mid)}` }) : '');
}

// ---- villagers ---------------------------------------------------------------------------------------------------

function bar(row) {
  const total = row.alloc?.reduce((a, b) => a + b, 0) || 0;
  return h('div', { class: 'stackbar' }, RES.map(([c, n], i) => { const v = row.alloc?.[i] || 0; return v ? h('div', { class: c, style: `flex:${v}`, 'data-tip': `${n} ${v} 人（${Math.round(v / total * 100)}%）` }, v / total > .06 ? Math.round(v) : '') : ''; }));
}

export const shares = alloc => bar({ alloc });
export const spare = x => x.alloc && x.vils - x.alloc.reduce((a, b) => a + b, 0) > 0 ? x.vils - x.alloc.reduce((a, b) => a + b, 0) : 0;      // building, walking or not told anything yet
export const farmText = f => !f ? '' : f[0] ? `田 ${f[0]} 塊，${f[1] >= f[0] ? '都有人種' : `${f[1]} 人在種`}` : '還沒有田';
const farmShort = f => f?.[0] ? `田 ${f[0]}，${f[1]} 人種` : '';

// `top`: the world's ten best at the same moments, when there are enough of their games
export function workers(pro, me, top) {
  if (!pro.length) return h('p', { class: 'empty' }, '樣本不夠。');
  const mine = Object.fromEntries((me || []).map(r => [r.name, r])), best = Object.fromEntries((top || []).map(r => [r.name, r]));
  return h('div', { style: 'margin-top:14px' }, h('div', { class: 'key', style: 'margin-bottom:14px' }, RES.map(([c, n]) => h('span', {}, h('i', { class: c, style: 'width:14px;height:14px;border-radius:3px' }), n)), h('span', { class: 'soft' }, '長條裡是人數，下面是鋪了幾塊田、幾個人在種，右邊是村民數和手上資源')),
    h('div', { class: 'work' }, pro.map((r, i) => { const m = mine[r.name], b = best[r.name]; return [
      h('div', { class: 'age', style: `grid-row:span ${1 + Boolean(m) + Boolean(b)}` }, r.name), h('span', { class: 'num soft', 'data-tip': '高手' }, clock(r.t)), h('div', {}, bar(r), h('div', { class: 'small soft num' }, farmShort(r.farms))), h('span', { class: 'num' }, `${Math.round(r.vils)} 村`), h('span', { class: 'num soft bankcol' }, `剩 ${r.bank}`),
      b ? [h('span', { class: 'num top-ten', 'data-tip': '世界前十' }, clock(b.t)), h('div', {}, bar(b), h('div', { class: 'small top-ten num' }, ['世界前十', farmShort(b.farms)].filter(Boolean).join('，'))), h('span', { class: 'num top-ten' }, `${Math.round(b.vils)} 村`), h('span', { class: 'num top-ten bankcol' }, `剩 ${b.bank}`)] : '',
      m ? [h('span', { class: 'num', style: 'color:var(--you);font-weight:700', 'data-tip': '你' }, clock(m.t)), h('div', {}, bar(m), h('div', { class: 'small num', style: 'color:var(--you)' }, farmShort(m.farms))), h('span', { class: 'num', style: 'color:var(--you);font-weight:700' }, `${Math.round(m.vils)} 村`), h('span', { class: 'num bankcol', style: 'color:var(--you)' }, `剩 ${m.bank}`)] : '',
      i < pro.length - 1 ? h('hr') : '']; })));
}

// ---- one game on a time axis ---------------------------------------------------------------------------------------

const LEFT = 84, W = 880;

export function timeline(d, jump) {
  const me = d.players.find(p => p.n === d.me), foe = d.players.find(p => p.n === d.foe);
  const people = [me, foe].filter(Boolean), end = d.seconds;
  const x = t => LEFT + t / end * (W - LEFT - 8);
  const parts = [];
  let y = 26;
  const step = end > 3600 ? 600 : end > 1500 ? 300 : 120;
  const top = y;
  for (const p of people) {
    const mine = p === me, color = mine ? 'var(--you)' : 'var(--foe)';
    const phases = p.phases.filter(q => q.slot !== 'other');
    const lanes = [];
    for (const q of phases) {                                    // units that overlap in time get their own line
      const room = Math.max(x(q.end), x(q.start) + 46 + q.name.length * 15);
      let i = lanes.findIndex(e => e < x(q.start) - 4);
      if (i < 0) { i = lanes.length; lanes.push(0); }
      lanes[i] = room; q.row = i;
    }
    const height = 28 + Math.max(1, lanes.length) * 28 + (p.tcs.some(t => t > 60) ? 14 : 0);
    AGES.forEach(([a, n], i) => {
      const from = a === 'dark' ? 0 : p.ages[a], to = AGES.slice(i + 1).map(([b]) => p.ages[b]).find(v => v != null) ?? end;
      if (from == null) return;
      parts.push(h('rect', { x: x(from), y, width: Math.max(0, x(to) - x(from)), height: height - 4, fill: `var(--${a}-age)` }));
      if (x(to) - x(from) > 74) parts.push(h('text', { x: x(from) + 6, y: y + 17, 'font-size': 13, style: 'fill:var(--soft)' }, `${n} ${from ? clock(from) : ''}`));
    });
    p.tcs.filter(t => t > 60).slice(0, 6).forEach((t, i) => parts.push(h('g', { 'data-tip': `${clock(t)} 下第 ${i + 2} 座 TC` }, h('rect', { x: x(t) - 7, y: y + height - 22, width: 15, height: 18, fill: 'transparent' }), h('path', { d: `M${x(t)} ${y + height - 19}l6 6v7h-12v-7z`, fill: color }))));
    for (const q of phases) {
      const qy = y + 24 + q.row * 28;
      const image = pic(q.name);
      parts.push(h('g', { 'data-tip': `${q.name} ${q.count} 隻\n${clock(q.start)}～${clock(q.end)}` },
        h('rect', { x: x(q.start), y: qy + 9, width: Math.max(4, x(q.end) - x(q.start)), height: 7, rx: 3, fill: color }),
        image.tagName === 'IMG' ? h('image', { href: image.getAttribute('src'), x: x(q.start), y: qy, width: 24, height: 24 }) : '',
        h('text', { x: x(q.start) + 28, y: qy + 8, 'font-size': 12.5, style: 'font-weight:600;paint-order:stroke;stroke:var(--sheet);stroke-width:3px' }, `${q.name} ${q.count}`)));
    }
    parts.push(h('text', { x: 0, y: y + 20, 'font-size': 15, style: 'font-weight:700' }, mine ? (d.file ? '你' : '高手') : '對手'), h('text', { x: 0, y: y + 38, 'font-size': 13, style: 'fill:var(--soft)' }, p.civ_name));
    y += height + 8;
  }
  const curves = [];
  for (const [key, name, tall] of [['vils', '村民數', 80], ['bank', '手上資源', 80]]) {
    const top = Math.max(10, ...people.flatMap(p => (p[key] || []).filter(v => v != null)));
    const base = y + tall + 14;
    parts.push(h('text', { x: 0, y: y + 26, 'font-size': 14, style: 'font-weight:700' }, name), h('text', { class: 't', x: 0, y: y + 44, 'font-size': 12 }, `最高 ${Math.round(top)}`), h('line', { x1: LEFT, x2: W - 8, y1: base, y2: base, stroke: 'var(--line)' }));
    for (const p of people) {
      const pts = (p[key] || []).map((v, i) => v == null ? null : `${x(i * d.step).toFixed(1)},${(base - v / top * tall).toFixed(1)}`).filter(Boolean);
      parts.push(h('polyline', { points: pts.join(' '), fill: 'none', stroke: p === me ? 'var(--you)' : 'var(--foe)', 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-dasharray': p === me ? null : '6 3' }));
    }
    curves.push(key);
    y = base + 14;
  }
  for (const p of people) {                                      // who gathered what: four bands, always food, wood, gold, stone from the bottom
    const rows = p.alloc || [], tall = 74, base = y + tall + 14, most = Math.max(20, ...people.flatMap(q => (q.alloc || []).map(a => a.reduce((s, v) => s + v, 0))));
    const every = Math.max(1, Math.ceil(rows.length / 220)), pts = rows.map((a, i) => [i * d.step, a]).filter((_, i) => i % every === 0);
    parts.push(h('text', { x: 0, y: y + 26, 'font-size': 14, style: 'font-weight:700' }, `${p === me ? (d.file ? '你' : '高手') : '對手'}派工`), h('text', { class: 't', x: 0, y: y + 44, 'font-size': 12 }, '食木金石'));
    RES.forEach(([c], k) => {
      const low = a => a.slice(0, k).reduce((s, v) => s + v, 0), at = (t, v) => `${x(t).toFixed(1)},${(base - v / most * tall).toFixed(1)}`;
      if (pts.some(([, a]) => a[k])) parts.push(h('polygon', { points: [...pts.map(([t, a]) => at(t, low(a) + a[k])), ...pts.slice().reverse().map(([t, a]) => at(t, low(a)))].join(' '), fill: `var(--${c})`, stroke: 'var(--sheet)', 'stroke-width': .8 }));
    });
    y = base + 14;
  }
  for (let t = 0; t <= end; t += step) parts.unshift(h('line', { x1: x(t), x2: x(t), y1: top, y2: y, stroke: 'var(--hair)' }));
  for (let t = 0; t <= end; t += step) parts.push(h('text', { class: 't', x: x(t), y: 16, 'font-size': 13, 'text-anchor': t ? 'middle' : 'start' }, clock(t)));
  for (const m of d.moments) if (m.kind === 'fight') parts.push(h('path', { d: `M${x(m.t + 45)} ${y - 2}l5 6-5 6-5-6z`, fill: 'var(--ink)', 'data-tip': `${clock(m.t)} ${m.title}` }));
  const head = h('g', {}, h('line', { x1: 0, x2: 0, y1: top - 4, y2: y, stroke: 'var(--ink)', 'stroke-width': 2 }), h('path', { d: `M-6 ${top - 10}h12l-6 8z`, fill: 'var(--ink)' }));
  const svg = h('svg', { viewBox: `0 0 ${W} ${y + 14}`, 'data-plot': '', role: 'img', 'aria-label': '這場的時間線' }, parts, head);
  const readout = h('div', { class: 'row small num', style: 'min-height:1.7em;gap:22px' });
  const at = (p, key, t) => p[key]?.[Math.min(p[key].length - 1, Math.floor(t / d.step))] ?? '';
  const timeOf = e => { const r = svg.getBoundingClientRect(); return Math.max(0, Math.min(end, ((e.clientX - r.left) / r.width * W - LEFT) / (W - LEFT - 8) * end)); };
  svg.addEventListener('pointermove', e => { if (e.target.closest('[data-tip]')) return; const t = timeOf(e); tip.show(`${clock(t)}\n` + people.map(p => `${p === me ? (d.file ? '你' : '高手') : '對手'}：${at(p, 'vils', t)} 村，手上 ${at(p, 'bank', t)}`).join('\n'), e.clientX, e.clientY); });
  svg.addEventListener('pointerleave', () => tip.hide());
  svg.addEventListener('click', e => jump(timeOf(e)));
  const move = t => {
    head.setAttribute('transform', `translate(${x(Math.min(t, end))} 0)`);
    readout.replaceChildren(h('b', { style: 'font-size:1.15rem' }, clock(t)), ...people.map(p => { const a = at(p, 'alloc', t); return h('span', { style: `color:var(--${p === me ? 'you' : 'foe'})` }, `${p === me ? (d.file ? '你' : '高手') : '對手'} ${at(p, 'vils', t)} 村，手上 ${at(p, 'bank', t)}` + (a ? `，食 ${a[0]} 木 ${a[1]} 金 ${a[2]} 石 ${a[3]}` : '') + (p.farmers ? (laid => laid ? `，${farmText([laid, Math.min(laid, at(p, 'farmers', t))])}` : '')((p.farms || []).filter(x => x <= t).length) : '')); }));
  };
  return { move, el: h('figure', { class: 'flow' }, readout, svg, h('div', { class: 'key small', style: 'margin-top:8px' }, h('span', {}, h('i', { style: 'width:22px;height:4px;background:var(--you)' }), d.file ? '你' : '高手'), h('span', {}, h('i', { style: 'width:22px;height:0;border-top:4px dashed var(--foe)' }), d.players.length > 2 ? '離你最近的對手' : '對手'), RES.map(([c, n]) => h('span', {}, h('i', { class: c, style: 'width:14px;height:14px;border-radius:3px' }), n)), h('span', { class: 'soft' }, '房子是加蓋 TC，菱形是雙方損失較多的一波。派工是從指令推算，村民後來被打跑或拉走就會有誤差'))) };
}

// ---- the small map --------------------------------------------------------------------------------------------------

export function minimap(d) {
  if (!d.size || !d.players.some(p => p.places?.length)) return null;
  const S = d.size, me = d.players.find(p => p.n === d.me), at = (x, y) => [(x + y) / 2, (y - x + S) / 2];   // turned like the map in the game: tile 0,0 is the left corner
  const tone = p => p.n === d.me ? ['var(--you)', 1] : p.n === d.foe ? ['var(--foe)', 1] : p.team === me.team ? ['var(--you)', .45] : ['var(--foe)', .45];
  const all = h('g'), u = S / 100;
  const svg = h('svg', { viewBox: `-2 -2 ${S + 4} ${S + 4}`, role: 'img', 'aria-label': '雙方建築的位置', class: 'minimap' }, h('path', { d: `M0 ${S / 2}L${S / 2} 0L${S} ${S / 2}L${S / 2} ${S}Z`, fill: 'var(--sunk)', stroke: 'var(--line)', 'stroke-width': u * .5 }), all);
  const draw = t => all.replaceChildren(...[...d.players].sort((a, b) => tone(a)[1] - tone(b)[1]).flatMap(p => {
    const [color, opacity] = tone(p), who = p.n === d.me ? (d.file ? '你' : '高手') : p.n === d.foe ? '對手' : p.team === me.team ? '隊友' : '敵方隊友';
    const start = p.pos ? [[0, 'tc', '城鎮中心', p.pos[0], p.pos[1]]] : [];
    return [...start, ...p.places.filter(b => b[0] > 5 || b[1] !== 'tc')].filter(b => b[0] <= t).sort((a, b) => (a[1] === 'house' ? 0 : 1) - (b[1] === 'house' ? 0 : 1)).map(([when, kind, name, bx, by]) => {
      const [x, y] = at(bx, by), fresh = t - when < 120 && when > 5;
      if (kind === 'house') return h('circle', { cx: x, cy: y, r: u * .8, fill: color, opacity: opacity * .4 });
      const r = u * { tc: 3, castle: 2.8, army: 2, tower: 1.4 }[kind];
      const shape = kind === 'castle' ? h('path', { d: `M${x} ${y - r * 1.3}L${x + r * 1.3} ${y}L${x} ${y + r * 1.3}L${x - r * 1.3} ${y}Z` }) : kind === 'tc' ? h('circle', { cx: x, cy: y, r }) : h('rect', { x: x - r, y: y - r, width: r * 2, height: r * 2 });
      for (const [k, v] of Object.entries({ fill: color, opacity, stroke: fresh ? 'var(--ink)' : 'var(--sheet)', 'stroke-width': u * (fresh ? .9 : .4), 'data-tip': `${who} ${clock(when)} ${name}` })) shape.setAttribute(k, v);
      return shape;
    });
  }));
  return { move: draw, el: h('figure', { class: 'where' }, svg, h('div', { class: 'key small' }, h('span', {}, h('i', { style: 'width:13px;height:13px;border-radius:50%;background:var(--ink)' }), 'TC'), h('span', {}, h('i', { style: 'width:12px;height:12px;background:var(--ink);transform:rotate(45deg)' }), '城堡'), h('span', {}, h('i', { style: 'width:12px;height:12px;background:var(--ink)' }), '產兵建築、箭塔'), h('span', { class: 'soft' }, '黑框是兩分鐘內剛下的。被拆掉的資料看不出來，仍會留著'))) };
}

// The economy behind an army, as people and as what was paid.
export function economy(e, other) {
  if (!e) return '';
  const list = v => RES.map(([, n], i) => v[i] ? `${n} ${v[i]}` : '').filter(Boolean).join('　');
  const off = other ? RES.map(([, n], i) => [n[0], Math.round((e.share[i] - other.share[i]) * e.total)]).filter(([, v], i) => Math.abs(e.share[i] - other.share[i]) >= .05) : [];
  const wants = e.need?.map((v, i) => v ? `${RES[i][1]} ${Math.ceil(v)}` : '').filter(Boolean).join('、');
  return h('div', { class: 'eco' }, h('div', { class: 'stackbar' }, RES.map(([c, n], i) => e.posts[i] ? h('div', { class: c, style: `flex:${e.share[i]}`, 'data-tip': `${n} ${Math.round(e.share[i] * 100)}%` }, e.share[i] > .05 ? e.posts[i] : '') : '')),
    h('p', { class: 'small' }, h('b', {}, `${e.total} 人採集：`), list(e.posts)), h('p', { class: 'small soft' }, `實際花費 ${RES.map(([, n], i) => e.paid[i] >= .01 ? `${n} ${Math.round(e.paid[i] * 100)}%` : '').filter(Boolean).join('、')}`, wants ? `。一座${e.maker}不停出約要${wants}人` : ''),
    off.length ? h('p', { class: 'small', style: 'color:var(--you);font-weight:700' }, `同樣人數下，你比高手${off.map(([n, v]) => `${n}${v > 0 ? '多' : '少'} ${Math.abs(v)} 人`).join('、')}`) : '');
}
