// 기본 앱: 방 꾸미기. 집 안의 공간(지금은 내 방 하나)을 꾸민다. 공간이 둘 이상이면 탭으로 오가며 꾸민다.
// 1280×840 크기의 공간과 선반을 창 크기에 맞춰 줄여 보여 준다.
import { ROOM_W, STAGE_H, SCENES } from '../config.js';
import { renderItems, setSceneBg } from '../room.js';
import { mountShelf, filterShelf } from '../shelf.js';
import { holdMusic } from '../sound.js';
import { wallSwatchSVG, floorSwatchSVG } from '../iso.js';
import { WALL_PATTERNS } from '../../data/wall-patterns.js';
import { FLOOR_PATTERNS } from '../../data/floor-patterns.js';

const ROOT_H = STAGE_H; // 공간 720 + 선반 120

// el 의 왼쪽 위가 무대(1280×840)의 어디에 있는지. 변형(transform)은 세지 않는 레이아웃 위치다.
function stageOffset(el, stage) {
  let x = 0;
  let y = 0;
  while (el && el !== stage) {
    const parent = el.offsetParent;
    x += el.offsetLeft + (parent?.clientLeft || 0);
    y += el.offsetTop + (parent?.clientTop || 0);
    el = parent;
  }
  return { x, y };
}

