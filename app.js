import { h, get, post, clock, span, pic, emblem, unit, chip, seg, tip, when, icons, resultWord, setIcons, fixed } from './kit.js';
import { flowTable, shares, farmText, spare, workers, timeline, minimap, economy } from './charts.js';
import { coach, coachAny, quiz } from './practice.js';
import { answers } from './answer.js';

const page = document.getElementById('page');
const statusLine = document.getElementById('status');
let choices = {}, built = null, home = null;

// ---- small shared pieces ------------------------------------------------------------------------------------------

const gameLink = (id, t) => `#/games/${id}${t != null ? '/' + Math.round(t) : ''}`;
const proLink = (id, n, t) => `#/pro/${id}/${n}${t != null ? '/' + Math.round(t) : ''}`;
const share = x => Math.round(x * 100) + '%';
const record = x => x.known ? `${x.won} 勝 ${x.known - x.won} 敗` : '';
const planText = p => [p[0], p[1]].filter(Boolean).join('，到城 ');

function choose(change) {
  choices = { ...choices, ...change };
  return post('api/choose', change);
}

async function drillPick(render) {
  const drills = home.drills;
  const current = drills.find(d => d.key === choices.drill) || [...drills].sort((a, b) => Math.max(...b.modes.map(m => m.n_me)) - Math.max(...a.modes.map(m => m.n_me)))[0];
  if (!current) return null;
  const mode = current.modes.some(m => m.mode === choices.mode) ? choices.mode : current.mode;
  // one button per civ; a civ practised on two maps gets a second switch
  const same = drills.filter(d => d.civ === current.civ), civs = [...new Map([...drills].reverse().map(d => [d.civ, d])).values()].reverse();
  const go = d => { choose({ drill: d.key, mode: d.modes.some(m => m.mode === mode) && d.key !== current.key && d.civ === current.civ ? mode : d.mode }); render(); };
  const part = (d, i) => d.name.split('・')[i];
  const bar = h('div', { class: 'row between' },
    h('div', { class: 'drills', role: 'group', 'aria-label': '練習課題' }, civs.map(d =>
      h('button', { type: 'button', 'aria-pressed': d.civ === current.civ, onclick: () => go(d) }, emblem(d.civ, 's'), part(d, 0))), nomadLink()),
    h('div', { class: 'row' }, same.length > 1 ? seg(same.map(d => [d.key, part(d, 1)]), current.key, k => go(same.find(d => d.key === k))) : h('span', { class: 'soft' }, part(current, 1)),
      seg(current.modes.map(m => [m.mode, m.name]), mode, m => { choose({ drill: current.key, mode: m }); render(); })));
  return { bar, drill: current, mode, view: await get(`drill-${current.key}-${mode}`) };
}

const nomadLink = here => home.nomad ? h('button', { type: 'button', 'aria-pressed': Boolean(here), onclick: () => { location.hash = '#/nomad'; } }, pic('碼頭', 's'), '游牧・開局') : '';

const track = list => h('div', { class: 'track' }, list.slice(-14).map(([id, t, value, ok]) =>
  h('a', { href: gameLink(id, t), class: ok ? 'ok' : '', 'data-tip': `${when(id)}\n${ok ? '做到了' : '還沒'}，點開看這一段` }, h('b', { class: 'num' }, value), when(id, true))));

function gameRow(g, here) {
  return h('a', { class: 'game', href: gameLink(g.id), 'aria-current': here ? 'true' : null },
    h('span', { class: 'bar ' + (g.won == null ? '' : g.won ? 'w' : 'l') }),
    h('span', { class: 'who' }, emblem(g.civ, 's'), h('span', { class: 'soft small' }, '對'), g.foe_civ != null ? emblem(g.foe_civ, 's') : ''),
    h('span', { class: 'mid' }, h('b', {}, `${g.civ_name}，${g.map} ${g.kind}`), h('span', { class: 'small soft' }, g.skip ? `${g.skip}，不列入分析` : g.fix || (g.headline ? `${clock(g.headline.t)} ${g.headline.title}` : '沒有明顯要回看的地方'))),
    h('span', { class: 'small', style: 'text-align:right' }, h('span', { class: 'verdict ' + (g.won ? 'w' : g.won === false ? 'l' : '') }, resultWord(g.won)), h('br'), h('span', { class: 'soft num' }, when(g.id, here !== undefined))));
}

// ---- today --------------------------------------------------------------------------------------------------------

async function today() {
  const pick = await drillPick(today);
  if (!pick) return page.replaceChildren(h('p', { class: 'empty' }, '還沒有高手對局可以比較。先執行 python -m tracker.scout 抓一輪。'));
  const { view, bar } = pick, games = await get('games');
  const list = view.advice;
  const now = list.find(a => a.key === choices.focus) || list[0];
  const rest = list.filter(a => a !== now);
  const focus = view.teach ? lesson(view, true) : now
    ? h('section', { class: 'focus' },
        h('p', { class: 'soft' }, '下一場只改這一件'), h('h1', {}, now.title), h('p', {}, now.detail), h('p', { class: 'todo' }, now.todo),
        h('p', { class: 'small soft' }, `最近幾場有沒有做到（目標：${now.goal}）`), track(now.track), now.context ? h('p', { class: 'note', style: 'margin-top:14px' }, now.context) : '',
        h('div', { class: 'row', style: 'margin-top:22px' }, h('a', { class: 'btn main', href: '#/drill/coach' }, '開單機跟練'), h('a', { class: 'btn', href: '#/drill/flow' }, '看高手流程')))
    : h('section', { class: 'focus' }, h('h1', {}, view.n_me < 3 ? view.mode === 'solo' ? '1v1 只看高手怎麼打' : '再打幾場就能比較' : '目前沒有一再重複的落差'),
        h('p', {}, view.n_me < 3 ? view.mode === 'solo' ? '你近期打的是團戰，缺點都在團戰那邊看。' : `${view.name}${view.mode_name}你近 ${home.days / 30} 個月只有 ${view.n_me} 場，至少要 3 場。先看高手怎麼打，或直接跟練。` : '看看高手的開局路線，挑一條來練。'),
        h('div', { class: 'row', style: 'margin-top:20px' }, h('a', { class: 'btn main', href: '#/drill/coach' }, '開單機跟練'), h('a', { class: 'btn', href: '#/drill/flow' }, '看高手流程')));
  page.replaceChildren(h('div', { class: 'stack' }, bar, h('div', { class: 'split' },
    h('div', { class: 'stack' }, focus, view.fixes[0] ? h('div', { class: 'stack', style: 'gap:10px' }, fixCard(view.fixes[0]), view.fixes.length > 1 ? h('a', { href: '#/drill/fix' }, `另外 ${view.fixes.length - 1} 種兵種問題`) : '') : '',
      rest.length ? h('section', {}, h('h2', {}, '接下來可以改的'), h('div', { class: 'stack', style: 'gap:0;margin-top:8px' }, rest.slice(0, 5).map(a =>
        h('div', { style: 'padding:16px 0;border-bottom:1px solid var(--line)' }, h('div', { class: 'row between' }, h('h3', {}, a.title), h('button', { class: 'btn', type: 'button', onclick: () => { choose({ focus: a.key }); scrollTo(0, 0); today(); } }, '改練這個')),
          h('p', {}, a.detail), h('p', {}, h('b', {}, a.todo)), h('div', { class: 'chips', style: 'margin-top:8px' }, a.games.slice(0, 3).map(([id, t, text]) => chip(gameLink(id, t), `${when(id, true)} ${t != null ? clock(t) : ''} ${text}`))))))) : ''),
    h('section', {}, h('div', { class: 'row between' }, h('h2', {}, '最近對局'), h('a', { href: '#/games' }, '全部')),
      h('div', { class: 'sheet', style: 'padding:4px 0;margin-top:10px' }, games.filter(g => g.recent).slice(0, 9).map(g => gameRow(g)))))));
}

// ---- practice ----------------------------------------------------------------------------------------------------

const TABS = [['lesson', '照著打'], ['fix', '兵種怎麼出'], ['flow', '流程'], ['early', '26+2 前期'], ['roman', '簡單規則'], ['basics', '前期細節'], ['timber', '木頭順序'], ['bows', '打弓國'], ['chinese', '簡單規則'], ['pull', '點封到點城'], ['gold', '黃金和買賣'], ['gather', '集結點'], ['guns', '火槍火砲'], ['versus', '看對手'], ['routes', '開局路線'], ['army', '兵種組合'], ['coach', '跟練'], ['quiz', '情境測驗'], ['video', '影片重點'], ['demo', '高手對局']];

async function drill(tab) {
  const pick = await drillPick(() => drill(tab));
  if (!pick) return today();
  const { view, bar } = pick;
  tab ||= view.teach ? 'lesson' : 'flow';
  const tabs = TABS.filter(([k]) => k !== (view.teach ? 'flow' : 'none') && (k !== 'lesson' || view.scripts.length || view.teach) && (k !== 'pull' || view.room) && (k !== 'gold' || view.room && !view.teach) && (k !== 'gather' || view.room) && (k !== 'early' || view.key === 'bur') && (!['roman', 'bows', 'timber'].includes(k) || view.key === 'rom') && (k !== 'basics' || ['rom', 'chi'].includes(view.key)) && (k !== 'chinese' || view.key === 'chi') && (k !== 'guns' || view.key === 'bur' && view.mode === 'team') && (k !== 'video' || view.videos.length));
  if (!tabs.some(([k]) => k === tab)) tab = tabs[0][0];
  const body = h('div', { class: 'stack' });
  const range = view.rating ? `，積分多在 ${Math.round(view.rating.lo)}～${Math.round(view.rating.hi)}` : '';
  page.replaceChildren(h('div', { class: 'stack' }, bar,
    h('div', {}, h('h1', {}, `${view.name}，${view.mode_name}`), h('p', { class: 'soft' }, `高手 ${view.n_pro} 場${range}。${view.teach ? '先學會，不比較你的場。' : view.n_me ? `你近 ${home.days / 30} 個月 ${view.n_me} 場團戰。` : view.mode === 'solo' ? '這頁只看高手，你的分析在團戰。' : `你近 ${home.days / 30} 個月沒打。`}${view.n_pro < 8 ? '高手場數還少，數字先當參考。' : ''}`)),
    h('div', { class: 'tabs', role: 'tablist' }, tabs.map(([k, n]) => h('button', { type: 'button', role: 'tab', 'aria-selected': k === tab, onclick: () => { const to = `#/drill/${k}`; if (location.hash === to) drill(k); else location.hash = to; } }, n))), body));
  const parts = { flow: flowTab, fix: fixTab, versus: versusTab, routes: routesTab, army: armyTab, lesson: v => [lesson(v)], coach: v => [coachAny(v.name, v.scripts, v.rehearsal, v.practice)], quiz: v => [quiz(v.quiz)], demo: demoTab, video: v => [videoList(v.videos)] };
  if (tab === 'pull') return body.replaceChildren(...pullTab(await get(`pull-${view.room}`), view));
  if (tab === 'gather') return body.replaceChildren(...gatherTab(await get('gather'), view));
  if (tab === 'gold') return body.replaceChildren(...goldTab(await get('gold'), view));
  if (tab === 'early') return body.replaceChildren(...earlyTab(await get('early')));
  if (tab === 'chinese') return body.replaceChildren(...chineseTab(await get('chinese')));
  if (tab === 'basics') return body.replaceChildren(...basicsTab(await get('basics')));
  if (tab === 'timber') return body.replaceChildren(...timberTab(await get('timber')));
  if (tab === 'bows') return body.replaceChildren(...bowsTab(await get('bows')));
  if (tab === 'roman') return body.replaceChildren(...romanTab(await get('roman')));
  if (tab === 'guns') return body.replaceChildren(...gunsTab(await get('guns')));
  body.replaceChildren(...(parts[tab] || flowTab)(view).filter(Boolean));
}

// An army that did not suit the opponent: what was across, what to make, why, and what to change, in that order.
function fixCard(f, one) {
  const army = list => h('div', { class: 'row', style: 'gap:6px 18px' }, list.map(([u, n]) => h('span', { class: 'unit' }, pic(u, 's'), `${u} ${n}`)));
  return h('section', { class: 'sheet fix' }, h('div', { class: 'row between' }, h('h2', {}, f.title), h('span', { class: 'soft num' }, one ? `${f.age_name} ${clock(f.t)}` : `${f.age === 'feudal' ? '封建' : '城堡以後'}，${f.n} 場，${record(f)}`)),
    h('dl', {}, h('dt', {}, '對面有什麼'), h('dd', {}, army(f.foe)), h('dt', {}, '你出了什麼'), h('dd', {}, army(f.me), h('p', { class: 'small soft' }, `${one ? '這波' : '平常那波'}你淨少 ${f.lost}，對手淨少 ${f.killed}`)),
      h('dt', {}, '該出什麼'), h('dd', {}, f.make.map((m, i) => h('p', {}, i ? h('span', { class: 'soft' }, '或 ') : '', h('b', { class: i ? '' : 'big' }, unit(m.name)), h('span', { class: 'small' }, `　${m.why}`)))),
      h('dt', {}, '原因'), h('dd', {}, f.why), h('dt', {}, '流程怎麼調'), h('dd', {}, h('ol', {}, f.flow.map(x => h('li', {}, x))))),
    one ? '' : h('div', { class: 'chips' }, f.games.slice(0, 6).map(([id, t, won]) => chip(gameLink(id, t), `${when(id, true)} ${clock(t)} ${resultWord(won)}`))));
}

function fixTab(view) {
  const cost = t => t ? h('span', { class: 'small soft num', 'data-tip': `高手 1v1，雙方投入差不多的 ${t[0]} 波交戰` }, `　每虧 100 換掉 ${t[1]}`) : '';
  return [view.teach || view.mode === 'solo' ? '' : view.n_fixes < 3 ? h('p', { class: 'note' }, `你近 ${home.days / 30} 個月的團戰只有 ${view.n_fixes} 場，還看不出你的兵種問題。朋友局和 10 分鐘內結束的不算。`) : view.fixes.length ? h('div', { class: 'stack' }, view.fixes.map(f => fixCard(f))) : h('p', { class: 'note' }, `看了 ${view.n_fixes} 場，沒有哪波是因為兵種不對才打虧的。`),
    h('section', { class: 'sheet' }, h('h2', {}, '對面出什麼，該出什麼'), h('p', { class: 'soft' }, '城堡時代的情況。「每虧 100 換掉多少」是高手 1v1 交戰時雙方損失的資源，超過 100 就是賺。弓兵類會邊退邊射，數字會偏高。'),
      view.sheet.map(s => h('div', { class: 'fix answer-sheet' }, h('h3', {}, '對面主力是', unit(s.foe)), h('dl', {},
        h('dt', {}, '該出什麼'), h('dd', {}, s.make.map((m, i) => h('p', {}, i ? h('span', { class: 'soft' }, '或 ') : '', h('b', {}, unit(m.name)), cost(m.trade), h('br'), h('span', { class: 'small' }, m.why)))),
        h('dt', {}, '別當主力'), h('dd', {}, s.avoid.map(m => h('p', {}, h('b', {}, unit(m.name)), cost(m.trade), h('br'), h('span', { class: 'small' }, m.why)))),
        h('dt', {}, '流程'), h('dd', {}, h('ol', {}, s.flow.map(x => h('li', {}, x))), s.own_civ ? '' : h('p', { class: 'small soft' }, '這個文明的場次不夠，用所有文明的高手算。')))))),
    view.teach || view.mode === 'solo' ? '' : h('p', { class: 'soft small' }, `看了 ${view.n_fixes} 場團戰。那波打虧，而且大半的兵是打不贏對手主力的，才會列在這裡。哪種兵打不贏，是用高手 1v1 的交戰損失算的。團戰只看離你最近的對手。`)];
}

// What the teaching videos say, each with the moment it is said and whether the recordings agree.
function videoList(notes, topics) {
  const groups = [...new Set(notes.map(n => n.topic))].filter(t => !topics || topics.includes(t));
  if (!groups.length) return h('p', { class: 'empty' }, '這個課題還沒有整理到影片。');
  return h('div', { class: 'stack' }, groups.map(g => h('section', { class: 'sheet' }, h('h2', {}, g), h('ul', { class: 'said' }, notes.filter(n => n.topic === g).map(n => h('li', {}, h('p', {}, n.text), n.check ? h('p', { class: 'check' }, n.check) : '',
    h('a', { class: 'small', href: `https://www.youtube.com/watch?v=${n.video}&t=${n.t}s`, target: '_blank', rel: 'noopener' }, `${n.source.channel}，${n.source.date}，${clock(n.t)} 起`)))))),
    h('p', { class: 'soft small' }, '用自己的話整理，不是逐字翻譯。影片的數字可能因改版過時，有標日期。和 RP 的對照是 2026-12-22 統計的。'));
}

// One opening, step by step, with the reason next to each step.
function lesson(view, short) {
  const holder = h('div', { class: 'stack' }), last = sessionStorage.getItem('route');
  let current = view.scripts.find(s => s.title === last) || view.scripts[0];
  if (!current) return h('p', { class: 'empty' }, '這個組合的高手對局還不夠排出一套教學，下載完會自動補上。');
  const ages = [['dark', '黑暗時代'], ['feudal', '封建時代'], ['castle', '城堡時代'], ['imperial', '帝王時代']];
  const draw = () => {
    const s = current;
    sessionStorage.setItem('route', s.title);
    const key = ['feudal_click', 'q:scout', 'q:archer', 'q:skirm', 'castle_click', 'b82', 'q:u:熱那亞弩手', 'tc2', 'tc3'].filter(k => view.room !== 'arena' || !['q:scout', 'q:archer', 'q:skirm'].includes(k)).map(k => s.steps.find(x => x.key === k)).filter(Boolean).sort((a, b) => a.t - b.t);
    holder.replaceChildren(
      h('section', { class: 'focus' }, h('p', { class: 'soft' }, `高手 ${s.n} 場這樣打，${record(s)}`), h('h1', {}, s.title),
        h('div', { class: 'keys' }, key.map(x => h('div', {}, h('b', { class: 'num' }, clock(x.t)), h('span', {}, x.name)))),
        s.use ? h('dl', { class: 'when' }, h('dt', {}, '什麼時候用'), h('dd', {}, s.use), h('dt', {}, '什麼時候別用'), h('dd', {}, s.avoid), h('dt', {}, '代價'), h('dd', {}, s.price), ...(s.late ? [h('dt', {}, '後面打什麼'), h('dd', {}, s.late)] : [])) : '',
        h('div', { class: 'row', style: 'margin-top:22px' }, h('a', { class: 'btn main', href: '#/drill/coach' }, '開單機跟練'), short ? h('a', { class: 'btn', href: '#/drill/lesson' }, '一步一步看') : '',
          s.demos.slice(0, 3).map(([id, n, won, rating]) => h('a', { class: 'btn', href: proLink(id, n) }, `示範場 ${rating ?? ''}${won ? ' 勝' : ' 敗'}`)))),
      ...(short ? [] : [
        ...ages.map(([a, n]) => { const list = s.steps.filter(x => x.age === a); return list.length ? h('section', { class: 'sheet' }, h('h2', {}, n), a === ages[0][0] ? h('p', { class: 'small soft' }, '時間和村數是跨場中位數；食、木、金、石和田取自最接近平常的同一場，所以加起來不會超過村數。') : '', h('ol', { class: 'lesson' }, list.map(x => h('li', {}, h('b', { class: 'num when-t', 'data-tip': `一半的高手在 ${clock(x.lo)}～${clock(x.hi)}` }, clock(x.t)), pic(x.name),
          h('div', {}, h('b', {}, x.name), x.share < .8 ? h('span', { class: 'soft small' }, `　${share(x.share)} 的人會做`) : '', x.why ? h('p', { class: 'small' }, x.why) : ''),
          h('span', { class: 'posts num' }, h('span', { class: 'soft' }, `${x.vils} 村`), (x.alloc || []).map((v, i) => v ? h('span', { class: 'post' }, h('i', { class: ['food', 'wood', 'gold', 'stone'][i] }), ['食', '木', '金', '石'][i] + v) : ''), spare(x) ? h('span', { class: 'post soft' }, `在蓋或還沒派 ${spare(x)}`) : '', x.farms?.[0] ? h('span', { class: 'post' }, `田 ${x.farms[0]}`) : '')))))
          : ''; }),
        s.follow.length ? h('section', { class: 'sheet' }, h('h2', {}, '到城之後陸續出什麼'), h('p', { class: 'soft' }, '至少三成的高手會出，照平常開始的時間排。'), h('div', { class: 'row', style: 'gap:26px;margin-top:12px' }, s.follow.map(u => h('div', { 'data-tip': `${share(u.share)} 的場有出` }, h('div', { class: 'num soft' }, clock(u.t)), unit(u.name), h('div', { class: 'small soft' }, share(u.share)))))) : '',
        s.mains?.rows.length ? h('section', { class: 'sheet' }, h('h2', {}, s.mains.age === 'imperial' ? '帝王時代的主力' : '城堡時代的主力'),
          h('p', { class: 'soft' }, `高手 ${s.mains.n} 場裡，佔兵力兩成以上的兵。同一場可能有兩種主力。每種場數都少，勝敗只當線索。`),
          h('div', { class: 'row', style: 'gap:26px;margin-top:12px' }, s.mains.rows.map(u => h('div', {}, pic(u.name), h('div', {}, h('b', {}, u.name)), h('div', { class: 'num soft small' }, `${u.n} 場，${u.won} 勝 ${u.n - u.won} 敗`))))) : '',
        h('section', { class: 'sheet' }, h('h2', {}, '村民放哪裡'), h('p', { class: 'soft' }, '這一套在關鍵時間點的中位數，從派工指令推算。'), workers(s.workers, [], view.top?.workers), topNote(view.top))]));
  };
  draw();
  return h('div', { class: 'stack' }, view.scripts.length > 1 ? h('div', { class: 'row' }, h('span', { class: 'soft' }, '學哪一套'), seg(view.scripts.map(s => [s.key, `${s.title}（${s.n} 場）`]), current.key, (k, mark) => { current = view.scripts.find(s => s.key === k); mark(k); draw(); })) : '', holder);
}

