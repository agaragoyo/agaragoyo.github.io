// 여러 파일이 같이 쓰는 작은 도구.
import { DOUBLE_CLICK_MS, DRAG_THRESHOLD } from './config.js';

export const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const wait = ms => new Promise(r => setTimeout(r, ms));
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// 글을 치는 칸인지. 화면 전체에서 키를 받는 쪽(아바타, 가구 가까이 보기)은 이런 칸에서 친 키를 가로채지 않는다.
export const isField = el => el instanceof HTMLElement && (el.matches('input, textarea, select') || el.isContentEditable);

// 두 번 누르기 판정기. 같은 것(what)을 DOUBLE_CLICK_MS 안에 다시 누르면 true를 돌려준다.
// 바탕화면 아이콘과 창 제목 줄이 같이 쓴다. 한 번 누르기와 헷갈리지 않게 브라우저의 dblclick 대신 클릭 간격을 직접 잰다.
// 바탕화면 방의 가구와 현관문, 펫은 한 번 눌러 쓴다(아래 dropRepeat).
//   const twice = doubleClick();
//   onclick: () => { if (twice(app.id)) open(app.id); }
export function doubleClick() {
  let last = null;
  let at = -Infinity;
  return what => {
    const now = performance.now();
    if (what === last && now - at < DOUBLE_CLICK_MS) {
      at = -Infinity;
      return true;
    }
    last = what;
    at = now;
    return false;
  };
}

// 한 번 눌러 쓰는 것(바탕화면 방의 가구와 현관문, 펫)을 누르면 부른다. 그 바로 뒤에 같은 자리로 이어 온 누르기를 버린다(known-issues 138).
// 웹 링크도 습관처럼 두 번 누르는 사람이 많다(Baymard 조사에서 40대 이상은 절반이 넘었다). 둘째 누르기를 그대로 두면 켠 스탠드가 바로 꺼지고,
// 첫 누르기가 연 가까이 보기는 그 자리에 깔린 어두운 바깥이 눌려 닫힌다. 둘째 누르기는 첫 누르기가 그 자리에 띄운 것이 받으므로 받는 것은 따지지 않는다.
// 뗀 때부터 DOUBLE_CLICK_MS 안에 DRAG_THRESHOLD 안쪽에서 시작한 왼쪽 단추 누르기를 pointerdown부터 click까지 window에서 먼저 받아 버리고,
// 그 누르기를 뗀 때부터 다시 잰다(세 번 누르기). 사람이 누른 것만 보므로 키보드로 누른 단추와 스크립트가 보낸 click은 그대로 간다.
//   el.addEventListener('click', e => { dropRepeat(e); use(); });
let repeat = null;  // 방금 한 번 눌러 쓴 자리와 뗀 때 { x, y, t }
let eating = false; // 버리는 누르기가 이어지는 중
let hooked = false;
function eatRepeat(e) {
  if (e.type === 'pointerdown' && e.isTrusted) {
    const r = repeat;
    eating = !!r && e.button === 0 && e.timeStamp - r.t < DOUBLE_CLICK_MS && Math.hypot(e.clientX - r.x, e.clientY - r.y) < DRAG_THRESHOLD;
    repeat = eating ? r : null;
  }
  if (!eating) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (e.type !== 'pointerup' && e.type !== 'pointercancel') return;
  if (repeat) repeat.t = e.timeStamp;
  setTimeout(() => { eating = false; }); // 뗀 뒤에 이어 오는 click과 dblclick까지 버리고 그친다
}
export function dropRepeat(e) {
  if (!e.isTrusted) return;
  repeat = { x: e.clientX, y: e.clientY, t: e.timeStamp };
  if (hooked) return;
  hooked = true;
  for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'pointercancel', 'click', 'dblclick']) window.addEventListener(type, eatRepeat, true);
}

// 낱말 끝 글자에 받침이 있는지(조사 고르기: 옷장이네, 소파네). 한글이 아니면 없는 것으로 본다.
export function batchim(word) {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return c >= 0 && c < 11172 && c % 28 !== 0;
}

// 자리가 정해진 글 상자(책 표지와 책등, TV 포스터, CD 라벨과 라디오 표시창, 코르크 쪽지)를 그 자리에 맞춘다(known-issues 83).
// 줄 수와 말줄임표는 CSS(-webkit-line-clamp나 text-overflow)가 정한다. 줄은 띄어쓰기에서 바꾸다가(keep-all) 넘치는 글에만
// .tight를 붙여 글자 사이에서도 바꾸고, 그래도 넘치면(이모지처럼 넓은 글) 전체 글을 tip의 title에 넘긴다. 공통 처리(hover-hints.js)가 툴팁 대신 접근성 설명으로 옮긴다.
// 화면에 붙은 뒤에 부른다. 작은 글꼴에 없는 글자(완성형에 없는 한글, 한자)는 갈무리 전체 글꼴로 그려지므로 글꼴을 다 받으면 한 번 더 잰다.
//   fitText(제목 상자)             넘치면 그 상자에 title
//   fitText(책등의 글, 책등 단추)  넘치면 단추에 title
export function fitText(el, tip = el) {
  const over = () => el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1;
  el.classList.remove('tight');
  if (over()) el.classList.add('tight');
  if (over()) tip.title = el.textContent;
  else tip.removeAttribute('title');
  if (document.fonts.status !== 'loaded') document.fonts.ready.then(() => { if (el.isConnected) fitText(el, tip); });
}

// localStorage 읽고 쓰기. 사생활 보호 모드처럼 저장소를 못 쓰는 환경에서도 오류 없이 넘어간다.
export function loadJSON(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
export function saveJSON(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* 저장소를 못 쓰는 환경 */ }
}

// 요소 하나 만들기.
//   h('button', { className: 'btn', type: 'button', onclick: f, 'aria-label': '닫기' }, '글자', 다른 요소)
// on으로 시작하는 함수는 이벤트로 붙이고, dataset과 style은 객체를 풀어 넣고,
// 요소에 같은 이름의 속성이 있으면(className, type, hidden, value ...) 그 속성에, 없으면 HTML 속성으로 넣는다.
// null, undefined, false인 값과 자식은 건너뛴다.
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'dataset' || k === 'style') Object.assign(el[k], v);
    else if (k in el) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat().filter(c => c != null && c !== false));
  return el;
}
