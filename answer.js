// What to make against what is across: pick the enemy's unit, read the answer; then be asked about the ones that keep winning.
import { h, get, pic, emblem, seg } from './kit.js';

const KINDS = [['foot', '走路射箭', '戰矛擋在前面，或騎兵一次多隻貼上去；到城後頭車。戳兵和裝甲不要單獨追。'], ['mounted', '騎馬射箭', '戰矛和弩兵。戳兵追不到，騎士也很難貼上去。'],
  ['cavalry', '騎兵', '戳兵最便宜，放在弩兵前面；有駱駝就出駱駝，貴的騎兵可以招降。'], ['infantry', '步兵', '弩兵邊退邊射，帝王有火槍就出火槍。戳兵和肉馬正面打不過。'],
  ['camel', '駱駝', '戳兵、弩兵或步兵。不要再出騎兵。'], ['elephant', '大象', '戳兵加成最高，僧侶招降一隻就賺。'], ['siege', '攻城器', '騎士或肉馬繞過去拆；衝車不怕箭，要用近戰拆。'], ['other', '僧侶', '肉馬最快，戰矛和弓兵先點掉。']];
const SUPPORT = new Set(['monk', 'mangonel', 'scorpion', 'bombard']);
let saved = {};
try { saved = JSON.parse(localStorage.getItem('answer') || '{}'); } catch { /* private window */ }
const keep = change => { saved = { ...saved, ...change }; try { localStorage.setItem('answer', JSON.stringify(saved)); } catch { /* not kept */ } };

export async function answers(page, home, [civPart, unitPart]) {
  const v = await get('answers');
  const mine = [...new Set(home.drills.map(d => d.civ))].filter(id => v.civs.some(c => c.id === id));
  const civ = v.civs.find(c => c.id === Number(civPart)) || v.civs.find(c => c.id === saved.civ) || v.civs.find(c => c.id === mine[0]) || v.civs[0];
  const can = new Set(civ.can), slot = k => v.units.findIndex(u => u.k === k);
  const picked = decodeURIComponent(unitPart || '') || v.met[0]?.k || 'archer';
  const foe = v.units.find(u => u.k === picked) || v.units[0], met = v.met.find(m => m.k === foe.k);
  keep({ civ: civ.id });
  const link = (c, k) => `#/answer/${c}/${encodeURIComponent(k)}`;
  const rows = k => (v.rows[k] || []).filter(r => can.has(r[0])).map(([i, s, why, fact, trade]) => ({ ...v.units[i], s, why: v.text[why], fact: fact < 0 ? '' : v.text[fact], trade: trade || null }));
  const trade = t => t ? h('span', { class: 'small soft num', 'data-tip': `高手 1v1，雙方投入差不多的 ${t[0]} 波` }, `每虧 100 換掉 ${t[1]}`) : '';
  const card = (r, first) => h('div', { class: 'answer-card' + (first ? ' first' : '') }, pic(r.name), h('div', {}, h('div', { class: 'row', style: 'gap:4px 12px' }, h('b', {}, r.name), r.late ? h('span', { class: 'small soft' }, '帝王才有') : '', trade(r.trade)), h('p', {}, r.why + '。', r.fact ? h('span', { class: 'soft' }, ` ${r.fact}。`) : '')));
  const all = rows(foe.k), good = all.filter(r => r.s > 0), main = good.filter(r => !SUPPORT.has(r.k)).slice(0, 4), side = good.filter(r => SUPPORT.has(r.k)).slice(0, 3), bad = all.filter(r => r.s < 0 && !SUPPORT.has(r.k)).reverse().slice(0, 4);
  const pickFoe = (u, extra) => h('a', { class: 'pick', href: link(civ.id, u.k), 'aria-current': u.k === foe.k ? 'true' : null }, pic(u.name, 's'), h('span', {}, u.name), extra ? h('span', { class: 'small soft num' }, extra) : '');
  const list = h('div', { class: 'picks' });
  const draw = () => {
    const word = search.value.trim(), other = v.civs.find(c => c.id === Number(foeCiv.value));
    const found = word ? v.units.filter(u => u.name.includes(word)) : other ? other.can.map(i => v.units[i]).sort((a, b) => b.k.startsWith('u:') - a.k.startsWith('u:')) : null;
    list.replaceChildren(...(found ? [h('div', { class: 'row', style: 'gap:8px' }, found.length ? found.map(u => pickFoe(u)) : h('p', { class: 'soft' }, '找不到，換個字試試。'))]
      : [v.met.length ? h('h3', {}, '你最常打輸的') : '', h('div', { class: 'row', style: 'gap:8px' }, v.met.filter(m => m.lost > 0).slice(0, 12).map(m => pickFoe(v.units[slot(m.k)], `${m.n} 波虧 ${m.lost}`))),
        ...KINDS.map(([k, name]) => [k, name, v.units.filter(u => u.group === k)]).filter(x => x[2].length).map(([, name, us]) => h('details', { open: us.some(u => u.k === foe.k) && !v.met.some(m => m.k === foe.k && m.lost) ? true : null }, h('summary', {}, name, h('span', { class: 'soft small' }, ` ${us.length} 種`)), h('div', { class: 'row', style: 'gap:8px;margin-top:8px' }, us.map(u => pickFoe(u)))))]));
  };
  const search = h('input', { type: 'search', placeholder: '打兵名，例如 突騎', 'aria-label': '找對面的兵', oninput: draw });
  const foeCiv = h('select', { 'aria-label': '對面的文明', onchange: draw }, h('option', { value: '' }, '或選對面文明'), v.civs.map(c => h('option', { value: c.id }, c.name)));
  const myCiv = h('select', { 'aria-label': '我的文明', onchange: e => { location.hash = link(e.target.value, foe.k); } }, v.civs.map(c => h('option', { value: c.id, selected: c.id === civ.id ? true : null }, c.name)));
  const kind = KINDS.find(k => k[0] === foe.group);
  page.replaceChildren(h('div', { class: 'stack' },
    h('div', { class: 'row between' }, h('h1', {}, '對面出這個，我出什麼'), h('div', { class: 'row', style: 'gap:8px' }, h('span', { class: 'soft' }, '我用'), ...mine.map(id => h('a', { class: 'pick', href: link(id, foe.k), 'aria-current': id === civ.id ? 'true' : null }, emblem(id, 's'), v.civs.find(c => c.id === id).name)), myCiv)),
    h('div', { class: 'answer-grid' },
      h('section', { class: 'focus answer-main', 'aria-live': 'polite' }, h('div', { class: 'row', style: 'gap:16px' }, pic(foe.name), h('div', {}, h('h2', {}, `對面出${foe.name}`), h('p', { class: 'soft small' }, kind ? kind[1] : ''))),
        met?.n ? h('p', { class: 'answer-me' }, `你近三個月遇到 ${met.n} 波，虧了 ${met.lost} 波。`, met.with.length ? `虧的時候你主力是${met.with.map(([k, n]) => `${v.units[slot(k)]?.name || k} ${n} 波`).join('、')}。` : '') : '',
        h('h3', {}, `${civ.name}出這個`), main.length ? main.map((r, i) => card(r, !i)) : h('p', {}, `${civ.name}沒有專門剋他的主力。${kind ? kind[2] : ''}`),
        side.length ? [h('h3', {}, '再搭這個'), ...side.map(r => card(r))] : '', bad.length ? [h('h3', { class: 'late' }, '不要拿這個當主力'), ...bad.map(r => card(r))] : ''),
      h('section', { class: 'sheet' }, h('h2', {}, '對面出什麼'), h('div', { class: 'row', style: 'gap:8px;margin:10px 0 14px' }, search, foeCiv), list)),
    h('section', { class: 'sheet' }, h('h2', {}, '不認識的兵，先看是哪一類'), h('dl', { class: 'kinds' }, KINDS.flatMap(([, name, say]) => [h('dt', {}, name), h('dd', {}, say)]))),
    ask(v, civ, rows),
    h('p', { class: 'soft small' }, '依據是遊戲裡的兵種說明、加成傷害和護甲（攻防升級照城堡時代算），再看高手 1v1 的交戰。剋制只是一部分：雙方兵力差不多時，說明寫「會輸」的一邊只換得稍差，兵少一截的時候剋制救不回來。')));
  draw();
}