// Where the ten's column comes from. They play another civ almost every game, so it is never about the page's civ.
const topNote = t => t ? h('p', { class: 'small soft' }, h('b', { class: 'top-ten' }, '世界前十'), `是 ${t.read} 的 1v1 排行榜前十，${t.players} 人 ${t.n} 場阿拉伯單挑，各種文明都有，所以只適合看節奏。`) : '';

// Several openings averaged together make a plan nobody plays, so each opening has its own table and the mixed one comes last.
function flowSheets(flows, all, { quiet = false, top = null, spare = '', train = '' } = {}) {
  if (!flows.length) return [h('section', { class: 'sheet' }, h('h2', {}, '什麼時候做什麼'), h('p', { class: 'soft' }, '這裡的場數還分不出打法，下面是全部混在一起的，只適合看順序。'), readMe(), flowTable(all.steps, { quiet }), topNote(top)), postSheet(all.workers, quiet, top)];
  const part = (n, of) => of ? Math.round(100 * n / of) + '%' : '', holder = h('div', { class: 'stack' });
  const draw = k => {
    const f = flows[k], none = f ? !f.n_me : quiet;
    holder.replaceChildren(h('section', { class: 'sheet' }, h('h2', {}, f ? `${f.name}：什麼時候做什麼` : '全部混在一起'),
      h('p', { class: 'soft' }, f ? `高手 ${f.n} 場${f.solo ? '，都是 1v1，因為' + spare : ''}${f.n_me ? `，你 ${f.n_me} 場` : quiet ? '' : '，你最近沒有這樣開'}。${f.n < 15 ? '場數不多，看順序就好。' : ''}` : '不同打法放在一起取中間，沒有人真的這樣打。只適合看大概順序，不要拿來對自己的時間。'),
      readMe(), flowTable(f ? f.steps : all.steps, { quiet: none }), f ? '' : topNote(top)), postSheet(f ? f.workers : all.workers, none, f ? null : top));
  };
  const lost = flows[0].of_me - flows.reduce((n, f) => n + f.n_me, 0);
  const start = Math.max(0, flows.findIndex(f => f.name === train)), split = flows.some(f => f.name.endsWith('軍營先')) && flows.some(f => f.name.endsWith('磨坊先'));
  draw(start);
  return [h('section', { class: 'sheet' }, h('h2', { style: 'margin-bottom:12px' }, '先選打法'), seg([...flows.map((f, i) => [String(i), f.name]), ['all', '全部混在一起']], String(start), (v, mark) => { mark(v); draw(v === 'all' ? null : +v); }),
    compare(['開局', '高手用', '高手贏', ...(quiet ? [] : ['你用', '你贏'])], flows.map(f => [f.name, f.solo ? `1v1 的 ${part(f.n, f.of)}` : part(f.n, f.of), `${f.n} 場 ${part(f.won, f.n)}`, ...(quiet ? [] : [f.n_me ? part(f.n_me, f.of_me) : '沒用', f.n_me ? `${f.n_me} 場 ${part(f.won_me, f.n_me)}` : ''])])),
    split ? h('p', {}, '裝甲開分兩派：軍營先或磨坊先。混在一起取中間，兩派都不是那樣打。', train ? '沒小雞的圖練「軍營先」；家附近有小雞，就看「磨坊先」。' : '') : '',
    lost > 0 ? h('p', { class: 'small soft' }, `你還有 ${lost} 場是別的打法，同打法的高手不到 6 場，沒有表。`) : '',
    h('p', { class: 'small soft' }, '「高手用」是使用比例，只說常不常見，不代表比較強。勝率要看場數，30 場以下差 10 幾 % 都可能是運氣。')), holder];
}

const readMe = () => h('details', { style: 'margin-top:10px' }, h('summary', {}, '數字怎麼看'), points('「高手平常」是中間那場：一半的人比較早，一半比較晚。後面的範圍是中間一半的人。', '「照時間」：範圍在 1 分 15 秒以內，大家都差不多這時候做，值得對自己的時間。', '「看情況」：範圍超過 3 分鐘，早晚看對手和局勢，不要照抄，所以也不標你早晚。', '「多少人做」是使用比例，只算有打到那個時間的場。低於 60% 就是有需要才做。', '黑暗和封建用遊戲時間，城堡以後從自己到城開始算。'));
const postSheet = (w, quiet, top) => h('section', { class: 'sheet' }, h('h2', {}, '村民放哪裡'), h('p', { class: 'soft' }, `到關鍵時間點時的中位數，${quiet ? '' : '上面是高手，下面是你。'}人數是從派工指令推算的估計值。`), workers(w.pro, quiet ? [] : w.me, top?.workers));

const flowTab = view => flowSheets(view.flows, view, { quiet: !view.n_me, top: view.top, spare: '團戰的高手很少這樣開', train: view.key === 'rom' ? '裝甲開，軍營先' : '' });

// The same opening means different things against different opponents, so results are split by what was across.
function versusTab(view) {
  const list = view.matchups;
  if (!list.length) return [h('p', { class: 'empty' }, '每種對手的場數都還太少。')];
  const side = (name, rows, n, won, known, mine) => h('div', {}, h('div', { class: 'row between' }, h('h3', {}, name), h('span', { class: 'soft small' }, n ? `${n} 場，${won} 勝 ${known - won} 敗` : '沒有')),
    rows.map(r => h('div', { class: 'reply' }, h('b', {}, r.plan), h('div', { class: 'meter' + (mine ? ' you' : '') }, h('div', { style: `width:${r.n / n * 100}%` })), h('span', { class: 'num' }, `${r.won} 勝 ${r.known - r.won} 敗`), h('a', { class: 'chip', href: mine ? gameLink(r.example[0]) : proLink(...r.example) }, '看'))));
  const closed = list.some(m => m.foe.startsWith('先'));
  return [h('p', { class: 'note' }, closed ? '圍牆地圖看對手到城後先蓋什麼。同樣的打法，對上不同的對手，結果會不一樣。' : '看對手封建先出什麼。「直城」是對手封建幾乎沒出兵。同樣的開法，對上不同的對手，結果會不一樣。', ' 勝敗場數少，當線索看，不是定論。'),
    ...list.map(m => h('section', { class: 'sheet' }, h('div', { class: 'row' }, pic(m.foe.replace(/^先|開$/g, ''), 'l'), h('h2', {}, `對手${m.foe}`)),
      h('div', { class: 'split', style: `grid-template-columns:repeat(${view.teach ? 2 : 3},minmax(0,1fr));margin-top:14px` }, side('高手', m.pro, m.n[0], m.won[0], m.known[0]), side(`比你高一點（${view.band.join('～')}）`, m.near, m.n[1], m.won[1], m.known[1]), view.teach ? '' : side('你', m.me, m.n[2], m.won[2], m.known[2], true))))];
}

const routeDetail = r => [r.extra.length ? '封建常補' + r.extra.map(x => x[0]).join('、') : '', r.then.length ? '城堡再下' + r.then.map(x => x[0]).join('、') : ''].filter(Boolean).join('，');

// How the ten open beside the other strong players, and the Dark Age militia into Castle plan, which no median shows.
function mixSheets(v) {
  const head = xs => h('thead', {}, h('tr', {}, xs.map(x => h('th', {}, x)))), num = x => h('td', { class: 'num' }, x), j = v.jump;
  const part = (x, top) => [h('td', { class: 'num' + (top ? ' top-ten' : '') }, x.n ? [h('b', {}, `${x.share}%`), h('span', { class: 'soft' }, ` ${x.n} 場`)] : ''), h('td', { class: 'num soft' }, x.n ? record(x) : '')];
  const [mine, others] = v.stays, heavy = v.who[0], built = (name, x) => x.at == null || x.share < 50 ? '' : `${name}到封${x.at < 20 ? '馬上下' : `後 ${span(x.at)}下`}（${x.share}% 的場有蓋）`;
  return [h('section', { class: 'sheet' }, h('div', { class: 'row between' }, h('h2', {}, '世界前十怎麼開'), h('span', { class: 'soft num' }, `阿拉伯 1v1，前十 ${v.n[0]} 場，其他 ${v.low} 分以上高手 ${v.n[1]} 場，不分文明`)),
      h('p', {}, `黑暗就出民兵的，前十 ${v.dark[0]}%，其他高手 ${v.dark[1]}%。`, heavy ? `最愛這樣打的是 ${heavy[0]}，${heavy[2]} 場有 ${heavy[1]} 場` + (v.who.length > 1 ? `；再來是${v.who.slice(1, 4).map(([name, n, of]) => ` ${name} ${n}/${of}`).join('、')}。` : '。') : ''),
      h('div', { class: 'scroll-x' }, h('table', { class: 'nomad-table' }, head(['開局', '世界前十', '', '其他高手', '']), h('tbody', {}, v.rows.map(r => h('tr', {}, h('th', {}, r.name), part(r.top, true), part(r.pro)))))),
      h('p', { class: 'small soft' }, '點封前半分鐘以上就排的民兵才算黑暗民兵。跳城是到封 5 分鐘內點城。')),
    h('section', { class: 'sheet' }, h('h2', {}, '封建打多久'),
      h('p', {}, `到封後 12 分鐘還沒點城的，前十 ${Math.round(mine.long.n / mine.n * 100)}%，其他高手 ${Math.round(others.long.n / others.n * 100)}%。這種久打的局，前十 ${mine.long.n} 場贏 ${mine.long.won} 場，封建出 ${mine.long.army} 隻兵；其他高手 ${others.long.n} 場贏 ${others.long.won} 場，出 ${others.long.army} 隻。`),
      h('div', { class: 'scroll-x' }, h('table', { class: 'nomad-table' }, head(['到封到點城', '世界前十', '', '其他高手', '']), h('tbody', {}, ['不到 5 分', '5～9 分', '9～12 分', '12～15 分', '15 分以上'].map((name, i) => h('tr', {}, h('th', {}, name),
        [[mine, true], [others, false]].map(([s, top]) => part({ n: s.rows[i][0], known: s.rows[i][0], share: s.rows[i][1], won: s.rows[i][2] }, top)))),
        h('tr', {}, h('th', {}, '一般多久點城'), h('td', { class: 'num top-ten' }, span(mine.mid)), h('td', {}), num(span(others.mid)), h('td', {}))))),
      h('p', { class: 'small soft' }, `沒點城就結束的場算到結束為止，前十 ${mine.never} 場，其他高手 ${others.never} 場。`)),
    j ? h('section', { class: 'sheet' }, h('div', { class: 'row between' }, h('h2', {}, '黑暗民兵跳城怎麼打'), h('span', { class: 'soft num' }, `${j.n} 場，贏 ${j.won} 場，樣本少`)),
      h('ol', { style: 'padding-left:1.4em' }, [`${clock(j.first)} 排第一隻民兵，通常 2～${Math.max(3, Math.round(j.militia))} 隻，去煩對手。`, `多半不升裝甲，封建也幾乎不出兵，家裡一直出村民。${clock(j.feudal[0])} 左右 ${j.feudal[1]} 村才點封，比一般打法晚很多。`,
        [built('兵工廠', j.smith), built('市場', j.market)].filter(Boolean).join('，') + '，湊滿兩棟就能點城。', `到封後 ${span(j.castle[0])}左右，${j.castle[1]} 村點城。`, j.then.length ? `到城先下${j.then.map(([name, n]) => `${name}（${n} 場）`).join('、')}。` : null].filter(Boolean).map(x => h('li', {}, x))),
      h('div', { class: 'scroll-x' }, h('table', { class: 'nomad-table' }, head(['', '文明', '對手', '民兵', '點封', '點城', '']), h('tbody', {}, j.games.map(g => h('tr', {}, h('th', {}, h('a', { class: g.top ? 'top-ten' : null, href: proLink(g.id, g.n, g.first) }, g.name), h('span', { class: 'soft num' }, g.rating ? ` ${g.rating}` : '')),
        h('td', {}, emblem(g.civ, 's'), ` ${g.civ_name}`), h('td', {}, g.foe || ''), num(`${g.militia} 隻，${clock(g.first)}`), num(`${clock(g.feudal[0])}，${g.feudal[1]} 村`), num(`${clock(g.castle[0])}，${g.castle[1]} 村`), h('td', {}, resultWord(g.won))))))),
      h('p', { class: 'small soft' }, '紫色是世界前十。時間和村民數是中位數。')) : ''];
}

function routesTab(view) {
  const rows = (list, mine) => list.slice(0, 8).map(r => h('div', { class: 'route' }, h('div', {}, h('b', {}, r.feudal + (r.castle ? `，到城先${r.castle}` : '')), h('div', { class: 'soft small' }, routeDetail(r))),
    h('span', {}, `${r.n} 場`), h('span', { class: 'soft small' }, record(r)), h('a', { class: 'chip', href: mine ? gameLink(r.example) : proLink(r.example, r.player) }, '看一場')));
  return [h('div', { class: 'split', style: 'grid-template-columns:1fr 1fr' },
    h('section', {}, h('h2', {}, '高手走的路線'), rows(view.routes)),
    view.teach ? '' : h('section', {}, h('h2', {}, '你最近走的'), view.my_routes.length ? rows(view.my_routes, true) : h('p', { class: 'empty' }, '最近沒有這個組合的對局。'))),
    ...(view.mix ? mixSheets(view.mix) : []),
    view.ladder ? h('section', { class: 'sheet' }, h('h2', {}, '大量天梯對局的開局勝率'), h('p', { class: 'soft' }, `${view.ladder.scope}，共 ${view.ladder.total.toLocaleString()} 場。樣本比上面大得多，但混了所有分段。`), h('div', { style: 'margin-top:12px' }, view.ladder.rows.map(([n, count, rate]) =>
      h('div', { class: 'ladder' }, h('b', {}, n), h('div', { class: 'meter' }, h('div', { style: `width:${rate}%` }), h('i', { style: 'left:50%' })), h('b', { class: 'num' }, `${rate}%`), h('span', { class: 'num soft' }, `${count.toLocaleString()} 場`)))),
      h('p', { class: 'small', style: 'margin-top:10px' }, h('a', { href: view.ladder.url + view.ladder.page, target: '_blank', rel: 'noopener' }, view.ladder.source), `，${view.ladder.read} 抄錄`)) : '',
    h('p', { class: 'soft small' }, '「直城」是封建幾乎沒出兵就點城。勝敗只是這些場的結果，不能單獨證明哪條路比較強。')];
}

function comboTable(list, mine) {
  if (!list.length) return h('p', { class: 'empty' }, mine ? '最近沒有打到這個階段的對局。' : '樣本不夠。');
  const top = list[0].n;
  return h('div', {}, h('div', { class: 'combo head' }, h('span', {}, '近戰'), h('span', {}, '遠程'), h('span', {}, '攻城'), h('span', {}, '場數')),
    list.map(c => h('div', { class: 'combo' }, unit(c.melee), unit(c.ranged), unit(c.siege), h('div', { class: 'row', style: 'flex-wrap:nowrap' },
      h('div', { class: 'meter' + (mine ? ' you' : '') }, h('div', { style: `width:${c.n / top * 100}%` })), h('span', { class: 'num', 'data-tip': record(c) }, `${c.n} 場`),
      h('a', { class: 'chip', href: mine ? gameLink(c.games[0][0]) : proLink(...c.games[0]) }, '看')))));
}

// Main unit first, then what goes with it. Every line says how many games it comes from.
const few = n => n < 8 ? h('span', { class: 'few', 'data-tip': '不到 8 場，當線索看' }, '樣本少') : '';
const EDGE = { 1: ['good', '勝率明顯較高'], '-1': ['bad', '勝率明顯較低'] };
function coreList(g, mine, versus) {
  if (!g.cores.length) return h('p', { class: 'empty' }, mine ? '你打到這個時代的場還太少。' : `只有 ${g.n} 場，還看不出主流。`);
  return h('div', {}, g.cores.map(c => h('div', { class: 'core' }, pic(c.core, 'l'), h('div', {},
    h('div', { class: 'row between' }, h('span', { class: 'row', style: 'gap:10px' }, h('b', { class: 'big' }, c.core), few(c.n), c.edge ? h('span', { class: EDGE[c.edge][0], 'data-tip': '和這個時代其他主力比，差距不像是巧合。但可能是領先時才出得起，不一定是兵種的功勞。' }, EDGE[c.edge][1]) : ''),
      h('span', { class: 'soft num' }, `${c.n}／${g.n} 場，${record(c)}`)),
    h('div', { class: 'meter' + (mine ? ' you' : '') }, h('div', { style: `width:${c.n / g.n * 100}%` })),
    h('div', { class: 'row', style: 'gap:16px;margin-top:8px' }, h('span', { class: 'soft' }, c.partners.length ? '搭' : '幾乎只出這個'), c.partners.map(p => h('span', { class: 'unit', 'data-tip': `${c.n} 場裡 ${p.n} 場有搭，通常 ${p.count} 隻` }, pic(p.name, 's'), `${p.name} ${p.n} 場`)),
      ), economy(c.economy, versus?.cores.find(x => x.core === c.core)?.economy),
    h('div', { class: 'row', style: 'gap:12px;margin-top:6px' }, h('span', { class: 'soft small' }, `平常共 ${c.count} 隻${c.after > 20 ? `，到時代後 ${span(c.after)}開始` : ''}`), h('a', { class: 'chip', href: mine ? gameLink(c.games[0][0]) : proLink(...c.games[0]) }, '看'))))));
}

function versusList(g, mine) {
  if (!g.versus.length) return h('p', { class: 'empty' }, '每種對手的場數都還不到 5 場。');
  return h('div', { class: 'foes' }, g.versus.map(v => h('section', { class: 'sheet' }, h('div', { class: 'row between' }, h('h3', {}, v.foe === 'none' ? '對手幾乎沒出兵' : `對手主力是${v.foe_name}`), h('span', { class: 'soft small num' }, `${v.n} 場，${record(v)}`)),
    h('p', { style: 'margin:6px 0 10px' }, v.more.length ? ['比平常更常出 ', h('b', {}, v.more.join('、')), '。'] : '沒有明顯多出哪一種，打法和平常差不多。', v.less.length ? `較少出${v.less.join('、')}。` : '', few(v.n)),
    v.rows.map(r => h('div', { class: 'against' + (v.more.includes(r.name) ? ' up' : '') }, unit(r.name), h('div', { class: 'meter' + (mine ? ' you' : '') }, h('div', { style: `width:${r.share * 100}%` }), r.usual === null ? '' : h('i', { style: `left:${r.usual * 100}%`, 'data-tip': `遇到其他對手時 ${share(r.usual)}` })), h('span', { class: 'num' }, `${r.n} 場`))))));
}

function armyTab(view) {
  const ages = [['feudal', '封建'], ['castle', '城堡'], ['imperial', '帝王']], a = view.army;
  let age = 'castle', scope = a.here.castle.n >= 15 ? 'here' : 'all';
  const body = h('div', { class: 'stack' });
  const draw = () => {
    const g = a[scope][age], me = view.my_army?.[age];
    body.replaceChildren(
      h('div', { class: 'row' }, seg(ages, age, x => { age = x; draw(); }), seg([['here', `這張圖（${a.here[age].n} 場）`], ['all', `${view.name.split('・')[0]}所有地圖（${a.all[age].n} 場）`]], scope, x => { scope = x; draw(); })),
      h('div', { class: 'split', style: me ? 'grid-template-columns:3fr 2fr' : 'grid-template-columns:1fr' }, h('section', { class: 'sheet' }, h('h2', {}, '主力配什麼'), coreList(g)), me ? h('section', { class: 'sheet' }, h('h2', {}, '你的主力'), coreList(me, true, g)) : ''),
      h('section', {}, h('h2', {}, '看對手出什麼'), h('p', { class: 'soft', style: 'margin:4px 0 12px' }, '長條是高手遇到這種對手時有多少場出，直線是遇到其他對手時的比例。'), versusList(g)));
  };
  draw();
  return [body, h('p', { class: 'soft small' }, `積分 ${a.low} 以上的場。主力是花最多資源的近戰或遠程兵，搭配兵至少佔一成資源，攻城至少 2 台。團戰的對手是離得最近的那一家。`)];
}

function demoTab(view) {
  return [h('section', {}, h('h2', {}, '拿來對照的高手對局'), h('div', { class: 'sheet', style: 'padding:4px 0;margin-top:10px' }, view.examples.map(e => proRow(e))))];
}

const proRow = e => h('a', { class: 'game', href: proLink(e.id, e.n) }, h('span', { class: 'bar ' + (e.won ? 'w' : 'l') }),
  h('span', { class: 'who' }, e.foe_civ != null ? h('span', { class: 'soft small' }, '對') : '', e.foe_civ != null ? emblem(e.foe_civ, 's') : ''),
  h('span', { class: 'mid' }, h('b', {}, planText(e.plan)), h('span', { class: 'small soft' }, `積分 ${e.rating ?? '不明'} 對 ${e.foe ?? ''} ${e.foe_rating ?? ''}，${e.map} ${e.kind}`)),
  h('span', { class: 'small', style: 'text-align:right' }, h('span', { class: 'verdict ' + (e.won ? 'w' : 'l') }, resultWord(e.won)), h('br'), h('span', { class: 'soft num' }, clock(e.seconds))));

// ---- food to wood after the click to Feudal ------------------------------------------------------------------------