// 처음 열 때는 바탕화면에 보이는 공간(os.place)부터 보여 준다. 공간이 둘 이상이면 위쪽 탭으로 꾸밀 공간을 고른다.
// 방 꾸미기 창은 하나뿐이라, 이미 열려 있으면 고르던 탭 그대로 그 창을 앞으로 가져온다.
export function openRoomApp(os, appInfo) {
  const opened = os.wm.get('room');
  if (opened) {
    opened.focus();
    return opened;
  }
  const visiting = os.mode === 'visit';
  return os.wm.open({
    key: 'room',
    app: appInfo,
    title: visiting ? `${os.home.owner}의 집` : '방 꾸미기',
    width: 1100,
    height: 700,
    maximized: true,
    flush: true,
    build(body, win) {
      body.classList.add('room-app');
      win.el.classList.add('room-win'); // 이 창만 제목 줄이 다른 창보다 10% 높다(style.css의 .win.room-win)
      body.innerHTML = `
        <div class="room-root">
          <div class="room"><div class="items"></div></div>
          <div class="shelf">
            <button type="button" class="shelf-arrow" aria-label="앞 가구">◀</button>
            <div class="shelf-track"></div>
            <button type="button" class="shelf-arrow" aria-label="뒤 가구">▶</button>
            <div class="room-trash" aria-hidden="true"><img src="assets/ui/trash.png" alt=""><span>치우기</span></div>
          </div>
          <p class="rotate-tip"><span class="tip-move">가구를 눌러 가져오고, 다시 눌러 내려놓을 수 있습니다.</span><span class="tip-carry">R키로 돌리고, 취소하려면 Esc키를 누르세요.</span><span class="tip-lift">R키로 돌리고, 선반에 내려놓으면 치워집니다. 취소하려면 Esc키를 누르세요.</span><span class="tip-bad"></span></p>
          <p class="room-hint" hidden></p>
          <div class="hud">
            <span class="owner"></span>
            <span class="scene-tabs" role="tablist"></span>
            <span class="wall-picker edit-only" role="group" aria-label="벽지"><span class="wall-picker-name">벽지</span></span>
            <span class="floor-picker edit-only" role="group" aria-label="바닥"><span class="floor-picker-name">바닥</span></span>
            <button type="button" class="btn edit-only" data-act="share">공유 링크</button>
          </div>
        </div>`;
      const root = body.querySelector('.room-root');
      root.dataset.mode = os.mode;
      let fit = { s: 1, tx: 0, ty: 0 };
      let scene = SCENES[0];

      const ctx = {
        root,
        roomEl: root.querySelector('.room'),
        itemsEl: root.querySelector('.items'),
        itemEls: new Map(),
        dragging: false,
        stopDrag: null, // 옮기는 동안 room.js의 beginDrag가 채운다. 창을 닫을 때 들고 있던 가구를 내려놓는다
        // room.js 는 "지금 공간의 가구 목록"만 안다.
        room: {
          get items() { return os.home.scenes[scene.id]; },
          set items(v) { os.home.scenes[scene.id] = v; },
        },
        get mode() { return os.mode; },
        get scene() { return scene; }, // 지금 꾸미는 공간(config.js의 SCENES 한 줄). 현관문 자리 검사에 쓴다
        get decor() { return os.home.decor; }, // 방 꾸밈(벽지와 바닥). 집 상태의 decor
        // 화면 좌표 → 공간 좌표 (1280×840)
        toLocal(clientX, clientY) {
          const p = os.toStage(clientX, clientY);
          const o = stageOffset(root, os.stage);
          return { x: (p.x - o.x - fit.tx) / fit.s, y: (p.y - o.y - fit.ty) / fit.s };
        },
        commit() {
          os.saveHome();
          render();
        },
        // 꾸미는 화면에서는 가구를 눌러도 기믹을 쓰지 않고, 바탕화면에서 쓰라고 알려 준다.
        pressItem() {
          os.toast('바탕화면에서 가구를 눌러 사용해 보세요.');
        },
      };

      // 공간 탭. 공간이 둘 이상일 때만 단다(지금은 내 방 하나다).
      // 빈 자리(.scene-tabs)는 남겨 두어 주인 이름과 오른쪽 단추 사이를 지금처럼 띄운다
      const tabs = root.querySelector('.scene-tabs');
      for (const sc of SCENES.length > 1 ? SCENES : []) {
        const t = document.createElement('button');
        t.type = 'button';
        t.className = 'scene-tab';
        t.setAttribute('role', 'tab');
        t.dataset.scene = sc.id;
        t.textContent = sc.name;
        t.addEventListener('click', () => showScene(sc.id));
        tabs.append(t);
      }

      // 벽지와 바닥(F13). 벽이 있는 공간을 꾸밀 때만 보인다. 고르면 바탕화면의 방과 저장본, 짧은 링크의 방도 따라 바뀐다(os.saveHome).
      // 단추마다 그 무늬를 그려 두어 누르기 전에 어떤 벽이나 바닥이 될지 보인다. 고른 것은 집 상태의 decor에 담고, 기본을 고르면 그 칸을 뺀다.
      const DECOR = [
        { key: 'wall', list: WALL_PATTERNS, svg: wallSwatchSVG, word: '벽지' },
        { key: 'floor', list: FLOOR_PATTERNS, svg: floorSwatchSVG, word: '바닥' },
      ];
      const pickers = DECOR.map(({ key, list, svg, word }) => {
        const picker = root.querySelector(`.${key}-picker`);
        for (const p of list) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = `${key}-swatch`;
          b.dataset[key] = p.id;
          b.setAttribute('aria-label', p.name);
          b.innerHTML = svg(p.id);
          b.addEventListener('click', () => setDecor(key, p.id));
          picker.append(b);
        }
        return picker;
      });
      function markDecor() {
        for (const { key } of DECOR) {
          const now = os.home.decor?.[key] || 'plain';
          for (const b of root.querySelectorAll(`.${key}-swatch`)) b.setAttribute('aria-pressed', String(b.dataset[key] === now));
        }
      }
      function setDecor(key, id) {
        const next = { ...os.home.decor, [key]: id };
        if (id === 'plain') delete next[key];
        if (Object.keys(next).length) os.home.decor = next;
        else delete os.home.decor;
        os.saveHome();
        setSceneBg(ctx, scene);
        markDecor();
      }

      function showScene(id) {
        scene = SCENES.find(sc => sc.id === id) || SCENES[0];
        for (const t of tabs.children) t.setAttribute('aria-selected', String(t.dataset.scene === scene.id));
        for (const picker of pickers) picker.hidden = scene.kind !== 'indoor';
        markDecor();
        setSceneBg(ctx, scene);
        filterShelf(ctx, scene.id);
        render();
      }

      // 창을 연 채 이름을 바꾸면(src/user-name.js) 위의 "주인 이름의 집"을 새 이름으로 다시 쓴다
      win.refreshOwner = render;

      function render() {
        renderItems(ctx);
        root.querySelector('.owner').textContent = visiting ? `${os.home.owner}의 집에 놀러 왔습니다` : `${os.home.owner}의 집`;
        const empty = !visiting && !os.tutorial.active && ctx.room.items.length === 0; // 튜토리얼이 할 일을 하나씩 가리키는 동안에는 선반 전체 안내를 띄우지 않는다
        root.querySelector('.shelf').classList.toggle('hint', empty);
        // 안내는 창 안에 둔다. 창을 최소화하거나 다른 창으로 가리면 같이 보이지 않아야 한다.
        const hint = root.querySelector('.room-hint');
        hint.hidden = !empty;
        hint.textContent = `아래 선반에서 가구를 끌어 ${scene.name}에 놓아 보세요.`;
      }

      // 창 크기가 바뀌면 공간을 다시 맞춘다.
      const ro = new ResizeObserver(() => {
        const bw = body.clientWidth;
        const bh = body.clientHeight;
        const s = Math.min(bw / ROOM_W, bh / ROOT_H);
        fit = { s, tx: (bw - ROOM_W * s) / 2, ty: (bh - ROOT_H * s) / 2 };
        root.style.transform = `translate(${fit.tx}px, ${fit.ty}px) scale(${s})`;
      });
      ro.observe(body);

      root.querySelector('[data-act="share"]').addEventListener('click', () => os.openApp('share'));

      mountShelf(ctx);
      showScene(os.place);
      // 내 집을 꾸미는 동안은 방 꾸미기 음악(친구 집 구경은 바탕화면 음악 그대로)
      const releaseMusic = os.mode === 'edit' ? holdMusic('room-app', 'decorating') : null;
      return () => {
        ctx.stopDrag?.();
        ro.disconnect();
        releaseMusic?.();
      };
    },
  });
}
