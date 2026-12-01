// 아바타 목록. 방 안을 걸어 다니는 내 캐릭터가 입는 옷(모습)의 그림을 정한다(움직임은 src/avatar.js, 옷장 화면은 src/apps/wardrobe-app.js).
//
// 필드
//   id     영소문자와 하이픈. 겹치면 안 된다
//   name   옷장에서 칸에 마우스를 올리면 보이는 이름
//   sheet  그림 파일 경로(assets/avatars/<id>.png)
//
// 맨 앞(basic)은 기본 모습이다. 새 방과, 옷을 고른 적이 없는 방(옷 정보가 없는 예전 링크와 서버의 방도)은 이 모습이다.
// 고른 옷은 방 글자(링크와 서버의 방)에 이 목록의 순서 번호로 담긴다(src/share.js). 순서를 바꾸거나 중간에 끼우면
// 이미 보낸 링크의 옷이 다른 옷으로 열리므로 새 옷은 끝에만 더한다(tools/check.py의 LINK_ORDERS가 본다).
// 옷장 화면(src/apps/wardrobe-app.js)은 기본 모습 뒤의 여덟 벌을 받은 그림의 칸 여덟 개에 건다. 옷을 더하려면 옷장 화면의 칸도 늘린다.
//
// 그림(sheet)은 동작을 한 장에 모은 스프라이트 시트다. 한 칸(프레임)은 화면(무대)에서 가로 64px, 세로 80px이고,
// 가로로 [서 있기, 왼발 들기, 오른발 들기] 세 칸이라 화면에서 시트 전체는 192×80px이다.
// 받은 그림은 왼쪽을 보는 앞모습 한 장뿐이다. 오른쪽을 보는 모습은 좌우로 뒤집어 쓰고, 뒷모습이 없어 위쪽으로 걸을 때도 앞모습을 쓴다.
// 발끝은 각 칸의 가로 가운데, 위에서 76px 되는 곳(32, 76)에 맞추고, 가장 높은 머리 꼭대기는 칸의 맨 위(0px)다
// (말하기 표시와 주인 이름표, 말풍선이 이 높이에 맞춰 뜬다. src/avatar.js의 HEAD_TOP). 발 아래 두 줄은 받은 그림의 그림자다.
// 픽셀 그림 한 점은 화면에서 2px(가구와 같은 굵기)이다. 파일은 한 점을 4px로 그려 화면 크기의 두 배(384×160px)로 만들고
// 브라우저가 줄여 그리게 한다. 무대 배율이 정수가 아니어도 점 굵기가 고르다(known-issues 92). 1배 그림을 최근접으로 4배 키우기만 한다.
export const SHEET_SCALE = 2; // 그림 파일의 크기 ÷ 화면에서의 크기

// 이미지 담당이 보낸 옷 그림(31×40점)을 점 격자로 되돌린 것. 걷는 그림 두 칸은 한쪽 발을 한 점 들어 만들었다.
// 기본 모습과 태권도 남자의 파란 모자, 기본 모습의 몸은 받은 그림의 격자가 어긋나 있어 같은 격자로 다시 찍었다
export const AVATARS = [
  { id: 'basic', name: '기본', sheet: 'assets/avatars/basic.png' },
  { id: 'taekwondo-girl', name: '태권도 여자', sheet: 'assets/avatars/taekwondo-girl.png' },
  { id: 'taekwondo-boy', name: '태권도 남자', sheet: 'assets/avatars/taekwondo-boy.png' },
  { id: 'winter-girl', name: '겨울 여자', sheet: 'assets/avatars/winter-girl.png' },
  { id: 'winter-boy', name: '겨울 남자', sheet: 'assets/avatars/winter-boy.png' },
  { id: 'school-girl', name: '교복 여자', sheet: 'assets/avatars/school-girl.png' },
  { id: 'school-boy', name: '교복 남자', sheet: 'assets/avatars/school-boy.png' },
  { id: 'santa-hood', name: '산타 후드', sheet: 'assets/avatars/santa-hood.png' },
  { id: 'xmas-tree', name: '크리스마스 트리', sheet: 'assets/avatars/xmas-tree.png' },
];

export const AVATAR_BY_ID = Object.fromEntries(AVATARS.map(a => [a.id, a]));
export const DEFAULT_LOOK = AVATARS[0].id;
