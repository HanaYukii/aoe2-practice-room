import { farmText, spare } from './charts.js';
import { h, clock, span, pic, emblem, unit, seg, when, resultWord, fixed } from './kit.js';

const RATE = 1.7;                      // how much faster game time runs than real time in ranked games

// ---- playing along with the strong players' script ----------------------------------------------------------------

// Several openings: pick one, so the script is one plan from start to end.
export function coachAny(name, scripts, fallback, practice) {
  if (!scripts.length) return coach(name, fallback, practice);
  const holder = h('div'), last = sessionStorage.getItem('route');
  let current = scripts.find(s => s.title === last) || scripts[0];
  const draw = () => { document.dispatchEvent(new Event('leave')); sessionStorage.setItem('route', current.title); holder.replaceChildren(coach(`${name}，${current.title}`, current.steps, practice)); };
  const bar = h('div', { class: 'row' }, h('span', { class: 'soft' }, '練哪一套'), seg(scripts.map(s => [s.key, `${s.title}（${s.n} 場）`]), current.key, (k, mark) => { current = scripts.find(s => s.key === k); mark(k); draw(); }));
  draw();
  return h('div', { class: 'stack' }, bar, holder);
}

export function coach(name, script, practice) {
  if (!script.length) return h('p', { class: 'empty' }, '高手場數還不夠，排不出一套大家都這樣做的順序。');
  let t = 0, last = null, timer = null, spoken = -1, voice = true, lead = 10;
  const time = h('div', { class: 'clock' }, '0:00');
  const step = h('div', { class: 'step' }), info = h('p', {}), next = h('p', { class: 'soft' });
  const start = h('button', { class: 'btn', type: 'button', onclick: () => timer ? pause() : go() }, '開始');
  const items = script.map(s => h('li', {}, h('span', { class: 'num' }, clock(s.t)), pic(s.icon || s.name), h('span', {}, s.name), h('span', { class: 'num soft small', 'data-tip': '高手這時候的村民：食／木／金／石' }, s.alloc ? `${s.vils} 村 ${s.alloc.join('／')}${s.farms?.[0] ? `，田 ${s.farms[0]}` : ''}${spare(s) ? `，${spare(s)} 人在蓋或還沒派` : ''}` : `${s.vils} 村`)));
  const list = h('ol', { class: 'up scroll' }, items);
  const wake = { lock: null };
  const say = text => { if (!voice || !('speechSynthesis' in window)) return; const u = new SpeechSynthesisUtterance(text); u.lang = 'zh-TW'; u.rate = 1.15; const v = speechSynthesis.getVoices().find(v => v.lang === 'zh-TW' && /Natural|Online|HsiaoChen|Google/.test(v.name)) || speechSynthesis.getVoices().find(v => v.lang === 'zh-TW'); if (v) u.voice = v; speechSynthesis.speak(u); };
  const draw = () => {
    time.textContent = clock(t);
    const i = script.findIndex(s => s.t > t), at = i < 0 ? script.length - 1 : i, s = script[at];
    if (step.dataset.i !== String(at)) {
      step.dataset.i = at;
      step.replaceWith(Object.assign(step, { textContent: s.name }));
      info.textContent = `${clock(s.t)}，那時 ${s.vils} 村` + (s.alloc ? `：食 ${s.alloc[0]}、木 ${s.alloc[1]}、金 ${s.alloc[2]}、石 ${s.alloc[3]}${spare(s) ? `、在蓋或還沒派 ${spare(s)}` : ''}` : '') + (s.farms?.[0] ? `，${farmText(s.farms)}` : '');
      next.textContent = script[at + 1] ? `再來 ${clock(script[at + 1].t)} ${script[at + 1].name}` : '最後一步';
      items.forEach((li, k) => { li.className = k < at ? 'done' : k === at ? 'now-is' : ''; });
      list.scrollTop = Math.max(0, items[at].offsetTop - list.offsetTop - 120);
    }
    script.forEach((x, k) => { if (k > spoken && x.t - lead <= t && t > 0) { spoken = k; if (timer) say(`${x.name}，${x.vils}村`); } });
  };
  const tick = () => { const n = performance.now(); t += (n - last) / 1000 * RATE; last = n; draw(); if (t > script.at(-1).t + 30) pause(); };
  const go = async () => { last = performance.now(); timer = setInterval(tick, 200); start.textContent = '暫停'; root.classList.add('running'); try { wake.lock = await navigator.wakeLock?.request('screen'); } catch { /* the timer works without it */ } };
  const pause = () => { clearInterval(timer); timer = null; start.textContent = t ? '繼續' : '開始'; root.classList.remove('running'); wake.lock?.release(); wake.lock = null; };
  const shift = s => { t = Math.max(0, t + s); spoken = script.findLastIndex(x => x.t - lead <= t); draw(); };
  const reset = () => { pause(); t = 0; spoken = -1; start.textContent = '開始'; draw(); };
  const key = e => { if (/INPUT|TEXTAREA|BUTTON|SELECT/.test(e.target.tagName)) return; if (e.code === 'Space') { e.preventDefault(); start.click(); } if (e.key === 'ArrowLeft') shift(-5); if (e.key === 'ArrowRight') shift(5); };
  addEventListener('keydown', key);
  document.addEventListener('leave', () => { pause(); removeEventListener('keydown', key); }, { once: true });
  const root = h('div', { class: 'coach' },
    h('div', { class: 'stack' }, h('div', { class: 'now' }, h('div', { class: 'row between' }, time, h('p', { class: 'soft small' }, name)), step, info, next,
      h('div', { class: 'row', style: 'margin-top:22px' }, start, h('button', { class: 'btn', type: 'button', onclick: () => shift(-5) }, '慢 5 秒'), h('button', { class: 'btn', type: 'button', onclick: () => shift(5) }, '快 5 秒'), h('button', { class: 'btn', type: 'button', onclick: reset }, '重來'))),
      h('div', { class: 'row' }, h('label', { class: 'row', style: 'gap:8px' }, h('input', { type: 'checkbox', checked: '', onchange: e => { voice = e.target.checked; if (!voice) speechSynthesis?.cancel(); } }), '念出下一步'),
        h('label', { class: 'row', style: 'gap:8px' }, '提早', h('select', { onchange: e => { lead = Number(e.target.value); } }, [5, 10, 20].map(v => h('option', { value: v, selected: v === lead ? '' : null }, `${v} 秒`))), '念')),
      h('p', { class: 'soft' }, '開一場單人對電腦（遊戲速度選 1.7），遊戲開始的那一刻按開始。' + (fixed ? '' : '打完存錄影，這裡會自動和高手對照。') + '空白鍵可以暫停，左右鍵微調。'),
      practice?.length ? h('section', {}, h('h2', {}, '你的單練紀錄'), practice.map(p => attempt(p))) : ''),
    h('section', { class: 'sheet' }, h('h2', {}, '整套順序'), list));
  draw();
  return root;
}

