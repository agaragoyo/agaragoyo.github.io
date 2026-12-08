// 가구 목록. 새 가구는 한 줄 추가하고 assets/furniture/<id>.png 를 넣으면 된다.
// 이미지가 없으면 color 색의 입체 상자(벽 가구는 액자 모양)로 대신 보여 준다.
// 바닥 가구와 책상 위 물건은 끄는 동안 R 키나 휠로 돌릴 수 있다(칸이 정사각형이어도 돌린다). 돌린 모습은 assets/furniture/<id>-r.png 가 있으면 그 그림을,
// 없으면 원래 그림을 좌우로 뒤집어 쓴다(아이소메트릭에서는 뒤집으면 다른 방향을 보는 모습이 된다).
//
// scene: 이 가구를 놓을 수 있는 공간 (src/config.js 의 SCENES)
// zone: 'wall'  벽에만 건다. size: [벽을 따라 칸 수, 높이 줄 수]. 그림은 정면에서 본 모습이고 사이트가 벽 각도로 기울여 건다(src/iso.js의 placeEl)
//       drawnOn: 그림이 이미 벽에 걸린 모습으로 그려져 있으면 그 벽('R' 오른쪽, 'L' 왼쪽). 비스듬히 그린 코르크 보드와 액자, 오른쪽 옆면이 보이게 그린 벽시계와 창문 넷이 'R'이다.
//              사이트는 벽 각도로 기울이지 않고(기울이면 점이 찌그러지고 벽에 그려 넣은 것처럼 보인다), 그린 벽에는 그대로 건다. 맞은편 벽에서는 돌린 모습이라
//              바닥 가구를 돌려 놓을 때처럼 <id>-r.png가 있으면 그 그림을, 없으면 원래 그림을 좌우로 뒤집어 건다(src/rules.js의 turned).
//              벽시계의 -r 그림은 몸통과 판, 눈금을 뒤집고 바늘만 원래 방향으로 다시 얹은 것이다(같은 시각으로 보이게).
//              그림판은 칸을 담는 비스듬한 네모(가로 칸 × 36, 세로 줄 × 36 + 가로 칸 × 18 무대 px)에 rise를 위로 더한 크기의 두 배다(src/iso.js의 boxSize).
//              비스듬히 그린 그림은 아래를 칸의 아래 변에 맞추고, 벽시계처럼 정면에 가까운 물건은 칸 네모의 한가운데에 둔다
//       rise:  drawnOn 그림이 칸의 위 변보다 위로 나오는 가장 큰 높이(무대 px, 짝수). 고리처럼 칸 밖에 그린 부분이다. 그림판이 그만큼 위로 크고,
//              그 높이까지 벽 안에 들어와야 걸 수 있다(src/rules.js의 headroom. 22px이면 칸 위에 한 줄이 남아야 해서 맨 위 줄에는 걸지 못한다)
//       벽 가구의 size나 rise를 키우면 예전 방에서 벽 밖으로 나가거나 겹치게 되므로 src/share.js의 GREW_WALL에 id를 적는다(같은 벽의 가장 가까운 빈자리로 옮긴다)
//       'floor' 바닥에 놓는다. size: [오른쪽 아래 방향 칸 수, 왼쪽 아래 방향 칸 수], height: 화면 높이(px)
//       'top'   바닥에 놓거나 surface 가구 위에 올린다. size, height는 floor와 같다
//       'top'이던 가구를 'floor'로 바꾸면 src/share.js의 WAS_TOP에도 적는다. 그래야 예전 저장본과 링크에서 책상 위에 있던 것이 빈 바닥으로 내려온다(TV)
// surface: true 이면 위에 'top' 가구를 올릴 수 있다 (올라간 가구는 height만큼 떠 있다).
//          칸(size)을 줄이면 예전 방에서 위에 있던 물건과 앞 바닥에 놓은 물건을 자리만 보고 가를 수 없다. 그때는 id를 새로 짓고 src/share.js의 OLD_DESK처럼
//          옛 id를 새 가구로 바꾸며 물건을 옮긴다. 책상은 3×2칸에서 2×1칸으로 줄며 id가 desk에서 study-desk로 바뀌었다(2026-11-24)
// tabletop: surface 가구의 윗면 그림이 차지하는 칸 범위 [x0, y0, x1, y1]. 돌리지 않은 가구의 뒤쪽 꼭짓점(화면에서 가장 위의 바닥 모서리)에서 잰 칸 수(소수)다.
//          윗면이 칸과 다르게 그려진 식탁에서 위에 올린 물건과 고양이를 이 안에 모아 그린다(src/rules.js의 drawnAt). 없으면 윗면이 칸 전부다.
//          이 줄이 있는 가구는 그림을 칸의 앞 꼭짓점에 맞추지 않는다. 벽에 붙여 쓰는 책상은 뒤(벽 쪽)에 붙이고 식탁은 칸 한가운데에 둔다.
//          윗면은 칸 밖으로 0.3칸까지 나갈 수 있고, 앞으로 나간 만큼은 다리도 칸 밖에 선다
// base:    책상 위 물건의 밑면 그림이 차지하는 칸 [가로, 세로](소수). 적지 않으면 0.7칸 네모로 본다. tabletop이 있는 식탁 위에서 밑면이 윗면 밖으로
//          나가지 않게 안으로 들여 그릴 때 쓰고(src/rules.js의 toTop), 놓이는 칸에는 영향이 없다. 자판까지 그린 컴퓨터와 칸을 다 덮는 시험지 상자가 크다
// bleed:   그림이 칸보다 넓어서 가구 상자를 좌우로 넓히는 폭(무대 px, 한쪽). 문을 연 옷장(1픽셀)처럼 칸보다 조금 넓은 그림은
//          그림판을 양옆으로 똑같이 넓히고 그 폭을 적는다
// perch:   고양이처럼 가구에 올라가는 펫(data/pets.js의 mood.perch)이 앉는 윗면의 높이(무대 px). 바닥 가구에만 두고, 없으면 올라가지 않는다.
//          가구 그림에서 잰 값이라 그림을 바꾸면 다시 잰다(침대는 이불 위, 1인 소파는 방석 위다). 한 번에 뛰어오를 수 있게 75px 이하로 둔다
// perchAt: 앉는 자리 [가로 칸, 세로 칸]. 돌리지 않은 가구의 뒤쪽 꼭짓점(화면에서 가장 위의 바닥 모서리)에서 잰 칸 수(소수)이고 펫의 발끝이 놓인다.
//          없으면 윗면이 평평한 가구라 칸마다 가운데에 앉고, 책상 위 물건이 놓인 칸은 뺀다(src/rules.js의 perchesOf)
// light:   true 이면 밤에 둘레를 밝힌다. 누르면 밤과 낮이 바뀐다
// night:   true 이면 밤에는 assets/furniture/<id>-night.png 를 원래 그림 위에 겹쳐 보인다(옷장 문의 야광 별). 원래 그림과 크기를 같게 만든다
// open:    true 이면 바탕화면에서 눌러 아바타가 쓴 뒤 assets/furniture/<id>-open.png 를 보인다(문이 열린 옷장). 앱이 열리는 가구는 가까이 보기가 열려 있는 동안,
//          혼잣말만 하는 가구는 혼잣말이 떠 있는 동안이다
//          둘 다 돌려 놓으면 원래 그림처럼 좌우로 뒤집어 쓰고, 돌린 그림(<id>-r.png)이 있는 가구면 <id>-r-night.png, <id>-r-open.png 를 쓴다
// gimmick: 눌렀을 때 하는 일. 'night' 밤/낮 바꾸기, 'scene:<id>' 그 공간으로 가기, 'app:<id>' 앱 열기.
//          바탕화면에서 가구를 누르면 아바타가 옆으로 가서 쓴다. 없으면 아바타가 say의 혼잣말을 한다
// say:     기믹이 없는 가구를 눌렀을 때 아바타가 하는 혼잣말 한 줄. 반말로, 이름만 되풀이하지 않고 그 물건을 본 사람이 할 말로 쓴다.
//          말풍선 한 줄에 들어가는 13자 이하(공백과 문장부호 포함)여야 하고 작은따옴표(')는 쓰지 않는다(tools/check.py가 본다).
//          {시각}은 지금 시각("3시 40분")으로 바뀐다(시계). say가 없는 가구는 "옷장이네."처럼 이름을 말한다.
//          줄을 꺼내는 곳은 src/furniture-line.js의 furnitureLine(def). 옷장, 디카, 냉장고, 화분, 포스터는 인터랙션이 생기기 전까지 쓰는 임시 줄이다
// sound:   바탕화면에서 아바타가 이 가구를 쓸 때(누르기와 오른쪽 단추 메뉴의 사용하기) 내는 효과음. src/sound.js의 EFFECTS 이름이다(tools/check.py가 본다).
//          불빛 가구('night')는 sound 없이 불 끄고 켜는 소리를 낸다
// placeSound: 방 꾸미기에서 이 가구를 놓을 때 내는 효과음. 바닥 가구(zone 'floor')만 소리를 낸다. 없으면 'furniture'(가구 놓는 소리)이고, 나무로 된 가구는
//          'furniture-wood'다. 책상 위 물건(바닥에 내려놓아도)과 벽 가구는 놓아도 소리가 없어서 이 칸을 쓰지 않는다
export const FURNITURE = [
  // 내 방: 바닥
  { id: 'study-desk', scene: 'room', name: '책상',    zone: 'floor', size: [2, 1], height: 38, surface: true, perch: 38, color: '#ede8da', say: '숙제는 내일 해야지.', placeSound: 'furniture-wood' },
  { id: 'dining-table', scene: 'room', name: '식탁', zone: 'floor', size: [2, 2], height: 32, surface: true, tabletop: [0.19, 0.39, 1.83, 1.67], perch: 32, perchAt: [1.4, 1.3], color: '#efe7cf', say: '슬슬 밥 먹을까.', placeSound: 'furniture-wood' },
  { id: 'dining-chair', scene: 'room', name: '식탁 의자', zone: 'floor', size: [1, 1], height: 44, color: '#e5b487', say: '잠깐 앉았다 갈까.', placeSound: 'furniture-wood' },
  { id: 'bed',       scene: 'room', name: '침대',     zone: 'floor', size: [2, 3], height: 54, perch: 22, perchAt: [0.75, 1.5], color: '#c4b094', say: '눕자마자 잠들겠다.', placeSound: 'furniture-wood' },
  { id: 'check-bed', scene: 'room', name: '파란 체크 침대', zone: 'floor', size: [2, 3], height: 62, perch: 22, perchAt: [0.75, 1.5], color: '#b9cdf1', say: '낮잠 자기 딱 좋다.', placeSound: 'furniture-wood' },
  { id: 'hotel-bed', scene: 'room', name: '호텔 침대', zone: 'floor', size: [2, 3], height: 54, perch: 22, perchAt: [0.75, 1.5], color: '#e9e2d6', say: '호텔에 온 것 같아.' },
  { id: 'nightstand', scene: 'room', name: '협탁',    zone: 'floor', size: [1, 1], height: 56, surface: true, perch: 56, color: '#fdf3ed', say: '서랍에 뭐가 있더라.', placeSound: 'furniture-wood' },
  { id: 'sofa',      scene: 'room', name: '소파',     zone: 'floor', size: [3, 2], height: 32, perch: 28, perchAt: [1.64, 1.66], color: '#c9766a', say: '푹 파묻히고 싶다.' },
  { id: 'coffee-table', scene: 'room', name: '커피 테이블', zone: 'floor', size: [2, 1], height: 28, surface: true, perch: 28, color: '#fdf0e9', say: '여기서 간식 먹어야지.', placeSound: 'furniture-wood' },
  { id: 'bookshelf', scene: 'room', name: '책장',     zone: 'floor', size: [2, 1], height: 98, color: '#685447', gimmick: 'app:bookshelf', sound: 'use-book', placeSound: 'furniture-wood' },
  { id: 'wardrobe',  scene: 'room', name: '옷장',     zone: 'floor', size: [2, 1], height: 100, bleed: 2, night: true, open: true, color: '#e0d9a1', gimmick: 'app:wardrobe', say: '입을 옷이 없네.', placeSound: 'furniture-wood' },
  { id: 'armchair',  scene: 'room', name: '1인 소파', zone: 'floor', size: [2, 2], height: 34, perch: 24, perchAt: [1.46, 1.65], color: '#cdc39e', say: '여긴 내 지정석이야.' },
  { id: 'fridge',    scene: 'room', name: '냉장고',   zone: 'floor', size: [1, 1], height: 88, color: '#eddfd0', say: '출출한데 뭐 있나.' },
  { id: 'lamp',      scene: 'room', name: '스탠드',   zone: 'floor', size: [1, 1], height: 78, color: '#d1be9a', light: true, gimmick: 'night' },
  { id: 'audio',     scene: 'room', name: '오디오',   zone: 'floor', size: [1, 1], height: 100, color: '#5b5b66', say: '노래 듣고 싶은데.', sound: 'use-electronic' },
  { id: 'big-plant', scene: 'room', name: '큰 화분',  zone: 'floor', size: [1, 1], height: 70, color: '#5c643b', say: '물을 자주 줘야겠다.' },
  { id: 'tv',        scene: 'room', name: 'TV',       zone: 'floor', size: [2, 1], height: 46, color: '#939d8a', gimmick: 'app:tv', sound: 'use-electronic' },
  // 내 방: 책상이나 식탁 위 (바닥에도 놓을 수 있다)
  { id: 'computer',  scene: 'room', name: '컴퓨터',   zone: 'top', size: [1, 1], height: 44, base: [1, 1.3], color: '#d7d3c8', gimmick: 'app:computer', sound: 'use-electronic' },
  { id: 'console',   scene: 'room', name: '게임기',   zone: 'top', size: [1, 1], height: 12, color: '#9895a4', gimmick: 'app:console', sound: 'use-console' },
  { id: 'camera',    scene: 'room', name: '디카',     zone: 'top', size: [1, 1], height: 12, color: '#b6b6b2', gimmick: 'app:camera' },
  { id: 'diary',     scene: 'room', name: '다이어리', zone: 'top', size: [1, 1], height: 4, color: '#af7570', gimmick: 'app:diary' },
  { id: 'desk-lamp', scene: 'room', name: '파란 탁상 조명', zone: 'top', size: [1, 1], height: 40, color: '#b7dff8', light: true, gimmick: 'night' },
  { id: 'desk-lamp-2', scene: 'room', name: '분홍 탁상 조명', zone: 'top', size: [1, 1], height: 40, color: '#fbcbc4', light: true, gimmick: 'night' },
  { id: 'mug',       scene: 'room', name: '머그컵',   zone: 'top', size: [1, 1], height: 6, color: '#f2f0ea', say: '따뜻한 차가 당기네.' },
  { id: 'plant',     scene: 'room', name: '작은 화분', zone: 'top', size: [1, 1], height: 60, color: '#8cc084', say: '꽃이 활짝 피었네.' },
  { id: 'books',     scene: 'room', name: '책 더미',  zone: 'top', size: [1, 1], height: 22, color: '#b4b8a1', say: '언제 다 읽지.', sound: 'use-book' },
  { id: 'clock',     scene: 'room', name: '탁상시계', zone: 'top', size: [1, 1], height: 22, color: '#e07a5f', say: '벌써 {시각}이네.' },
  { id: 'radio',     scene: 'room', name: '라디오',   zone: 'top', size: [1, 1], height: 24, color: '#e0dacc', gimmick: 'app:radio', sound: 'use-electronic' },
  { id: 'fishbowl',  scene: 'room', name: '어항',     zone: 'top', size: [1, 1], height: 32, color: '#9fd8e8', say: '멍하니 보게 된다.' },
  // 시험지: 주인이 낸 객관식 문제를 손님이 풀고 점수를 받는다(src/apps/test-paper-app.js)
  { id: 'test-paper', scene: 'room', name: '시험지', zone: 'top', size: [1, 1], height: 22, base: [1, 1], color: '#f3eedd', gimmick: 'app:test-paper' },
  // 내 방: 벽
  // 창문 넷은 2026-12-01에 오른쪽 벽에 걸린 모습으로 그린 픽셀 그림으로 바꿨다(drawnOn). 새 그림이 보통 창문과 세로로 긴 창문, 그 둘에 분홍 커튼을 단 것이라
  // 넓은 창문(wide-window)은 긴 창문으로, 비즈 발 창문(beads-window)은 커튼 창문으로 바뀌었다. id는 예전 방과 링크가 그대로 열리게 두었다.
  // 2026-12-05에 넣은 다시 그린 그림은 벽 쪽 선이 방의 벽처럼 2:1(26.6도)로 기운다. 그 전 그림은 16~22도라 칸의 비스듬한 네모 한가운데에 두었다
  { id: 'window',    scene: 'room', name: '창문',     zone: 'wall', size: [3, 3], drawnOn: 'R', color: '#c7e3fa', say: '바깥 날씨는 어떨까.', sound: 'use-window' },
  { id: 'wide-window', scene: 'room', name: '긴 창문', zone: 'wall', size: [2, 3], drawnOn: 'R', color: '#c7e3fa', say: '햇살이 잘 들어온다.', sound: 'use-window' },
  { id: 'beads-window', scene: 'room', name: '커튼 창문', zone: 'wall', size: [3, 3], drawnOn: 'R', color: '#f2a199', say: '밖에 나가 놀고 싶다.', sound: 'use-window' },
  { id: 'wide-beads-window', scene: 'room', name: '긴 커튼 창문', zone: 'wall', size: [2, 3], drawnOn: 'R', color: '#f2a199', say: '구름이 몽글몽글하네.', sound: 'use-window' },
  { id: 'frame',     scene: 'room', name: '액자',     zone: 'wall', size: [2, 2], drawnOn: 'R', color: '#efc28c', say: '사진 잘 나왔네.' },
  { id: 'poster',    scene: 'room', name: '포스터',   zone: 'wall', size: [2, 3], color: '#8e9490', say: '볼수록 멋있어.' },
  // 벽시계는 2026-12-01에 그림에 맞춰 1×1칸에서 2×2칸이 됐다. 예전 방에서 벽 밖으로 나가거나 옆 가구와 겹치면 src/share.js의 GREW_WALL이 옮긴다
  { id: 'wall-clock', scene: 'room', name: '벽시계',  zone: 'wall', size: [2, 2], drawnOn: 'R', color: '#cb9de7', say: '{시각}이구나.' },
  { id: 'apple-clock', scene: 'room', name: '사과 벽시계', zone: 'wall', size: [2, 3], drawnOn: 'R', color: '#bed441', say: '어느새 {시각}.' },
  // 코르크 보드: 손님이 쪽지를 붙이는 방명록(시험, src/apps/corkboard-app.js). 그림은 오른쪽 벽에 비스듬히 걸린 모습이고(drawnOn),
  // 틀이 2줄보다 4점쯤 커서 틀 위쪽과 고리가 칸 위로 나온다(고리 끝이 칸 위 변에서 20.5px)
  { id: 'corkboard', scene: 'room', name: '코르크 보드', zone: 'wall', size: [3, 2], drawnOn: 'R', rise: 22, color: '#c69a64', gimmick: 'app:corkboard' },
];

export const BY_ID = Object.fromEntries(FURNITURE.map(f => [f.id, f]));

// 튜토리얼(src/tutorial.js)에서 놓아 보는 기본 가구. 여기의 id만 바꾸면 안내 문구와 화살표가 따라간다.
//   first  놓는 법을 배우는 가구. 기믹을 쓰지 않으므로 내 방 가구 아무거나 된다. 가구별 인터랙션이 정해지면 바뀔 수 있다
//   table  라디오보다 먼저 놓는 탁자
//   wardrobe  옷을 골라 입는 가구. gimmick: 'app:wardrobe'여야 한다
//   light  가구를 쓸 수 있다는 것을 배우는 가구. gimmick: 'night'여야 한다
//   music  누르면 열려서 좋아하는 것을 담는 가구. 안내가 CD를 넣는 칸을 말하므로 gimmick: 'app:radio'여야 한다
// 이웃집 가기는 가구가 아니라 방 벽의 현관문으로 배운다.
export const TUTORIAL_FURNITURE = { first: 'bed', table: 'coffee-table', light: 'lamp', music: 'radio', wardrobe: 'wardrobe' };
