// 과제전 자동 초기화(F39). 과제전(2026-12-17~18) 노트북에서 주소에 ?expo를 붙여 연 탭에서만 켜진다.
// 켠 것은 그 탭의 sessionStorage에 기억해 새로 고침해도 남고, ?expo=off로 열면 끈다. 표시 없이 연 방문자에게는 아무것도 바뀌지 않는다.
// 시험할 때는 ?expo=20,10처럼 입력이 없는 시간과 경고 시간을 초로 줄인다(5초, 3초보다 짧으면 기본값을 쓴다).
//
// 아무 입력(마우스 움직임, 누르기, 키, 휠)이 EXPO_IDLE_MS 없으면 경고 창을 띄우고 EXPO_WARN_MS부터 남은 초를 센다(src/config.js).
// 그동안 입력이 오면 창을 닫고 처음부터 다시 센다. 창을 닫은 입력은 화면 안으로 전하지 않는다(가구나 아이콘이 눌리지 않게, 화면 보호기와 같다).
// 끝까지 입력이 없으면 지울 차례라는 표시를 남기고 페이지를 다시 연다. 처음 화면은 전원이 꺼진 화면이다.
// 지우는 일은 다시 연 페이지에서 다른 모듈이 저장소를 읽기 전에 이 파일이 한다. 지금 페이지에서 지우면 메모리에 든 설정과 방을
// 나중에 다시 써서 되살리기 때문이다. 그래서 main.js는 이 파일을 맨 먼저 부르고, 이 파일은 저장소를 읽는 모듈을 부르지 않는다.
// 이 페이지에서 아직 입력이 없었으면 세지 않는다. 초기화한 뒤 아무도 오지 않으면 그대로 기다린다.
// 컴퓨터가 꺼져 있으면 쓰는 사람이 없으므로 경고 창 없이 바로 지운다(꺼진 화면은 무대를 덮어 창이 보이지도 않는다).
//
// 지우는 것: 저장소의 우리 키 모두(모든 사용자와 서랍 src/user-drawers.js, 설정, 최근에 놀러 간 집, 게임 기록, 다이어리)와
// 디카 앨범(IndexedDB, 관람객 얼굴 사진이라 반드시 지운다, known-issues 147). 저장소를 통째로 비우는 clear는 쓰지 않는다.
// 서버의 방과 계정은 지우지 않는다. 이 컴퓨터 초기화(src/login.js의 ownLinks)는 서버에 올린 방까지 지우므로 부르지 않는다.
// 관람객이 QR이나 링크로 가져간 방은 초기화 뒤에도 열린다.
//
// 화면 보호기(src/screensaver.js)와는 따로 센다. 창이나 가까이 보기가 열려 있어도 센다.
// 같은 출처의 iframe(apps/ 게임) 안의 입력도 듣는다. 다른 사이트 게임 창 안의 입력은 바깥 문서에 오지 않으므로
// 그 창만 만지는 사람은 경고 창을 보게 되고, 경고 창이 게임 창을 덮어 다음 입력을 받는다.
import { EXPO_IDLE_MS, EXPO_WARN_MS } from './config.js';
import { ownKey } from './own-keys.js';
import { forgetAlbum } from './camera-album.js';
import { h } from './util.js';

const FLAG = 'agarago.expo';      // sessionStorage: 켠 탭의 시간 { idle, warn } (ms)
const WIPE = 'agarago.expo-wipe'; // sessionStorage: 다시 연 페이지가 지울 차례라는 표시
const INPUTS = ['pointermove', 'pointerdown', 'keydown', 'wheel'];

// 주소와 이 탭의 기억에서 켤지와 시간을 읽는다. 켜지 않으면 null
function readConf() {
  try {
    const q = new URLSearchParams(location.search);
    if (q.get('expo') === 'off') {
      sessionStorage.removeItem(FLAG);
      return null;
    }
    if (q.has('expo')) {
      const [idle, warn] = (q.get('expo') || '').split(',').map(Number);
      const sec = (v, min, fallback) => (Number.isFinite(v) && v >= min ? v * 1000 : fallback);
      sessionStorage.setItem(FLAG, JSON.stringify({ idle: sec(idle, 5, EXPO_IDLE_MS), warn: sec(warn, 3, EXPO_WARN_MS) }));
    }
    const c = JSON.parse(sessionStorage.getItem(FLAG));
    return c && c.idle > 0 && c.warn > 0 ? c : null;
  } catch { return null; } // sessionStorage를 못 쓰는 환경에서는 켜지 않는다
}

// 이 브라우저에 저장된 우리 것을 모두 지운다. 다른 사이트의 키는 남긴다(src/own-keys.js)
function wipeAll() {
  try {
    for (const key of Object.keys(localStorage)) if (ownKey(key)) localStorage.removeItem(key);
  } catch { /* 저장소를 못 쓰는 환경 */ }
  forgetAlbum(null, true);
}

// 5분, 20초처럼 읽기 좋게
const span = ms => (ms % 60000 === 0 ? `${ms / 60000}분` : `${Math.round(ms / 1000)}초`);

