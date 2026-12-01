// 가구 기믹: 옷장(F14). 누르면 옷장 문이 열리며 옷장 앞면을 가까이 보고, 옷 여덟 벌 가운데 하나를 눌러 갈아입는다.
// 틀은 이미지 담당이 보낸 옷장 화면 그림을 점 격자로 다시 찍은 것(assets/closeup/closet-frame.png, 122×90점)이고,
// 칸은 윗줄 왼쪽부터 1, 3, 5, 7번 옷, 아랫줄 2, 4, 6, 8번 옷이다(이미지 담당이 정한 자리, 번호는 data/avatars.js의 차례).
// 칸에 마우스를 올리거나 키보드로 고르면 칸 테두리가 노랗게 바뀐다(assets/closeup/closet-ring.png). 입고 있는 옷의 칸은 노란 테두리가 계속 남고
// "착용 중"이 붙는다(2026-12-01 Admin 요청, 고른 옷을 더 확실히 알게). 그 칸을 다시 누르면 벗어서 기본 모습으로 돌아간다(받은 칸이 여덟 개라 기본 모습의 칸은 없다).
// 고른 옷은 방과 따로 저장한다(src/look.js). 그래서 친구 집의 옷장에서도 내 옷을 갈아입고, 그 옷을 입은 채 내 방으로 돌아온다.
// 갈아입은 결과는 방의 아바타에도 바로 보이지만 이 화면이 방을 가리므로, 칸의 "착용 중"으로 이 화면 안에서도 보인다(known-issues 105).
import { h } from '../util.js';
import { openCloseup } from '../closeup.js';
import { AVATARS, DEFAULT_LOOK } from '../../data/avatars.js';

// 틀과 칸 테두리 그림(style.css의 .closet-set, .closet-ring 배경)은 CSS가 받아서, 옷장을 처음 여는 순간에야 받으면 틀 없이 옷만 떠 보인다
// (2026-12-01 배포 직후 배포 주소에서 두 번 그랬다, known-issues 145). 라디오, TV, 책장처럼 이 모듈을 읽을 때 미리 받아 둔다
const FRAME = new Image();
FRAME.src = 'assets/closeup/closet-frame.png';
const RING = new Image();
RING.src = 'assets/closeup/closet-ring.png';

const SLOTS = AVATARS.filter(a => a.id !== DEFAULT_LOOK); // 칸에 거는 옷 여덟 벌. i번째 옷은 (i >> 1)번째 열, (i & 1)번째 줄이다

export function openWardrobeApp(os) {
  openCloseup(os, {
    key: 'wardrobe',
    title: '옷장',
    className: 'closet-closeup',
    closeTip: '옷을 누르면 갈아입습니다. 입은 옷을 다시 누르면 벗습니다.',
    build(panel) {
      const set = h('div', { className: 'closet-set' });
      const slots = SLOTS.map((a, i) => {
        const look = h('span', { className: 'closet-look' });
        look.style.backgroundImage = `url("${a.sheet}")`;
        return h('button', {
          type: 'button', className: 'closet-slot', title: a.name, 'aria-label': a.name, dataset: { look: a.id },
          style: { gridColumn: String(2 + 2 * (i >> 1)), gridRow: String(2 + 2 * (i & 1)) },
          onclick: () => {
            os.setLook(os.look() === a.id ? DEFAULT_LOOK : a.id);
            mark();
          },
        }, h('span', { className: 'closet-ring' }), look, h('span', { className: 'closet-worn' }, '착용 중'));
      });
      // 입고 있는 옷의 칸 표시
      function mark() {
        const now = os.look();
        for (const b of slots) b.setAttribute('aria-pressed', String(b.dataset.look === now));
      }
      mark();
      set.append(...slots);
      panel.append(set);
      return null;
    },
  });
}