function woodChart(offsets, pro, me) {
  const W = 620, H = 230, left = 34, top = 14, bottom = 30, most = Math.max(...pro, ...(me || []), 8);
  const x = o => left + (o - offsets[0]) / (offsets.at(-1) - offsets[0]) * (W - left - 60), y = v => H - bottom - v / most * (H - top - bottom);
  const line = (values, cls) => h('polyline', { class: cls, points: values.map((v, i) => `${x(offsets[i])},${y(v)}`).join(' ') });
  const ends = [[pro.at(-1), '高手'], ...(me ? [[me.at(-1), '你']] : [])], close = me && Math.abs(y(ends[0][0]) - y(ends[1][0])) < 17;
  return h('svg', { viewBox: `0 0 ${W} ${H}`, class: 'pull-chart', role: 'img', 'aria-label': '點封前後木頭村民數，高手和你' },
    [0, 4, 8, 12, 16].filter(v => v <= most).map(v => h('g', {}, h('line', { class: 'grid', x1: left, x2: W - 60, y1: y(v), y2: y(v) }), h('text', { x: left - 8, y: y(v) + 5, 'text-anchor': 'end' }, String(v)))),
    [[0, '點封'], [130, '到封'], [370, '到封後 4 分'], [610, '8 分']].map(([o, n]) => h('g', {}, h('line', { class: 'mark', x1: x(o), x2: x(o), y1: top, y2: H - bottom }), h('text', { x: x(o), y: H - 8, 'text-anchor': 'middle' }, n))),
    line(pro, 'pro'), me ? line(me, 'me') : '', ends.map(([v, n], i) => h('text', { class: 'end', x: W - 54, y: y(v) + 5 + (close ? (v >= ends[1 - i][0] && !(i && v === ends[0][0]) ? -8 : 10) : 0) }, `${n} ${Math.round(v)}`)));
}

function pullTab(v, view) {
  const own = view.mode === 'team';
  return v.groups.map(g => {
    const p = g.pro, m = own ? g.me : null, t = !own && g.top?.n >= 8 ? g.top : null, said = own ? g.verdict : [];
    const pair = (name, f) => h('tr', {}, h('th', {}, name), m ? h('td', { class: 'num' }, h('b', {}, f(m))) : '', h('td', { class: 'num' }, f(p)), t ? h('td', { class: 'num top-ten' }, f(t)) : '');
    const n = x => x == null ? '' : String(Math.round(x)), three = s => s ? [0, 1, 2].map(i => n(s[i])).join('／') : '';
    return h('section', { class: 'sheet' }, h('div', { class: 'row between' }, h('h2', {}, g.name), h('span', { class: 'soft num' }, `高手 ${p.n} 場${m ? `，你 ${m.n} 場團戰` : t ? `，世界前十 ${t.n} 場單挑` : ''}`)),
      said.length ? h('ul', { class: 'pull-said' }, said.map(x => h('li', {}, x))) : m && m.n >= 5 ? h('p', {}, '這一段你和高手差不多，不用改。') : m ? h('p', { class: 'soft' }, '你的場次太少，先看高手的做法。') : '',
      h('div', { class: 'pull-two' }, h('div', {}, h('h3', {}, '怎麼做'), h('ol', {}, g.plan.map(x => h('li', {}, x)))),
        h('div', {}, h('h3', {}, '木頭村民數'), woodChart(v.offsets, p.wood, m?.wood))),
      h('div', { class: 'pull-two' },
        h('div', { class: 'scroll-x' }, h('h3', {}, '人怎麼調'), h('table', { class: 'nomad-table' }, h('thead', {}, h('tr', {}, h('th', {}), m ? h('th', {}, '你') : '', h('th', {}, '高手'), t ? h('th', {}, '世界前十') : '')), h('tbody', {},
          pair('點封時 食／木／金', s => three(s.click)), pair('到封時 食／木／金', s => three(s.up)), pair('到封後 4 分 食／木／金', s => three(s.later[0])), pair('到封後 8 分 食／木／金', s => three(s.later[1])),
          pair('到封後 4 分的田', s => farmText(s.farms[1])), pair('到封後 8 分的田', s => farmText(s.farms[2])), pair('食物拉去木頭', s => s === m ? `${n(s.pulled.mid)} 個` : `${n(s.pulled.mid)}～${n(s.pulled.hi)} 個`),
          pair('拉 3 個以上的場', s => `${s.three}%`), pair('點封後多久下令', s => s.first == null ? '' : `${n(s.first)} 秒`), p.castle ? [pair('到封後多久點城', s => s.castle ? span(s.castle[0]) : ''), pair('點城時的村民', s => s.castle ? n(s.castle[1]) : '')] : '',
          p.castle && p.click_farms ? [pair('點城時的田', s => farmText(s.click_farms)), pair('點城時黃金村民', s => s.click_farms ? n(s.click_farms[2]) : '')] : ''))),
        h('div', { class: 'scroll-x' }, h('h3', {}, '到封後木頭先花到哪'), h('table', { class: 'nomad-table' }, h('thead', {}, h('tr', {}, h('th', {}), m ? h('th', {}, '你 2 分內') : '', h('th', {}, '高手 2 分內'), m ? h('th', {}, '你 5 分內') : '', h('th', {}, '高手 5 分內'), t ? [h('th', {}, '世界前十 2 分內'), h('th', {}, '5 分內')] : '')), h('tbody', {},
          p.spent.map(([name, two, five], i) => h('tr', {}, h('th', {}, name), m ? h('td', { class: 'num' }, h('b', {}, m.spent[i][1])) : '', h('td', { class: 'num' }, two), m ? h('td', { class: 'num' }, h('b', {}, m.spent[i][2])) : '', h('td', { class: 'num' }, five), t ? [1, 2].map(k => h('td', { class: 'num top-ten' }, t.spent[i][k])) : '')))), h('p', { class: 'small soft' }, '平均每場蓋幾座。'))),
      g.effect ? h('p', { class: 'note' }, `拉幾個不是勝負關鍵：拉 3 個以上的高手 ${g.effect[1][2]} 場，勝率 ${g.effect[1][1]}%；沒拉那麼多的 ${g.effect[0][2]} 場，勝率 ${g.effect[0][1]}%。第二棟建築也差不多時間下（到封後 ${span(g.effect[1][0])}和 ${span(g.effect[0][0])}）。`) : '',
      g.styles ? h('p', { class: 'note' }, `裝甲開之後，到封就補靶場或馬廄的高手 ${g.styles[0][1]} 場贏 ${g.styles[0][0]} 場，不急著補的 ${g.styles[1][1]} 場贏 ${g.styles[1][0]} 場。不補也沒有比較吃虧，所以只拿打法一樣的跟你比。`) : '',
      m && g.mine.length ? h('div', {}, h('h3', {}, '你的場'), h('div', { class: 'chips', style: 'margin-top:8px' }, g.mine.slice(0, 10).map(([id, t, k, s, won]) => chip(gameLink(id, t), `${when(id, true)} 拉 ${k}，${s == null ? '沒點城' : `到封後 ${span(s)}點城`}，${resultWord(won)}`)))) : '',
      g.demos.length ? h('div', {}, h('h3', { style: 'margin-top:14px' }, '看高手怎麼拉'), h('div', { class: 'chips', style: 'margin-top:8px' }, g.demos.map(d => h('a', { class: 'chip', href: proLink(d.id, d.n, d.t) }, emblem(d.civ, 's'), ` ${d.rating}，拉 ${d.n_pulled}${d.castle == null ? '' : `，到封後 ${span(d.castle)}點城`}`)))) : '',
      h('p', { class: 'small soft' }, '人數是從派工指令推算的，看不到誰被打死或發呆，差 1 個不用在意。'));
  });
}

// One game told with its own numbers: what to change first, what decided it, then buildings, army and villagers.
function storyPart(s, jump) {
  const at = t => h('button', { class: 'plain num', type: 'button', onclick: () => jump(t) }, clock(t));
  const army = list => h('div', { class: 'row', style: 'gap:6px 18px' }, list.map(([u, n]) => h('span', { class: 'unit' }, pic(u, 's'), `${u} ${n}`)));
  const told = (say, todo) => [h('p', {}, say), todo ? h('p', { class: 'todo' }, h('b', {}, '下次 '), todo) : ''];
  const age = (r, ...body) => h('div', { class: 'story-age' + (r.bad != null ? ' off' : '') }, h('h3', {}, r.age, h('span', { class: 'soft small num' }, ` ${clock(r.from)}～${clock(r.to)}`)), ...body);
  const meter = (label, value, text) => h('div', { class: 'story-meter' }, h('span', { class: 'small soft' }, label), h('div', { class: 'meter you' }, h('div', { style: `width:${Math.min(100, value)}%` })), h('b', { class: 'num' }, text));
  const none = text => h('p', { class: 'soft' }, text);
  return [
    s.first ? h('section', { class: 'focus' }, h('p', { class: 'soft' }, '這場最該改的'), h('h1', {}, s.first.title), h('p', { class: 'todo' }, s.first.do),
      h('div', { class: 'row', style: 'gap:16px' }, h('button', { class: 'btn', type: 'button', onclick: () => jump(s.first.t) }, `看 ${clock(s.first.t)}`), s.first.often > 1 ? h('span', { class: 'soft small' }, `近三個月 ${s.first.of} 場團戰裡，有 ${s.first.often} 場也有這個問題。`) : '')) : '',
    h('section', { class: 'sheet story' }, h('h2', {}, '這場怎麼打的'), h('p', { class: 'course' }, s.course.join('')), s.good ? h('p', {}, h('b', { class: 'ontime' }, '打得好 '), s.good.say) : '',
      ...s.points.map(p => h('div', { class: 'story-point' }, h('h3', {}, at(p.t), h('span', {}, p.title)), h('dl', {}, h('dt', {}, '發生什麼'), h('dd', {}, p.what), h('dt', {}, '原因'), h('dd', {}, p.why), ...(p.field ? [h('dt', {}, '臨場'), h('dd', {}, p.field)] : []), h('dt', {}, '下次'), h('dd', {}, p.do))))),
    h('section', { class: 'sheet story' }, h('h2', {}, '產兵建築'), s.buildings.length ? h('div', { class: 'story-ages' }, s.buildings.map(r => age(r,
      h('div', { class: 'row', style: 'gap:6px 16px' }, r.list.map(([b, n]) => h('span', { class: 'unit' }, pic(b, 's'), `${b} ${n}`))),
      h('p', { class: 'small soft num' }, [`從 ${r.start} 座到 ${r.n} 座`, r.foe != null ? `對面 ${r.foe} 座` : '', r.usual ? `高手平常 ${Math.round(r.usual)} 座` : ''].filter(Boolean).join('，')),
      meter('在出兵的時間', r.busy, `${r.busy}%`), ...told(r.say, r.do)))) : none('到城後不到四分鐘就結束，還看不出來。')),
    h('section', { class: 'sheet story' }, h('h2', {}, '兵種組合'), s.army.length ? h('div', { class: 'story-ages' }, s.army.map(r => age(r,
      h('dl', { class: 'story-army' }, h('dt', {}, '你'), h('dd', {}, army(r.me)), h('dt', {}, `對面${r.foes.join('、')}`), h('dd', {}, army(r.foe))), r.foe_main ? h('p', {}, h('a', { href: `#/answer/${s.civ}/${encodeURIComponent(r.foe_main[0])}` }, `對面出${r.foe_main[1]}，該出什麼`)) : '', ...told(r.say.join(''), r.do.join(''))))) : none('兩邊排的兵都太少，沒辦法比。')),
    h('section', { class: 'sheet story' }, h('h2', {}, '村民放哪裡'), h('p', { class: 'soft small' }, '人數是從派工指令推算的，差 3 個以內不用在意。田上的人也是，田被拆或村民被打死看不出來。'), s.villagers.length ? h('div', { class: 'story-ages' }, s.villagers.map(r => age(r,
      h('div', { class: 'story-work' }, h('span', {}, '你'), shares(r.at), r.want ? [h('span', {}, r.by === 'pro' ? '高手比例' : '這支兵要'), shares(r.want)] : ''), r.farms ? h('p', { class: 'small' }, `${farmText(r.farms)}。`, r.usual_farms?.[0] ? h('span', { class: 'soft' }, `高手這時${farmText(r.usual_farms)}。`) : '', r.farm_note || '') : '', r.by === 'army' ? h('p', { class: 'small soft' }, `照${r.uses.join('、')}一直出來算。`) : '', ...told(r.say, r.do)))) : none('這場的城堡時代太短，或沒有派工資料。'))];
}

// Gold villagers against the total of villagers, strong players and the user.
function goldChart(vils, pro, me) {
  const W = 620, H = 240, left = 34, right = 60, top = 14, bottom = 34, most = Math.max(...pro.filter(v => v != null), ...(me || []).filter(v => v != null), 8);
  const x = v => left + (v - vils[0]) / (vils.at(-1) - vils[0]) * (W - left - right), y = v => H - bottom - v / most * (H - top - bottom);
  const points = list => list.map((v, i) => [vils[i], v]).filter(([, v]) => v != null);
  const line = (list, cls) => h('polyline', { class: cls, points: points(list).map(([a, b]) => `${x(a)},${y(b)}`).join(' ') });
  const end = (list, name) => { const [a, b] = points(list).at(-1); return h('text', { class: 'end', x: x(a) + 6, y: y(b) + 5 }, `${name} ${Math.round(b)}`); };
  return h('svg', { viewBox: `0 0 ${W} ${H}`, class: 'pull-chart', role: 'img', 'aria-label': '總村民數和黃金村民數，高手和你' },
    [0, 2, 4, 6, 8].filter(v => v <= most).map(v => h('g', {}, h('line', { class: 'grid', x1: left, x2: W - right, y1: y(v), y2: y(v) }), h('text', { x: left - 8, y: y(v) + 5, 'text-anchor': 'end' }, String(v)))),
    [20, 25, 30, 35, 40, 45].map(v => h('text', { x: x(v), y: H - 10, 'text-anchor': 'middle' }, `${v} 村`)), line(pro, 'pro'), end(pro, '高手'), me && points(me).length > 1 ? [line(me, 'me'), end(me, '你')] : '');
}

// Where strong players keep the town centre's gather point. For reference: nothing here is about the user's games.
const POINTS = { f: ['食物', 'food'], w: ['木頭', 'wood'], g: ['黃金', 'gold'], s: ['石頭', 'stone'], x: ['空地', 'bare'] };

function gatherTab(v, view) {
  const p = v.pages[`${view.room}-${view.mode}`], t = p?.top, shown = v.examples[view.key] || [];
  if (!p) return [h('p', { class: 'empty' }, '高手對局還不夠。')];
  const key = h('div', { class: 'point-key' }, Object.values(POINTS).map(([name, c]) => h('span', {}, h('i', { class: c }), name)));
  const strip = (parts, label) => h('div', { class: 'point-strip', role: 'img', 'aria-label': label }, parts.filter(x => x[1] > 0).map(([k, n, text]) => h('span', { class: POINTS[k][1], style: `flex:${n} 1 0`, title: `${POINTS[k][0]} ${text}` }, text)));
  const how = (name, age, top) => ['g', 'f', 's'].filter(k => age[k]).map((k, i) => h('tr', { class: top ? 'top-ten' : null }, h('th', {}, i ? '' : name), h('td', {}, POINTS[k][0]), h('td', { class: 'num' }, `${age[k].n} 個`), age[k].how.map((x, j) => h('td', { class: 'num' }, x ? (x === Math.max(...age[k].how) ? h('b', {}, `${x}%`) : `${x}%`) : ''))));
  return [h('section', { class: 'sheet' }, h('div', { class: 'row between' }, h('h2', {}, '高手的 TC 集結點插哪裡'), h('span', { class: 'soft num' }, `${view.room === 'open' ? '阿拉伯等開放圖' : '競技場'}，${view.mode === 'team' ? '團戰' : '1v1'} ${p.low} 分以上 ${p.n} 場${t ? `，世界前十 ${t.n} 場` : ''}，不分文明`)),
      h('ul', { class: 'pull-said' }, p.said.map(x => h('li', {}, x)))),
    h('section', { class: 'sheet' }, h('h2', {}, '第幾個村民，集結點在哪'), key,
      h('div', { class: 'point-rows' }, p.by.map(([a, b, share]) => {
        const best = t?.by.find(x => x[0] === a)?.[2], bar = (list, who) => strip(list.map((n, i) => ['fwgsx'[i], n, n >= 10 ? `${n}%` : '']), `${who} ${a} 到 ${b} 村：${list.map((n, i) => `${POINTS['fwgsx'[i]][0]} ${n}%`).join('、')}`);
        return [h('span', { class: 'num' }, `${a}～${b} 村`), bar(share, '高手'), best ? [h('span', { class: 'small top-ten' }, '世界前十'), bar(best, '世界前十')] : ''];
      })),
      h('p', { class: 'small soft' }, '空地是插在沒有資源的地方，出來再派工。')),
    h('section', { class: 'sheet' }, h('h2', {}, '新增的金、食、石村民從哪來'),
      h('div', { class: 'scroll-x' }, h('table', { class: 'nomad-table' }, h('thead', {}, h('tr', {}, ['', '', '每場', '集結點', '剛出生就改派', '從木頭', '從食物', '從黃金', '從石頭'].map(x => h('th', {}, x)))), h('tbody', {}, how('封建', p.feudal), t ? how('封建，世界前十', t.feudal, true) : '', how('到城後 12 分', p.castle), t ? how('到城後 12 分，世界前十', t.castle, true) : ''))),
      h('p', { class: 'small soft' }, '每場是新去的人次，同一個村民來回換會重複算。剛出生就改派是出來 20 秒內另外下令。從派工指令推算。')),
    shown.length ? h('section', { class: 'sheet' }, h('h2', {}, `到封後怎麼換：${shown[0].civ_name}實例`), key.cloneNode(true),
      shown.map(e => h('div', { class: 'point-game' }, h('p', {}, h('a', { href: proLink(e.id, e.n, e.turns[0][0]) }, `${e.name}${e.rating ? `（${e.rating}）` : ''}`), h('span', { class: 'soft' }, `　${clock(e.castle)} 到城，贏`)),
        h('ol', { class: 'point-turns' }, e.turns.map(([t, k, vils, n]) => h('li', {}, h('i', { class: POINTS[k][1] }), h('b', {}, `${vils} 村`), ` ${POINTS[k][0]}`, h('span', { class: 'soft' }, ` ${n} 個`)))))),
      h('p', { class: 'small soft' }, '「24 村 木頭 8 個」是總村民 24 個時換到木頭，之後出 8 個村民才又換。')) : ''];
}

// Farms in Feudal beside the same number of villagers, and what the villagers do once Castle Age is reached.
function landSheet(d, own) {
  const { me, pro, top, said, marks } = d.land, m = own ? me : null, t = own ? null : top, n = x => x == null ? '' : String(x), who = f => [...(m ? [['你', m]] : []), ['高手', pro], ...(t ? [['世界前十', t]] : [])].map(([name, s]) => f(name, s));
  const table = (head, body) => h('div', { class: 'scroll-x' }, h('table', { class: 'nomad-table' }, h('thead', {}, h('tr', {}, head.map(x => h('th', {}, x)))), h('tbody', {}, body)));
  const cell = (name, x) => h('td', { class: 'num' + (name === '世界前十' ? ' top-ten' : '') }, name === '你' ? h('b', {}, n(x)) : n(x));
  const stages = [['點城', s => s.click], ['到城後 4 分', s => s.after[0]], ['到城後 8 分', s => s.after[1]]];
  const cut = x => x ? `${x[0]} 塊（${x[1]} 場）` : '';
  return h('section', { class: 'sheet' }, h('div', { class: 'row between' }, h('h2', {}, '封建的田灑多少'), h('span', { class: 'soft num' }, `高手${d.civ_name} ${pro.n} 場${m ? `，你${d.wide ? '這張圖不分文明' : ''} ${m.n} 場團戰` : ''}`)),
    m && said[0].length ? h('ul', { class: 'pull-said' }, said[0].map(x => h('li', {}, x))) : '',
    m && said[1].length ? [h('h3', {}, '怎麼做'), h('ol', { style: 'padding-left:1.4em' }, said[1].map(x => h('li', {}, x)))] : '',
    h('h3', { style: 'margin-top:16px' }, '同樣村民數，鋪了幾塊田'), table(['總村民', ...marks.map(v => `${v} 村`), '點城'], who((name, s) => h('tr', {}, h('th', {}, name), s.by.map(x => cell(name, x)), cell(name, s.click?.[0])))),
    h('h3', { style: 'margin-top:16px' }, '點城和到城後的比例'), table(['', '', '田', '在種', '食物', '木頭', '黃金'], stages.flatMap(([title, f]) => who((name, s) => f(s) ? h('tr', {}, h('th', {}, name === (m ? '你' : '高手') ? title : ''), h('td', {}, name), f(s).slice(0, 5).map((x, i) => cell(name, i > 1 ? Math.round(x) : x))) : ''))),
    h('h3', { style: 'margin-top:16px' }, '封建待多久、有沒有買食物，田差多少'), table(['點城時的田', '待 7～10 分', '10～12 分', '12～15 分', '有買食物', '沒買食物'], who((name, s) => h('tr', {}, h('th', {}, name), s.length.map(x => cell(name, cut(x))), s.trade.map(x => cell(name, cut(x)))))),
    h('p', { class: 'small soft' }, '田是鋪過的總數，種完重鋪也算一塊。食物、木頭、黃金是村民人數，食物包含種田、打獵和採果。人數從派工指令推算。'));
}