function watch({ idle, warn }) {
  const stage = document.getElementById('stage');
  const powerFx = document.getElementById('power-fx');
  const count = h('b', {});
  const go = h('button', { type: 'button', className: 'btn', onclick: () => stay() }, '계속하기');
  const veil = h('div', { className: 'expo-veil', hidden: true },
    h('div', { className: 'win expo-win', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': 'expo-title', 'aria-describedby': 'expo-text' },
      h('div', { className: 'win-bar' }, h('span', { className: 'win-title', id: 'expo-title' }, '자동 초기화')),
      h('div', { className: 'win-body' },
        h('div', { id: 'expo-text' },
          h('p', {}, `${span(idle)} 동안 입력이 없었습니다.`),
          h('p', {}, count, '초 뒤에 이 컴퓨터를 초기화합니다.')),
        h('p', { className: 'meta' }, '링크의 방과 쪽지는 지우지 않습니다.'),
        h('div', { className: 'expo-row' }, go))));
  stage.append(veil);

  let last = 0;       // 마지막 입력 때(performance.now). 이 페이지에서 아직 입력이 없었으면 0이다
  let timer = 0;      // 입력이 없는 시간을 재는 타이머. 0이면 재지 않는 중이다
  let tick = 0;       // 경고 창의 남은 초를 고치는 타이머
  let deadline = 0;
  let back = null;    // 경고 창을 띄우기 전에 초점이 있던 곳
  let leaving = false;
  let swallowClick = false;
  const showing = () => !veil.hidden;

  function arm(delay) {
    clearTimeout(timer);
    timer = setTimeout(due, delay);
  }
  function due() {
    timer = 0;
    const left = last + idle - performance.now();
    if (left > 50) return arm(left);
    if (powerFx.classList.contains('off')) return reset();
    open();
  }

  function open() {
    back = document.activeElement;
    deadline = performance.now() + warn;
    veil.hidden = false;
    countDown();
    tick = setInterval(countDown, 250); // 뒤에 있는 탭에서 타이머가 늦게 와도 남은 초는 끝나는 때에서 잰다
    go.focus({ preventScroll: true });
  }
  function countDown() {
    const left = deadline - performance.now();
    count.textContent = String(Math.max(0, Math.ceil(left / 1000)));
    if (left <= 0) reset();
  }
  function close() {
    clearInterval(tick);
    veil.hidden = true;
    if (back?.isConnected && back !== document.body) back.focus?.({ preventScroll: true });
    back = null;
  }
  // 계속하기: 창을 닫고 처음부터 다시 센다
  function stay() {
    last = performance.now();
    if (showing()) close();
    if (!timer) arm(idle);
  }

  // 지울 차례라는 표시를 남기고 다시 연다. 주소의 #(친구 집 링크)는 떼고 ?expo는 남긴다
  function reset() {
    if (leaving) return;
    clearInterval(tick);
    clearTimeout(timer);
    try { sessionStorage.setItem(WIPE, '1'); } catch { return; }
    leaving = true;
    if (location.hash) location.replace(location.pathname + location.search);
    else location.reload();
  }

  // inside: 같은 출처 iframe 안의 입력. 그 문서의 이벤트는 막지 않는다
  function poke(e, inside = false) {
    if (!e.isTrusted || leaving) return;
    if (e.type === 'pointerdown') swallowClick = false;
    if (showing() && !inside && e.type !== 'pointermove' && e.type !== 'wheel') {
      e.preventDefault();
      e.stopPropagation();
      if (e.type === 'pointerdown') swallowClick = true;
    }
    stay();
  }
  for (const type of INPUTS) addEventListener(type, e => poke(e), { capture: true });
  // 경고 창을 닫은 누르기에서 이어지는 click도 화면 안으로 전하지 않는다
  addEventListener('click', e => {
    if (!swallowClick) return;
    swallowClick = false;
    e.preventDefault();
    e.stopPropagation();
  }, { capture: true });
  // iframe이 문서를 읽을 때마다 그 안의 입력도 듣는다. 다른 사이트 문서는 열어 볼 수 없어(contentDocument가 null) 넘긴다.
  // iframe의 load는 버블링하지 않으므로 문서에서 캡처 단계로 받는다
  const inside = e => poke(e, true);
  document.addEventListener('load', e => {
    if (!(e.target instanceof HTMLIFrameElement)) return;
    try {
      const win = e.target.contentDocument?.defaultView;
      if (win) for (const type of INPUTS) win.addEventListener(type, inside, { capture: true, passive: true });
    } catch { /* 다른 사이트 문서 */ }
  }, true);
}

// 켠 탭이면 지울 차례인지 보고 지운 뒤 입력을 센다
export const expo = readConf();
if (expo) {
  let due = false;
  try {
    due = sessionStorage.getItem(WIPE) === '1';
    sessionStorage.removeItem(WIPE);
  } catch { /* 저장소를 못 쓰는 환경 */ }
  if (due) wipeAll();
  watch(expo);
}