function attempt(p) {
  const steps = p.steps.filter(s => s.me != null), good = steps.filter(s => s.me <= s.hi + 15);
  const late = steps.filter(s => s.me > s.hi + 15).sort((a, b) => (b.me - b.hi) - (a.me - a.hi))[0];
  return h('a', { class: 'game', href: `#/games/${p.id}`, style: 'grid-template-columns:8px 1fr auto' }, h('span', { class: 'bar' }), h('span', {}, h('b', {}, `${steps.length} 步裡 ${good.length} 步跟上高手`), h('br'), h('span', { class: 'small soft' }, late ? `最慢：${late.name}，晚 ${span(late.me - late.mid)}` : '每一步都在範圍內')), h('span', { class: 'num soft small' }, when(p.start)));
}

// ---- what would a strong player do? ------------------------------------------------------------------------------

export function quiz(list) {
  if (list.length < 4) return h('p', { class: 'empty' }, '這個課題的真實情境還不夠多，等高手對局抓完會變多。');
  let at = 0, right = 0, asked = 0;
  const root = h('div', { class: 'stack' });
  const all = [...new Set(list.flatMap(q => q.answer.map(a => a[0])))];
  const draw = () => {
    const q = list[at % list.length], answer = q.answer.map(a => a[0]);
    const main = answer[0];
    const wrong = all.filter(n => !answer.includes(n) && !q.kept.includes(n)).map(n => [n, Math.sin(at * 97 + n.charCodeAt(0) * 13)]).sort((a, b) => a[1] - b[1]).slice(0, 3).map(x => x[0]);
    const options = [main, ...wrong].map(n => [n, Math.cos(at * 31 + n.charCodeAt(0) * 7)]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
    const after = h('div', { class: 'stack' });
    const grid = h('div', { class: 'options' }, options.map(n => h('button', { type: 'button', 'data-n': n, onclick: e => {
      asked++; if (n === main) right++;
      grid.querySelectorAll('button').forEach(b => { b.disabled = true; if (b.dataset.n === main) b.classList.add('right'); });
      e.currentTarget.classList.add('picked');
      after.replaceChildren(h('div', { class: 'note' }, h('p', {}, `${n === main ? '跟高手一樣。' : `這位高手選了${main}。`}`, q.answer.map(([m, d]) => `${m}在 ${d > 0 ? span(d) + '後' : '同時'}開始排`).join('，') + '。', q.techs.length ? `攻防點了${q.techs.slice(0, 4).map(x => x[0]).join('、')}。` : ''), h('p', { class: 'soft' }, `這場${q.won ? '贏了' : '輸了'}。一場的選擇不是唯一答案，看看後來怎麼打。`)),
        h('div', { class: 'row' }, h('button', { class: 'btn main', type: 'button', onclick: () => { at++; draw(); } }, '下一題'), h('a', { class: 'btn', href: `#/pro/${q.game}/${q.player}/${Math.round(q.t)}` }, '看這場')));
      score.textContent = `和高手一樣 ${right}／${asked}`;
      after.querySelector('button').focus();
    } }, pic(n), n)));
    const score = h('span', { class: 'num soft' }, asked ? `和高手一樣 ${right}／${asked}` : `共 ${list.length} 題`);
    const army = (who, civ, a) => h('div', {}, h('div', { class: 'row', style: 'gap:8px' }, emblem(civ, 's'), h('b', {}, who)), a.length ? h('div', { class: 'row', style: 'margin-top:8px' }, a.map(([n, c]) => h('span', { class: 'unit' }, pic(n), `${n} ${c}`))) : h('p', { class: 'soft' }, '最近五分鐘沒排兵'));
    root.replaceChildren(h('section', { class: 'sheet stack' }, h('div', { class: 'row between' }, h('h2', {}, `${clock(q.t)}，對手開始出${q.foe_unit}。你補什麼？`), score),
      h('div', { class: 'split', style: 'grid-template-columns:1fr 1fr' }, army('你最近五分鐘排的', q.civ, q.army), army('對手最近五分鐘排的', q.foe_civ, q.foe_army)),
      h('p', {}, `${q.age}時代，${q.vils} 村，手上 ${q.bank} 資源。`, q.buildings.length ? `有${q.buildings.map(b => `${b[1]} 座${b[0]}`).join('、')}。` : '還沒有軍事建築。'), grid, after));
  };
  draw();
  return root;
}