function goldTab(v, view) {
  const d = v.drills[view.key], own = view.mode === 'team', m = own ? d?.me : null, t = own ? null : d?.top, per = (k, n) => n ? `${Math.round(k / n * 100)}%` : '';
  const when4 = s => `${s.marks[4].share}% 的場到得了` + (s.marks[4].at == null || view.room !== 'open' ? '' : `，到封後 ${span(s.marks[4].at)}`);
  const cell = (s, f) => s ? f(s) : '', rows = v.market.filter(r => own || r.pro), mine = v.games.filter(g => g.civ === view.civ), of = v.price;
  const { me: mb, pro: pb } = v.buyers;
  const table = age => h('div', { class: 'scroll-x' }, h('table', { class: 'nomad-table' }, h('thead', {}, h('tr', {}, ['', '你買食物', '賣木', '買食', '高手買食物', '賣木', '買食'].map(x => h('th', {}, x)))), h('tbody', {}, rows.filter(r => r.age === age).map(r => {
    const side = s => [h('td', { class: 'num' }, cell(s, s => [h('b', {}, per(s.food, s.n)), h('span', { class: 'soft' }, ` ${s.food}/${s.n} 場`)])), h('td', { class: 'num' }, cell(s, s => s.food ? String(s.wood) : '')), h('td', { class: 'num' }, cell(s, s => s.food ? String(s.bought) : ''))];
    return h('tr', {}, h('th', {}, emblem(r.civ, 's'), ` ${r.civ_name}，${r.maps}`), side(r.me), side(r.pro)); }))));
  return [d ? h('section', { class: 'sheet' }, h('div', { class: 'row between' }, h('h2', {}, view.room === 'open' ? '封建時代，黃金什麼時候加' : '點城時的黃金'), h('span', { class: 'soft num' }, `高手${d.civ_name} ${d.pro.n} 場${m ? `，你${d.wide ? '這張圖不分文明' : ''} ${m.n} 場團戰` : ''}`)),
      m && m.click < d.pro.click ? h('ul', { class: 'pull-said' }, h('li', {}, `點城時你黃金 ${m.click} 村，高手 ${d.pro.click} 村。`), view.room === 'open' ? h('li', {}, `黃金加到 4 村：高手 ${when4(d.pro)}；你只有 ${m.marks[4].share}%。`) : '') : '',
      view.room === 'open' ? h('div', { class: 'pull-two' }, h('div', {}, h('h3', {}, '怎麼做'), h('ol', {}, d.plan.map(x => h('li', {}, x))), h('p', { class: 'small soft' }, `高手後來加的金村：${Object.entries(d.source).map(([a, b]) => `${a} ${b}%`).join('、')}。`)), h('div', {}, h('h3', {}, '總村民數和黃金村民'), goldChart(d.vils, d.pro.curve, m?.curve)))
        : h('p', {}, '競技場多半到封一分鐘就點城，金村要在點封前後就放好，點城後再一路補。'),
      h('div', { class: 'scroll-x' }, h('table', { class: 'nomad-table' }, h('thead', {}, h('tr', {}, ['點城前', '5 分', '4 分', '3 分', '2 分', '1 分', '點城'].map(x => h('th', {}, x)))), h('tbody', {}, m ? h('tr', {}, h('th', {}, '你'), m.before.map(x => h('td', { class: 'num' }, h('b', {}, x)))) : '', h('tr', {}, h('th', {}, '高手'), d.pro.before.map(x => h('td', { class: 'num' }, x))), t ? h('tr', { class: 'top-ten' }, h('th', {}, '世界前十'), t.before.map(x => h('td', { class: 'num' }, x))) : ''))),
      d.outcome.length ? h('p', { class: 'note' }, `金村多不等於會贏：點城時黃金${d.outcome.map(([a, b, c]) => ` ${a}的高手 ${b} 場贏 ${c}%`).join('，')}。它影響的是要不要賣木湊錢，和到城後有沒有金出兵。`) : '',
      h('p', { class: 'small soft' }, '黃金村民是平均，人數從派工指令推算。' + (t ? `世界前十是 ${t.n} 場阿拉伯單挑，不分文明。` : ''))) : '',
    d?.land ? landSheet(d, own) : '',
    h('section', { class: 'sheet' }, h('h2', {}, own && mb?.food ? `升城堡前買食物的 ${mb.food} 場，你有 ${mb.sold_wood} 場先賣木` : '升時代前的買賣'),
      own && mb?.food ? h('p', {}, `次數不算多：你 ${mb.n} 場裡 ${mb.food} 場，${per(mb.food, mb.n)}；高手 ${per(pb.food, pb.n)}。差別在錢從哪來：高手買食物的 ${pb.food} 場裡，${per(pb.sold_wood, pb.food)} 賣過木，${per(pb.sold_none, pb.food)} 什麼都沒賣，直接用手上的金買。`) : '',
      h('p', {}, `買 ${of.food} 食要 ${of.gold} 金。沒有金就得先賣 ${of.wood} 木，賣和買各被抽三成。挖金比伐木慢，但算成村民的工時，賣木還是比較虧：照遊戲的基本採集速度多花兩成，照高手實際花掉的資源推算多花 ${of.more}%。木頭真的多出來時賣掉沒關係，問題是點城還要 200 金，到城後出兵也要金。`),
      h('h3', { style: 'margin-top:16px' }, '到封到點城'), table('castle'), h('h3', { style: 'margin-top:16px' }, '到城到點帝'), table('imperial'),
      h('p', { class: 'small soft' }, '近三個月你打過 4 場以上的文明才列。賣木、買食是買食物那幾場的中位數。資源不夠、沒成交的指令也會算進去。工時用高手城堡時代的採集量估，市價以還沒人買賣過為準。')),
    own && mine.length ? h('section', { class: 'sheet' }, h('h2', {}, `點城前有買賣的${view.name.split('・')[0]}場`), h('div', { class: 'chips', style: 'margin-top:10px' }, mine.map(g => chip(gameLink(g.id, g.t), `${when(g.id, true)} ${g.text}，${resultWord(g.won)}`)))) : ''];
}

const tradeCard = list => h('section', { class: 'sheet' }, h('h2', {}, '升時代前的買賣'), list.map(t => h('p', {}, h('b', {}, `${t.age} ${clock(t.t)}`), `　${t.text}。${t.first ? `點之前 ${span(t.first)}開始。` : ''}`)));

// Hand cannons and bombard cannons on Arena: the user's Burgundian army of choice, against strong players of every civ who play it.
// The Burgundian Arena start, second by second: what holds the Castle click back, and what is fine as it is.
function earlyTab(v) {
  const { me, pro, team, slow, n } = v, show = (x, kind) => x == null ? '' : kind === 'clock' ? clock(x) : kind === 's' ? span(Math.round(x)) : String(Math.round(x));
  const head = xs => h('thead', {}, h('tr', {}, xs.map(x => h('th', {}, x)))), num = (x, c) => h('td', { class: 'num' + (c || '') }, x);
  const gap = me.castle - pro.castle;
  return [h('section', { class: 'sheet' }, h('div', { class: 'row between' }, h('h2', {}, gap > 10 ? `你到城平常慢 ${Math.round(gap)} 秒，最快的一場 ${clock(v.best)}` : '你到城的時間和高手一樣'), h('span', { class: 'soft num' }, `你肉馬開 ${n.me} 場，高手勃根地肉馬開 ${n.pro} 場（${v.low} 分以上）`)),
      h('ul', { class: 'pull-said' },
        v.slows[0] ? h('li', {}, `${n.all} 場裡有 ${v.slows[0]} 場到封後超過 70 秒才點城，高手 ${n.pro} 場只有 ${v.slows[1]} 場。這幾場你 ${clock(slow.castle[0])} 到城，其他場 ${clock(slow.castle[1])}。`) : '',
        slow.causes.map(([text, k]) => h('li', {}, `${k} 場：${text}。`)),
        v.idle >= 6 ? h('li', {}, `點封前 TC 平常空了 ${v.idle} 秒，所以同樣 26 人口，你晚一點點封。`) : '',
        v.loom[0] ? h('li', {}, `${v.loom[0]} 場在黑暗就先織布，點封直接晚 25 秒。高手 ${n.pro} 場只有 ${v.loom[1]} 場這樣做，競技場有牆可以晚點再點。`) : '',
        me.barracks - pro.barracks > 15 ? h('li', {}, `軍營你 ${clock(me.barracks)} 才下，高手 ${clock(pro.barracks)}。`) : ''),
      h('h3', { style: 'margin-top:16px' }, '這些不用改'), h('ul', { style: 'padding-left:1.4em' }, v.keep.map(x => h('li', {}, x)))),
    v.farming ? farmSheet(v.farming) : '',
    h('section', { class: 'sheet' }, h('h2', {}, '照這個時間打'), h('p', { class: 'soft' }, '時間是同樣開局的高手中位數。'), h('ol', { class: 'guns-steps' }, v.plan.map(([t, title, text]) => h('li', {}, h('b', { class: 'num' }, t), h('div', {}, h('h3', {}, title), h('p', {}, text)))))),
    v.horses ? horseSheet(v.horses) : '',
    v.after ? afterSheet(v.after, v.stone) : '',
    h('section', { class: 'sheet' }, h('h2', {}, '每一項和高手比'), h('div', { class: 'scroll-x' }, h('table', { class: 'nomad-table' }, head(['', '你', '高手', team ? `其中團戰 ${n.team} 場` : '']), h('tbody', {}, v.rows.map(([k, name, kind]) => h('tr', {}, h('th', {}, name), num(h('b', {}, show(me[k], kind))), num(show(pro[k], kind)), team ? num(show(team[k], kind), ' soft') : ''))))),
      h('p', { class: 'small soft' }, '中位數。人口包含斥候。TC 空著的秒數是下限。')),
    h('section', { class: 'sheet' }, h('h2', {}, '你的每一場'), h('div', { class: 'scroll-x' }, h('table', { class: 'nomad-table' }, head(['', '點封', '到封後點城', '到城', '田', '卡在哪']), h('tbody', {}, v.games.map(g => h('tr', { class: g.late ? 'off' : '' }, h('th', {}, h('a', { href: gameLink(g.id, g.click) }, when(g.id, true)), h('span', { class: 'soft' }, ` ${g.names.join('＋')}`)), num(`${clock(g.click)}，${g.pop} 人口`), num(`${Math.round(g.wait)} 秒`), num(clock(g.castle)), num(g.farms.join('／')), h('td', {}, g.late || '')))))),
      h('p', { class: 'small soft' }, '田是點封、點城、到城時各有幾塊。金和食物不夠是從挖礦人數和花費推算的，點進去看那段最準。')),
    v.demos.length ? h('section', { class: 'sheet' }, h('h2', {}, '看高手怎麼打'), h('div', { class: 'chips', style: 'margin-top:8px' }, v.demos.map(d => h('a', { class: 'chip', href: proLink(d.id, d.n, d.click - 60) }, `${d.name} ${d.rating}，${clock(d.castle)} 到城，${d.scouts} 隻肉馬`)))) : ''].filter(Boolean);
}

// Scouts: three in Feudal, then as many as the opponent makes necessary, and the upgrades that are cheap for Burgundians.
function horseSheet(v) {
  const { pro, me, few, many } = v, step = (when, title, text) => h('li', {}, h('b', { class: 'num' }, when), h('div', {}, h('h3', {}, title), h('p', {}, text))), of = ([n], g) => `${g.n} 場有 ${n} 場`, cell = (x, b) => h('td', { class: 'num' }, b ? h('b', {}, x ?? '') : x ?? '');
  const row = (name, f) => h('tr', {}, h('th', {}, name), cell(f(few)), cell(f(many)), cell(f(me), true)), tech = k => g => `${g[k][0]}／${g.n}`;
  return h('section', { class: 'sheet' }, h('div', { class: 'row between' }, h('h2', {}, `肉馬：封建 1＋${pro.feudal}，到城看對面補`), h('span', { class: 'soft num' }, `高手單挑肉馬開 ${pro.n} 場`)),
    h('ol', { class: 'guns-steps' },
      step(`1＋${pro.feudal}`, '到城前', `點完城約 ${Math.max(0, 160 + v.each[0])} 秒排第一隻，之後約 ${Math.round((v.each[2] - v.each[0]) / 10) * 5} 秒一隻，到城時 ${pro.feudal} 隻加開局那隻。`),
      step(`＋${few.after}`, '對面沒什麼肉馬', `${few.n} 場，到城後 5 分內只再補 ${few.after} 隻，夠抓僧侶、看圖就停，食物給村民。`),
      step(`＋${many.after}`, '對面 6 隻以上', `${many.n} 場，跟著補 ${many.after} 隻左右。`),
      step(clock(pro.light[1]), '輕騎兵', `到城馬上點，${of(pro.light, pro)}。勃根地馬廄科技半價，只要 75 食 25 金。`),
      step(many.husbandry[1] == null ? '' : clock(many.husbandry[1]), '畜牧', `肉馬打肉馬才優先：對面 6 隻以上，${of(many.husbandry, many)}；對面沒什麼肉馬，${of(few.husbandry, few)}。只出 3～4 隻搶聖物，先顧輕騎兵和僧侶，這個可以不點。要點的話半價 75 食。`),
      step(many.forging[1] == null ? '' : clock(many.forging[1]), '一攻', `要跟對面肉馬打才點：對面 6 隻以上，${of(many.forging, many)}；對面沒什麼肉馬，${of(few.forging, few)}。150 食，沒有半價。`)),
    h('p', { class: 'soft' }, '輕騎兵、畜牧、一攻左邊是到城後幾分幾秒，後兩個是對面肉馬多的時候。'),
    h('p', {}, `你到城前 ${v.range.join('～')} 隻，中間是 ${me.feudal} 隻，數量沒問題，固定在 ${pro.feudal} 隻就好。`),
    h('details', {}, h('summary', {}, '看細節'), h('div', { class: 'scroll-x' }, h('table', { class: 'nomad-table' }, h('thead', {}, h('tr', {}, ['', `對面 0～2 隻，${few.n} 場`, `對面 6 隻以上，${many.n} 場`, `你 ${me.n} 場`].map(x => h('th', {}, x)))), h('tbody', {}, row('到城前出', g => g.feudal), row('到城後 5 分補', g => g.after), row('輕騎兵', tech('light')), row('畜牧', tech('husbandry')), row('一攻', tech('forging'))))),
      h('p', { class: 'small soft' }, '不算開局那隻。科技看到城後 8 分以前有沒有點。你的是團戰，沒有分對面。')));
}

// The first minutes of Castle: buildings before farms, then who mines gold and when stone starts.
function afterSheet(a, st) {
  const { pro, me, team } = a, [fast, mid, slow] = a.routes, i = a.moments.indexOf('到城'), [c, k] = [a.moments.indexOf('點城'), a.moments.indexOf('到城後 8 分')], at = x => x == null ? '' : x < 60 ? `到城後 ${Math.max(0, x)} 秒` : `到城後 ${clock(x)}`;
  const cell = (x, soft) => h('td', { class: 'num' + (soft || '') }, x ?? ''), table = (heads, rows) => h('div', { class: 'scroll-x' }, h('table', { class: 'nomad-table' }, h('thead', {}, h('tr', {}, heads.map(x => h('th', {}, x)))), h('tbody', {}, rows)));
  const step = (when, title, text) => h('li', {}, h('b', { class: 'num' }, when), h('div', {}, h('h3', {}, title), h('p', {}, text))), three = a.miners.find(m => m.name === '3 人'), two = a.miners.find(m => m.name === '2 人'), four = a.miners.find(m => m.name === '4 人以上');
  return h('section', { class: 'sheet' }, h('div', { class: 'row between' }, h('h2', {}, '到城後先建築，再補田'), h('span', { class: 'soft num' }, `高手單挑肉馬開 ${pro.n} 場`)),
    h('ol', { class: 'guns-steps' },
      step(clock(pro.church), '修道院', `${a.church_first[1]} 場有 ${a.church_first[0]} 場先下修道院。到城後 5 分內出 ${pro.monks5} 隻僧侶。`),
      step(clock(pro.tc2), '第二座 TC', `下之前${pro.laid[0] ? `只鋪 ${pro.laid[0]} 塊田` : '一塊田都不鋪'}，木頭存 275。`),
      step(`${clock(fast.tc3)}～${clock(mid.tc3)}`, '第三座 TC', `木頭夠就連著下，中間不補田。不夠就先補 ${mid.laid[1]} 塊田再下，不要拖過 4 分。開局的 200 石頭剛好夠這兩座。`),
      step('下完', '開始補田', `一分鐘約 ${Math.round(fast.laid[2] / 2)} 塊，新村民直接去種，到城後 5 分約 20 塊。`)),
    h('p', { class: 'soft' }, '左邊是到城後幾分幾秒。'),
    h('p', {}, `取捨在第三座 TC：2 分內就下的 ${fast.n} 場，到城後 8 分 ${fast.vils8} 村；拖過 4 分的 ${slow.n} 場只有 ${slow.vils8} 村，木頭和食物拿去換了 ${slow.scouts} 隻肉馬。你平常 ${clock(me.tc3)} 下、只出 ${me.scouts} 隻肉馬，可以再早一點。`),
    team.n >= 8 ? h('p', {}, `團戰不一樣：高手 ${team.n} 場，第二、第三座 TC 平常到城後 ${Math.max(0, team.tc2)} 秒和 ${Math.max(0, team.tc3)} 秒就下，修道院排後面，肉馬也少。隊友撐得住時可以這樣打。`) : '',
    h('h3', { style: 'margin-top:18px' }, `挖金：先 ${pro.gold[c]} 人，點完城加到 ${pro.gold[i]} 人`),
    h('ul', { style: 'padding-left:1.4em' },
      two && three ? h('li', {}, `點城時就 3 人挖金的 ${three.n} 場，${clock(three.castle)} 到城、${clock(three.imperial)} 點帝；2 人的 ${two.n} 場，${clock(two.castle)}、${clock(two.imperial)}。村民數差不多。`) : '',
      four ? h('li', {}, `4 人以上太早：到城後 8 分只有 ${four.vils8} 村，2 人的有 ${two.vils8} 村。`) : '',
      h('li', {}, `你到城時 ${me.gold[i]} 人，到城後 8 分還是 ${me.gold[k]} 人，高手那時 ${pro.gold[k]} 人。${a.one[0] ? `你 ${a.one[1]} 場裡有 ${a.one[0]} 場點城時只有 1 個人挖，太少。` : ''}`)),
    h('h3', { style: 'margin-top:18px' }, st ? '石頭：肉馬開不用先挖，看到壓堡再拉人' : '石頭'),
    h('ul', { style: 'padding-left:1.4em' },
      st ? h('li', {}, `單挑有 3 隻以上肉馬的高手 ${st.scouts.n} 場，只有 ${st.scouts.early}% 在到城後 3 分內就挖石頭；沒出肉馬的 ${st.none.n} 場有 ${st.none.early}%。勝率 ${st.scouts.won}% 和 ${st.none.won}%，沒有因此吃虧。`) : '',
      st ? h('li', {}, `肉馬不會讓對面少壓堡：到城後 10 分內被壓的，有肉馬 ${st.scouts.drop}%，沒肉馬 ${st.none.drop}%。所以肉馬要留一隻在對面門口和自己牆邊看。`) : '',
      st ? h('li', {}, `看到對面村民帶過來，或堡一落下，馬上拉 5 個人以上挖石頭。高手被壓的 ${st.answer[1]} 場有 ${st.answer[0]} 場 3 分內做到。`) : '',
      st ? h('li', {}, `想保險就 2 人慢挖，5 分鐘大約 200 石頭，一座堡要 650，還是得再拉人。代價是到城後 8 分少 ${st.cost[1] - st.cost[0]} 個村民左右。`) : '',
      h('li', {}, `沒被壓的話，第三座 TC 和田都好了再挖，高手平常${at(pro.stone)}，你${at(me.stone)}，給第四座 TC 或城堡用。`),
      st ? h('li', {}, `團戰可以先挖：高手 ${st.team.n} 場有 ${st.team.early}% 先挖石頭，${st.team.drop}% 在 10 分內被壓。你勃根地團戰 ${st.me[1]} 場有 ${st.me[0]} 場。`) : ''),
    h('details', {}, h('summary', {}, '看細節'),
      table(['第三座 TC', ...a.routes.map(r => `${r.name}，${r.n} 場`)], [['第二座 TC', r => clock(Math.max(0, r.tc2))], ['第三座 TC', r => clock(r.tc3)], ['兩座中間補的田', r => r.laid?.[1]], ['到城後 5 分的田', r => r.farms5], ['到城後 5 分內的肉馬', r => r.scouts], ['到城後 8 分的村民', r => r.vils8]].map(([name, f]) => h('tr', {}, h('th', {}, name), ...a.routes.map(r => cell(f(r)))))),
      table(['挖金的人', '高手', '你', `團戰高手 ${team.n} 場`], a.moments.map((name, j) => h('tr', {}, h('th', {}, name), cell(pro.gold[j]), cell(h('b', {}, me.gold[j])), cell(team.gold[j], ' soft')))),
      table(['到城後', '高手', '你', '團戰高手'], [['修道院', 'church'], ['第二座 TC', 'tc2'], ['第三座 TC', 'tc3'], ['第四座 TC', 'tc4'], ['開始挖石頭', 'stone']].map(([name, key]) => h('tr', {}, h('th', {}, name), ...[pro, me, team].map((g, j) => cell(g[key] == null ? '' : j === 1 ? h('b', {}, clock(Math.max(0, g[key]))) : clock(Math.max(0, g[key])), j === 2 ? ' soft' : ''))))),
      h('p', { class: 'small soft' }, '中位數。挖金和挖石的人數是從派工推算的。')));
}

