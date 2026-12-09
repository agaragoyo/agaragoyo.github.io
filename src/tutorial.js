// 튜토리얼(docs/requirements.md의 F17). 처음 온 사람이 기본 가구를 놓고 옷을 고르고 펫을 돌본 뒤 아바타로 한마디 해 보고,
// 현관문으로 이웃집 목록 창을 열어 보고 공유하기 창을 열어 보면서 가구 놓기, 가구 쓰기, 말하기, 이웃집 가기, 공유하기를 배운다.
// 말하기는 숨은 기능(src/secrets.js)의 입구라 2026-11-17에 더했다. 라디오는 누르면 열려서 좋아하는 것을 담는 가구를
// 놓고 써 보게 하려고 2026-12-06에 더했다(팀원 요청). 공유하기는 친구를 내 방에 부르는 링크를 어디서 만드는지
// 모르고 지나가지 않게 2026-12-09에 맨 끝에 더했다.
// 화면 구석의 작은 안내 카드가 한 번에 한 가지 행동만 부탁하고 화살표가 그 자리를 가리킨다. 글을 읽고 넘기는 "다음" 단추는 없다.
//
// 지금이 몇 단계인지는 저장하지 않고, 매 화면 지금 상태(방의 가구, 열린 창, 밤낮)를 읽어 아직 하지 않은 첫 단계를 고른다.
// 그래서 순서를 바꿔 해도, 놓은 가구를 치워도, 새로 고침을 해도 맞는 단계로 돌아온다. 가구와 창이 바뀌는 길이 여럿이라
// 길마다 알림을 심는 대신 이렇게 읽는다. 읽기만 하고 달라진 것이 없으면 다시 그리지 않는다.
// 스탠드를 썼는지, 말했는지처럼 상태로 남지 않는 일만 passed에 적어 저장한다.
//
// 시작 메뉴의 다시 보기는 저장된 방을 두고 빈 연습 방에서 첫 단계부터 진행한다. 지금 상태를 읽는 방식이라 가구가 이미 있는 방에서는 놓는 단계가 저절로 지나가기 때문이다.
// 연습 방은 os.startPractice가 만들고, os.realHome이 있는 동안이 연습 중이다. 연습 중에는 진행 상태도 저장하지 않아서,
// 연습이 끝나면 저장된 상태로 돌아온다(처음 튜토리얼을 하던 사람은 하던 자리에서 이어진다).
//
// 가구는 data/furniture.js의 TUTORIAL_FURNITURE 한곳에서 바꾼다. 안내 카드는 무대에 붙고 클릭을 흘려보낸다(카드의 단추만 받는다).
import { STORAGE_TUTORIAL } from './config.js';
import { hasPassword } from './cloud.js';
import { BY_ID, TUTORIAL_FURNITURE } from '../data/furniture.js';
import { supportOf } from './rules.js';
import { batchim, h, loadJSON, saveJSON } from './util.js';

const HOME = 'room';
const LESSONS = ['가구 놓기', '옷 입기', '가구 쓰기', '펫 돌보기', '말하기', '이웃집 가기', '공유하기'];
const ARROW_H = 56; // 화살표가 차지하는 높이(그림 48px, 튀는 폭 8px). 대상 위쪽에 이만큼 자리가 없으면 아래에 둔다
const CARD = { left: 860, top: 470, bottom: 628 }; // 안내 카드의 기본 자리(style.css의 .coach-card). 대상이 여기에 걸리면 카드가 왼쪽으로 비킨다

const APP = { title: '튜토리얼', icon: 'builtin:tutorial' }; // 시작 메뉴와 안내 창의 아이콘(src/icons.js)

const eul = word => `${word}${batchim(word) ? '을' : '를'}`;
const newState = active => ({ active, passed: {} });
const loadState = () => ({ ...newState(false), ...loadJSON(STORAGE_TUTORIAL) });