// Ten quick questions, more often about what the user keeps losing to.
function ask(v, civ, rows) {
  const box = h('section', { class: 'sheet' }), shuffle = a => a.map(x => [Math.random(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
  const plain = k => !SUPPORT.has(k);
  const pool = v.units.map(u => ({ u, r: rows(u.k).filter(r => plain(r.k)) })).filter(x => x.r.some(r => r.s >= 2) && x.r.filter(r => r.s <= -2).length >= 2);
  const weight = x => 1 + 3 * (v.met.find(m => m.k === x.u.k)?.lost || 0) + (v.met.some(m => m.k === x.u.k) ? 2 : 0);
  let n = 0, right = 0, last = null;
  const start = () => { n = 0; right = 0; box.classList.add('asking'); next(); };
  const next = () => {
    if (n === 10) box.classList.remove('asking');
    if (n === 10) return box.replaceChildren(h('h2', {}, `10 題對 ${right} 題`), h('button', { class: 'btn main', type: 'button', onclick: start }, '再來 10 題'));
    const from = pool.filter(x => x !== last), total = from.reduce((s, x) => s + weight(x), 0);
    let at = Math.random() * total;
    const q = last = from.find(x => (at -= weight(x)) <= 0) || from[0];
    const best = q.r[0], options = shuffle([best, ...shuffle(q.r.filter(r => r.s <= -2)).slice(0, 3)]);
    n += 1;
    const note = h('div', { 'aria-live': 'polite' });
    const buttons = options.map(o => h('button', { class: 'pick big', type: 'button', onclick: () => {
      if (o === best) right += 1;
      buttons.forEach((b, i) => { b.disabled = true; b.classList.add(options[i] === best ? 'right' : options[i] === o ? 'wrong' : 'rest'); });
      note.replaceChildren(h('p', {}, h('b', {}, o === best ? '對。' : `要出${best.name}。`), ` ${best.why}。`, o === best ? '' : ` ${o.name}：${o.why}。`), h('button', { class: 'btn main', type: 'button', onclick: next }, n === 10 ? '看結果' : '下一題'));
      note.querySelector('button').focus();
    } }, pic(o.name, 's'), o.name));
    box.replaceChildren(h('div', { class: 'row between' }, h('h2', {}, '考我'), h('span', { class: 'soft num' }, `第 ${n} 題，對 ${right}`)), h('div', { class: 'row', style: 'gap:14px;margin:14px 0' }, pic(q.u.name), h('p', { class: 'ask' }, `你是${civ.name}，對面主力是${q.u.name}。出什麼？`)), h('div', { class: 'row', style: 'gap:10px;margin-bottom:12px' }, buttons), note);
  };
  if (pool.length < 4) return '';
  box.append(h('h2', {}, '考我'), h('p', { class: 'soft' }, `用${civ.name}答 10 題，你常打輸的兵會比較常出現。`), h('button', { class: 'btn main', type: 'button', onclick: start }, '開始'));
  return box;
}