// Romans in a few numbers: what is the same in every game, then one short list for each way the men-at-arms go on.
function romanTab(v) {
  const { pro, me, bows } = v, less = Math.round(v.heads.reduce((n, x, i) => n + x - pro.farms[i], 0) / v.heads.length), cell = (x, b) => h('td', { class: 'num' }, b ? h('b', {}, x ?? '') : x ?? ''), after = t => t == null ? '' : t < 0 ? '點城後' : `到城後 ${clock(t)}`, step = (when, title, text) => h('li', {}, h('b', { class: 'num' }, when), h('div', {}, h('h3', {}, title), h('p', {}, text)));
  const [bow, mine] = bows, last = v.heads.length - 1;
  return [h('section', { class: 'sheet' }, h('div', { class: 'row between' }, h('h2', {}, '先改這三件'), h('span', { class: 'soft num' }, `高手單挑裝甲開 ${pro.n} 場（${v.low} 分以上），你團戰 ${me.n} 場`)),
      h('ol', { class: 'guns-steps' },
        step(`${pro.gold} 人`, '點城前挖金加到這裡，人從木頭拉', `點城時高手木 ${pro.cut} 人、金 ${pro.gold} 人；你木 ${me.cut} 人、金 ${me.gold} 人。${v.heads[last - 1]} 村開始就分開了：高手木 ${pro.wood[last - 1]} 人，你 ${me.wood[last - 1]} 人。只有 2 人以下挖金就點城的，你 ${me.dry[1]} 場有 ${me.dry[0]} 場，高手 ${pro.dry[1]} 場只有 ${pro.dry[0]} 場；你那 ${me.dry[0]} 場裡有 ${me.dry[2]} 場木頭 17 人以上或田 19 塊以上。`),
        step(clock(pro.range), '到封就下靶場', `高手 ${pro.early}% 的場點城前有靶場，平常 ${clock(pro.range)} 下；你 ${me.early}% 有，平常 ${clock(me.range)} 才下。對面出弓的時候差最多：高手 ${bow[0]} 場有 ${bow[1]} 場轉矛兵，你 ${mine[0]} 場只有 ${mine[1]} 場，有 ${mine[3]} 場還是一直出劍。`),
        step(`${pro.sword} 秒`, '點封後馬上排第一隻劍', `你平常點封後 ${me.sword} 秒才排。軍營要在點封前就蓋好。`))),
    h('section', { class: 'sheet' }, h('h2', {}, `田數＝村民 − ${less}，38 村後放慢`), h('p', { class: 'soft' }, `${v.heads.join('、')} 村對 ${pro.farms.join('、')} 塊。38 村以前多 1 村補 1 塊，之後多 2 村才補 1 塊。阿拉伯每場時間差很多，數村民比看時間準。`),
      h('div', { class: 'scroll-x' }, h('table', { class: 'nomad-table' }, h('thead', {}, h('tr', {}, ['村民', '田', '你', '木', '你', '金', '你'].map(x => h('th', {}, x)))), h('tbody', {}, v.heads.map((n, i) => h('tr', {}, h('th', {}, `${n} 村`), cell(pro.farms[i], true), cell(me.farms[i]), cell(pro.wood[i], true), cell(me.wood[i]), cell(pro.miners[i], true), cell(me.miners[i]))), h('tr', {}, h('th', {}, '點城時'), cell(pro.click, true), cell(me.click), cell(pro.cut, true), cell(me.cut), cell(pro.gold, true), cell(me.gold))))),
      h('ul', { style: 'padding-left:1.4em' }, h('li', {}, `不用一輪一輪撒：高手第一次放 ${pro.pace.start} 塊，之後大約每 ${pro.pace.every} 秒補一次，${pro.pace.small}% 的時候一次只放 1–2 塊。`), h('li', {}, `一次撒 5 塊以上，高手 ${pro.pace.big}%，你 ${me.pace.big}%。5 塊要 300 木，一次花掉就會卡到靶場和出兵。`), h('li', {}, `點城前還是會撒，只是放慢：點城前 4 到 2 分鐘 ${pro.slow[0]} 塊，最後 2 分鐘 ${pro.slow[1]} 塊，點城後到升上去只補 ${pro.slow[2]} 塊。`),
        h('li', {}, `你 ${v.heads[last]} 村前跟高手差不多，之後還是照原本速度撒：${v.late} 村還沒點城的場，高手 ${pro.still[1]} 塊（${pro.still[0]} 場），你 ${me.still[1]} 塊（${me.still[0]} 場）。你也比較晚點城，你 ${me.crowd} 村，高手 ${pro.crowd} 村。`), h('li', {}, `挖金：封建一開始 ${pro.miners[0]} 人，${v.heads[last - 1]} 村 ${pro.miners[last - 1]} 人，點城前加到 ${pro.gold} 人。`))),
    h('section', { class: 'sheet' }, h('h2', {}, '點城前蓋什麼'),
      h('ul', { style: 'padding-left:1.4em' }, h('li', {}, `兵工廠加靶場就能點城。軍營 ${pro.barracks[0]} 座、靶場 ${pro.ranges[0]} 座，第二座軍營到城後再說。`),
        h('li', {}, `市集不一定要：${v.branches.map(b => `${b.name} ${b.market}%`).join('、')}的場有蓋。`),
        h('li', {}, `蓋了就要用：高手蓋了的有 ${pro.used}% 在點城前買賣，${pro.food[1]} 場裡 ${pro.food[0]} 場是買食物來點城。你蓋了的只有 ${me.used}% 有用到，沒要買的話這 175 木可以省。`))),
    ecoSheet(v),
    h('section', { class: 'sheet' }, h('h2', {}, '裝甲之後走哪條'), h('p', { class: 'soft' }, `打羅馬，對面預設就是弓兵線：高手 ${v.line[0][0]} 場有 ${v.line[0][1]} 場封建主出弓或矛，你 ${v.line[1][0]} 場有 ${v.line[1][1]} 場。所以先準備靶場，看到別的再改。`),
      v.branches.map(b => h('div', { style: 'padding:16px 0;border-top:1px solid var(--line)' }, h('div', { class: 'row between' }, h('h3', {}, b.name), h('span', { class: 'small soft num' }, `高手 ${b.n} 場贏 ${b.won} 場，你 ${b.mine} 場`)),
        h('ul', { style: 'padding-left:1.4em' }, h('li', {}, `對面多半是${b.foes.map(([k, n]) => `${k}（${n} 場）`).join('、')}。`),
          h('li', {}, b.key === 'militia' ? `到城前 ${b.swords} 隻劍，封建比較長，平常 ${span(b.length)}才點城，田 ${b.click} 塊。` : `裝甲 ${b.swords} 隻就停，${clock(b.shot)} 開始出遠程。點城時田 ${b.click} 塊、挖金 ${b.gold} 人${b.two >= 40 ? `，${b.two}% 的場點城前有兩座靶場` : ''}。`),
          h('li', {}, h('b', {}, '封建攻防：'), b.before.map(([name, share, t]) => `${name} ${clock(t)}（${share}%）`).join(' → '), '。'),
          h('li', {}, h('b', {}, '點城後：'), b.after.map(([name, share, t]) => `${name}（${share}%）`).join(' → '), '。'),
          h('li', {}, `城堡常接${b.later.join('、')}。`)))),
      h('p', { class: 'small soft' }, `百分比是那條分支有多少場點。羅馬步兵護甲升級效果加倍，所以出劍先點步兵一防，近戰一攻放後面：高手 ${pro.n} 場只有 ${v.forge[0]} 場在點城前點近戰一攻，你 ${me.n} 場有 ${v.forge[1]} 場。`)), spearSheet(v.horses)];
}

// A line of a numbered rule: what to remember, what to do, why.
const rule = (when, title, text) => h('li', {}, h('b', { class: 'num' }, when), h('div', {}, h('h3', {}, title), h('p', {}, text)));
const points = (...rows) => h('ul', { style: 'padding-left:1.4em' }, rows.map(x => h('li', {}, x)));
// A table of [name, ...values]; the first value, the strong players', in bold unless told otherwise.
const compare = (heads, rows, first = true) => h('div', { class: 'scroll-x' }, h('table', { class: 'nomad-table' }, h('thead', {}, h('tr', {}, heads.map(x => h('th', {}, x)))), h('tbody', {}, rows.map(([name, ...cells]) => h('tr', {}, h('th', {}, name), cells.map((x, i) => h('td', { class: 'num' }, i || !first ? x ?? '' : h('b', {}, x ?? ''))))))));

// The first ten minutes on open maps: wood and farms by villagers, sheep and mill, the scout, walls and where buildings stand.
function basicsTab(v) {
  const { pro, me, friend } = v, all = [pro, me, friend], stage = ['點封那一刻', '升上封建那一刻', `封建中段（${v.midway} 村）`, '點城那一刻'], at = n => v.heads.indexOf(n), of = (a, n) => pro.heads[at(n)][a];
  const heads = ['', `高手 ${pro.n} 場`, `你天梯 ${me.n} 場`, `跟朋友 ${friend.n} 場`], rate = ([n, won]) => n ? `${Math.round(100 * won / n)}%` : '', wood = v.armies.map(a => a[2][0]);
  const [there, not] = v.reached;
  return [h('section', { class: 'sheet' }, h('h2', {}, '木頭只記 3、6、9、12'), h('p', { class: 'soft' }, '這是幾個人砍木，不管出什麼兵都差不多。'),
      h('ol', { class: 'guns-steps' }, rule('3 人', '黑暗時代固定 3 個，點封時最多 4 個', `高手點封時 ${pro.wood[0]} 人，你 ${me.wood[0]} 人。多的放食物，點封比較快。`),
        rule('6 人', '點封後馬上從食物拉 2～3 個去砍木', `高手點封後 ${span(pro.pull)}就拉，升上去剛好 ${pro.wood[1]} 人。你平常停在 ${me.wood[1]} 人沒再加。`),
        rule('9 人', `${v.midway} 村左右，之後新村民去種田`, `高手 ${pro.wood[2]} 人，你 ${me.wood[2]} 人。`),
        rule('12 人', '到點城就停在 12、13 個', `高手點城時 ${pro.wood[3]} 人，你 ${me.wood[3]} 人。超過的拉去挖金。`)),
      compare(heads, stage.map((name, i) => [name, ...all.map(x => x.wood[i] == null ? '' : `${x.wood[i]} 人`)]))),
    h('section', { class: 'sheet' }, h('h2', {}, '田看村民數：村民 − 23'), h('p', { class: 'soft' }, `第一塊 ${pro.plots[0]} 村左右放，大約 ${clock(pro.farmed)}。之後一次 1～2 塊，不要一次撒一大片。`), compare(['', ...v.plots.map(n => `第 ${n} 塊`)], [['高手幾村放', ...pro.plots], ['你天梯', ...me.plots], ['跟朋友', ...friend.plots]], false),
      h('div', { class: 'scroll-x' }, h('table', { class: 'nomad-table' }, h('thead', {}, h('tr', {}, ['村民', '木', '你', '田', '你', '金', '你'].map(x => h('th', {}, x)))), h('tbody', {}, v.heads.map((n, i) => h('tr', {}, h('th', {}, `${n} 村`), [0, 1, 2].flatMap(j => [h('td', { class: 'num' }, h('b', {}, pro.heads[i]?.[j] ?? '')), h('td', { class: 'num' }, me.heads[i]?.[j] ?? '')])))))),
      points(`第一塊田不要拖：高手 23 村以前放的 ${v.early[0][2]} 場贏 ${rate(v.early[0].slice(2))}，26 村以後才放的 ${v.early[2][2]} 場贏 ${rate(v.early[2].slice(2))}。晚放有時是因為被打，不全是田的關係。`),
      h('h3', { style: 'margin-top:16px' }, '為什麼是 10 個人左右'),
      points('一個伐木工一分鐘大約砍 25 木。', '不停出村民，每 25 秒就要一塊 60 木的田：6 個人。', '一座靶場不停出矛兵，一隻 35 木：3～4 個人。', '房子：不到 1 個人。', '加起來 10～11 個。要多一座產兵建築，才再加 3～4 個。'),
      points(`看開局差在金，不差在木：30 村時各種打法木頭都是 ${Math.min(...wood)}～${Math.max(...wood)} 人。${v.armies.map(([name, , [, farms, gold]]) => `${name}金 ${gold} 人、田 ${farms} 塊`).join('；')}。`, `你封建後半木頭一直加、金停在 ${me.heads[at(40)]?.[2] ?? me.heads[at(35)]?.[2]} 人：40 村高手木 ${of(0, 40)}、金 ${of(2, 40)}，你木 ${me.heads[at(40)]?.[0]}、金 ${me.heads[at(40)]?.[2]}。`)),
    h('section', { class: 'sheet' }, h('h2', {}, '磨坊：羅馬步兵開放後面，其他文明都可以'),
      points(`高手 ${Math.round(100 * pro.mills.dark[0] / pro.n)}% 在點封前就蓋，平常 ${pro.milled} 村；你 ${me.milled} 村。`, `晚蓋沒有比較會贏：點封前蓋 ${rate(pro.mills.dark)}、升封途中 ${rate(pro.mills.up)}、升上去才蓋或沒蓋 ${rate(pro.mills.late)}，差距都在誤差裡。`, `羅馬不一樣：點封前蓋的 ${v.roman.dark[0]} 場贏 ${rate(v.roman.dark)}，之後才蓋的 ${v.roman.up[0] + v.roman.late[0]} 場贏 ${rate([v.roman.up[0] + v.roman.late[0], v.roman.up[1] + v.roman.late[1]])}。羅馬步兵開，沒小雞的圖建議點封後再採果，見「木頭順序」。`, `磨坊早蓋晚蓋，第一塊田的時間都差不多，田還是看村民數。`, `採果 ${pro.pickers} 個人就好，你平常放 ${me.pickers} 個。TC 旁邊擠的時候，可以先把人分到果子；羅馬步兵開就分去砍木。`)),
    h('section', { class: 'sheet' }, h('h2', {}, '斥候：先繞自己家，再去看他家'),
      h('ol', { class: 'guns-steps' }, rule(clock(Math.round(pro.circled / 10) * 10), '繞完自己家一圈', `找到羊、豬、金、石和樹在哪。高手 ${clock(pro.circled)} 就看過六個方向，你 ${clock(me.circled)}，而且只有 ${me.circles}% 的場有繞完。`),
        rule(clock(Math.round(pro.visit / 30) * 30), '到對手家門口', `看他木頭和金在哪、有沒有軍營。高手 ${clock(pro.visit)} 到，你 ${clock(me.visit)}。`),
        rule('升封時', '看他下幾座靶場', '一座照平常打，兩座就是快弓，馬上下自己的靶場。'),
        rule(`${Math.round(pro.pause / 10) * 10} 秒`, '斥候不要停超過這麼久', `按住 Shift 一次點好幾個路點，就不用一直看他。8 分鐘前高手平常下 ${pro.orders} 次指令，你 ${me.orders} 次；最久沒理他，高手 ${pro.pause} 秒，你 ${me.pause} 秒。`))),
    h('section', { class: 'sheet' }, h('h2', {}, '圍家和建築位置'),
      points(`點封後開始圍，升上封建前後要有第一段牆。高手平常 ${clock(pro.wall)} 拉第一段，你 ${clock(me.wall)}；升上封建前就有牆的，高手 ${pro.walled}%，你 ${me.walled}%。`, `用建築當牆：高手 ${pro.joined}% 的房子和產兵建築貼著牆，你 ${me.joined}%。後面的房子蓋在缺口上，省木頭也省時間。`,
        `家不要攤太開。高手房子離 TC ${pro.houses} 格、靶場 ${pro.range} 格、牆 ${pro.span} 格。你跟朋友打的時候是 ${friend.houses}、${friend.range}、${friend.span} 格，要圍要守的範圍就變大。`, '先圍木頭和金礦外側，樹跟樹之間的小洞最省牆，先接起來。', '牆的多寡跟勝率沒有明顯關係，它的用處是讓你少顧一邊。')),
    h('section', { class: 'sheet' }, h('h2', {}, '為什麼要先守住前期'), points(`你天梯單挑，上到城堡的 ${there[0]} 場贏 ${there[1]} 場，沒上到的 ${not[0]} 場只贏 ${not[1]} 場。拖過 40 分鐘的 ${v.long[0]} 場贏 ${v.long[1]} 場。`, '後期是你的強項，所以封建的目標是少虧，不是打贏。'), h('p', { class: 'small soft' }, `高手是 ${v.low} 分以上的開放地圖單挑，所有文明。人數從派工指令推算，會有一兩人的誤差。跟朋友打的是最近兩週的自訂局，只放在這兩頁看，不算進別頁。`))];
}

// Romans against an archer opening.
function bowsTab(v) {
  const { pro, me, friend, quick, late } = v, line = Object.fromEntries(v.routes.map(r => [r.key, r])), skirm = line.skirm, sword = line.militia, bow = line.archer, k = v.minutes, rate = x => Math.round(100 * x.won / x.n);
  const when = t => t == null ? '' : t < 0 ? `早 ${span(-t)}` : span(t), tech = (x, name) => x.techs[name][0] ? `${x.techs[name][0]}%${x.techs[name][1] != null ? `，${clock(x.techs[name][1])}` : ''}` : '沒點';
  const fast = quick.won, row = (x, m, i) => x.marks[k.indexOf(m)]?.[i];
  return [h('section', { class: 'sheet' }, h('div', { class: 'row between' }, h('h2', {}, '先記這幾條'), h('span', { class: 'soft num' }, `高手羅馬對弓開 ${pro.n} 場贏 ${pro.won} 場（${v.low} 分以上）`)),
      h('ol', { class: 'guns-steps' }, rule('點封前', '軍營先蓋好，點封就排劍', `高手 ${clock(pro.barracks)} 下軍營，${clock(pro.sword)} 排第一隻劍。你天梯 ${clock(me.barracks)} 下、${clock(me.sword)} 才排。`),
        rule('4 隻', '裝甲先出 4 隻，換到裝甲步兵再出門', '用來逼他拉農、保護自己的木頭。他有 4、5 隻弓就退，不要追。'),
        rule(clock(pro.range), '這之前下靶場', `你天梯平常 ${clock(me.range)} 才下。看到他兩座靶場，升上去就馬上下。`),
        rule('一半', '17 分前矛兵補到他弓的一半就好', `高手打快弓贏的場，15 分時 ${row(fast, 15, 1)} 隻矛對 ${row(fast, 15, 0)} 隻弓，17 分 ${row(fast, 17, 1)} 對 ${row(fast, 17, 0)}。站在 TC 或牆後面打，不用追到一樣多。`),
        rule('升級', '出矛或弓：箭一攻、再弓兵一防。出劍：步兵一防先點', `箭一攻 ${clock(skirm.techs.fletch[1])}、弓兵一防 ${clock(skirm.techs.padded[1])}。羅馬步兵護甲效果加倍，出劍的高手有 ${sword.techs.scale[0]}% 先點步兵一防（${clock(sword.techs.scale[1])}）。`),
        rule(`${pro.crowd} 村`, '這時候點城，不要拖', `你天梯 ${me.crowd} 村。點城前挖金加到 5 人，木頭停在 12、13 人。`))),
    h('section', { class: 'sheet' }, h('h2', {}, '三種走法'), h('p', { class: 'soft' }, '開頭都一樣是 4 隻左右的裝甲。先挑一種練熟。'),
      compare(['', ...v.routes.map(r => r.name)], [['高手場數', ...v.routes.map(r => `${r.n}，贏 ${rate(r)}%`)], ['你天梯', ...v.routes.map(r => r.mine.n ? `${r.mine.n} 場贏 ${r.mine.won}` : '沒有')], ['點城前的劍', ...v.routes.map(r => `${r.swords} 隻`)], ['下靶場', ...v.routes.map(r => clock(r.range))], ['下兵工廠', ...v.routes.map(r => clock(r.smith))], ['步兵一防', ...v.routes.map(r => tech(r, 'scale'))], ['箭一攻', ...v.routes.map(r => tech(r, 'fletch'))], ['弓兵一防', ...v.routes.map(r => tech(r, 'padded'))]], false),
      points(`一直出劍不是只有劍：高手 17 分平常也有 ${row(sword, 17, 1)} 隻矛兵站在後面。`, `你一直出劍的 ${sword.mine.n} 場贏 ${sword.mine.won} 場。升級時間跟高手差不多，慢的是第一隻劍（${clock(sword.mine.sword)}，高手 ${clock(sword.sword)}）和靶場（${clock(sword.mine.range)}，高手 ${clock(sword.range)}）。17 分時高手木 ${row(sword, 17, 4)}、金 ${row(sword, 17, 5)} 人，你木 ${row(sword.mine, 17, 4)}、金 ${row(sword.mine, 17, 5)} 人。`, `勝率差距還在誤差裡，不能說哪條一定比較強。想守到後期，裝甲轉矛最省金，也最好操作。`), h('p', { class: 'small soft' }, '時間都是遊戲時鐘。百分比是點城前有點的場。')),
    h('section', { class: 'sheet' }, h('h2', {}, '遇到快弓'), h('p', { class: 'soft' }, `大約 14 分前就有 ${v.fast} 隻以上弓。各文明高手遇到 ${quick.n} 場，贏 ${fast.n} 場。`),
      compare(['遊戲時間', ...[11, 13, 15, 17].map(m => `${m} 分`)], [['他的弓', ...[11, 13, 15, 17].map(m => row(fast, m, 0))], ['贏的高手有幾隻矛', ...[11, 13, 15, 17].map(m => row(fast, m, 1))], ['你跟朋友打，他的弓', ...[11, 13, 15, 17].map(m => row(friend, m, 0))], ['你的矛', ...[11, 13, 15, 17].map(m => row(friend, m, 1))]].map(r => r.map(x => x ?? '')).filter(r => r.slice(1).some(x => x !== '')), false),
      points(`矛兵數量你沒有輸。差在弓兵一防：贏的高手 ${fast.techs.padded[0]}% 有點，平常 ${clock(fast.techs.padded[1])}；你 ${friend.n} 場裡${friend.techs.padded[0] ? `只有 ${friend.techs.padded[0]}% 在點城前點` : '沒有一場在點城前點'}。`, `也差在升上去的時間：你比他晚 ${span(friend.behind)}，點封前 TC 平常空了 ${friend.lost} 秒。`, '14 分前矛兵不要出門。人躲 TC、矛站旁邊，等箭一攻和弓兵一防好了再推出去。', '裝甲不要單獨去追弓。放在木頭邊擋人就好。')),
    friend.n ? h('section', { class: 'sheet' }, h('h2', {}, `最近跟朋友打的 ${friend.n} 場`), h('div', { class: 'scroll-x' }, h('table', { class: 'nomad-table' }, h('thead', {}, h('tr', {}, ['', '結果', '比他晚升', 'TC 空', '下靶場', '箭一攻', '弓一防', '最後的矛/弓對他的弓'].map(x => h('th', {}, x)))), h('tbody', {}, v.games.map(g => h('tr', {}, h('th', {}, emblem(g.foe, 's'), ` ${g.plan}`), [`${g.won ? '勝' : '敗'} ${clock(g.seconds)}`, when(g.behind), `${g.lost} 秒`, clock(g.range), clock(g.fletch) || '沒點', clock(g.padded) || '沒點', g.last ? `${g.last[2] + g.last[3]} 對 ${g.last[1]}` : ''].map(x => h('td', { class: 'num' }, x)))))))) : '',
    h('section', { class: 'sheet' }, h('h2', {}, '上城以後接什麼'), h('p', { class: 'soft' }, `到城後 8 分鐘內出 4 隻以上的兵，高手 ${late.n} 場。一場可能有好幾種。`), compare(['', '場數', '贏'], late.rows.map(([name, n, won]) => [name, n, `${Math.round(100 * won / n)}%`]), false),
      points('對面還是弓：矛兵升戰矛，前面站裝甲或長劍，再補弩砲。羅馬弩砲金只要一半。', '對面轉騎士：先補戳兵，不要只靠弩砲。', '場數還少，勝率當線索就好。'))];
}

