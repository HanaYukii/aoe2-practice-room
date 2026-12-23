// Building blocks shared by every page.
export let icons = {};
export const setIcons = names => { icons = names; };

const SVG = new Set(['svg', 'g', 'rect', 'line', 'path', 'circle', 'text', 'polyline', 'polygon', 'image', 'title', 'defs', 'clipPath']);

export function h(tag, attrs = {}, ...children) {
  const node = SVG.has(tag) && tag !== 'title' ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  }
  node.append(...children.flat(5).filter(c => c != null && c !== '' && c !== false));
  return node;
}

// The public copy of the pages has no program behind it: data are files, and choices and notes stay in this browser.
export const fixed = 'static' in document.documentElement.dataset;
const own = (key, empty) => { try { return JSON.parse(localStorage.getItem('practice-' + key)) ?? empty; } catch { return empty; } };
const keep = (key, value) => { try { localStorage.setItem('practice-' + key, JSON.stringify(value)); } catch { /* private window */ } return value; };

const kept = new Map();
export async function get(name, fresh) {
  if (fixed && name === 'notes') return own('notes', []);
  if (fresh || !kept.has(name)) {
    const response = await fetch(fixed ? `api/${name}.json` : 'api/' + name);
    if (fixed && !response.ok) throw new Error('這場沒有放上來');
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || '讀不到資料');
    if (fixed && name === 'state') data.choices = own('choices', {});
    if (fresh) return data;
    kept.set(name, data);
  }
  return kept.get(name);
}
get.clear = () => kept.clear();
export const post = async (url, data) => fixed ? (url.endsWith('note') ? keep('notes', [...own('notes', []), data]) : keep('choices', { ...own('choices', {}), ...data })) : fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }).then(r => { if (!r.ok) throw new Error('沒有存成功'); return r.json(); });

export const clock = t => t == null ? '' : `${Math.floor(Math.round(t) / 60)}:${String(Math.round(t) % 60).padStart(2, '0')}`;
export const span = t => t < 90 ? `${Math.round(t)} 秒` : `${Math.floor(t / 60)} 分 ${String(Math.round(t % 60)).padStart(2, '0')} 秒`;
export const when = (start, short) => { const d = new Date(start * 1000); return `${d.getMonth() + 1}/${d.getDate()}` + (short ? '' : ` ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`); };
export const resultWord = won => won == null ? '結果不明' : won ? '勝' : '敗';

// A step's name leads to its picture: 下第二座馬廄, 首排騎士 and 一木 all show the thing itself.
export const bare = name => name.replace(/^(下|首排)/, '').replace(/^第[二三四]座\s*/, '').trim();
export function pic(name, size = '') {
  const file = icons[bare(name).replace('矛兵', '戰矛')] || icons[name];
  if (file) return h('img', { class: 'pic ' + size, src: 'icons/' + file, alt: '', loading: 'lazy' });
  const age = { 點封: '封', 到封: '封', 點城: '城', 到城: '城', 點帝: '帝', 到帝: '帝', 開始挖金: 'gold', 開始挖石: 'stone' }[name];
  if (age?.length > 1) return h('img', { class: 'pic ' + size, src: `icons/${age}.png`, alt: '' });
  return h('span', { class: 'nopic ' + size, 'aria-hidden': 'true' }, age || bare(name)[0]);
}
export const emblem = (civ, size = '') => h('img', { class: 'emblem ' + size, src: `icons/civ-${civ}.png?2`, alt: '' });
export const unit = name => name ? h('span', { class: 'unit' }, pic(name), name) : h('span', { class: 'unit none' }, '少量或沒有');
export const chip = (href, text) => h('a', { class: 'chip', href }, text);

export function seg(options, value, pick) {
  const box = h('div', { class: 'seg', role: 'group' });
  const mark = v => box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v));
  box.append(...options.map(([v, name]) => h('button', { type: 'button', 'data-v': v, onclick: () => pick(v, mark) }, name)));
  mark(value);
  return box;
}

const box = document.getElementById('tip');
export const tip = {
  show(text, x, y) {
    box.textContent = text; box.hidden = false;
    const r = box.getBoundingClientRect();
    box.style.left = Math.max(6, Math.min(x + 14, innerWidth - r.width - 8)) + 'px';
    box.style.top = (y + 18 + r.height > innerHeight ? y - r.height - 12 : y + 18) + 'px';
  },
  hide() { box.hidden = true; },
};
addEventListener('pointermove', e => { const t = e.target.closest?.('[data-tip]'); if (t) tip.show(t.dataset.tip, e.clientX, e.clientY); else if (!e.target.closest?.('[data-plot]')) tip.hide(); });
addEventListener('focusin', e => { const t = e.target.closest?.('[data-tip]'); if (t) { const r = t.getBoundingClientRect(); tip.show(t.dataset.tip, r.left, r.bottom); } });
addEventListener('focusout', () => tip.hide());