export function createTutorial(os) {
  const { first, table, light, music, wardrobe } = TUTORIAL_FURNITURE;
  const basics = [first, table, light, music, wardrobe];
  const lightName = eul(BY_ID[light].name);
  const musicName = eul(BY_ID[music].name);
  const musicApp = BY_ID[music].gimmick.slice(4); // 'app:radio'의 앱 id. 가까이 보기(src/closeup.js)의 key와 같다
  let state = loadState();
  const save = () => { if (!os.realHome) saveJSON(STORAGE_TUTORIAL, state); };

  // ---------- 지금 상태 읽기 ----------
  const has = id => os.home.scenes[HOME].some(it => it.id === id);
  const roomWin = () => {
    const w = os.wm.get('room');
    return w && !w.minimized ? w : null;
  };
  const inWallpaper = selector => os.stage.querySelector(`#wallpaper ${selector}`);
  // 말하기 단계가 가리킬 곳: 말할 칸이 열려 있으면 그 칸, 아니면 내 아바타(친구 집의 주인 아바타는 튜토리얼에 나오지 않지만 빼 둔다)
  const sayTarget = () => os.stage.querySelector('#desktop .say-input:not([hidden])') || inWallpaper('.room-avatar:not(.room-owner)');
  const shelfCard = id => roomWin()?.el.querySelector(`.card .furn[data-id="${id}"]`)?.closest('.card');
  // 사용자가 선반을 넘겨서 가구 카드가 밖으로 나갔으면, 그 카드 쪽으로 넘기는 단추를 대신 가리킨다.
  function cardOrArrow(card) {
    const track = card?.parentElement;
    if (!track) return null;
    const t = track.getBoundingClientRect();
    const c = card.getBoundingClientRect();
    const middle = c.left + c.width / 2;
    if (middle < t.left) return track.previousElementSibling;
    if (middle > t.right) return track.nextElementSibling;
    return card;
  }

  // ---------- 단계 ----------
  // text: 안내 문구. 카드 폭이 고정이라 \n으로 의미 단위마다 직접 줄을 나눈다.
  // done: 끝났는지. target: 화살표로 가리킬 요소. lesson: LESSONS의 몇 번째인지.
  // once: 한 번 끝나면 되돌아가지 않는다(passed에 적는다). detour: 먼저 해야 할 다른 단계(없으면 null).
  // card: 선반에서 꺼내 놓을 가구 카드. side: 화살표를 대상 오른쪽에 둔다(없으면 위, 위에 자리가 없으면 아래). use: 바탕화면에서 쓰는 단계.
  // lit: 대상 말고도 어둡게 하지 않을 곳(선반 단계의 방, 라디오를 닫는 단계의 CD를 넣는 칸).
  // low: 카드를 오른쪽 아래 작업 표시줄 바로 위로 내린다(style.css의 .coach-card.low). 가까이 보기처럼 화면 가운데를 크게 쓰는 단계에 쓴다.
  //      내린 자리는 CARD로 재지 않으므로 대상이 카드보다 왼쪽에 있을 때만 쓴다
  // 가구는 끌어서도, 눌러서 집은 뒤 한 번 더 눌러서도 놓는다. 처음 놓는 단계(teach)가 누르는 순서를 알리고,
  // 다음 단계는 방법을 되풀이하지 않는다
  const place = (id, lead, teach = false) => ({
    id: `place-${id}`,
    lesson: 0,
    card: () => shelfCard(id),
    text: () => {
      const { name, zone } = BY_ID[id];
      const to = zone === 'wall' ? '벽에 거세요' : '바닥에 놓으세요';
      if (os.stage.querySelector(`.ghost .furn[data-id="${id}"]`)) return '한 번 더 눌러 가구를 내려놓으세요.';
      return teach
        ? `${lead} ${eul(name)} 눌러 가져오고, 한 번 더 눌러 내려놓으세요.`
        : `${lead} ${eul(name)}${id === light || id === wardrobe ? ' ' : '\n'}${to}.`;
    },
    done: () => has(id),
    target: () => cardOrArrow(shelfCard(id)),
    lit: () => roomWin()?.el.querySelector('.room'),
  });
  const wardrobeOpen = {
    id: 'wardrobe', lesson: 1, use: true, once: true,
    text: () => '옷장을 눌러 열어 보세요.\n입고 싶은 옷을 고를 수 있습니다.',
    done: () => os.closeup?.key === 'wardrobe',
    target: () => inWallpaper(`.furn[data-id="${wardrobe}"]`),
  };
  // 펫으로 넘어가기 전에, 튜토리얼에서 써 본 가구 말고도 누르면 하는 일이 있다는 것을 한 번 알린다.
  // 펫 창을 닫아서 이 카드로 되돌아올 때(petChoose와 pet 단계의 detour)는 창을 여는 법만 다시 적는다
  const petOpen = {
    id: 'open-pet', lesson: 3, once: true,
    text: () => `${state.passed['open-pet'] ? '' : '다른 가구도 누르면\n저마다 하는 일이 있습니다.\n이번에는 '}펫 아이콘을 두 번 눌러\n펫을 돌보는 창을 열어 보세요.`,
    done: () => !!os.wm.get('pet'),
    target: () => os.stage.querySelector('#icons [data-app="pet"]'),
    side: true,
  };
  const petChoose = {
    id: 'choose-pet', lesson: 3, low: true,
    text: () => '함께 지낼 펫을 골라 보세요.\n종류와 색을 선택할 수 있습니다.',
    done: () => false,
    detour: () => os.wm.get('pet') ? null : petOpen,
    target: () => os.wm.get('pet')?.el.querySelector('.pet-row button'),
    lit: () => os.wm.get('pet')?.el.querySelector('.pet-app'),
  };
  const petClose = {
    id: 'close-pet', lesson: 3, once: true,
    text: () => '× 단추를 눌러 펫 창을 닫으세요.',
    done: () => !os.wm.get('pet'),
    target: () => os.wm.get('pet')?.el.querySelector('.win-close'),
  };
  const STEPS = [
    {
      id: 'open',
      lesson: 0,
      text: () => '방 꾸미기 아이콘을 두 번 누르면\n가구를 놓는 창이 열립니다.',
      done: () => roomWin() || basics.every(has),
      target: () => os.stage.querySelector('#icons [data-app="room"]'),
      side: true, // 첫 아이콘은 위에 자리가 없고 아래에는 다음 아이콘이 있어서 화살표를 옆에 둔다
    },
    place(first, '아래 선반의', true),
    place(light, '이번에는'),
    place(table, '이번에는'),
    {
      ...place(music, ''),
      text: () => `${musicName} ${BY_ID[table].name} 위에 올리세요.`,
      done: () => os.home.scenes[HOME].some(it => it.id === music && supportOf(os.home.scenes[HOME], it)?.id === table),
      target: () => os.stage.querySelector(`.ghost .furn[data-id="${music}"]`)
        ? roomWin()?.el.querySelector(`.items .furn[data-id="${table}"]`)
        : roomWin()?.el.querySelector(`.items .furn[data-id="${music}"]`) || cardOrArrow(shelfCard(music)),
    },
    place(wardrobe, '마지막으로'),
    {
      id: 'close',
      lesson: 0,
      text: () => `${os.realHome ? '평소에는 놓은 가구가\n바로 저장됩니다.' : '놓은 가구는 바로 저장됩니다.'}\n× 단추를 눌러 창을 닫으세요.`,
      done: () => !roomWin(),
      target: () => roomWin()?.el.querySelector('.win-close'),
    },
    wardrobeOpen,
    {
      id: 'dress', lesson: 1, low: true,
      text: () => '입고 싶은 옷을 눌러 보세요.\n선택한 옷으로 갈아입습니다.',
      done: () => false,
      detour: () => os.closeup?.key === 'wardrobe' ? null : wardrobeOpen,
      target: () => os.closeup?.el.querySelector('.closet-slot[aria-pressed="false"]'),
      lit: () => [...(os.closeup?.el.querySelectorAll('.closet-slot') || [])],
    },
    {
      id: 'close-wardrobe', lesson: 1, once: true, low: true,
      text: () => '닫기를 눌러 옷장을 닫으세요.',
      done: () => os.closeup?.key !== 'wardrobe',
      target: () => os.closeup?.el.querySelector('.closeup-foot .btn'),
      lit: () => [...(os.closeup?.el.querySelectorAll('.closet-slot') || [])],
    },
    {
      id: 'night',
      lesson: 2,
      use: true,
      text: () => `${lightName} 누르면 ${os.settings.get('night') ? '낮' : '밤'}으로 바뀝니다.`,
      done: () => false, // 쓰면 used()가 passed에 적는다
      target: () => inWallpaper(`.furn[data-id="${light}"]`),
    },
    {
      id: 'day',
      lesson: 2,
      use: true,
      text: () => `${lightName} 다시 누르면\n낮으로 돌아옵니다.`,
      done: () => !os.settings.get('night'),
      target: () => inWallpaper(`.furn[data-id="${light}"]`),
    },
    // 라디오는 CD가 없으면 누르자마자 CD를 넣는 칸이 열린다(src/apps/radio-app.js). 그래서 누르는 단계가 그 칸에서 할 일을 미리 알리고,
    // 칸이 열려 있는 동안 다음 단계가 칸을 밝힌 채 닫기를 가리킨다. 링크가 없어도 닫기만 하면 넘어간다.
    // 다음 말하기 단계의 Enter가 아바타에 가도록 라디오를 닫고 넘어간다(known-issues 99)
    {
      id: 'radio',
      lesson: 2,
      use: true,
      once: true, // 열린 것을 한 번 보면 된다. 닫아도 되돌아가지 않는다
      text: () => `${musicName} 누르면 좋아하는 음악의\n링크를 넣을 수 있습니다.`,
      done: () => os.closeup?.key === musicApp,
      target: () => inWallpaper(`.furn[data-id="${music}"]`),
    },
    {
      id: 'cd',
      lesson: 2,
      once: true, // 나중에 다른 가구를 열어도 라디오를 닫으라고 하지 않는다
      text: () => '닫기를 눌러 라디오를 닫으세요.',
      done: () => !os.closeup,
      target: () => os.closeup?.el.querySelector('.closeup-foot .btn'),
      lit: () => os.closeup?.el.querySelector('.like-card'), // 판 전체를 밝히면 판의 빈 곳으로 뒤의 방이 밝은 네모로 보인다
      low: true, // 기본 자리에서는 라디오의 오른쪽 스피커를 덮는다
    },
    petOpen,
    petChoose,
    petClose,
    {
      id: 'pet', lesson: 3,
      text: () => '방에 있는 펫을 눌러\n쓰다듬어 보세요.',
      done: () => false,
      detour: () => !os.pet() ? (os.wm.get('pet') ? petChoose : petOpen) : os.wm.get('pet') ? petClose : null,
      target: () => inWallpaper('.room-pet'),
    },
    // 말하기는 아바타를 눌러 입력 칸을 연다. 새로 연 창은 키 입력을 가져가서 이웃집 목록 창이 열린 뒤에는
    // Enter가 아바타에 가지 않으므로, 라디오를 닫은 다음이자 현관문 단계 앞에 둔다
    {
      id: 'say',
      lesson: 4,
      text: () => '아바타를 누르면 말풍선이 열립니다.\n하고 싶은 말을 쓰고 Enter를 누르세요.',
      done: () => false, // 말하면 said()가 passed에 적는다
      target: sayTarget,
    },
    {
      id: 'neighbor',
      lesson: 5,
      use: true,
      once: true, // 목록 창을 닫아도 되돌아가지 않는다
      text: () => '방 벽의 현관문을 누르면\n이웃집 목록 창이 열립니다.',
      done: () => !!os.wm.get('neighbor'),
      target: () => inWallpaper('.door-hit'),
    },
    // 공유하기는 창을 열어 보는 데서 끝낸다. 링크를 만들면 방이 서버에 올라가므로, 만들지는 창의 안내를 읽은 사용자가 정한다.
    // 끝 카드는 이 창을 닫은 뒤에 뜬다(tick)
    {
      id: 'share',
      lesson: 6,
      once: true, // 창을 닫아도 되돌아가지 않는다
      text: () => '공유하기 아이콘을 두 번 누르면\n친구가 내 방을 구경할 수 있는\n링크를 만드는 창이 열립니다.',
      done: () => !!os.wm.get('share'),
      target: () => os.stage.querySelector('#icons [data-app="share"]'),
      side: true,
    },
  ];
  // 끝 카드에는 말하는 법을 다시 적지 않는다(말하기 단계에서 입력과 전송을 안내했다).
  // 걷는 법과 가구를 사용하는 법은 손님 알림(src/os.js의 showDesktop)과 같은 문장으로 알린다(known-issues 148).
  // 비밀번호가 없는 사용자에게는 비밀번호를 만드는 곳을 한 줄 알린다(F36). 잃을 방이 생긴 뒤에 권하려고 새 사용자를 만들 때는 묻지 않는다
  const again = () => `\n이 안내는 시작 메뉴에서\n다시 볼 수 있습니다.${hasPassword() ? '' : '\n다른 브라우저에서도 고치려면\n시작 메뉴에서 비밀번호를 만드세요.'}`;
  const END = {
    id: 'end',
    title: '튜토리얼 끝',
    text: () => `튜토리얼을 마쳤습니다.\n바닥을 눌러 걷고,\n가구를 눌러 사용해 보세요.\nW ↗  A ↖  S ↙  D ↘ (한 칸씩)${os.realHome ? '' : again()}`,
    target: () => null,
  };

  function current() {
    for (const step of STEPS) {
      if (state.passed[step.id]) continue;
      if (!step.done()) return step;
      if (step.once) pass(step.id);
    }
    return null;
  }

  function pass(id) {
    state.passed[id] = true;
    save();
  }

  // ---------- 그리기 ----------
  const title = h('span', { className: 'coach-title' });
  const fill = h('span', { className: 'coach-fill' });
  const progress = h('span', { className: 'coach-progress', role: 'progressbar', 'aria-label': '튜토리얼 진행률', 'aria-valuemin': 0, 'aria-valuemax': STEPS.length }, fill);
  const action = h('button', { type: 'button', className: 'btn coach-btn', onclick: close });
  const skipAction = h('button', { type: 'button', className: 'coach-skip', onclick: () => os.realHome ? close() : skip() }, '튜토리얼 건너뛰기');
  const text = h('p', { className: 'coach-text' });
  const hint = h('p', { className: 'coach-hint', hidden: true }, '빨갛게 보이는 자리에는 놓을 수 없습니다.');
  const card = h('div', { className: 'coach-card', role: 'status', hidden: true },
    h('div', { className: 'coach-head' }, title, progress, action), text, hint, skipAction);
  const ring = h('div', { className: 'coach-ring', hidden: true });
  const arrow = h('div', { className: 'coach-arrow', hidden: true });
  const shade = h('div', { className: 'coach-shade', hidden: true, 'aria-hidden': 'true' });
  // 구멍은 겹쳐도 밝게 남는다. 단계의 lit도 함께 밝힌다(선반을 안내할 때는 놓을 방).
  shade.innerHTML = '<svg width="1280" height="840"><defs><mask id="coach-light" maskUnits="userSpaceOnUse" x="0" y="0" width="1280" height="840"><rect width="1280" height="840" fill="white"/><g fill="black"></g></mask></defs><rect width="1280" height="840" fill="#0009" mask="url(#coach-light)"/></svg>';
  arrow.innerHTML = '<svg viewBox="0 0 40 48" width="40" height="48"><path d="M12 2h16v21h10L20 46 2 23h10z" fill="#ffd23c" stroke="#2b2b33" stroke-width="3" stroke-linejoin="round"/></svg>';
  os.stage.append(shade, card, ring, arrow);

  let raf = 0;
  let shown = null;  // 카드에 보이는 단계
  let aimed = null;  // 화살표가 가리키는 자리. 그대로면 다시 그리지 않는다
  let deferredEnd = false; // 끝 카드를 닫지 않고 현관문을 다시 열었을 때도 목록 위에는 띄우지 않는다.

  function render(view, index) {
    shown = view;
    card.dataset.step = view.id;
    aimed = null;
    title.textContent = view.title || LESSONS[STEPS[index].lesson];
    text.textContent = view.text();
    fill.style.width = `${index / STEPS.length * 100}%`;
    progress.setAttribute('aria-valuenow', index);
    action.textContent = os.realHome ? '내 방으로 돌아가기' : '닫기';
    action.hidden = view !== END;
    skipAction.hidden = view === END;
    hint.hidden = true;
    card.classList.toggle('low', !!view.low);
    card.hidden = false;
    // 가구를 쓰고 나면 아바타가 그 옆에 서 있어서, 다시 쓰라고 할 때 가구 대신 아바타(말하기)가 눌리지 않게 한다.
    os.stage.classList.toggle('coach-use', !!view.use);
    // 카드가 떠 있는 동안에는 아바타 머리 위의 말하기 표시(src/avatar.js의 cue)를 숨긴다. 카드는 한 번에 한 가지만 부탁하고,
    // 말하기는 마지막 단계에서 화살표와 테두리로 아바타를 직접 가리킨다
    os.stage.classList.add('coaching');
    card.animate([{ background: '#fff' }, { background: '#ffffe1' }], 300);
    if (view.card) centerCard(view.card());
  }

  // 놓을 가구의 카드가 선반 가운데에 오게 넘긴다(스탠드는 처음에 선반 밖에 있다).
  function centerCard(el) {
    const track = el?.parentElement;
    track?.scrollTo({ left: el.offsetLeft - track.offsetLeft - (track.clientWidth - el.offsetWidth) / 2, behavior: 'smooth' });
  }

  // 대상의 자리를 무대 좌표로. 크기가 바뀐 창이나 선반 안의 요소도 화면 좌표를 거쳐 맞춘다.
  function boxOf(el) {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (!r.width) return null; // 숨겨져 있다
    const a = os.toStage(r.left, r.top);
    const b = os.toStage(r.right, r.bottom);
    const x = Math.round(Math.min(a.x, b.x));
    const y = Math.round(Math.min(a.y, b.y));
    return { x, y, w: Math.round(Math.abs(b.x - a.x)), h: Math.round(Math.abs(b.y - a.y)) };
  }

  function aim(view) {
    const el = view.target();
    const box = boxOf(el);
    const extra = view.lit?.();
    // 방 꾸미기 창의 안내 줄과 가구를 든 동안 뜨는 휴지통은 어느 단계에서나 밝게 남긴다.
    // 창 닫기 단계는 × 단추만 밝혀서 안내 줄의 흰 글씨가 그늘에 덮여 회색으로 보였다(known-issues 155). 숨은 것은 boxOf가 거른다
    const always = [...(roomWin()?.el.querySelectorAll('.rotate-tip, .room-trash') || [])];
    const lit = [...(Array.isArray(extra) ? extra : [extra]), ...always].map(boxOf).filter(Boolean);
    const key = JSON.stringify([box, lit]);
    if (key === aimed) return;
    aimed = key;
    ring.hidden = arrow.hidden = !box;
    shade.hidden = !box;
    shade.querySelector('g').innerHTML = [box, ...lit].filter(Boolean).map(b =>
      `<rect x="${b.x - 6}" y="${b.y - 6}" width="${b.w + 12}" height="${b.h + 12}" rx="6"/>`).join('');
    if (!box) return;
    Object.assign(ring.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.w}px`, height: `${box.h}px` });
    const dir = el.matches('.card') ? 'rise' : view.side ? 'left' : box.y < ARROW_H + 8 ? 'up' : 'down';
    arrow.dataset.dir = dir;
    arrow.style.left = `${dir === 'left' ? box.x + box.w + 12 : box.x + box.w / 2 - 20}px`;
    arrow.style.top = `${{ left: box.y + box.h / 2 - 24, up: box.y + box.h + 8 }[dir] ?? box.y - ARROW_H}px`;
    card.classList.toggle('left', box.x + box.w > CARD.left && box.y + box.h > CARD.top && box.y - ARROW_H < CARD.bottom);
  }

  function tick() {
    raf = requestAnimationFrame(tick);
    // 목록을 읽거나 친구 집으로 가는 동안에는 안내와 완료 카드를 겹쳐 띄우지 않는다.
    if (os.mode !== 'edit' || os.wm.get('neighbor')) {
      away();
      if (os.mode === 'edit' && os.wm.get('neighbor') && !state.passed.neighbor) pass('neighbor');
      return;
    }
    if (deferredEnd) {
      deferredEnd = false;
      stop();
      render(END, STEPS.length);
      return;
    }
    const step = current();
    if (!step) {
      // 마지막 단계에서 연 공유하기 창은 커서 끝 카드가 그 창의 오른쪽 아래를 덮는다. 창을 닫은 뒤에 끝 카드를 띄운다
      if (os.wm.get('share')) {
        away();
        return;
      }
      finish();
      return;
    }
    const view = step.detour?.() || step;
    if (view !== shown) render(view, STEPS.indexOf(step));
    const message = view.text();
    if (text.textContent !== message) text.textContent = message;
    aim(view);
    const bad = !!view.card && !!os.stage.querySelector('.ghost[data-state="bad"]');
    if (hint.hidden === bad) hint.hidden = !bad;
  }

  // 안내를 잠시 치운다. 단계는 그대로 두어 다음 화면에서 다시 고른다
  function away() {
    card.hidden = ring.hidden = arrow.hidden = shade.hidden = true;
    os.stage.classList.remove('coach-use', 'coaching');
    shown = null;
  }

  function stop() {
    cancelAnimationFrame(raf);
    ring.hidden = arrow.hidden = shade.hidden = true;
    os.stage.classList.remove('coach-use', 'coaching');
    shown = null;
  }

  function hide() {
    stop();
    deferredEnd = false;
    card.hidden = true;
  }

  // 연습 방에서 나와 저장된 집과 진행 상태로 돌아간다. redraw의 뜻은 os.endPractice에 있다.
  function leavePractice(redraw) {
    if (!os.realHome) return;
    state = loadState();
    os.endPractice(redraw);
  }

  // 카드의 단추: 끝 카드를 닫거나 연습을 그만둔다.
  function close() {
    hide();
    leavePractice(true);
  }

  function finish() {
    stop();
    state = newState(false);
    save();
    render(END, STEPS.length);
  }

  // 건너뛴 사람은 끝 카드의 걷는 법을 보지 못하고, 걷는 법 안내(src/os.js의 walkTip)도 튜토리얼이 켜져 있어 빠졌다.
  // 그래서 건너뛰기 알림이 사라진 뒤에 걷고 말하는 법을 이어서 알린다
  function skip() {
    hide();
    state = newState(false);
    save();
    os.toast('튜토리얼은 시작 메뉴에서 다시 볼 수 있습니다.', 4000);
    os.walkTip();
  }

  function startPractice() {
    state = newState(true);
    os.startPractice(); // 바탕화면을 새로 그리면서 resume을 부른다
  }

  // 바로 시작하지 않고 어디서 연습하는지 먼저 알린다(known-issues 32). 창을 닫는 것도 사용자가 모르는 결과이므로 열린 창이 있을 때만 적는다.
  function askPractice() {
    const lost = os.wm.all().length ? '연습에서 놓은 가구는 저장되지 않고, 열려 있는 창은 닫힙니다.' : '연습에서 놓은 가구는 저장되지 않습니다.';
    os.wm.open({
      key: 'tutorial',
      app: APP,
      title: '튜토리얼 다시 보기',
      width: 360,
      height: 190,
      build(body, win) {
        body.append(
          h('p', {}, '지금 방은 그대로 두고', h('br'), '빈 방에서 연습합니다.'),
          h('p', { className: 'meta' }, lost),
          h('div', { className: 'link-row' },
            h('button', { className: 'btn', type: 'button', onclick: startPractice }, '빈 방에서 연습하기'),
            h('button', { className: 'btn', type: 'button', onclick: () => win.close() }, '취소')),
        );
      },
    });
  }

  return {
    app: APP,
    get active() { return state.active; },
    // 새 사용자를 만들 때 부른다. 기존 사용자는 여기를 지나지 않으므로 튜토리얼이 저절로 나오지 않는다.
    arm() {
      state = newState(true);
      save();
    },
    // 아이디로 로그인한 사용자는 튜토리얼을 다 본 것으로 둔다(src/sign-in.js). 앞 사용자가 하다 만 것이 메모리에 남아 있을 수 있다
    disarm() {
      state = newState(false);
      save();
    },
    // 저장된 진행 상태를 다시 읽는다. 이 탭이나 다른 탭에서 앉은 사용자가 바뀌었을 수 있을 때 부른다(src/os.js의 takeSeat, F37).
    // 연습 방에 있는 동안은 저장하지 않은 연습 상태라 그대로 둔다
    reread() {
      if (!os.realHome) state = loadState();
    },
    // 내 컴퓨터의 바탕화면에 들어올 때 부른다. 하던 중이면 이어서 보여 준다(손님은 부르지 않는다).
    resume() {
      if (!state.active) return;
      stop();
      tick();
    },
    // 바탕화면을 떠날 때 부른다. 진행 상태는 그대로 두고, 연습 중이었으면 연습을 끝낸다.
    hide() {
      hide();
      leavePractice(false);
    },
    // 시작 메뉴의 다시 보기.
    restart: askPractice,
    // 목록을 여는 바로 그 순간에 적어, 다음 화면을 그리기 전에 방문해도 끝낸 단계가 남는다.
    neighborsOpened() {
      if (os.mode !== 'edit') return;
      const ended = shown === END;
      if (!state.active && !ended) return;
      if (state.active) pass('neighbor');
      if (ended) {
        deferredEnd = true;
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(tick);
      }
      away();
    },
    // 바탕화면에서 가구를 쓴 뒤 부른다.
    used(id) {
      if (state.active && os.mode === 'edit' && id === light) pass('night');
    },
    dressed() {
      if (state.active && os.mode === 'edit') pass('dress');
    },
    petSelected() {
      if (state.active && os.mode === 'edit') pass('choose-pet');
    },
    petted(direct) {
      if (state.active && os.mode === 'edit' && direct && state.passed['choose-pet'] && !os.wm.get('pet')) pass('pet');
    },
    // 바탕화면에서 아바타 말풍선에 말한 뒤 부른다(os.js의 onSay. 빈 말은 넘기지 않는다).
    // 말하기 단계보다 먼저 말했거나 이웃집에 놀러 가서 말했어도 적어 두어, 그 단계에 이르면 건너뛴다(스탠드를 먼저 쓴 것과 같다)
    said() {
      if (state.active) pass('say');
    },
  };
}