// What the wood goes to and in which order, up to seventeen minutes; then the user's own last games, one line each.
function timberTab(v) {
  const rate = ([n, won]) => n ? `${Math.round(100 * won / n)}%` : '';
  const { pro, me } = v, at = (x, k) => clock(x.steps[k][1]), near = (x, k, t = x.steps[k][1]) => clock(Math.round(t / 10) * 10), n = (x, i, k) => x.stages[i][k], many = x => x[1][2] + x[2][2], wins = x => x[1][3] + x[2][3];
  const kinds = v.shown.filter(k => [0, 1, 2, 3].some(i => n(pro, i, k) >= 15 || n(me, i, k) >= 15)), sum = (x, i) => v.shown.filter(k => k !== '賣木').reduce((a, k) => a + n(x, i, k), 0);
  const [soon, later] = v.berries.pro, [mySoon, myLater] = v.berries.me;
  const said = g => g.order.map(([t, k, m]) => `${clock(t)} ${k}${m > 1 ? ` ×${m}` : ''}`).join(' → ');
  return [h('section', { class: 'sheet' }, h('div', { class: 'row between' }, h('h2', {}, '木頭照這個順序花'), h('span', { class: 'soft num' }, `羅馬高手 ${pro.n} 場，你天梯 ${me.n} 場`)),
      h('p', { class: 'num', style: 'font-size:1.25em;font-weight:700' }, '軍營 → 採果磨坊 → 靶場 → 田 → 兵工廠'),
      h('ol', { class: 'guns-steps' },
        rule('點封前', '房子 4 間，加伐木場和軍營', `伐木場、磨坊、軍營三選二，三座都蓋要 475 木（含 4 間房子），軍營會被拖晚。黑暗就要出棒子、晚一點點封，才適合三座都蓋。步兵開選軍營，${near(pro, 'x', v.placed[0])} 左右放下，磨坊等點封後；肉馬或弓兵開才是先磨坊。先不圍牆。12 到 14 人吃羊和豬，3 人砍木。家附近有小雞（野雞、野兔、雉雞）就改成先放磨坊，軍營 6:50 左右跟上。鹿用斥候推回 TC 吃，不要為了鹿蓋磨坊。`),
        rule('點封後', '放採果磨坊和採礦營，派 3～4 人採果', `${near(pro, 'berries', later[2])} 左右開始採。其他木頭存著，升上封建時手上要有 175 木，剛好一座靶場。這點你做得到：你約 ${me.hand} 木，高手約 ${pro.hand} 木。`),
        rule(near(pro, 'range'), '先下靶場，再撒田', `高手下靶場前平常 ${pro.farms_before} 塊田。你先撒了 ${me.farms_before} 塊，${me.farms_before * 60} 木比一座靶場還貴，靶場 ${at(me, 'range')} 才下。`),
        rule('靶場後', '開始撒田，一次 1～2 塊', `${near(pro, 'farm3')} 左右第 3 塊，之後照村民 − 23。`),
        rule(near(pro, 'skirm'), '靶場蓋好就排矛兵', `先 2、3 隻，不要讓靶場空著。你平常 ${at(me, 'skirm')} 才有第一隻。`),
        rule(near(pro, 'smith'), '兵工廠最後', `你 ${me.smith_before}% 的場先下兵工廠才下靶場，高手 ${pro.smith_before}%。只有打算一直出劍時才先下兵工廠。`))),
    h('section', { class: 'sheet' }, h('h2', {}, '木頭不夠時，先買排在前面的'), h('p', { class: 'num', style: 'font-size:1.25em;font-weight:700' }, '房子 > 靶場 > 矛兵 > 田 > 兵工廠 > 第二座靶場'),
      points('手上有 175 木、還沒有靶場：不要撒田，直接下靶場。', '羊、果子還沒吃完，就還不急著撒田。', '靶場下了、TC 快沒食物：先補 2 塊田，再排矛兵。', `一木照點，${near(pro, 'axe')} 左右，只要 50 木。`),
      h('p', { class: 'small soft' }, `早下靶場不保證贏：高手 11:15 前下的 ${v.when.pro[0][2]} 場贏 ${rate(v.when.pro[0].slice(2))}，更晚的 ${many(v.when.pro)} 場贏 ${rate([many(v.when.pro), wins(v.when.pro)])}，差距在誤差裡。好處是對面弓來的時候你已經有兵。`)),
    h('section', { class: 'sheet' }, h('h2', {}, '羅馬步兵開：採果放後面'),
      compare(['', '點封前採', '點封後採'], [['高手場數', `${soon[0]} 場`, `${later[0]} 場`], ['贏', rate(soon), rate(later)], ['開始採果', clock(soon[2]), clock(later[2])], ['點封', clock(soon[3]), clock(later[3])], ['第一隻劍', clock(soon[4]), clock(later[4])], ['你', `${mySoon[0]} 場贏 ${mySoon[1]}`, `${myLater[0]} 場贏 ${myLater[1]}`]], false),
      points('先看家附近有沒有小雞。有：高手 26 場裡 20 場磨坊先，磨坊 4:17、軍營 6:51。沒有：55 場裡 33 場軍營先，軍營 5:29、磨坊 8:18。', '沒小雞的圖自己比，軍營先 33 場贏 70%，磨坊先 22 場贏 64%，差距沒有上面的表那麼大。上面的表把有小雞的圖也算進去了。', `黑暗就出棒子、晚一點才點封的打法不算在這裡：${v.drush[0]} 場，${clock(v.drush[2])} 才點封，贏 ${rate(v.drush)}。`, `點封前三選二：伐木場加軍營的高手 ${v.trio[0][0]} 場贏 ${rate(v.trio[0])}，三座都蓋的 ${v.trio[1][0]} 場贏 ${rate(v.trio[1])}，沒先蓋軍營的 ${v.trio[2][0]} 場贏 ${rate(v.trio[2])}。`, `差在軍營什麼時候放：不先蓋磨坊的 ${clock(v.placed[0])} 就放，三座都蓋的 ${clock(v.placed[1])} 才放。三座都蓋的有 ${v.built[1][0]} 場點封時軍營應該還沒蓋好，贏 ${rate(v.built[1])}；來得及蓋好的 ${v.built[0][0]} 場贏 ${rate(v.built[0])}。（RP 只有放下的時間，用 1 個村民蓋 50 秒來算。）`, '步兵吃食物，所以不是不採果，是升封途中到剛升上封建時再採。', 'TC 旁邊太擠：先一隻豬 6、7 人，其他人吃羊。再多的人去砍木，不用為了分人先蓋磨坊。', '這是羅馬裝甲開的結果，其他文明早採晚採差不多。勝率差距還可能有一部分是運氣，你自己的場數也還看不出來。')),
    h('section', { class: 'sheet' }, h('h2', {}, `圍家：點封後 1 分鐘，${near(pro, 'fence', pro.fence)} 左右開始`), h('p', { class: 'soft' }, '派 1 個村民慢慢圍，不用一次圍完。一格只要 3 木，花的主要是村民的時間。'),
      compare(['圍到幾格', ...v.walled.map(m => `${m} 分`)], [['羅馬高手', ...pro.walled], ['你天梯', ...me.walled], ...(v.friend ? [['跟朋友', ...v.friend.walled]] : [])], false),
      points('先圍木頭和金礦外側，接樹跟樹之間的洞，再用房子和產兵建築補缺口。', `你天梯平常 ${clock(me.fence)} 才開始，${100 - me.walls}% 的場 18 分前沒圍，反而偏晚；跟朋友打才圍得早又多。`, `點封前先不要圍：${v.fenced.map(([name, c, won, click]) => `${name}的高手 ${clock(click)} 點封，贏 ${rate([c, won])}`).join('；')}（所有文明 ${v.everyone} 場）。早圍的人點封晚一點，也沒有比較會贏。`)),
    h('section', { class: 'sheet' }, h('h2', {}, '你最近的場，木頭怎麼花'), h('p', { class: 'soft' }, '跟朋友打的，加上最近 8 場天梯。順序從升上封建寫 5 分鐘，不含房子、牆和科技。'),
      h('div', { class: 'scroll-x' }, h('table', { class: 'nomad-table' }, h('thead', {}, h('tr', {}, ['', '結果', '點封', '第一段牆', '靶場前的田', '靶場', '順序'].map(x => h('th', {}, x)))), h('tbody', {}, v.games.map(g => h('tr', {}, h('th', {}, emblem(g.foe, 's'), g.friend ? ' 朋友' : ' 天梯'), [`${g.won ? '勝' : '敗'} ${clock(g.seconds)}`, clock(g.click), g.fence == null ? '沒圍' : clock(g.fence) + (g.tiles_click ? '（點封前）' : ''), g.farms_before == null ? '' : `${g.farms_before} 塊`, g.range == null ? '沒下' : clock(g.range)].map(x => h('td', { class: 'num' }, x)), h('td', { class: 'small', style: 'text-align:left;min-width:320px' }, said(g)))))))),
    h('section', { class: 'sheet' }, h('details', {}, h('summary', {}, '細表：每一段木頭花在哪'), h('p', { class: 'small soft' }, '每場平均花多少木，從指令推算。取消的也算在內，田自動重鋪的不算。'),
      compare(['', ...v.stages.flatMap(x => [x, '你'])], [...kinds.map(k => [k, ...v.stages.flatMap((_, i) => [n(pro, i, k), n(me, i, k)])]), ['合計（不含賣木）', ...v.stages.flatMap((_, i) => [sum(pro, i), sum(me, i)])]], false)))];
}

// Chinese in a few numbers: how to open and where, what comes in Castle, when the Chu Ko Nu, then farms and upgrades.
function chineseTab(v) {
  const { pro, openings, unique: u } = v, head = b => h('b', {}, b), share = (n, of) => Math.round(100 * n / of), item = (...text) => h('li', {}, ...text), list = (...rows) => h('ul', { style: 'padding-left:1.4em' }, rows);
  const less = farms => Math.round([0, 1, 2].reduce((n, i) => n + v.heads[i] - farms[i], 0) / 3), step = (when, title, text) => h('li', {}, h('b', { class: 'num' }, when), h('div', {}, h('h3', {}, title), h('p', {}, text)));
  const [team, all] = v.team, line = (t, role, kind) => `${t[role]?.[0] ?? 0} 場有 ${t[role]?.[1][kind] ?? 0} 場`, cell = (x, strong) => h('td', { class: 'num' }, strong ? head(x ?? '') : x ?? ''), at = v.heads.length - 2;
  const table = (heads, rows) => h('div', { class: 'scroll-x' }, h('table', { class: 'nomad-table' }, h('thead', {}, h('tr', {}, heads.map(x => h('th', {}, x)))), h('tbody', {}, rows)));
  const scouts = openings.find(o => o.key === 'scout'), bows = openings.find(o => o.key === 'archer'), after = o => o.mains[0][1].map(([k, n]) => `${k} ${n} 場`).join('、');
  return [h('section', { class: 'sheet' }, h('div', { class: 'row between' }, h('h2', {}, '先記這四件'), h('span', { class: 'soft num' }, `高手單挑 ${pro.n} 場（${v.low} 分以上）`)),
      h('ol', { class: 'guns-steps' },
        step('看位置', '外家弓開，內家肉馬開，單挑都可以', `單挑肉馬開 ${share(scouts.n, pro.n)}%、弓開 ${share(bows.n, pro.n)}%，勝率差不多。`),
        step(`−${less(pro.farms)}`, `田數＝村民 − ${less(pro.farms)}，38 村後放慢`, `肉馬開田多一點（−${less(scouts.farms)}），弓開少一點（−${less(bows.farms)}），因為弓很早就要木和金。`),
        step(`${pro.gold} 人`, '點城前挖金加到這裡', `肉馬開前面可以不挖金，${v.heads[at]} 村再加到 ${scouts.miners[at]} 人；弓開一開始就 ${bows.miners[0]} 人。點城時 ${pro.dry[1]} 場只有 ${pro.dry[0]} 場是 2 人以下。`),
        step(`約 ${Math.round(u.heads / 10) * 10} 村`, '堡兵大約這時候才開始', `多半蓋好城堡才出，平常到城後 ${Math.round(u.at / 60)} 分鐘。前面先靠弩兵、戰矛或騎士。`))),
    h('section', { class: 'sheet' }, h('h2', {}, '中國該弓開還是肉馬開'),
      table(['單挑開局', '場數', '佔', '贏', '到城 5 分內主力'], openings.map(o => h('tr', {}, h('th', {}, o.name), cell(o.n, true), cell(`${share(o.n, pro.n)}%`), cell(`${share(o.won, o.n)}%`), h('td', {}, after(o))))),
      list(item(head('單挑'), `肉馬開最多，弓開也很多，勝率都在五成多，場數不多所以分不出高下。`), item(head('團戰外家'), `就是弓：中國高手 ${line(team, 'flank', 'archer')}弓開，所有文明 ${line(all, 'flank', 'archer')}。`), item(head('團戰內家'), `就是肉馬：中國高手 ${line(team, 'pocket', 'scout')}肉馬開，所有文明 ${line(all, 'pocket', 'scout')}。`),
        item(`中國是弓兵國，說的是後面：肉馬開的人，到城後也常轉戰矛、馬弓，不是一路出馬。`))),
    h('section', { class: 'sheet' }, h('h2', {}, '開局之後接什麼'),
      openings.map(o => h('div', { style: 'padding:16px 0;border-top:1px solid var(--line)' }, h('div', { class: 'row between' }, h('h3', {}, o.name), h('span', { class: 'small soft num' }, `高手 ${o.n} 場贏 ${o.won} 場，你 ${o.mine} 場`)),
        list(item(`封建平常出${o.made.filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n} 隻`).join('、')}，${o.crowd} 村點城。`), o.made.some(([, n, some]) => n < 3 && some >= 38 && some < 90) ? item(`也有一部分會補：${o.made.filter(([, n, some]) => n < 3 && some >= 38 && some < 90).map(([k, , some]) => `${k} ${some}%`).join('、')} 的場出到 3 隻以上。`) : '',
          item(head('到城主力：'), ['0–5 分', '5–10 分', '10–15 分'].map((when, i) => `${when} ${o.mains[i][1].map(([k, n]) => `${k} ${share(n, o.mains[i][0])}%`).join('、')}`).join('；'), '。'),
          item(head('封建攻防：'), o.before.length ? `${o.before.map(([name, some, t]) => `${name} ${clock(t)}（${some}%）`).join(' → ')}。` : '多半不點，食物留給點城。'),
          item(head('點城後：'), o.after.map(([name, some]) => `${name}（${some}%）`).join(' → '), '。'))))),
    h('section', { class: 'sheet' }, h('h2', {}, '什麼時候轉堡兵'),
      list(item(`${u.n} 場有 ${u.has} 場出了 5 隻以上，贏 ${u.won} 場。很多場沒打到那時候就結束了，打得夠久的話：${u.share.map(([m, p]) => `到城 ${m} 分 ${p}%`).join('、')}。`), item(`順序是到城後約 ${Math.round(u.keep / 60)} 分下城堡，${Math.round(u.at / 60)} 分出第一隻，${u.has} 場有 ${u.late} 場是點了帝王才出。`), item(`平常出 ${u.many} 隻左右。對面那時候多半是${u.against.map(([k, n]) => `${k}（${n} 場）`).join('、')}。`), item('贏得比較多，有一部分是因為局面好的人才蓋得起城堡，不是出了就會贏。'))),
    h('section', { class: 'sheet' }, h('h2', {}, '田、木、金'), 
      table(['村民', '田', '肉馬開', '弓開', '木', '金', '肉馬開', '弓開'], [...v.heads.map((n, i) => h('tr', {}, h('th', {}, `${n} 村`), cell(pro.farms[i], true), cell(scouts.farms[i]), cell(bows.farms[i]), cell(pro.wood[i], true), cell(pro.miners[i], true), cell(scouts.miners[i]), cell(bows.miners[i]))), h('tr', {}, h('th', {}, '點城時'), cell(pro.click, true), cell(scouts.click), cell(bows.click), cell(pro.cut, true), cell(pro.gold, true), cell(scouts.gold), cell(bows.gold))]),
      list(item(`一樣不用一輪一輪撒：第一次 ${pro.pace.start} 塊，之後大約每 ${pro.pace.every} 秒補 1–2 塊。`), item(`平常 ${pro.crowd} 村點城，${pro.click} 塊田。${v.late} 村還沒點城的場也才 ${pro.still[1]} 塊。`), item(`到城後約 ${span(v.centres[0])}下第二座 TC，${span(v.centres[1])}下第三座。`)),
      v.games.length ? [h('h3', { style: 'margin-top:16px' }, `你近三個月 ${v.games.length} 場`), h('p', { class: 'small soft' }, '場數太少，只逐場列出來，不下結論。'),
        table(['開局', '位置', '勝負', ...v.heads.map(n => `${n} 村田`), '幾村點城', '點城田', '點城木', '點城金'], v.games.map(g => h('tr', {}, h('th', {}, g.open), h('td', {}, { flank: '外家', pocket: '內家' }[g.role] ?? '不明'), h('td', {}, g.won ? '勝' : '敗'), g.farms.map(n => cell(n)), cell(g.crowd), cell(g.click), cell(g.wood), cell(g.gold))))] : ''),
    h('section', { class: 'sheet' }, h('h2', {}, '經濟科技'), ecoTable(v.eco, false), list(item('順序：一木到封就點，一農、一金升城中點，二木一到城就點，輪軸跟著，二農最後。'), item('一金中國高手比羅馬更常點，因為挖金的人比較多。')), h('p', { class: 'small soft' }, `「你」是近三個月 ${v.games.length} 場的中位，只供參考。比例是推估「打到那時候有幾成會點」。`)),
    spearSheet(v.horses, '')];
}

// How many villagers there are when each economy upgrade is clicked, and in which stretch.
function ecoTable(rows, both = true) {
  return h('div', { class: 'scroll-x' }, h('table', { class: 'nomad-table' }, h('thead', {}, h('tr', {}, ['科技', both ? '幾村點' : '幾村點 / 你', '點城前', '升城中', '到城 3 分內', '3–10 分', '10–20 分'].map(x => h('th', {}, x)))), h('tbody', {}, rows.map(([name, p, m]) => h('tr', {}, h('th', {}, name), h('td', { class: 'num' }, h('b', {}, p[0] ?? '沒點'), ` / ${m[0] ?? '沒點'}`),
    [1, 2, 3, 4].map(i => h('td', { class: 'num' }, h('b', {}, `${p[i]}%`), both ? ` / ${m[i]}%` : '')), h('td', { class: 'num' }, h('b', {}, `${p[5]}%`)))))));
}

// Economy upgrades: which side of the Castle click they come.
function ecoSheet(v) {
  const [, pro, me] = v.eco.find(r => r[0] === '輪軸'), plow = v.eco.find(r => r[0] === '二農'), gold = v.eco.find(r => r[0] === '一金'), sum = (r, to) => r.slice(1, to + 1).reduce((a, b) => a + b, 0);
  return h('section', { class: 'sheet' }, h('h2', {}, '輪軸到城後再點'),
    h('p', {}, `高手平常 ${pro[0]} 村點輪軸，你 ${me[0]} 村。高手只有 ${pro[1]}% 的場在點城前就點，你有 ${me[1]}%。輪軸要 175 食物、50 木，還佔 TC 75 秒，等於少 3 個村民，封建先把食物留給點城。`),
    h('p', { class: 'small soft' }, '每格粗體是高手，斜線後面是你。'),
    ecoTable(v.eco),
    h('ul', { style: 'padding-left:1.4em' }, h('li', {}, `順序：一木到封就點，一農、一金升城中點，二木一到城就點，輪軸跟著，二農最後。`), h('li', {}, `二農你點得早：到城 10 分內你 ${sum(plow[2], 4)}%，高手 ${sum(plow[1], 4)}%。田還沒鋪滿就先不急，食物木頭留給 TC 和兵。`), h('li', {}, `一金不是每場都點，打到城堡 20 分鐘時高手約 ${sum(gold[1], 5)}% 有點。`)),
    h('p', { class: 'small soft' }, '二木、二農到城才能點。比例是推估「打到那時候有幾成會點」，提早結束的場只算到結束為止。你打到城堡後期的場不多，所以 10 分以後只列高手。'));
}

// Spearmen by how many horses the opponent has.
function spearSheet(v, who = '裝甲開的') {
  const [late, pikes, main] = v.knights, [games, usual, many] = v.me, band = ([a, b]) => b === 0 ? '沒出肉馬' : b > 90 ? `${a} 隻以上` : `${a}–${b} 隻`;
  return h('section', { class: 'sheet' }, h('div', { class: 'row between' }, h('h2', {}, '看到馬，出幾隻槍'), h('span', { class: 'soft num' }, `阿拉伯單挑${who}高手，所有文明 ${v.n} 場`)),
    h('div', { class: 'scroll-x' }, h('table', { class: 'nomad-table' }, h('thead', {}, h('tr', {}, ['對面肉馬', '你出槍', '多半落在', '場數'].map(x => h('th', {}, x)))), h('tbody', {}, v.rows.map(r => h('tr', {}, h('th', {}, band(r)), h('td', { class: 'num' }, h('b', {}, `${r[4]} 隻`)), h('td', { class: 'num' }, r[3] === r[5] ? `${r[3]} 隻` : `${r[3]}–${r[5]} 隻`), h('td', { class: 'num' }, r[2])))))),
    h('ul', { style: 'padding-left:1.4em' }, h('li', {}, '沒看到馬就不用先出槍。都是算到升城堡為止的總數。'),
      late >= 15 ? h('li', {}, `城堡對面出 10 隻以上騎士的有 ${late} 場，只有 ${pikes} 場出槍兵線。主力多半是${main.map(([k, n]) => `${k}（${n} 場）`).join('、')}。`) : '',
      games ? h('li', {}, `你團戰封建平常出 ${usual} 隻槍，${games} 場有 ${many} 場出到 8 隻以上。團戰要顧隊友那邊的馬，多一點合理；但出到 8 隻以上時先想一下，這些食物和木頭是不是該拿去出矛或點城。`) : ''));
}

// Farms at every step of that start, and what more or fewer of them went with.
function farmSheet(f) {
  const [with3, none] = f.before, [many, few] = f.split, cell = (x, c) => h('td', { class: 'num' + (c || '') }, x ?? ''), i = f.steps.indexOf('到城');
  const table = (heads, rows) => h('div', { class: 'scroll-x' }, h('table', { class: 'nomad-table' }, h('thead', {}, h('tr', {}, heads.map(x => h('th', {}, x)))), h('tbody', {}, rows)));
  const line = (name, a, b, me, kind) => h('tr', {}, h('th', {}, name), ...[a, b, me].map((x, k) => cell(x == null ? '' : kind ? span(x) : k === 2 ? h('b', {}, x) : x)));
  const like = Math.abs(f.me[i] - many.farms[i]) < Math.abs(f.me[i] - few.farms[i]);
  return h('section', { class: 'sheet' }, h('div', { class: 'row between' }, h('h2', {}, `田就記 ${[0, 2, i, 5].map(k => f.pro[k]).join('、')}`), h('span', { class: 'soft num' }, `高手單挑肉馬開 ${f.n[0]} 場`)),
    h('ol', { class: 'guns-steps' }, f.when.map(([t, title, text]) => h('li', {}, h('b', { class: 'num' }, `${t} 塊`), h('div', {}, h('h3', {}, title), h('p', {}, text))))),
    h('h3', { style: 'margin-top:16px' }, '你現在'), h('ul', { style: 'padding-left:1.4em' },
      h('li', {}, `每場不一樣：點封時 ${f.spread[0].join('～')} 塊，點城時 ${f.spread[2].join('～')} 塊，到城時 ${f.spread[i].join('～')} 塊。`),
      with3[0] >= 3 && none[0] >= 3 ? h('li', {}, `點封前就鋪好 3 塊以上的 ${with3[0]} 場，${with3[1] ? `${with3[1]} 場` : '沒有一場'}拖過 70 秒才點城。點封後才開始鋪的 ${none[0]} 場，拖了 ${none[1]} 場${none[2] ? `，其中 ${none[2]} 場是軍營太晚，和田無關` : ''}。`) : '',
      like && f.mine.scouts < many.scouts - 1 ? h('li', {}, `肉馬開到城平常鋪了 ${f.me[i]} 塊，但只出 ${f.mine.scouts} 隻肉馬。只出 ${few.scouts} 隻的高手到城 ${few.farms[i]} 塊，木頭先拿去開 TC。`) : '',
      h('li', {}, `果子點封時你 ${f.berries[1][0]} 個人採，高手 ${f.berries[0][0]} 個，不要再多就好。`)),
    h('details', {}, h('summary', {}, '看細節'),
      table(['鋪了幾塊田', '高手', '多數高手', '你'], f.steps.map((name, k) => h('tr', {}, h('th', {}, name), cell(f.pro[k]), cell(`${f.low[k]}～${f.high[k]}`, ' soft'), cell(h('b', {}, f.me[k]))))),
      h('h3', { style: 'margin-top:16px' }, '肉馬多和先開 TC 的差別'),
      table(['', `肉馬多，${many.n} 場`, `先開 TC，${few.n} 場`, '你'], [
        ...f.steps.map((name, k) => k >= 2 && k !== 4 ? line(`${name}的田`, many.farms[k], few.farms[k], f.me[k]) : '').filter(Boolean),
        line('到城後 5 分內的肉馬', many.scouts, few.scouts, f.mine.scouts), line('第二座 TC（到城後）', many.tc2, few.tc2, f.mine.tc2, true), line('第三座 TC（到城後）', many.tc3, few.tc3, f.mine.tc3, true), line('到城後 8 分的村民', many.vils8, few.vils8, f.mine.vils8)]),
      h('p', { class: 'small soft' }, `中位數，你是 ${f.n[1]} 場肉馬開。照到城後 5 分內有沒有出到 5 隻肉馬分兩邊。`)));
}

function gunsTab(v) {
  const late = v.gap.imp > 20 ? `你到帝比高手晚 ${span(v.gap.imp)}` : '你到帝的時間和高手差不多', fast = v.gap.twenty == null ? '' : v.gap.twenty < -20 ? `，但火槍排得更快，早 ${span(-v.gap.twenty)}湊滿 20 隻` : v.gap.twenty > 20 ? `，火槍也晚 ${span(v.gap.twenty)}才湊滿 20 隻` : '，火槍排得一樣快';
  const shot = d => h('a', { class: 'chip', href: proLink(d.id, d.n, d.t) }, emblem(d.civ, 's'), ` ${d.rating}，${d.vils} 村 ${d.click} 點帝`);
  const table = part => h('table', { class: 'nomad-table' }, h('thead', {}, h('tr', {}, ['', '你', '高手', '多數高手'].map(x => h('th', {}, x)))), h('tbody', {}, v.rows.filter(r => r.part === part).map(r => h('tr', { class: r.bad ? 'off' : '' }, h('th', {}, r.name), h('td', { class: 'num' }, h('b', {}, r.me)), h('td', { class: 'num' }, r.pro), h('td', { class: 'num soft' }, r.range)))));
  const r = v.record, of = ([won, n]) => `${n} 場贏 ${won} 場`;
  return [h('section', { class: 'sheet' }, h('h2', {}, `火槍有出來的競技場，${of(r.guns)}`), h('p', {}, `你的競技場團戰，勃根地 ${of(r.civ)}，其他文明 ${of(r.rest)}。同樣這些場裡，別人出火槍的 ${of(r.others)}。看起來是你這套打得熟，不是火槍誰出都贏，不過場數還少，不能當定論。${r.civ[1] > r.guns[1] ? `沒出到火槍的勃根地 ${of([r.civ[0] - r.guns[0], r.civ[1] - r.guns[1]])}。` : ''}`)),
    h('section', { class: 'sheet' }, h('h2', {}, late + fast), h('p', { class: 'soft' }, `比的是火槍出來後還打了 6 分鐘以上的場：你 ${v.n_me} 場，高手 ${v.n_pro} 場（${v.low} 分以上，不分文明）。`),
      v.tips.length ? h('ul', { class: 'pull-said' }, v.tips.map(x => h('li', {}, x))) : ''),
    h('section', { class: 'sheet' }, h('h2', {}, '照這個順序打'), h('p', { class: 'soft' }, '時間是高手的中位數。'), h('ol', { class: 'guns-steps' }, v.plan.map(([t, title, text]) => h('li', {}, h('b', { class: 'num' }, t), h('div', {}, h('h3', {}, title), h('p', {}, text)))))),
    h('section', { class: 'sheet' }, h('h2', {}, '每一項和高手比'), h('p', { class: 'small soft' }, '紅字是比四分之三的高手差。'), h('h3', { style: 'margin-top:14px' }, '到帝以前'), h('div', { class: 'scroll-x' }, table('before')), h('h3', { style: 'margin-top:14px' }, '田和食物'), h('div', { class: 'scroll-x' }, table('farm')), h('p', { class: 'small soft' }, '田是總共鋪了幾塊，沒扣掉被拆的。到城時的田多少是取捨，不標紅：先鋪的田吃得到，但每塊 60 木，會晚一點到城。'), h('h3', { style: 'margin-top:14px' }, '到帝以後'), h('div', { class: 'scroll-x' }, table('after'))),
    h('section', { class: 'sheet' }, h('h2', {}, '火槍打誰划算'), h('p', { class: 'soft' }, '兩邊加起來的損失裡，對面佔多少。超過一半就是賺。'), h('div', { class: 'guns-against' }, v.against.map(r => [h('span', {}, r.name), h('i', { class: r.took < 50 ? 'bad' : '' }, h('u', { style: `width:${r.took}%` })), h('b', { class: 'num' }, `${r.took}%`), h('span', { class: 'small soft num' }, `${r.n} 波（你 ${r.mine}）`)])),
      h('p', { class: 'small soft' }, `火槍佔四分之一以上的交戰，你和高手合在一起算。每種只有幾波到十幾波，當方向看就好。你自己的 ${v.fights} 波，對面佔了 ${v.took}%。`)),
    h('section', { class: 'sheet' }, h('h2', {}, '回去看'), h('h3', { style: 'margin-top:10px' }, '你的場'), h('div', { class: 'chips', style: 'margin-top:8px' }, v.mine.map(g => chip(gameLink(g.id, g.t), `${when(g.id, true)} ${g.vils} 村 ${g.click} 點帝，${resultWord(g.won)}`))),
      h('h3', { style: 'margin-top:14px' }, '高手贏的場'), h('div', { class: 'chips', style: 'margin-top:8px' }, v.demos.map(shot)),
      v.quick ? [h('h3', { style: 'margin-top:14px' }, '另一種打法：快帝'), h('p', {}, `還有 ${v.quick.n} 場高手 ${v.quick.vils} 村、${v.quick.click} 就點帝，贏了 ${v.quick.won} 場。這種打法要隊友先撐住，和你的不一樣，沒有算進上面的數字。`), h('div', { class: 'chips', style: 'margin-top:8px' }, v.quick.demos.map(shot))] : '')];
}

function gunsCard(d) {
  return h('section', { class: 'sheet' }, h('div', { class: 'row between' }, h('h2', {}, '這場的火槍火砲'), h('a', { href: '#/drill/guns', onclick: () => choose({ drill: 'bur', mode: 'team' }) }, '看怎麼打')), d.tips.length ? h('ul', { class: 'pull-said' }, d.tips.map(x => h('li', {}, x))) : h('p', {}, '升帝和出火槍的節奏和高手差不多。'),
    h('div', { class: 'scroll-x' }, h('table', { class: 'nomad-table' }, h('thead', {}, h('tr', {}, ['', '這場', '高手'].map(x => h('th', {}, x)))), h('tbody', {}, d.rows.map(r => h('tr', { class: r.bad ? 'off' : '' }, h('th', {}, r.name), h('td', { class: 'num' }, h('b', {}, r.me)), h('td', { class: 'num soft' }, r.pro)))))));
}

function pullCard(d) {
  return h('section', { class: 'sheet' }, h('div', { class: 'row between' }, h('h2', {}, '點封到點城的派工'), h('a', { href: '#/drill/pull' }, '看怎麼做')), h('p', { class: 'soft' }, `和高手的${d.kind}比。`),
    h('div', { class: 'scroll-x' }, h('table', { class: 'nomad-table' }, h('thead', {}, h('tr', {}, ['', '這場', '高手'].map(x => h('th', {}, x)))), h('tbody', {}, d.rows.map(r => h('tr', { class: r.bad ? 'off' : '' }, h('th', {}, r.name), h('td', { class: 'num' }, h('b', {}, r.me)), h('td', { class: 'num soft' }, r.pro)))))));
}

// ---- the opening on Nomad --------------------------------------------------------------------------------------------

async function nomad() {
  const v = await get('nomad');
  const row = k => v.rows.find(r => r.key === k), feudal = row('feudal'), [first, of] = v.wins.feudal;
  const bar = h('div', { class: 'drills', role: 'group', 'aria-label': '練習課題' }, home.drills.map(d => h('button', { type: 'button', 'aria-pressed': false, onclick: () => { choose({ drill: d.key, mode: d.mode }); location.hash = '#/drill'; } }, emblem(d.civ, 's'), d.name)), nomadLink(true));
  const card = t => h('section', { class: 'sheet' }, h('h2', {}, t.title), h('p', {}, t.detail), t.more.length ? h('p', { class: 'soft' }, t.more.join('。') + '。') : '', h('p', { class: 'nomad-do' }, t.todo),
    h('div', { class: 'track' }, t.points.slice(0, 14).reverse().map(([value, id, ok]) => h('a', { href: gameLink(id, 0), class: ok ? 'ok' : '', 'data-tip': `${when(id)}\n${ok ? '和高手差不多' : '比多數高手差'}，點開看這場` }, h('b', { class: 'num' }, value), when(id, true)))));
  page.replaceChildren(h('div', { class: 'stack' }, bar,
    h('div', {}, h('h1', {}, '游牧，前 16 分鐘'), h('p', { class: 'soft' }, `不分文明。高手是 ${v.n_games} 場裡 ${v.low} 分以上的 ${v.n_pro} 人，你是近 ${home.days / 30} 個月的 ${v.n_me} 場團戰${v.n_me < 10 ? '，場數少，先當參考' : ''}。`)),
    feudal?.me ? h('section', { class: 'focus' }, h('h1', {}, `你 ${feudal.me.text} 點封，高手 ${feudal.pro.text}`),
      h('p', {}, `${of} 場裡有 ${first} 場是贏的那邊先點封。${['dock', 'ship'].map(row).filter(r => r?.late > 20).map(r => `你的${r.name}晚了 ${span(r.late)}`).join('，')}。`), h('div', { class: 'row', style: 'margin-top:16px' }, h('button', { class: 'btn main', type: 'button', onclick: () => document.getElementById('nomad-coach').scrollIntoView({ behavior: 'smooth' }) }, '照高手的時間跟練'))) : '',
    v.tips.length ? h('div', { class: 'nomad-tips' }, v.tips.map(card)) : '',
    h('section', { class: 'sheet' }, h('h2', {}, '照這個順序打'), h('p', { class: 'soft' }, '時間是高手的中位數。'), h('ol', { class: 'nomad-steps' }, v.script.map(s => h('li', {}, h('b', { class: 'num' }, clock(s.t)), pic(s.icon), h('div', {}, h('h3', {}, s.title), h('p', {}, s.text)))))),
    h('section', { class: 'sheet' }, h('h2', {}, '每一項和高手比'), h('div', { class: 'scroll-x' }, h('table', { class: 'nomad-table' }, h('thead', {}, h('tr', {}, ['', '你', '高手', '多數高手', '比你高一點', '比多數高手差'].map(x => h('th', {}, x)))),
      h('tbody', {}, v.rows.map(r => h('tr', {}, h('th', {}, r.name), h('td', { class: 'num' }, h('b', {}, r.me?.text ?? '')), h('td', { class: 'num' }, r.pro.text), h('td', { class: 'num soft' }, r.pro.range), h('td', { class: 'num soft' }, v.near.rows[r.key] ?? ''), h('td', { class: 'num' }, r.better && r.n ? `${r.worse} / ${r.n} 場` : '')))))),
      h('p', { class: 'small soft' }, `「比你高一點」是 1500～1650 分的 ${v.near.n} 人。漁船數是排了幾艘，沒扣掉被打掉的。`)),
    h('section', { id: 'nomad-coach' }, h('h2', {}, '跟練'), coach('游牧・開局', v.rehearsal, [])),
    h('section', {}, h('h2', {}, '高手對局'), h('div', { class: 'sheet', style: 'padding:4px 0;margin-top:10px' }, v.demos.map(e => h('a', { class: 'game', href: proLink(e.id, e.n, 0) }, h('span', { class: 'bar w' }), h('span', { class: 'who' }, emblem(e.civ, 's')),
      h('span', { class: 'mid' }, h('b', {}, `${e.civ_name}，積分 ${e.rating}`), h('span', { class: 'small soft' }, e.text)), h('span', { class: 'small soft num', style: 'text-align:right' }, e.kind, h('br'), clock(e.seconds))))))));
}

function nomadCard(rows) {
  const bad = rows.filter(r => r.bad);
  return h('section', { class: 'sheet' }, h('div', { class: 'row between' }, h('h2', {}, '這場的游牧開局'), h('a', { href: '#/nomad' }, '看高手怎麼開')),
    bad.length ? h('div', { class: 'scroll-x' }, h('table', { class: 'nomad-table' }, h('thead', {}, h('tr', {}, ['', '這場', '多數高手'].map(x => h('th', {}, x)))), h('tbody', {}, bad.map(r => h('tr', {}, h('th', {}, r.name), h('td', { class: 'num' }, h('b', {}, r.me)), h('td', { class: 'num soft' }, r.range)))))) : h('p', {}, '每一項都在多數高手的範圍內。'),
    bad.length ? h('p', { class: 'nomad-do' }, bad[0].todo) : '');
}

// ---- games -------------------------------------------------------------------------------------------------------

let shown = { drill: 'all', count: 40 };

async function games(id, t) {
  const all = await get('games');
  const filters = [['all', '近期團戰'], ...home.drills.map(d => [d.key, d.name]), ['old', '更早和 1v1'], ['skip', '朋友局和短局'], ['solo', '單練']];
  const list = all.filter(g => shown.drill === 'all' ? g.recent : shown.drill === 'old' ? g.online && !g.skip && !g.recent : shown.drill === 'skip' ? g.skip : shown.drill === 'solo' ? !g.online : g.recent && g.drill === shown.drill);
  const current = all.find(g => String(g.id) === id) || list[0];
  const right = h('div');
  const keep = document.querySelector('.scroll')?.scrollTop || 0;
  page.replaceChildren(h('div', { class: 'stack' }, h('div', { class: 'row between' }, h('h1', {}, '對局'), seg(filters, shown.drill, v => { shown = { drill: v, count: 40 }; location.hash === '#/games' ? games() : (location.hash = '#/games'); })),
    h('div', { class: 'split', style: 'grid-template-columns:minmax(0,370px) minmax(0,1fr)' },
      h('div', { class: 'sheet scroll game-list' }, list.length ? list.slice(0, shown.count).map(g => gameRow(g, g === current)) : h('p', { class: 'empty', style: 'padding:24px' }, '沒有符合的對局。'),
        list.length > shown.count ? h('button', { class: 'plain', style: 'width:100%;padding:14px', onclick: () => { shown.count += 40; games(id, t); } }, '看更早的') : ''), right)));
  document.querySelector('.scroll').scrollTop = keep;
  if (current) right.replaceChildren(await review(await get(`game-${current.id}`), t));
}

async function proGame(id, n, t) {
  const d = await get(`pro/${id}/${n}`);
  page.replaceChildren(h('div', { class: 'stack' }, h('p', {}, h('button', { class: 'plain', onclick: () => history.back() }, '回上一頁')), await review(d, t, true)));
}

async function review(d, t, pro) {
  const me = d.players.find(p => p.n === d.me), foe = d.players.find(p => p.n === d.foe);
  const chart = timeline(d, x => mark(x));
  const buttons = [];
  const kinds = [['key', '重點'], ['all', '全部']];
  let kind = 'key';
  const heavy = d.moments.filter(m => m.kind !== 'army').sort((a, b) => b.weight - a.weight).slice(0, 12);
  const holder = h('ol', { class: 'moments scroll' });
  const place = minimap(d);
  const mark = x => {
    chart.move(x); place?.move(x);
    situation.replaceChildren(...sides(x));
    let at = null;
    for (const b of buttons) { b.removeAttribute('aria-current'); if (b.time <= x + 1) at = b; }
    at?.setAttribute('aria-current', 'true');
    noteTime.textContent = clock(x);
    now = Math.round(x);
  };
  const draw = () => {
    buttons.length = 0;
    const list = kind === 'key' ? d.moments.filter(m => heavy.includes(m)) : d.moments;
    holder.replaceChildren(...list.map(m => { const b = h('button', { type: 'button', onclick: () => mark(m.t) }, h('span', { class: 'num' }, clock(m.t)), h('span', { class: 'dot ' + m.kind }), h('span', {}, h('b', {}, m.title), h('br'), h('span', { class: 'soft small' }, m.detail))); b.time = m.t; buttons.push(b); return h('li', {}, b); }));
    if (!list.length) holder.replaceChildren(h('li', { class: 'empty' }, '這場沒有明顯要回看的地方。'));
  };
  let now = t != null ? Number(t) : d.headline?.t ?? 0;
  const noteTime = h('b', { class: 'num' }), situation = h('div', { class: 'sides' });
  const sides = x => {                     // both sides at this moment, side by side
    const m = d.moments.filter(m => m.t <= x + 1 && m.t > x - 90).at(-1);
    if (!m?.foe) return [];
    return [['me', d.file && !pro ? '你' : '高手', me.civ], ['foe', '對手', foe.civ]].map(([k, n, c]) => { const s = m[k]; return h('div', { class: k }, h('div', { class: 'row', style: 'gap:8px' }, emblem(c, 's'), h('b', {}, `${n}當時`), h('span', { class: 'num' }, `${s.age}，${s.vils} 村，${s.tcs} TC，手上 ${s.bank ?? '?'}`)),
      h('div', { class: 'row', style: 'margin-top:6px' }, s.army.length ? s.army.map(([u, q]) => h('span', { class: 'unit' }, pic(u, 's'), `${u} ${q}`)) : h('span', { class: 'soft' }, '五分鐘內沒排兵')),
      h('div', { class: 'small soft', style: 'margin-top:4px' }, s.makers.length ? s.makers.map(([b, q]) => `${b} ${q}`).join('、') : '還沒有軍事建築')); });
  };
  const text = h('textarea', { 'aria-label': '這一刻的筆記', placeholder: pro ? '看到什麼想學的，寫下來' : '當時在想什麼、看到了什麼，寫下來下次才比得出來' });
  const notes = h('div');
  const key = pro ? `pro-${d.id}` : d.id;
  const showNotes = async () => { const list = (await get('notes', true)).filter(n => String(n.game) === String(key)); notes.replaceChildren(...list.map(n => h('p', { class: 'note', style: 'margin-top:10px' }, n.t != null ? h('b', { class: 'num' }, clock(n.t) + ' ') : '', n.text))); };
  const save = h('button', { class: 'btn', type: 'button', onclick: async () => { if (!text.value.trim()) return text.focus(); save.disabled = true; try { await post('api/note', { game: key, t: now, text: text.value }); text.value = ''; await showNotes(); } finally { save.disabled = false; } } }, '存筆記');
  draw(); await showNotes();
  const box = h('div', { class: 'stack' },
    h('div', { class: 'row', style: 'gap:18px' }, emblem(me.civ, 'l'), h('div', {}, h('h1', {}, `${pro ? '高手的' : ''}${me.civ_name}${foe ? `，對${foe.civ_name}` : ''}`),
      h('p', { class: 'soft' }, h('span', { class: 'verdict ' + (me.won ? 'w' : me.won === false ? 'l' : '') }, resultWord(me.won)), `，${d.map} ${d.kind}，${clock(d.seconds)}${pro ? `，積分 ${me.rating ?? '不明'}` : `，${when(d.start)}`}。走${planText(d.plan)}。`))),
    d.skip ? h('p', { class: 'note' }, `${d.skip}，不列入分析。`) : '', ...(d.story ? storyPart(d.story, x => { mark(x); chart.el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }) : []), ...(d.fixes || []).map(f => fixCard(f, true)), d.nomad ? nomadCard(d.nomad) : '', d.pull && !d.skip ? pullCard(d.pull) : '', d.guns ? gunsCard(d.guns) : '', d.trades?.length ? tradeCard(d.trades) : '',
    h('section', { class: 'sheet' }, chart.el, situation), place ? h('section', { class: 'sheet' }, h('h2', {}, '這時候蓋了什麼、蓋在哪'), h('p', { class: 'soft' }, '跟著上面的時間線走。方向和遊戲裡的小地圖一樣。'), place.el) : '',
    h('div', { class: 'split', style: 'grid-template-columns:minmax(0,1.2fr) minmax(0,1fr)' },
      h('section', { class: 'sheet' }, h('div', { class: 'row between' }, h('h2', {}, '值得回看'), seg(kinds, kind, (k, again) => { kind = k; again(k); draw(); })), h('p', { class: 'soft small' }, '點一下，上面的時間線會跳過去。損失數含建築，資料看不到畫面，原因要回遊戲裡看。'), holder),
      h('section', { class: 'stack' }, h('div', { class: 'sheet' }, h('h2', {}, '筆記'), h('p', { class: 'soft' }, '記在 ', noteTime), text, h('div', { style: 'margin-top:8px' }, save), notes),
        fixed ? h('p', { class: 'small soft' }, '筆記只存在這個瀏覽器。') : d.file && !pro ? h('p', { class: 'small soft' }, '錄影檔：', d.file) : '')),
    d.compare?.length ? h('section', { class: 'sheet' }, h('h2', {}, '這場和高手平常的時間'), h('p', { class: 'soft' }, '同樣開局的高手有 6 場以上，就只跟他們比，團戰不夠就用 1v1 的。封建用遊戲時間，城堡以後從你自己到城開始算。「看情況」的步驟高手早晚差很多，不用對時間。'), flowTable(d.compare.map(c => ({ ...c, pro: c, me: c.me != null ? { mid: c.me } : null, points: [] })), { one: true })) : '');
  requestAnimationFrame(() => mark(now));
  return box;
}

// ---- unit switches ----------------------------------------------------------------------------------------------

let scope = 'drill', part = 'foe';

async function switches() {
  const general = await get('general');
  const pick = await drillPick(switches);
  const view = pick.view, wide = scope === 'all';
  const body = h('div', { class: 'stack' });
  page.replaceChildren(h('div', { class: 'stack' }, h('h1', {}, '轉兵和搭配'),
    h('div', { class: 'row between' }, seg([['foe', '對手轉兵，怎麼應對'], ['self', '自己要轉，先備什麼'], ['siege', '攻城武器配誰'], ['rule', '轉兵原則']], part, p => { part = p; switches(); }),
      part === 'siege' || part === 'rule' ? '' : seg([['drill', '只看這個課題'], ['all', '所有高手對局']], scope, s => { scope = s; switches(); })), wide || part === 'siege' || part === 'rule' ? '' : pick.bar, body));
  if (part === 'foe') body.append(...foePart(wide ? general.answers : view.answers, wide ? general.n : view.n_pro));
  if (part === 'self') body.append(...selfPart(wide ? general.switches : view.switches, wide ? [] : view.my_switches, wide ? [] : view.switch_cases));
  if (part === 'siege') body.append(...siegePart(general));
  if (part === 'rule') body.append(videoList(general.videos));
}

function foePart(rows, n) {
  let age = rows.some(r => r.age === 'castle') ? 'castle' : rows[0]?.age;
  const body = h('div'), names = { feudal: '封建', castle: '城堡', imperial: '帝王' };
  const draw = () => body.replaceChildren(...rows.filter(r => r.age === age).slice(0, 14).map(r => h('section', { class: 'case' },
    h('div', { class: 'what' }, pic(r.name, 'l'), h('div', {}, h('h3', {}, `對手出${r.name}`), h('p', { class: 'soft small' }, `高手遇過 ${r.pro.n} 次`))),
    h('div', {}, r.pro.lines.slice(0, 5).map(l => h('div', { class: 'answer' }, unit(l.name), h('div', { class: 'meter', 'data-tip': `遇到這個情況 ${share(l.share)}，平常 ${share(l.usual)}` }, h('div', { style: `width:${l.share * 100}%` }), h('i', { style: `left:${l.usual * 100}%` })), h('span', { class: 'num' }, share(l.share)),
      h('span', { class: 'small soft' }, l.added ? `新加 ${l.added} 次，${l.delay ? clock(l.delay) + ' 後' : '馬上排'}` : '本來就在出'))),
      r.pro.techs.length ? h('div', { class: 'chips', style: 'margin-top:8px' }, r.pro.techs.slice(0, 4).map(t => h('span', { class: 'chip', style: 'cursor:default', 'data-tip': `${t.n} 次在五分鐘內點，平常 ${span(t.delay)}後` }, pic(t.name, 's'), `${t.name} ${share(t.share)}`))) : ''),
    h('div', {}, r.me ? [h('p', { class: 'soft small' }, `你遇過 ${r.me.n} 次，五分鐘內手上有`), r.me.lines.slice(0, 3).map(l => h('div', { class: 'row', style: 'flex-wrap:nowrap;padding:4px 0' }, unit(l.name), h('div', { class: 'meter you' }, h('div', { style: `width:${l.share * 100}%` })), h('span', { class: 'num' }, share(l.share)))),
      h('div', { class: 'chips', style: 'margin-top:8px' }, (r.mine || []).slice(0, 3).map(c => chip(gameLink(c.game, c.t), `${when(c.game, true)} ${clock(c.t)}`)))]
      : [h('p', { class: 'soft small' }, '看高手的例子'), h('div', { class: 'chips' }, r.cases.slice(0, 4).map(c => chip(proLink(c.game, c.player, c.t), `${clock(c.t)} ${resultWord(c.won)}`)))]))));
  if (!rows.length) return [h('p', { class: 'empty' }, '這個課題的高手對局還不夠多，先切到「所有高手對局」。')];
  const bar = h('div', {});
  const redraw = () => { bar.replaceChildren(seg(Object.entries(names).filter(([k]) => rows.some(r => r.age === k)), age, a => { age = a; redraw(); })); draw(); };
  redraw();
  return [h('p', { class: 'note' }, `來自 ${n} 場高手對局。從對手開始排那批兵算起五分鐘。錄影看不到你什麼時候偵查到，所以時間是「對手開始排」之後，不是你看到之後。長條裡的直線是高手平常出這種兵的比例，長條超過直線越多，越像是為了應對才出的。`), bar, body];
}

function selfPart(rows, mine, cases) {
  if (!rows.length) return [h('p', { class: 'empty' }, '這個課題裡同一種轉兵不到三次，先切到「所有高手對局」。')];
  const lead = x => x < -15 ? `提早 ${span(-x)}` : x > 15 ? `晚 ${span(x)}` : '同時';
  return [h('p', { class: 'note' }, '高手轉兵前後的狀態。看「已經有幾座建築」和「先點了什麼」，那就是你要提早準備的東西。'),
    h('div', {}, rows.slice(0, 16).map(r => { const own = mine.filter(m => m.line === r.line && m.age === r.age), ex = cases.filter(c => c.line === r.line && c.age === r.age); return h('section', { class: 'case' },
      h('div', { class: 'what' }, pic(r.to, 'l'), h('div', {}, h('h3', {}, `${r.age_name}轉${r.to}`), h('p', { class: 'soft small' }, `高手 ${r.n} 次，${record(r)}`))),
      h('div', { class: 'stack', style: 'gap:12px' },
        r.building ? h('p', {}, '開始排時已經有 ', h('b', { class: 'num' }, `${r.ready} 座${r.building}`), r.soon ? `，之後再補 ${r.soon} 座` : '', r.bank != null ? `，手上 ${r.bank} 資源` : '', `。這輪平常排 ${r.count} 隻。`) : '',
        r.techs.length ? h('div', { class: 'chips' }, r.techs.map(([n, k, t]) => h('span', { class: 'chip', style: 'cursor:default', 'data-tip': `${r.n} 次裡有 ${k} 次` }, pic(n, 's'), `${n}，${lead(t)}`))) : '',
        h('p', { class: 'soft small' }, `本來在出：${r.from.map(x => x[0]).join('、')}。面對：${r.foe.map(x => x[0]).join('、') || '不明'}。`)),
      h('div', {}, h('p', { class: 'soft small' }, '一起出的兵'), r.with.length ? h('div', { class: 'row' }, r.with.map(([n, k]) => h('span', { 'data-tip': `${k} 次` }, unit(n)))) : h('p', {}, '單出這一種'),
        own.length ? [h('p', { class: 'soft small', style: 'margin-top:10px' }, `你轉過 ${own.length} 次`), h('div', { class: 'chips' }, own.slice(0, 3).map(m => chip(gameLink(m.game, m.t), `${when(m.game, true)} ${clock(m.t)}，${m.ready} 座`)))]
          : ex.length ? h('div', { class: 'chips', style: 'margin-top:10px' }, ex.slice(0, 3).map(c => chip(proLink(c.game, c.player, c.t), `${clock(c.t)} ${resultWord(c.won)}`))) : '')); }))];
}

function pairing(g) {
  const at = (body, name) => { const r = g.siege.castle?.[body]; return r ? (r.siege.find(x => x[0] === name)?.[1] || 0) / r.n : 0; };
  return `高手城堡時代的實際比例：衝車在近戰為主時 ${share(at('melee', '衝車'))}、遠程為主時 ${share(at('ranged', '衝車'))}；頭車在遠程為主時 ${share(at('ranged', '頭車'))}、近戰為主時 ${share(at('melee', '頭車'))}。`;
}

function siegePart(g) {
  const bodies = [['melee', '近戰為主'], ['ranged', '遠程為主'], ['mixed', '兩種都多']], ages = [['castle', '城堡時代'], ['imperial', '帝王時代']];
  return [h('p', { class: 'note' }, '衝車吃箭塔和 TC 的箭，要近戰在旁邊擋人；頭車和火砲從後面打，遠程可以一起輸出。' + pairing(g)),
    ...ages.map(([a, an]) => h('section', {}, h('h2', {}, an), h('div', { class: 'split', style: 'grid-template-columns:repeat(3,minmax(0,1fr));margin-top:12px' }, bodies.map(([b, bn]) => { const r = g.siege[a]?.[b], m = g.my_siege[a]?.[b];
      return h('div', { class: 'sheet' }, h('h3', {}, bn), h('p', { class: 'soft small' }, `高手 ${r?.n ?? 0} 場，你 ${m?.n ?? 0} 場`), (r?.siege || []).slice(0, 5).map(([n, k]) => { const own = m?.siege.find(x => x[0] === n)?.[1] || 0; return h('div', { class: 'answer', style: 'grid-template-columns:118px 1fr 48px' }, unit(n), h('div', { style: 'display:grid;gap:3px' }, h('div', { class: 'meter' }, h('div', { style: `width:${k / r.n * 100}%` })), m?.n ? h('div', { class: 'meter you', 'data-tip': `你 ${own} / ${m.n} 場` }, h('div', { style: `width:${own / m.n * 100}%` })) : ''), h('span', { class: 'num' }, share(k / r.n))); })); })))),
    h('div', { class: 'key' }, h('span', {}, h('i', { class: 'k-range', style: 'background:var(--pro)' }), '高手'), h('span', {}, h('i', { class: 'k-range', style: 'background:var(--you);border-color:var(--you)' }), '你')),
    h('section', { class: 'sheet' }, h('h2', {}, '高手最常見的完整組合'), h('div', { class: 'split', style: 'grid-template-columns:1fr 1fr' }, ages.map(([a, an]) => h('div', {}, h('h3', { style: 'margin:12px 0 6px' }, an), comboTable(g.combos[a].filter(c => (c.melee || c.ranged) && c.siege).slice(0, 8))))))];
}

// ---- civs -------------------------------------------------------------------------------------------------------

let civMap = 'open', civTab = 'plan';
const MAPS = { open: '阿拉伯', arena: '競技場' };

async function civs() {
  const list = await get('civs');
  const grid = h('div', { class: 'civgrid' });
  const draw = q => grid.replaceChildren(...list.filter(c => c.name.includes(q)).sort((a, b) => b.mine_n - a.mine_n || a.name.localeCompare(b.name, 'zh-Hant')).map(c => h('a', { href: `#/civs/${c.id}` }, emblem(c.id),
    h('span', {}, h('b', {}, c.name), h('span', { class: 'small soft' }, c.mine_n ? `你打過 ${c.mine_n} 場，贏 ${c.mine_won}` : c.route.open || c.route.arena || '樣本不夠')))));
  draw('');
  page.replaceChildren(h('div', { class: 'stack' }, h('div', { class: 'row between' }, h('div', {}, h('h1', {}, '文明速成'), h('p', { class: 'soft' }, '抽到不熟的文明，先看這裡：高手最常怎麼開、幾分到城、出什麼兵。')),
    h('input', { type: 'search', placeholder: '找文明', 'aria-label': '找文明', oninput: e => draw(e.target.value.trim()) })), grid));
}

async function civ(id) {
  const c = await get(`civ-${id}`);
  const maps = Object.keys(c.parts);
  if (maps.length && !maps.includes(civMap)) civMap = maps[0];
  const p = c.parts[civMap], body = h('div', { class: 'stack' });
  const rate = c.ladder?.[0] >= 30 ? `1v1 1700 以上勝率 ${(c.ladder[1] / c.ladder[0] * 100).toFixed(1)}%（${c.ladder[0]} 場，各種地圖）` : '';
  page.replaceChildren(h('div', { class: 'stack' }, h('p', {}, h('a', { href: '#/civs' }, '所有文明')),
    h('div', { class: 'row between' }, h('div', { class: 'row', style: 'gap:20px' }, emblem(c.id, 'l'), h('div', {}, h('h1', {}, c.name), h('p', { class: 'soft' }, [rate, c.mine_n ? `你打過 ${c.mine_n} 場，贏 ${c.mine_won}` : '你最近沒打過'].filter(Boolean).join('。')))),
      maps.length > 1 ? seg(maps.map(m => [m, MAPS[m]]), civMap, m => { civMap = m; civ(id); }) : ''),
    h('div', { class: 'split' }, body, h('aside', { class: 'sheet', style: 'white-space:pre-line' }, h('h3', {}, '文明特色'), h('p', { class: 'small', style: 'margin-top:6px' }, c.text.replace(/\n\n+/g, '\n\n'))))));
  if (!p) return body.append(h('p', { class: 'empty' }, '這個文明的高手對局還不夠，之後抓到會自動補上。'));
  const { feudal: open, castle, n: openN } = p.routes[0], own = p.flows.find(f => f.name.startsWith(open.replace('戰矛', '矛兵')));      // one real plan, not the commonest opening glued to the commonest castle building
  const find = k => (own || p).steps.find(s => s.key === k)?.at;
  const comboLine = a => p.army[a].cores[0] && [p.army[a].cores[0].core, ...p.army[a].cores[0].partners.slice(0, 2).map(x => x.name)];
  const times = [['點封', 'feudal_click'], ['點城', 'castle_click'], ['點帝', 'imperial_click']].filter(x => find(x[1])).map(([n, k]) => `${n} ${clock(find(k))}`).join('，');
  body.append(h('section', { class: 'focus' }, h('p', { class: 'soft' }, `${MAPS[civMap]}照這樣打（高手 ${p.n} 場）`), h('h1', {}, open.replace('戰矛', '矛兵') + (castle ? `，到城先${castle}` : '')),
      h('p', {}, `${times}${own ? `（${own.name} ${own.n} 場的中間值）` : ''}。最多人走這條，${p.n} 場裡有 ${openN} 場。${p.n < 5 ? '場數還少，先當參考。' : ''}`),
      ...[['castle', '城堡'], ['imperial', '帝王']].map(([a, n]) => comboLine(a) ? h('div', { class: 'row', style: 'margin-top:14px' }, h('b', {}, `${n}主力`), comboLine(a).map(x => unit(x))) : '')),
    h('div', { class: 'tabs' }, [['plan', '流程'], ['coach', '跟練'], ['army', '兵種'], ['demo', '高手對局']].map(([k, n]) => h('button', { type: 'button', 'aria-selected': k === civTab, onclick: () => { civTab = k; civ(id); } }, n))),
    ...(civTab === 'plan' ? [...flowSheets(p.flows, { steps: p.steps, workers: { pro: p.workers, me: [] } }, { quiet: true, top: p.top }), h('h2', {}, '高手走過的路線'), ...p.routes.map(r => h('div', { class: 'route' }, h('div', {}, h('b', {}, r.feudal + (r.castle ? `，到城先${r.castle}` : '')), h('div', { class: 'soft small' }, routeDetail(r))), h('span', {}, `${r.n} 場`), h('span', { class: 'soft small' }, record(r)), h('a', { class: 'chip', href: proLink(r.example, r.player) }, '看一場')))]
      : civTab === 'coach' ? [coach(`${c.name}・${MAPS[civMap]}`, p.rehearsal, [])]
      : civTab === 'army' ? [['feudal', '封建'], ['castle', '城堡'], ['imperial', '帝王']].map(([a, n]) => h('section', { class: 'sheet' }, h('h2', {}, `${n}主力配什麼`), coreList(p.army[a]), p.army[a].versus.length ? h('div', { style: 'margin-top:20px' }, h('h3', { style: 'margin-bottom:10px' }, '看對手出什麼'), versusList(p.army[a])) : ''))
      : [h('div', { class: 'sheet', style: 'padding:4px 0' }, p.examples.map(proRow))]));
}

// ---- running it -------------------------------------------------------------------------------------------------

const ROUTES = { answer: (...rest) => answers(page, home, rest), '': today, nomad, drill, games, pro: proGame, switch: switches, civs: id => id ? civ(id) : civs() };

async function show() {
  const [name = '', ...rest] = location.hash.replace(/^#\/?/, '').split('/');
  document.querySelectorAll('[data-nav]').forEach(a => a.dataset.nav === (name === 'pro' || name === 'nomad' ? 'drill' : name) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  speechSynthesis?.cancel();
  document.dispatchEvent(new Event('leave'));
  tip.hide();
  try { await (ROUTES[name] || today)(...rest); } catch (e) { console.error(e); page.replaceChildren(h('p', { class: 'empty' }, `這一頁打不開：${e.message}`)); }
}

async function poll(first) {
  try {
    const s = await get('state', true);
    if (first) choices = s.choices;
    statusLine.textContent = s.error || (s.busy && s.text ? `${s.text}…` : home ? `${home.n_me} 場你的，${home.n_pro} 場高手` : '');
    if (s.built && s.built !== built) {
      const fresh = built !== null;
      built = s.built;
      get.clear();
      home = await get('home');
      setIcons(await (await fetch('icons/names.json', { cache: 'no-cache' })).json().catch(() => ({})));
      if (!fresh || !document.querySelector('.coach.running, textarea:focus, .options, .asking')) await show();   // never pull a page away mid-use
    } else if (!home) page.replaceChildren(h('p', { class: 'empty' }, s.text ? `第一次整理資料，${s.text}…` : '準備中…'));
  } catch { statusLine.textContent = '程式已經關閉，重新點桌面圖示就會打開'; }
}

function theme(value) {
  document.documentElement.dataset.theme = value;
  document.getElementById('theme').textContent = value === 'dark' ? '淺色' : '深色';
}
document.getElementById('theme').onclick = () => { const v = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; theme(v); choose({ theme: v }); };
addEventListener('hashchange', () => { scrollTo(0, 0); show(); });
await poll(true);
theme(choices.theme || 'light');
while (!fixed) { await new Promise(r => setTimeout(r, home ? 15000 : 1500)); await poll(); }
