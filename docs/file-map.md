# 파일 지도

어떤 파일이 어디에 있고 무엇을 하는지 한곳에 모았습니다. 고칠 곳을 찾을 때 폴더를 뒤지거나 검색하기 전에 이 문서부터 보면 시간이 덜 듭니다.
사람과 AI 도구가 함께 쓰는 문서이고, 파일을 새로 만들거나 옮기거나 지우면 이 문서도 같은 PR에서 고칩니다.
`src/`, `data/`, `tools/`, `docs/` 아래 파일이 여기에 빠져 있으면 자동 점검(`python tools/check.py`)이 오류로 알려 줍니다.

사이트가 어떻게 동작하는지는 `docs/guide.md`, 작업 규칙은 `AGENTS.md`, 실행과 올리는 순서는 `README.md`에 있습니다.
무엇을 만들지는 `docs/requirements.md`, 할 일과 담당은 `docs/tasks.md`, 올리기 전에 확인할 것은 `docs/checklists.md`에 있습니다.

## 자주 찾는 것

| 하고 싶은 일 | 가 볼 곳 |
| --- | --- |
| 새 미니게임이나 앱 만들기 | `apps/_template/`를 복사하고 `data/apps.js`에 한 줄 (`apps/README.md`) |
| 창 안에서 돌지 않는 바깥 게임을 새 탭으로 열기 | `data/apps.js`에 `href: 'https://...'` (`src/apps/link-app.js`가 새 탭에서 열린다고 알리고 연다) |
| 가구를 눌렀을 때 앱 열기 | `data/apps.js`에 `folder: 'furniture'`, `data/furniture.js`의 그 가구에 `gimmick: 'app:<id>'`. 책상 위 물건(`zone: 'top'`)이면 `node tools/link-fuzz.mjs`도 돌린다(known-issues 146) |
| OS가 직접 그리는 기본 앱 만들기 | `src/apps/<이름>-app.js`에 `open<이름>App(os, app)`, `src/apps/index.js`에 등록, `data/apps.js`에 `builtin: '<이름>'`. 요소는 `src/util.js`의 `h()`로 만들고, 창은 `os.wm.open({ key, app, title, width, height, build })`로 연다. `build`가 돌려준 함수는 창을 닫을 때 불린다 |
| 주인이 가구에 담아 두는 것(즐겨찾기 사이트, 책, CD, 작품)의 칸과 검사 | `src/likes.js`의 `SANITIZE`에 가구 id로 한 칸(검사와 글자 수 제한). 공유 링크에 담는 곳은 `src/share.js`의 `encodeHome`. 화면은 위의 "OS가 직접 그리는 기본 앱"으로 만들고 `folder: 'furniture'`. 손님 화면에도 뜨므로 글은 `h()`의 자식으로, 주소는 `safeLink`를 거쳐 넣는다(`src/apps/computer-app.js`가 예) |
| 가구를 가까이 보는 화면(게임기처럼 바탕을 덮고 가구를 크게 띄우기) | `src/closeup.js`의 `openCloseup`, 모양은 `style.css`의 "가구 가까이 보기" 절 |
| 가구 추가, 크기나 색 바꾸기 | `data/furniture.js`. 그림은 `assets/furniture/<id>.png`. 새 가구는 `src/share.js`의 `LINK_CODES`(공유 링크의 가구 번호) 끝에 id 한 줄을 더한다. 중간에 끼우면 이미 보낸 링크의 가구가 바뀐다. 픽셀 그림의 크기와 칸은 known-issues 92, 칸을 줄이거나 위에 물건을 올리는 가구를 바꿀 때는 118, 책상 위 물건의 불빛(`light`)을 바꿀 때는 146 |
| 아이콘 그림 고치기(기본 앱, 시작 메뉴, 가구 화면 앱, 추억의 플래시 게임, 시작 단추) | `src/icons.js`의 `PIXEL`. 한 글자가 한 칸이고 색은 아이콘마다 `colors`에 있다. 앱 목록에서는 `icon: 'builtin:<이름>'`으로 고른다. 칸 수가 어긋나거나 없는 이름을 쓰면 `python tools/check.py`가 알려 준다. 팀 그림으로 바꾸기 전의 기본 앱 아이콘은 `src/icons-previous.js`에 있다 |
| 공간 추가(지금은 내 방 하나) | `src/config.js`의 `SCENES`. 방의 현관문 자리는 `door`. 그 공간의 가구는 가구 줄의 `scene`에 공간 id를 적는다 |
| 이웃집 더하기와 바꾸기(로그인 화면의 이웃집, 현관문으로 여는 이웃집 목록 창) | `data/neighbors.js`에 닉네임과 링크 번호(`link`) 한 줄. 서버에서 방을 받아 오는 일과 목록 창(`openNeighbors`)은 `src/neighbors.js` |
| 아이디로 찾아가기(공유하기 창의 아이디 정하기와 지우기, 이웃집 목록 창 아래와 로그인 화면 오른쪽 단의 친구 아이디 칸) | 서버와 아이디 검사는 `src/cloud.js`의 "아이디" 절(`claimHandle`, `findHandle`, `dropHandle`, `HANDLE_RE`), 정하는 화면은 `src/apps/share-app.js`, 아이디로 방을 찾는 칸과 단추와 오류 글은 `src/neighbors.js`의 `handleInput`(두 칸이 같이 쓴다), 이웃집 목록 창의 칸은 `handleForm`, 로그인 화면의 칸은 `src/login.js`의 `handleTile`, 규칙은 `firestore.rules`의 `match /handles/`. 아이디의 글자나 길이를 바꾸면 `HANDLE_RE`와 규칙을 같이 고치고 콘솔에 게시한다(`check_cloud`가 둘이 같은지 본다) |
| 바탕화면에 공간 바로 가기 두기 | `data/apps.js`에 `scene: '<공간 id>'`. 누르면 창 대신 바탕화면이 그 공간으로 옮겨 간다. 지금 보이는 공간의 바로 가기는 숨긴다(지금은 공간이 하나라 쓰는 앱이 없다) |
| 앱을 바탕화면에서 빼고 시작 메뉴에만 두기 | `data/apps.js`에 `noDesktop: true`. 지금은 게임 폴더가 쓴다(게임은 방의 게임기로 한다) |
| 최근에 놀러 간 집(로그인 화면 오른쪽 단 맨 위, 짧은 링크나 아이디로 다녀온 방) | 기억하고 고치는 일은 `src/neighbors.js`의 `recentVisits`, `rememberVisit`, `syncVisit`(저장 키는 `src/config.js`의 `STORAGE_RECENT`, 세 집 `MAX_RECENT`), 들어갈 때 적는 곳은 `src/os.js`의 `enter`, 로그인 화면의 칸은 `src/login.js`의 `recentTile`, 칸 모양은 이웃집과 같은 `gridTile`과 `style.css`의 `.friend-tile` |
| 현관문(누르면 이웃집 목록 창)과 바탕화면의 공간 옮기기 | `src/os.js`의 `useDoor`, `goScene`, 문 그림은 `data/door.js`(정면에서 본 글자 격자), 그리는 곳은 `src/iso.js`의 `doorSVG` |
| 이웃집에 손님으로 들어가기와 돌아오기 | `src/os.js`의 `visit`, `goHome`(손님 바탕화면의 나도 만들기와 내 컴퓨터로) |
| 바탕화면에서 가구 누르기(이동 없이 바로 기믹)와 습관처럼 이어 누른 둘째 누르기 버리기 | `src/room.js`의 `renderStatic`, `src/os.js`의 `useFurniture`, `src/avatar.js`의 `approach`, 버리기는 `src/util.js`의 `dropRepeat` |
| 기믹이 없는 가구를 눌렀을 때 아바타의 혼잣말 고치기 | `data/furniture.js`의 그 가구 줄의 `say`. 줄을 꺼내는 곳은 `src/furniture-line.js`의 `furnitureLine`, 말하게 하는 곳은 `src/os.js`의 `openFurniture`. 13자를 넘거나 이름만 되풀이하면 `python tools/check.py`가 알려 준다 |
| 가구의 밤 그림과 쓰는 동안의 그림(옷장 문의 야광 별, 열린 문) | `data/furniture.js`의 그 가구 줄의 `night`, `open`과, 원래 그림과 크기가 같은 `assets/furniture/<id>-night.png`, `<id>-open.png`. 겹쳐 그리는 곳은 `src/room.js`의 `furnitureEl`, 밤에만, 연 동안에만 보이게 하는 곳은 `style.css`의 `.furn img.night`, 문을 여는 때와 시간(혼잣말이 떠 있는 동안)은 `src/os.js`의 `openFurniture`와 `src/avatar.js`의 `say`. 그림 이름과 크기는 `python tools/check.py`가 본다 |
| 격자 크기, 벽 높이, 화면 크기 | `src/config.js` |
| 가구를 놓을 수 있는지 정하는 규칙 | `src/rules.js`의 `canPlace`(불러올 때도 쓴다), 방 꾸미기에서 새로 걸 때만 보는 현관문 자리는 `coversDoor`. 책상 위에 올리던 가구를 바닥 가구로 바꿨을 때 예전 저장본에서 책상 위에 있던 것을 빈 바닥으로 내리는 일은 `src/share.js`의 `WAS_TOP`과 `src/rules.js`의 `nearestSpot`. 책상의 칸을 줄이며 예전 배치를 옮기는 일은 `src/share.js`의 `OLD_DESK`와 `shrinkDesks` |
| 가구 끌기와 눌러서 옮기기, 돌리기, 치우기 | `src/room.js`의 `beginDrag`(누르고 움직이지 않은 채 떼면 집는 것은 `carry`) |
| 앞뒤로 겹쳐 그리는 순서 | `src/room.js`의 `zOf`, `src/iso.js`의 `depthOf` |
| 바탕화면 방을 걷는 아바타(걷기, 길찾기, 말풍선) | `src/avatar.js`. 바탕화면에 붙이는 곳은 `src/os.js`의 `showDesktop`, 가구와의 앞뒤는 `depthZ` |
| 처음 말하기 전까지 아바타 머리 위에 뜨는 말하기 표시 | 띄우고 숨기기와 자리(`cuePoint`, 머리 꼭대기 `HEAD_TOP`과 간격 `CUE_GAP`)는 `src/avatar.js`의 `syncCue`, 그림은 `src/icons.js`의 `say`(16×16칸), 모양과 튜토리얼 중 숨기기는 `style.css`의 `.say-cue`, 말한 기록은 `src/config.js`의 `STORAGE_SAID` |
| 아바타 그림(옷 아홉 벌) | `data/avatars.js`(맨 앞이 기본 모습, 차례는 링크의 번호라 끝에만 더한다). 그림은 `assets/avatars/<id>.png`(한 칸 64×80px, 가로 3칸: 서 있기, 왼발 들기, 오른발 들기. 파일은 화면의 두 배) |
| 옷장에서 옷 갈아입기(F14) | 옷장 화면은 `src/apps/wardrobe-app.js`(칸의 차례는 `SLOTS`), 틀 그림은 `assets/closeup/closet-frame.png`, 마우스를 올린 칸의 노란 테두리는 `assets/closeup/closet-ring.png`, 칸 자리는 `style.css`의 `.closet-set`. 갈아입기는 `src/os.js`의 `os.setLook`, 입은 옷의 저장은 `src/look.js`(`agarago.look`), 방 글자에 담기는 `src/look-link.js`와 `src/share.js`의 덧붙임 바이트, 두 브라우저의 옷 맞추기는 `src/room-merge.js`의 `lookSide` |
| 방 바닥과 벽 그림 | `src/iso.js`의 `roomSVG`(현관문은 `doorSVG`, 벽지 무늬는 `wallPaint`, 바닥 무늬는 `floorPaint`) |
| 벽지 그림 고치기와 더하기(방 꾸미기 창 위쪽의 벽지 단추) | `data/wall-patterns.js`. 한 글자가 한 칸(무대 2px)이고 '.'은 바탕 색이다. 가로세로 칸 수는 18의 배수이고, 단추에 보여 줄 14×14칸 자리는 `swatch`다. 새 벽지는 끝에 더한다(공유 링크가 순서 번호를 담는다). 벽을 따라 비스듬히 이어 붙이는 곳은 `src/iso.js`의 `wallPaint`, 단추 그림은 `wallSwatchSVG`, 고르는 단추는 `src/apps/room-app.js` |
| 바닥 그림 고치기와 더하기(방 꾸미기 창 위쪽의 바닥 단추) | `data/floor-patterns.js`. 위에서 본 바닥 무늬를 한 글자가 한 칸인 격자로 그리고 '.'은 바탕 색이다. 바닥 한 칸의 가장자리가 18칸이라 가로세로 칸 수는 18의 배수이고, 단추에 보여 줄 14×14칸 자리는 `swatch`다. 새 바닥은 끝에 더한다(공유 링크가 순서 번호를 담는다). 바닥 칸의 기울기로 눕혀 까는 곳은 `src/iso.js`의 `floorPaint`, 단추 그림은 `floorSwatchSVG`, 고르는 단추는 `src/apps/room-app.js` |
| 새로 만든 방의 벽지와 바닥 바꾸기 | `src/config.js`의 `NEW_ROOM_DECOR` |
| 밤의 어둠과 불빛 | `src/room.js`의 `renderShade`와 야광 그림의 차이 나는 점만 남기는 `nightMask`, `style.css`의 "밤 모드" 절 |
| 코드를 고친 뒤 주요 흐름이 그대로 도는지 기계로 눌러 보기 | `node tools/smoke.mjs`. 새 창이나 가구 화면을 만들면 그 파일의 `walk`에 한 줄을 더한다 |
| 공유 링크와 집 검사를 고친 뒤 무작위 입력으로 두드려 보기 | `node tools/link-fuzz.mjs`. 가구에 담는 것의 종류를 더하면 그 파일의 `randomHome`과 `invariants`, 꽉 채운 방에도 더한다. 방을 견주는 규칙(`src/room-merge.js`)을 고쳤을 때도 돌린다 |
| `style.css`를 고친 뒤 화면의 모양이 어디가 달라졌는지 견주기 | `node tools/css-diff.mjs`. 모양을 바꾸지 않는 정리라면 "다른 곳 0개"가 나와야 하고, 끝의 "재지 못함"에 나온 선택자는 확인되지 않은 것이라 직접 열어 본다. 새 창이나 가구 화면을 만들면 그 파일의 `main`에 한 줄을 더한다 |
| 밤 모드에서 글자가 바탕에 묻히는지 재기 | `node tools/night-contrast.mjs`. 원래 있고 읽히는 예외는 그 파일 맨 위의 `EXCEPTIONS`에 적는다 |
| 부팅 로고, 로그인 화면 흐름 | 부팅은 `src/os.js`의 `os.boot`, 로그인 화면(왼쪽 단의 내 사용자, 새 사용자 만들기, 이 컴퓨터 초기화나 이 컴퓨터에서 지우기, 로그인 칸으로 가는 글자 단추와 오른쪽 단의 링크로 온 친구 집, 최근에 놀러 간 집과 이웃집의 작은 세로 목록, 친구 추가 칸)은 `src/login.js`의 `showLogin`, 고른 집으로 들어가기(환영 화면)는 `src/os.js`의 `enter` |
| 시작 메뉴 항목 | `src/os.js`의 `openStartMenu` |
| 사용자 사진(로그인 화면과 시작 메뉴의 프로필 사진) 그림 고치기와 더하기 | `data/user-pictures.js`. 한 글자가 한 칸이고 '.'은 바탕 색이다. 고르는 줄과 사진 바꾸기 창(시작 메뉴 맨 위의 사진을 누르면 열린다)은 `src/user-pictures.js`. 그림 파일로 만드는 사진(내 그림)을 줄이고 링크에 담는 바이트로 바꾸는 곳은 `src/custom-picture.js` |
| 닉네임 바꾸기(시작 메뉴의 "이름 바꾸기" 줄, 사진 바꾸기 창의 이름 옆 단추, 시작 메뉴 맨 위의 내 이름에서 여는 이름 바꾸기 창) | `src/user-name.js`의 `openNameWindow`. 시작 메뉴의 줄은 `src/os.js`의 `openStartMenu`, 그 줄의 이름표 그림은 `src/icons.js`의 `rename`이다. 이름 검사는 새 사용자 만들기와 같은 `src/share.js`의 `ownerName`, 연 채로 이름을 보이는 창은 `win.refreshOwner`로 새 이름을 다시 쓴다 |
| 인사말 바꾸기(시작 메뉴의 "인사말 바꾸기" 줄과 공유하기 창의 인사말 칸) | `src/user-greeting.js`의 `greetingField`(두 창이 같이 쓰는 칸)와 `openGreetingWindow`. 시작 메뉴의 줄은 `src/os.js`의 `openStartMenu`, 그 줄의 말풍선과 연필 그림은 `src/icons.js`의 `greeting`이다. 칸의 글자 수 한도는 `src/share.js`의 `MAX_GREETING`과 같게 둔다. 인사말을 말하는 곳은 친구 집의 주인 아바타(`src/avatar.js`의 `mountOwner`, 비었으면 `GREET_DEFAULT`)와 화면 보호기(`src/screensaver.js`)다 |
| 아이디와 비밀번호로 로그인하기(F36) | 계정과 서버에 묻는 일은 `src/cloud.js`의 "비밀번호" 절(`linkPassword`, `changePassword`, `logBackIn`, `logIn`, `adoptLogin`, `rejoin`, `canReturn`), 로그인 화면의 로그인 칸과 이 컴퓨터에서 지우기는 `src/sign-in.js`, 그 글자 단추는 `src/login.js`의 `showLogin`과 `ownLinks`, 비밀번호 만들기와 바꾸기와 다시 로그인하는 창은 `src/user-account.js`, 로그인이 풀렸을 때 창을 띄우는 때는 `src/os.js`의 `tellSignedOut`, 받은 방을 브라우저에 풀고 지우는 일은 `src/home-store.js`, 공유하기 창의 권유는 `src/apps/share-app.js`의 `passwordLine`, 튜토리얼 끝 카드의 권유는 `src/tutorial.js`의 `END` |
| 한 브라우저의 여러 사용자(로그인 화면의 다른 사용자 칸과 사용자 지우기, F37) | 사용자의 키를 서랍(`agarago.users`)에 넣고 꺼내 바꿔 끼우기와 중간에 꺼졌을 때 마저 하기는 `src/user-drawers.js`(`swapTo`, `clearSeat`, `seatDone`, `promoteNext`, `dropDrawer`, `resumeSwap`), 어느 키가 사용자의 것인지는 `src/home-store.js`의 `userKeys`, 로그인 화면의 내 사용자 아래 글자 단추와 다른 사용자 무리는 `src/login.js`의 `ownLinks`와 `othersGroup`, 다른 사용자 칸을 눌러 들어가기는 `switchTo`, 서랍의 사용자 지우기와 다른 아이디로 로그인할 때 서랍에 넣기는 `src/sign-in.js`의 `askRemove`와 `decide`, 칸 모양은 `style.css`의 `.user.other`, 바꾼 뒤 메모리에 든 앞 사용자의 것(튜토리얼 진행, 펫)을 다시 읽는 곳은 `src/os.js`의 `takeSeat` |
| 다른 탭에서 사용자가 바뀌었을 때(F36) | 저장소의 표시와 견주기는 `src/seat.js`(`agarago.seat`), 표시를 남기는 곳은 `src/login.js`(초기화)와 `src/sign-in.js`(로그인, 이 컴퓨터에서 지우기), `src/user-drawers.js`(사용자 바꿔 끼우기), 저장하기 전에 보는 곳은 `src/os.js`의 `saveHome`과 `src/settings.js`의 `set`, `src/user-pictures.js`의 `saveOwnPicture`, 올리기 전에 보는 곳은 `src/cloud.js`의 `checkStamp`, 로그인 화면으로 돌아가는 것은 `src/os.js`의 `leave` |
| 튜토리얼 단계와 안내 문구 | `src/tutorial.js`의 `STEPS`. 카드와 화살표 모양은 `style.css`의 "튜토리얼" 절 |
| 마우스 오버 설명 제거 | `src/hover-hints.js`의 `disableHoverHints`가 기본 HTML·SVG 툴팁을 없애고 접근성 이름과 설명으로 옮깁니다. `src/main.js`에서 한 번 연결합니다 |
| 튜토리얼에서 놓는 기본 가구 바꾸기 | `data/furniture.js`의 `TUTORIAL_FURNITURE` |
| 튜토리얼 다시 보기의 연습 방 | 시작 전 안내 창은 `src/tutorial.js`의 `askPractice`, 집 바꿔 끼우기는 `src/os.js`의 `os.startPractice`와 `os.endPractice` |
| 창 열기, 끌기, 최대화 | `src/win.js` |
| 오른쪽 단추 메뉴(바탕화면, 아이콘, 가구, 현관문, 아바타, 창 제목 줄과 작업 표시줄 단추, 펫) | 메뉴의 모양과 키는 `src/context-menu.js`의 `openMenu`. 자리마다 담을 줄은 `src/os.js`의 `menuFor`가 고르고, 창 메뉴는 `src/win.js`의 `win.menu`, 펫의 메뉴(쓰다듬기)는 `src/pet.js`의 `showMenu`에 있다. 줄에는 이 사이트에 이미 있는 일만 담는다 |
| 2005년식 모니터와 창 모양 | `style.css`의 "모니터", "창", "작업 표시줄과 시작 메뉴", "부팅", "로그인" 절. 요소마다 규칙이 한 곳에만 있다(덮어쓰던 "2005 모습" 절은 2026-11-11에 합쳤다) |
| 처음 접속해서 모니터가 그려지기 전의 화면(가림막, 점 세 개, 새로 고침 안내) | `index.html`의 `#page-loader`, `style.css`의 "첫 화면 가림막" 절. 걷는 곳은 `src/main.js` 맨 끝 |
| 느린 연결에서 모듈을 한꺼번에 받기(모듈 미리 받기) | `index.html`의 `<template id="modulepreload">`와 그 아래 스크립트(크롬 계열만), 줄을 채우는 것은 `tools/stamp.py` |
| 글꼴(첫 화면의 작은 글꼴 AgaUI와 갈무리 전체) | `style.css`의 "글꼴" 절. 작은 글꼴 파일은 `assets/fonts/`, 만드는 도구는 `tools/ui_font.py`, 작은 글꼴을 미리 받는 줄은 `index.html`. 갈무리 전체는 작은 글꼴에 없는 글자가 나올 때 브라우저가 `style.css`의 `@font-face` 주소에서 받는다 |
| 커서 그림 | `src/cursors.js` |
| 새 설정 값 | `src/settings.js`의 `DEFAULTS`에 기본값, 쓰는 쪽은 `settings.get`과 `settings.subscribe` |
| 덜 된 아이디어를 숨은 실험실의 스위치 뒤에 두기 | `src/labs.js`의 `LABS`에 한 줄, 기능 쪽은 `labOn('<id>')`, `docs/requirements.md`의 "아직 정하지 않은 것"에 `<id>`가 든 한 줄. 창은 `src/apps/labs-app.js`, 여는 암호는 `src/secrets.js`. 화면과 동작만 바꾸는 것만 넣고 집 저장 형식(`sanitizeHome`), 공유 링크(`src/share.js`), 서버 규칙(`firestore.rules`)을 바꾸는 것은 넣지 않는다(`check_labs`가 본다). 켜 봐야 좋은지 아는 것만 넣고, 누구나 켜 둘 고침은 스위치 없이 기본으로 넣는다(known-issues 76) |
| 말풍선 암호로 여는 숨은 기능 더하기(실험실, 분신사바, 비둘기) | `src/secrets.js`의 `SECRETS`에 말과 할 일 한 줄. 말풍선의 말을 넘기는 곳은 `src/os.js`의 `onSay`, 요구 사항의 기능 표에 새 번호로 암호까지 적는다. 할 일이 크면 파일을 따로 둔다(`src/horror.js`, `src/pigeon.js`가 예). 손님이 찾게 할 기능이면 같은 파일의 `HINTS`에 TV가 알려 줄 소문 한 줄 |
| 말풍선 암호로 날아오는 비둘기 떼(F32) | 드나드는 곳(창문, 현관문), 앉을 칸, 머무는 시간, 차례로 하는 "구구", 다가가면 날아가기, 드나드는 차례와 때는 `src/pigeon.js`, 날아 들어오고 나가기(`flyIn`, `flyOut`, 나는 길 `flightAt`)와 머리 위 말풍선(`say`)은 펫과 같은 `src/pet.js`의 `mountPet`, 나는 그림 두 장은 `data/pets.js` 비둘기의 `fly1`, `fly2`, 마릿수와 시간은 `src/config.js`의 `PIGEON`, 부르고 바탕화면에 붙이는 곳은 `src/os.js`의 `callPigeon`과 `renderWallpaper` |
| TV의 소문(숨은 기능 힌트) | 소문 글은 `src/secrets.js`의 `HINTS`, 화면 아래 띠와 차례 고르기는 `src/apps/tv-app.js`의 `nextHint`, 다음 차례는 `src/settings.js`의 `tvHint`, 모양은 `style.css`의 `.tv-hint` |
| TV 가까이 보기의 틀(덮개, 몸통)과 화면 자리 | 틀은 도트 그림 한 장 `assets/closeup/tv-frame.png`(그림판에서 점 하나씩 고친다), 화면 자리와 크기는 `style.css`의 TV 절(`.tv-set`, `.tv-screen`). 그림의 크기와 구멍의 점 수가 한 쌍이라 그림을 고치면 그 숫자도 같이 고친다(known-issues 116) |
| 책장 가까이 보기의 틀(윗판과 화분, 선반, 발)과 표지, 남긴 말, 책등의 자리 | 틀은 도트 그림 한 장 `assets/closeup/shelf-frame.png`, 자리는 `style.css` 책장 절의 `.shelf-closeup`(`grid-template`의 점 수), 안쪽 벽 색과 그 위의 글자 색은 `--inside`와 `--on-inside`. 그림의 점 수와 한 쌍이라 그림을 고치면 그 숫자도 같이 고친다(known-issues 116) |
| 라디오 가까이 보기의 틀(몸통, 손잡이, 안테나, 스피커)과 CD 창, 표시창, 단추 자리 | 틀은 도트 그림 한 장 `assets/closeup/radio-frame.png`, 자리는 `style.css` 라디오 절의 `.radio-body`, `.radio-slot`, `.radio-lcd`, `.radio-keys`. 그림의 점 수와 한 쌍이라 그림을 고치면 그 숫자도 같이 고친다(known-issues 116) |
| 음악이 나오는 동안 방의 라디오 위로 떠오르는 음표 | 붙이고 거두는 곳은 `src/radio-notes.js`의 `placeRadioNotes`, 음악이 실제로 나오는지 정하는 곳은 `src/apps/radio-app.js`의 `hearing`(유튜브는 재생 상태, 스포티파이와 애플 뮤직은 플레이어 안을 누른 뒤부터), 그것을 방에 알리고 방을 다시 그릴 때마다 다시 붙이는 곳은 `src/os.js`의 `radioPlaying`과 `renderWallpaper`, 그림은 `assets/radio-notes/`(한 점이 1픽셀, 그림판에서 고친다), 자리와 움직임은 `style.css`의 `.radio-note` |
| 분신사바의 공포 모드(어둠과 깜박임, 04:44 시계, 기우는 벽 가구, 혼잣말, 시간이 갈수록 늘어나는 이상한 일, 불 켜서 풀기) | 켜고 풀기, 혼잣말 줄(`LINES`), 늘어나는 단계(`STEPS`)는 `src/horror.js`, 단계의 때는 `src/config.js`의 `HORROR`, 어둠과 깜박임과 기울기와 빈칸의 말풍선은 `style.css`의 "분신사바" 절, 밤 색과 시계와 불빛 가구와 시작 메뉴를 잇는 곳은 `src/os.js`의 `syncTheme`, `tick`, `toggleNight`, `openFurniture`, `openStartMenu` |
| 주인이 담아 둔 가구 위에 반짝임 띄우기(F12) | 가구에 `has-like` 클래스를 다는 곳은 `src/os.js`의 `markLiked`, 별 그림과 깜박임은 `style.css`의 `.has-like::after`, 별 한 칸을 정수 화면 픽셀로 맞추는 곳은 `src/icons.js`의 `fitPixelIcons`(`--sparkle-cell`) |
| 바탕화면을 그냥 두면 아바타가 가구로 가서 혼잣말하기(실험실의 `idle-talk`) | 기다리기와 가구 고르기는 `src/idle-talk.js`, 시간은 `src/config.js`의 `IDLE_TALK`, 쉬는 때(`canRun`)는 `src/os.js`, 가구의 혼잣말 한 줄은 `src/furniture-line.js`, 가구 옆까지의 걸음 수와 가던 길 버리기는 `src/avatar.js`의 `stepsTo`와 `halt` |
| 내 방에 펫 두기(F30) | 펫의 그림과 색, 종류마다의 성격(아바타를 따라다니는지, 쉬는 시간, 걷는 칸 수, 벽 앞을 좋아하는지, 폴짝 뛰기, 바닥 쪼기, 가구에 올라가기)과 펫 창에 보이는 성격 한 줄은 `data/pets.js`(`DEFAULT_MOOD`와 종류의 `mood`, `trait`), 걷기와 숨쉬기와 쓰다듬기, 하는 일(혼자 놀기, 따라오기)과 오른쪽 단추 메뉴(`showMenu`), 병아리가 닭으로 자라기(`patted`)는 `src/pet.js`, 쓰다듬을 때 내는 소리는 종류의 `sound`(`data/pets.js`)와 `src/sound.js`의 `EFFECTS`(파일은 `assets/sounds/pet-*.mp3`), 고양이가 가구에 올라가기(가구로 걸어가기 `perchTrip`, 뛰어오르기 `climb`, 뛰어내리기 `descend`)도 `src/pet.js`이고 올라갈 자리는 `src/rules.js`의 `perchesOf`와 `data/furniture.js`의 `perch`, `perchAt`, 몫과 머무는 시간은 `src/config.js`의 `PERCH`, 아바타가 가구를 쓰러 오면 비키게 하는 곳은 `src/os.js`의 `useFurniture`(펫의 `vacate`), 펫을 돌보는 펫 창(지금 펫과 하는 일, 쓰다듬은 횟수, 쓰다듬기 단추와 성격 한 줄, 종류와 색 고르기)은 `src/apps/pet-app.js`(바탕화면과 시작 메뉴의 "펫", 아이콘은 `src/icons.js`의 `pet`, 창이 방의 펫을 읽는 곳은 `src/os.js`의 `os.pet`, 창을 다시 그리게 알리는 곳은 `petChanged`, 단추가 부르는 펫 쪽은 `src/pet.js`의 `pat`), 고른 펫은 `src/settings.js`의 `pet`(쓰다듬은 횟수는 `petPats`), 바탕화면에 붙이고 떼는 곳과 쓰다듬은 횟수를 세는 곳은 `src/os.js`의 `syncPet`과 `petPatted`, 아바타가 펫 칸을 피하고 옆으로 다가가는 곳은 `src/avatar.js`의 `host.others`와 `approachCell`, 모양은 `style.css`의 `.room-pet`과 `.pet-app`, 그림 한 칸을 정수 화면 픽셀로 맞추는 곳은 `src/icons.js`의 `fitPixelIcons`(`--pet-cell`) |
| 저장 키 이름 | `src/config.js`의 `STORAGE_*` |
| 코르크 보드 방명록(손님이 붙이는 쪽지) | 화면은 `src/apps/corkboard-app.js`, 서버는 `src/cloud.js`의 "쪽지" 절, 규칙은 `firestore.rules`의 `match /notes/`, 새 쪽지 알림은 `src/os.js`의 `checkNotes` |
| 친구가 책, 작품, CD에 남기는 좋아요와 댓글(F38) | 화면은 `src/reactions.js`(세 가구 화면이 `createReactions`로 부른다), 서버는 `src/cloud.js`의 "좋아요와 댓글" 절, 규칙은 `firestore.rules`의 `match /things/`, 물건의 열쇠는 `src/likes.js`의 `keyOf`와 `thingOf`(링크에 담는 곳은 `src/share.js`의 `packKeys`). 좋아요와 댓글을 다는 가구를 더하면 `thingOf`의 가구 글자와 `THING_RE`, 규칙의 `thing.matches`를 같이 고치고 콘솔에 게시한다 |
| 시험지(주인이 낸 객관식 문제를 손님이 풀고 채점받기, F35) | 화면과 채점은 `src/apps/test-paper-app.js`, 문제의 칸과 검사(문제 수와 글자 수)는 `src/likes.js`의 `LIMIT`와 `SANITIZE`의 `test-paper`, 링크에서 줄이는 칸 이름은 `src/share.js`의 `KEY_SHORT`, 모양은 `style.css`의 `.exam-paper`와 `.exam-form`, 채점한 시험지를 기억하는 키는 `src/config.js`의 `STORAGE_QUIZ`, 점수 쪽지는 `src/os.js`의 `openNoteDraft` |
| 공유 링크 형식 | 링크(`#s=` 뒤 방 번호)와 서버는 `src/cloud.js`, 서버의 보안 규칙은 `firestore.rules`. 서버에 두는 방 글자는 `src/share.js`의 `encodeHome`, `decodeHome`, 가구 번호 `LINK_CODES`(예전 긴 링크 `#r=`도 같은 글자라 그대로 열린다) |
| 서버(Firebase)에 둘 것 더하기(짧은 링크의 방, 쪽지) | `src/cloud.js`에 함수, 문서 모양과 누가 읽고 쓰는지는 `firestore.rules`. 서버에서 읽은 값도 링크처럼 `decodeHome` 검사를 거친다. 규칙은 저절로 올라가지 않아 PR을 합친 뒤 Admin이 Firebase 콘솔에 게시한다(known-issues 59) |
| 같은 사용자의 방을 두 브라우저에서 고쳤을 때(겹쳐 쓰기 막기, 두 곳에서 고친 방 창, F36) | 판 조건을 걸어 올리고 거절을 가리는 것은 `src/cloud.js`의 "겹쳐 쓰기 막기" 절(`uploadGuarded`, `readMine`, `acceptServer`), 어느 쪽을 쓸지 정하는 순수 함수는 `src/room-merge.js`의 `mergeRooms`와 `decide`, 부팅할 때 미리 읽고 들어갈 때와 앉아 있는 동안 방을 바꾸거나 묻는 것은 `src/home-sync.js`, 창은 `src/apps/two-rooms-app.js`, 켜는 값은 `agarago.cloud`의 `pw`(비밀번호를 만들거나 로그인하면 켜진다). 이 일은 비밀번호가 있는 사용자에게만 한다 |
| 고른 펫을 방 글자에 담기(다른 브라우저에서 로그인해도 펫이 따라오게, F36) | 펫의 번호 목록과 검사는 `src/pet-link.js`의 `PET_CODES`(새 종류와 색은 끝에만 더한다. `tools/check.py`가 본다), 덧붙임 바이트는 `src/share.js`의 `petBytes`, 방 글자에 붙이는 곳은 `src/os.js`의 `roomCode`, 펫이 바뀌면 따라 올리는 곳은 같은 파일의 설정 구독(`upHome`) |
| 비밀번호를 잊었거나, 비밀번호를 만들기 전에 저장소가 비어 방을 고칠 수 없게 된 주인 되살리기(Admin, F36) | `tools/admin-password.mjs`를 Google Cloud Shell에 올려 돌린다(쓰는 법은 그 파일 맨 위). 이메일 꼴과 아이디 규칙은 `src/cloud.js`와 같아야 하고 `python tools/check.py`가 견준다 |
| 올린 방을 더는 고칠 수 없게 되었을 때(공유 링크 끊김 창) | 언제 잊는지는 `src/cloud.js`의 `GONE`, `upload`, `forget`, 창과 문구는 `src/apps/share-app.js`의 `openLinkLost`, 언제 띄우는지는 `src/os.js`의 `tellLost`. 비밀번호가 있는 사용자는 잊지 않고 로그인이 풀렸다고만 남긴다(`loggedOut`) |
| 디카로 웹캠 사진 촬영하기와 앨범 | `src/apps/camera-app.js`의 `openCameraApp`, 필터와 프레임은 `src/camera-photo.js`, 사용자별 브라우저 앨범은 `src/camera-album.js`입니다. 가구는 `data/furniture.js`의 `camera`, 연결은 `data/apps.js`와 `src/apps/index.js`입니다. 전용 검사는 `tools/camera-smoke.mjs`의 `runCameraChecks`입니다 |
| 다이어리의 비공개 기록 | `src/apps/diary-app.js`의 `openDiaryApp`, 저장과 200자 검사는 `src/diary-store.js`입니다. 주인만 읽고 쓰며 사용자별 저장소에 둡니다. 전용 검사는 `tools/diary-smoke.mjs`입니다 |
| 방 그림(PNG) 내려받기 | 단추는 `src/apps/share-app.js`, 그림 그리기는 `src/room-image.js`. 파일 크기는 `IMAGE_SCALE`. 그림 속 아바타는 `src/avatar.js`의 `avatarStill`, 서는 칸은 `src/os.js`의 `avatarSpot` |
| 공유하기 창의 QR과 QR이 여는 휴대폰 사진 화면(F40) | QR을 그리는 곳은 `src/apps/share-app.js`의 `refreshQR`, QR 라이브러리를 CDN에서 받아 SVG로 만드는 곳은 `src/qr.js`(주소와 판은 `QR_LIB`). 사진 화면의 주소(`#p=`)는 `src/share.js`의 `photoId`, 그 주소로 왔을 때 갈라지는 곳은 `src/main.js` 맨 위, 화면은 `src/photo-view.js`, 모양은 `style.css`의 "휴대폰 사진 화면" 절. 점검은 `node tools/photo-smoke.mjs`(`node tools/smoke.mjs`도 끝에 부른다) |
| 앱 SDK에 기능 더하기 | `src/sdk-host.js`의 `HANDLERS`와 `apps/aga-sdk.js` |
| 친구 집에서 방 주인의 미니게임 기록과 겨루기(F34), 겨룰 게임 더하기 | 겨루는 게임 목록과 기록 검사는 `src/records.js`(새 게임은 `RECORD_APPS` 끝에 앱 id), 링크에 담는 곳은 `src/share.js`의 `recordBytes`, 손님 게임에 주인 기록을 알리는 곳은 `src/sdk-host.js`의 `hello`, 쪽지 단추로 코르크 보드를 여는 곳은 `src/os.js`의 `openNoteDraft`. 게임 쪽은 `AGA.info().ownerBest`, `card.action`, `AGA.leaveNote`(`apps/tidy-up`이 예) |
| 자동 점검 규칙 더하기 | `tools/check.py`에 `check_...` 함수 |
| 예전에 겪은 함정 | `known-issues.md`. 통째로 읽지 않고 제목의 영역 태그(맨 위 표)로 거른다. 없어진 기능의 함정은 `docs/known-issues-archive.md` |

## 맨 위

| 파일 | 하는 일 |
| --- | --- |
| `index.html` | 사이트의 유일한 HTML. 첫 화면 가림막, 모니터, 화면 층(무대, 깜빡임, 구석 그늘, 모니터 OSD), 부팅, 로그인, 바탕화면, 작업 표시줄의 뼈대가 들어 있다. 맨 위 import map, 미리 받을 모듈 줄, `?v=` 지문은 배포할 때 `tools/stamp.py`가 채우므로 손으로 고치지 않는다. 모듈 미리 받기 template과 스크립트는 스타일시트보다 앞에 둔다 |
| `style.css` | 모든 모양. 아래 "style.css 안의 순서"에 절 목록이 있다 |
| `README.md` | 레포 첫 화면. 내 컴퓨터에서 여는 법, 작업을 올리는 세 가지 방법, 새 기능을 붙이는 곳, 지켜야 할 것 |
| `AGENTS.md` | AI 코딩 도구가 작업 전에 읽는 규칙. 거의 모든 작업에 드는 것만 두고, 한 영역에만 드는 것은 이 지도와 도구 머리 주석, `known-issues.md`에 둔다 |
| `CLAUDE.md` | Claude Code용. `AGENTS.md`를 불러오고 Claude 전용 몇 줄만 더한다 |
| `known-issues.md` | 되풀이된 함정 목록(증상, 원인, 규칙). 코드를 고치기 전에 제목 줄을 영역 태그로 걸러 관련 항목만 읽는다. 쓰는 형식과 태그 표는 맨 위에 있다 |
| `firestore.rules` | 짧은 링크의 방과 코르크 보드의 쪽지, 책과 작품과 CD에 달린 좋아요와 댓글(F38), 방에 단 아이디를 두는 서버(Firebase의 Firestore) 보안 규칙. 서버에 저절로 올라가지 않아서, 고치면 Firebase 콘솔의 Firestore > 규칙에 붙여 게시한다(known-issues 59) |
| `.gitignore` | 레포에 올리지 않는 파일(개인 기획 문서, Claude 개인 설정) |
| `.gitattributes` | 줄바꿈을 LF로 통일한다(맥과 윈도우가 섞인 팀) |
| `.nojekyll` | GitHub Pages가 파일을 가공하지 않고 그대로 내보내게 한다 |

## src/: 시작과 설정

| 파일 | 하는 일 | 내보내는 것 |
| --- | --- | --- |
| `src/main.js` | 시작점. 모니터 크기 맞추기, 소리 버튼과 그 OSD, 전원 연출(켤 때 디가우스)을 맡고 화면 안쪽은 `os.js`에 넘긴다. 맨 끝에서 첫 화면 가림막을 걷는다. 주소가 `#p=`(QR이 여는 휴대폰 사진 화면, F40)이면 `src/photo-view.js`를 그때 받아 띄우고, 컴퓨터 화면은 만들되 숨긴 채 켜지 않는다 | 없음 |
| `src/sound.js` | 효과음과 배경음악. 효과음은 `play('이름')`(아바타가 걸어간 뒤처럼 기다렸다 낼 소리는 누른 순간에 `prime`으로 만들어 둔다, known-issues 101), 배경음악은 바탕화면의 공간(`setPlace`)과 열려 있는 창(`holdMusic`, 나중에 연 창이 이긴다)에 맞는 곡 하나를 튼다. 게임 창의 음악은 `data/apps.js`의 `music`. 파일 이름과 크기(vol)는 이 파일 맨 위. 이 창이 뒤로 가면(탭이 가려지거나 초점이 다른 프로그램으로 가면) 효과음과 배경음악을 음소거하고 돌아오면 되돌린다(맨 아래 `checkAway`, F27). 사이트 곡 대신 다른 사이트의 플레이어가 내는 배경음악(실험실의 친구 집 배경음악)에는 지금 들려도 되는지 알린다(`watchMusic`) | `play`, `prime`, `setPlace`, `holdMusic`, `watchMusic`, `roomMusic`, `ROOM_MUSIC`, `MUSIC_NAMES` |
| `src/settings.js` | 이 컴퓨터의 설정(밤, 소리, 방 배경음악, 실험실, 고른 펫과 그 펫을 쓰다듬은 횟수(링크를 만든 방이면 방 글자에도 담긴다), TV가 다음에 보일 소문의 차례) 저장소. 2026-11-10에 뺀 설정은 읽을 때 버린다. 바뀌면 구독자에게 알린다. 저장하지 않고 잠시 다른 값으로 쓸 수도 있다(`hold`, `release`). 펫은 사용자의 것이라 다른 탭에서 로그인했으면 저장소에서 다시 읽는다(`rereadUser`) | `settings` |
| `src/labs.js` | 숨은 실험실(F24). 실험실 항목 목록, 항목이 켜졌는지 묻기(`labOn`), 켜고 끄기, 열고 닫기. 열림과 켠 항목은 `settings`의 `labsOpen`, `labs`에 둔다. 여는 암호는 `src/secrets.js`에 있다. 집 저장 형식과 링크, 서버를 바꾸는 아이디어는 넣지 않는다(`check_labs`) | `LABS`, `labOn`, `labsOpen`, `setLab`, `openLabs`, `closeLabs` |
| `src/secrets.js` | 말풍선 암호. 내 컴퓨터의 바탕화면에서 말풍선에 말하면 숨은 기능을 여는 말과 그때 할 일의 목록(실험실 F24, 분신사바 F29, 비둘기 F32). `os.js`의 `onSay`가 말풍선의 말을 넘긴다. 손님 화면과 튜토리얼, 그 연습 방에서는 듣지 않는다. 내 집의 TV가 화면 아래 띠에 하나씩 보이는 숨은 기능의 소문 목록(`HINTS`, 실험실 암호는 넣지 않는다)도 여기 있다 | `SECRETS`, `trySecret`, `HINTS` |
| `src/horror.js` | 분신사바(F29)의 공포 모드. 말풍선에 "분신사바"를 말하면 불이 꺼지고, 어둠이 천천히 깜박이고(1초에 3번보다 느리게), 작업 표시줄 시계가 04:44에 멈추고, 벽에 건 것 하나가 기울고, 가구가 다른 혼잣말(`LINES`)을 하며 방 배경음악이 멈춘다. 그 뒤로 방이 보이는 동안 이상한 일이 하나씩 늘어난다(`STEPS`: 벽 가구가 하나 더 기울기, 먼 빈칸의 "여기야.", 아바타 바로 옆의 "바로 뒤야.", 시작 메뉴의 "불 켜지 마"). 불을 켜면 모두 풀린다. 메모리에만 있고 내 진짜 집에서만 켜진다(`os.js`의 `canStart`) | `createHorror`, `LINES`, `CLOCK`, `START`, `END`, `TILTED`, `HERE`, `BEHIND`, `HEARD`, `DONT` |
| `src/config.js` | 숫자와 이름만 모은 곳. 격자, 방과 화면 크기, 공간 목록(현관문 자리 포함), 화면 보호기가 도는 시간(실험실의 빨리 보기 포함), 실험실의 심심할 때 혼잣말을 기다리는 시간, 분신사바의 공포 모드에서 이상한 일이 늘어나는 때와 말풍선이 떠 있는 시간, 날아오는 비둘기 떼의 마릿수와 들어오고 날아오르는 간격, 머무는 시간, 고양이가 가구에 올라가는 몫과 머무는 시간, 저장 키 | `N`, `TW`, `SCENES`, `SAVER_MS`, `SAVER_FAST_MS`, `IDLE_TALK`, `HORROR`, `PIGEON`, `PERCH`, `STORAGE_*` 등 |
| `src/util.js` | 여러 파일이 같이 쓰는 작은 도구. 요소 만들기, 저장소 읽고 쓰기, 조사 고르기, 두 번 누르기 판정(바탕화면 아이콘과 창 제목 줄이 같이 쓴다), 한 번 눌러 쓰는 방의 가구와 현관문, 펫에서 습관처럼 이어 누른 둘째 누르기 버리기, 글을 치는 칸인지 보기, 크기가 정해진 자리의 글을 줄 수에 맞추기(책 표지와 책등, TV 포스터, CD 라벨과 라디오 표시창, 코르크 쪽지. 넘치면 글자 사이에서도 꺾고 그래도 넘치면 title에 전체 글) | `h`, `loadJSON`, `saveJSON`, `wait`, `clamp`, `batchim`, `reduceMotion`, `doubleClick`, `dropRepeat`, `isField`, `fitText` |

## src/: 컴퓨터(OS)

| 파일 | 하는 일 | 내보내는 것 |
| --- | --- | --- |
| `src/os.js` | 부팅, 고른 집으로 들어가기(로그인 화면은 `login.js`가 만든다. 짧은 링크나 아이디로 들어간 서버의 방은 최근에 놀러 간 집으로 기억한다), 바탕화면 아이콘과 배경의 공간(아바타 포함, 현관문을 누르면 이웃집 목록 창을 연다), 이웃집에 손님으로 들어가기와 돌아오기, 시작 메뉴, 시계, 앱 열기, 가구 기믹 처리, 알림(주인이 들어올 때 코르크 보드의 새 쪽지 알림 포함), 튜토리얼 연습 방 바꿔 끼우기와 임시 옷·펫의 저장·공유 보호, 유튜브 플레이어가 떠 있는 동안 화면 효과와 화면 보호기 끄기(`showingVideo`), 담아 둔 가구에 `has-like` 클래스 달기(`markLiked`), 내 방에 고른 펫 두기(`syncPet`)와 펫을 쓰다듬은 횟수 세기(`petPatted`), 펫 창이 방의 펫을 읽게 하고 펫이 바뀌면 다시 그리게 알리기(`os.pet`, `petChanged`), 말풍선 암호로 비둘기 떼 부르기(`callPigeon`), 숨은 기능이 켜지는 곳 가리기(`ownRoom`), 로그인이 풀렸으면 다시 로그인하는 창 띄우기(`tellSignedOut`), 다른 탭에서 사용자가 바뀌면 로그인 화면으로 돌아가기(`leave`) | `createOS` |
| `src/login.js` | 로그인 화면. 두 단이다. 왼쪽 단(`.users-own`, 로고와 안내 아래)은 나로, 내 사용자와 이 컴퓨터 초기화(비밀번호가 있고 서버에 방이 있으면 이 컴퓨터에서 지우기, 이웃집에 고정한 방을 올린 비밀번호 없는 브라우저에서는 쓸 수 없는 이유)나 새 사용자 만들기(닉네임과 사진)를 둔다. 내 사용자 아래 글자 단추는 다른 아이디로 로그인, 새 사용자 만들기, 이 컴퓨터 초기화나 이 컴퓨터에서 지우기이고(`ownLinks`), 로그인 글자 단추를 누르면 로그인 칸(`sign-in.js`)으로 바뀐다. 이 컴퓨터에 사용자가 둘 이상이면(F37) 마지막에 쓴 사용자가 내 사용자로 서고 그 아래 "다른 사용자" 무리에 나머지가 작은 칸으로 서며(`othersGroup`), 누르면 그 사용자로 바꿔 들어가고(`switchTo`) "사용자 지우기"를 누르면 칸마다 지우기 단추가 뜬다. 오른쪽 단(`.users-friends`)은 친구 집으로, 링크로 온 친구 집(짧은 링크의 방은 서버에서 받아 온다)이나, 최근에 놀러 간 집(`recentTile`, 기억한 이름과 사진으로 바로 서고 서버에서 받은 지금 모습을 따라가며 서버에 방이 없으면 빠진다)과 이웃집(link 이웃집은 받는 동안 이름만 보이고 눌리지 않으며, 이 브라우저의 사용자들이 올린 방은 사용자 칸으로 이미 있어서 뺀다)을 작은 사진 오른쪽에 이름이 있는 세로 목록(`gridTile`, 무리마다 제목 한 번)로 세우고 그 아래에 입력칸 앞에 +가 있는 친구 추가 칸(`handleTile`, 찾으면 짧은 링크로 온 친구 집처럼 손님으로 들어간다)을 둔다. 내 사용자에는 고른 사진이, 친구 집과 최근에 놀러 간 집과 이웃집에는 링크에 담긴 주인 사진(사진이 없는 옛 링크면 이름의 첫 글자)이 보인다. 화면 바꾸기와 고른 집으로 들어가기는 `os.js`에서 넘겨받는다 | `createLogin` |
| `src/user-pictures.js` | 사용자 사진(프로필 사진). `data/user-pictures.js`의 글자 격자를 SVG로 그리고, 무대 배율에 맞춰 그림 한 칸이 화면 픽셀 정수 개가 되는 크기를 자리마다 고른다(고르는 줄 36, 큰 사진 48, 로그인 화면 친구 집 세로 목록의 작은 사진 tile, 기본 28px). 새 사용자 만들기와 사진 바꾸기 창이 같이 쓰는 고르는 줄(그 아래의 그림 파일 찾아보기 포함), 시작 메뉴에서 여는 사진 바꾸기 창(이름 옆에 이름 바꾸기 단추), 사진을 보이는 창의 높이를 정할 때 쓰는 지금 사진 크기(`shownSize`), 내 사진 값(목록 사진의 id나 내 그림)의 저장(`agarago.picture`)과 고른 적 없는 사용자의 사진 정하기, 서버에 올리는 방에 내 사진 붙이기(`withPicture`), 로그인 칸의 열쇠 그림(`keyPicture`) | `fitUserPictures`, `shownSize`, `ownPicture`, `saveOwnPicture`, `withPicture`, `randomPicture`, `pictureEl`, `keyPicture`, `picturePicker`, `openPictureWindow` |
| `src/user-account.js` | 아이디와 비밀번호 창(F36). 시작 메뉴의 "아이디와 비밀번호" 줄과 공유하기 창의 "비밀번호 만들기"에서 열리고, 로그인이 풀렸으면 저절로 뜬다. 지금 상태에 맞는 한 가지(만들기, 바꾸기, 다시 올리고 아이디 정하기, 다시 로그인)를 보인다. 창 높이는 내용에 맞춘다. 아이디와 비밀번호가 생기기 전부터 있던 사용자에게 한 번 띄우는 새 기능 안내 창(`agarago.news`, 띄우는 때는 `src/os.js`의 `tellNews`)도 여기 있다 | `openAccountWindow`, `openLoginNews`, `newsDue`, `markNews` |
| `src/sign-in.js` | 로그인 화면 왼쪽 단의 로그인 칸(열쇠 그림, 아이디, 비밀번호, 오류 풍선)과 이 컴퓨터에서 지우기(F36), 서랍의 사용자 지우기(F37). 계정과 방을 모두 받은 다음에 이 브라우저의 것을 한꺼번에 바꾸고, 이 컴퓨터에 다른 사용자가 있으면 그 사용자를 서랍에 넣은 뒤 받으며, 받은 계정이 서랍에 있으면 그 사용자로 바꾼다. 이 컴퓨터에서 지우기는 올리지 못한 고침을 먼저 올리고 서버에 방과 아이디가 있는지 확인한 뒤에 한다. 서랍의 사용자는 잠깐 앉혀 같은 검사를 하고, 지우지 못하면 앞 사용자를 다시 앉힌다. 지운 뒤에는 가장 최근에 쓴 다른 사용자를 앉힌다 | `createSignIn`, `FULL`, `noSpace` |
| `src/seat.js` | 이 컴퓨터에 앉은 사용자가 바뀌었는지 알아보기(F36). 로그인, 이 컴퓨터에서 지우기, 초기화가 저장소에 무작위 표시(`agarago.seat`)를 남기고, 탭마다 저장된 사용자를 읽을 때의 표시를 기억해 저장하고 올리기 전에 견준다 | `seat`, `sit`, `moved`, `movedFrom`, `reseat` |
| `src/home-store.js` | 이 브라우저에 저장된 사용자의 것을 풀고 지우기(F36). 서버에서 받은 방을 집과 사진, 게임 기록, 펫 설정으로 풀어 저장하고(집을 맨 나중에 쓴다), 초기화와 이 컴퓨터에서 지우기와 사용자 바꿔 끼우기가 우리 키만 골라 지운다. 어느 키가 앉은 사용자의 것인지(`userKeys`)는 서랍에 넣는 일(`src/user-drawers.js`)과 같이 쓴다 | `unpackHome`, `keepBest`, `usePet`, `isUserKey`, `userKeys`, `wipeUser`, `dropPicture` |
| `src/own-keys.js` | 이 사이트의 저장소 키인지 가린다(`agarago.`와 `apps/` 앱 id로 시작하는 키). `home-store.js`와 `expo.js`가 같이 쓰고, 저장소를 읽는 모듈을 부르지 않는다 | `ownKey` |
| `src/user-drawers.js` | 한 브라우저에 사용자를 다섯 명까지 두는 서랍(F37). 앉은 사용자는 지금 키를 그대로 쓰고, 앉지 않은 사용자의 키와 펫 설정은 통째로 `agarago.users` 한 값의 서랍 한 칸에 넣는다(최근에 쓴 사용자부터). 바꿔 끼우기는 한 동기 작업 안에서 하고, 떠나는 사용자를 넣을 때 바꾸는 중이라는 표시를 같은 값에 같이 써서 중간에 꺼지면 다음 부팅이 마저 한다. 저장소가 꽉 차 서랍을 쓰지 못하면 아무것도 바꾸지 않는다. 사용자마다 서랍 번호(`agarago.drawer`)가 하나라 서랍과 앉은 자리를 오가도 같다. 로그인 화면이 칸을 그릴 요약과 서랍의 사용자들이 올린 방 번호도 준다 | `swapTo`, `clearSeat`, `seatDone`, `promoteNext`, `dropDrawer`, `resumeSwap`, `drawers`, `drawerRooms`, `userCount` |
| `src/user-name.js` | 이름 바꾸기 창(F28). 시작 메뉴의 "이름 바꾸기" 줄, 사진 바꾸기 창의 이름 옆 단추, 시작 메뉴 맨 위의 내 이름을 누르면 열린다. 새 사용자 만들기와 같은 검사(`ownerName`, 12글자)를 거쳐 집의 주인 이름을 고쳐 저장하고(링크를 만든 방이면 서버의 방도 따라 고친다), 바꾸기 전에 지금 사진을 저장한다(고른 적 없는 사용자의 사진은 이름으로 정해서). 쪽지에 쓴 닉네임이 예전 이름이면 새 이름으로 바꾸고, 연 채로 이름을 보이는 창(방 꾸미기, 공유하기, 인사말 바꾸기, 사진 바꾸기)은 `win.refreshOwner`로 다시 쓴다 | `openNameWindow` |
| `src/user-greeting.js` | 인사말 칸과 인사말 바꾸기 창(F8, F20). 칸은 치는 대로 집의 인사말을 저장하고(링크를 만든 방이면 서버의 방도 따라 고친다), 시작 메뉴의 "인사말 바꾸기" 줄이 여는 창과 공유하기 창이 같이 쓴다. 연 채로 이름이나 다른 창의 인사말이 바뀌면 `win.refreshOwner`, `win.refreshGreeting`으로 칸을 새로 쓴다 | `greetingField`, `openGreetingWindow` |
| `src/custom-picture.js` | 내 그림(그림 파일로 만든 프로필 사진, F26). 고른 그림 파일의 가운데를 잘라 24×24칸, 16색 이하(4096색 가운데서)로 줄이고, 링크의 덧붙임 바이트에 들어가는 240바이트 이하의 바이트로 적고 푼다. 사진 값은 'my:' 뒤에 그 바이트를 base64url로 적은 글이다. Node에서도 불러오므로(`tools/link-fuzz.mjs`) 캔버스는 함수 안에서만 쓴다 | `makeCustom`, `customValue`, `customBytes`, `customFromBytes`, `readCustom`, `isCustom`, `CUSTOM`, `MAX_BYTES` |
| `src/neighbors.js` | 이웃집(`data/neighbors.js`). 깨진 줄을 빼고 여섯 집까지 고르기, link 이웃집의 방을 서버에서 한 번 받아 두기(로그인 화면과 목록 창이 같이 쓴다. 복사본 `keep`이 있는 고정한 집은 서버에 방이 없거나 닿지 못하거나 받은 방이 깨졌을 때 복사본으로 연다), 그 집을 새로 열기(link 이웃집의 이름은 서버의 방 주인 이름), 목록 창에 보일 집(지금 집과 서버에 방이 없는 집은 뺀다), 방의 현관문을 누르면 뜨는 이웃집 목록 창(줄마다 주인 사진과 이름, 놀러 가기 단추. 받는 중인 집은 "불러오는 중". 목록 아래에는 친구가 정한 아이디로 방을 찾아 손님으로 들어가는 칸 `handleForm`). 아이디로 방을 찾는 칸과 단추, 오류 글(`handleInput`)은 로그인 화면의 친구 아이디 칸도 같이 쓴다, 앉은 사용자가 올린 방(`pinnedHere`)이나 서랍의 사용자가 올린 방(`pinnedRoom`, F37)이 고정한 집인지 알려 주기(그 방을 서버에서 지우는 길이 먼저 본다), 이웃집 손님이 코르크 보드에 쪽지를 붙일 방 번호(서버에서 받은 link 이웃집만), 짧은 링크나 아이디로 다녀온 서버의 방을 최근에 놀러 간 집으로 이 브라우저에 세 집까지 기억하기(다시 가면 맨 앞, 이웃집과 이 브라우저의 사용자들이 올린 방은 적지 않는다, 사용자마다 따로 남는다, 로그인 화면이 받은 서버의 지금 이름과 사진으로 고치고 방이 없으면 지운다) | `NEIGHBOR_LIST`, `neighborHome`, `neighborNow`, `neighborBoard`, `prefetchNeighbors`, `shownNeighbors`, `openNeighbors`, `handleInput`, `brLines`, `pinnedHere`, `pinnedRoom`, `MAX_NEIGHBORS`, `recentVisits`, `rememberVisit`, `syncVisit`, `MAX_RECENT` |
| `src/tutorial.js` | 처음 온 사람의 튜토리얼. 안내 카드와 화살표, 지금 상태를 읽어 아직 하지 않은 첫 단계 고르기(스탠드 단계 다음은 라디오를 눌러 CD를 넣는 칸을 열어 보고 닫는 단계로, 열린 것은 `os.closeup`으로 읽는다. 그다음은 아바타를 누르거나 Enter를 눌러 한마디 하는 말하기 단계로, 말하면 `os.js`의 `onSay`가 `said`를 부른다), 건너뛰기, 빈 연습 방에서 하는 다시 보기와 시작 전 안내 창. 카드가 떠 있는 동안 무대에 `coaching` 클래스를 달아 말하기 표시를 숨긴다 | `createTutorial` |
| `src/hover-hints.js` | 마우스 오버 툴팁을 제거하고 접근성 이름·설명을 남깁니다. 새로 추가되거나 바뀌는 요소에도 적용합니다 | `disableHoverHints` |
| `src/closeup.js` | 가구를 가까이 보는 화면. 바탕화면을 어둡게 덮고 가운데에 가구를 크게 보여 준다. 가구를 눌러 열면 그 가구 자리에서 커지며 다가오고(0.4초, 방의 가구 그림이 처음 0.15초 함께 커지다 사라지고 열린 동안 그 가구는 숨긴다), 닫으면 그 자리로 줄어 돌아간다(0.2초). 바닥에 누운 게임기는 눕혀진 채 시작해 일어선다(`lift`). 바깥이나 아래의 닫기 단추(가구마다 "내려놓기", "TV 끄기", "닫기"), Esc를 누르면 닫고, 열려 있는 동안 아바타는 키를 받지 않는다. 창 층보다 아래에 깔린다 | `openCloseup` |
| `src/context-menu.js` | 오른쪽 단추 메뉴(윈도우의 바로 가기 메뉴)를 띄운다. 누른 자리에 뜨고 무대 밖으로 나가면 반대쪽으로 펴며, 한 번에 하나만 뜬다. 굵은 줄(그 자리를 누를 때 하는 일, 아이콘은 두 번 누를 때 하는 일), 회색 줄(지금 할 수 없는 일), 새 탭으로 가는 줄의 바깥 화살표, 위아래 방향키로 줄 옮기기, Esc와 바깥 누르기로 닫기를 맡는다. 자리마다의 줄은 `src/os.js`, `src/win.js`, `src/pet.js`가 정한다 | `openMenu`, `closeMenu` |
| `src/win.js` | 창 관리자. 창과 작업 표시줄 버튼을 만들고 끌기, 최소화, 최대화, 닫기를 한다. 앱(iframe)을 누르면 그 창을 앞으로 가져오고, 다른 곳을 누르면 앱의 키보드 초점을 거둔다. 최소화하거나 다시 띄우면 `onVisible`로 알린다 | `createWM` |
| `src/icons.js` | 아이콘 하나 만들기. 기본 앱 여덟 개(방 꾸미기, 나도 만들기, 내 컴퓨터로, 게임, 공유하기, 배경음악, 펫, 실험실), 시작 메뉴 아래쪽 항목, 가구 화면 앱, 튜토리얼과 이웃집 창, 컴퓨터의 즐겨찾기 줄, 추억의 플래시 게임, 시작 단추, 아바타 머리 위의 말하기 표시의 그림은 한 글자가 한 칸인 글자 격자로 그린 픽셀 그림이다(`PIXEL`, 48px와 24px 자리용 24칸, 16px와 게임기 화면용 16칸, 바탕화면 기본 앱의 48px 자리용 48칸). 무대 배율에 맞춰 그림 한 칸이 화면 픽셀 정수 개가 되는 크기를 고르고, 48칸 그림이 있는 아이콘(바탕화면의 기본 앱)은 늘 48칸 그림을 한 칸이 화면 픽셀 정수 개가 되는 크기로 그리고, 그 크기(`--pixel-48dot`)에 맞춰 `style.css`가 아이콘 자리와 바탕화면 칸을 넓힌다(실험실의 반짝임 별 한 칸 `--sparkle-cell`과 펫 한 칸 `--pet-cell`도 여기서 고른다) | `iconEl`, `fitPixelIcons` |
| `src/icons-previous.js` | 2026-11-23에 팀이 보낸 그림으로 바꾸기 전의 기본 앱 아이콘 여섯 개(방 꾸미기, 게임, 공유하기, 배경음악, 실험실, 펫). 사이트는 이 파일을 읽지 않는다. 되돌릴 때는 이름이 같은 항목을 `src/icons.js`의 `PIXEL`로 옮긴다 | `PREVIOUS_PIXEL` |
| `src/sdk-host.js` | 팀원 앱(iframe)과 주고받는 메시지. 종류마다 함수 하나(`HANDLERS`). 친구 집에서 연 미니게임에 그 집 주인의 기록과 쪽지를 남길 수 있는지 알리고(`hello`), 내 컴퓨터의 최고 기록이 바뀌면 서버의 방을 고치게 하며(`saved`), 쪽지 단추를 누르면 게임을 닫고 코르크 보드를 연다(`note`, F34). 창을 최소화하면 그 창의 앱에 가려졌다고 알린다(`tellVisible`. 탭이 뒤로 가는 것은 SDK가 스스로 안다) | `createSdkHost` |
| `src/screensaver.js` | 화면 보호기. 바탕화면을 2분 동안 그냥 두면 검은 화면에 주인의 인사말(없으면 "주인 이름의 컴퓨터")이 흘러가고, 마우스나 키로 걷힌다. 실험실의 화면 보호기 빨리 보기를 켜면 20초를 기다린다. 언제 돌지는 `os.js`가 정한다 | `createScreensaver` |
| `src/expo.js` | 과제전 자동 초기화(F39). 주소에 `?expo`를 붙여 연 탭에서만 켜진다. 입력이 5분 없으면 30초를 세는 경고 창을 띄우고, 끝까지 입력이 없으면 페이지를 다시 열어 다른 모듈이 저장소를 읽기 전에 우리 키 모두와 디카 앨범을 지운다. 서버의 방은 남긴다. `main.js`가 맨 먼저 부른다 | `expo` |
| `src/cursors.js` | 화면 안 커서 그림(화살표, 손, 잡는 손, 모래시계)을 만들어 `--cur-*` CSS 변수로 넣는다. 2005년식 그림 한 벌뿐이고 직접 그린 것이다 | `initCursors`, `cursorSet` |

## src/: 방 그리기

| 파일 | 하는 일 | 내보내는 것 |
| --- | --- | --- |
| `src/room.js` | 가구 그리기(그림이 없으면 임시 상자, 그림은 칠해진 모양만 클릭), 가구마다 쓸 그림 파일 고르기(`imageFor`), 전원을 켤 때 가구 그림 미리 받기(`preloadFurniture`), 끌어 놓기와 눌러서 집고 놓기, 돌리기, 앞뒤 순서, 밤 그늘, 바탕화면용 공간 그림(가구와 현관문을 누르면 쓰기). 방 꾸미기에서는 현관문 자리에 벽 가구를 걸지 못하게 한다. 바탕화면에 그린 가구 상자에서 그 가구 줄을 찾아 준다(`staticItem`, 오른쪽 단추 메뉴가 쓴다) | `furnitureEl`, `imageFor`, `preloadFurniture`, `renderItems`, `renderStatic`, `staticItem`, `beginDrag`, `zOf` 등 |
| `src/room-image.js` | 방 그림을 PNG용 캔버스로 만든다(공유하기의 내려받기). 화면의 방을 사진처럼 찍을 수 없어서, 화면과 같은 함수(`placementOf`, `zOf`, `imageFor`)가 정한 자리와 순서로 바탕, 가구 그림, 임시 모양, 글자를 다시 그리고, 아바타(`avatarStill`)를 가구 사이의 앞뒤 순서에 맞춰 넣는다. 낮 모습, 2560×1440px | `renderRoomImage`, `IMAGE_SCALE`, `IMAGE_W`, `IMAGE_H` |
| `src/photo-view.js` | 휴대폰 사진 화면(F40). 공유하기 창의 QR이 담는 주소(`#p=방 번호`)로 열면 모니터 대신 뜬다. 짧은 링크와 같은 서버의 방을 받아 `src/room-image.js`로 다시 그린 그림(blob 주소의 `<img>`, 길게 눌러 저장할 수 있다)과 내려받기 단추, 방에 들어가는 짧은 링크(`#s=`)와 링크 복사 단추를 세로 한 단에 둔다. 사진은 서버에 올리지 않는다. 주소의 # 뒤가 바뀌면 페이지를 새로 읽어 컴퓨터 화면을 띄운다 | `showPhoto` |
| `src/qr.js` | QR 코드를 SVG로 그린다(F40, 공유하기 창). QR을 만드는 일은 바깥 라이브러리 qrcode-generator(MIT)에 맡기고, 처음 그릴 때 CDN에서 한 번 받는다. 사이트가 처음 들인 바깥 라이브러리다 | `qrSVG` |
| `src/avatar.js` | 바탕화면 배경의 방을 걷는 내 아바타(1단계, 서버 없음). 바닥 클릭과 방향키로 칸 이동, 길찾기, 누른 가구나 문 옆으로 걸어가기(`approach`, `approachWall`, 펫 옆은 `approachCell`, 실험실의 심심할 때 혼잣말이 쓰는 걸음 수 `stepsTo`와 가던 길 버리기 `halt`), 공간을 옮길 때 새 자리에 서기(`moveTo`), 가구와 앞뒤 순서(화면에서 겹치는 가구끼리만), 말풍선. 방 꾸미기 창에는 나오지 않는다. 그림 시트는 전원을 켤 때 미리 받는다(`preloadAvatars`). 공유하기의 방 그림에 세울 아바타도 화면과 같은 자리와 앞뒤 계산으로 돌려준다(`avatarStill`). 아바타는 옷장에서 고른 옷(`src/look.js`)을 입고, 옷을 갈아입으면 그림만 바꾼다(`setLook`). 친구 집의 방에는 이름표를 단 주인 아바타를 그 집 주인의 옷을 입혀 세운다(`mountOwner`, 서는 칸은 `ownerCell`). 손님이 들어오면 주인의 인사말을 말풍선으로 말하고, 인사말이 비었으면 `GREET_DEFAULT`를 말한다. 주인 아바타와 펫이 차지한 칸은 지나가지 못하고, 그림이 겹치면 앞뒤를 맞춘다(`host.others`, 펫이 움직이면 `restack`). 분신사바의 빈칸 말풍선이 쓰는 빈 바닥 칸(`emptyCells`)과 말풍선 자리(`sayPoint`), 아바타 뒤 칸(`behind`), 걷지 않고 돌아보기(`lookAt`), 비둘기 떼가 가구에 가려지는 칸을 고를 때 쓰는 가림 판정(`covered`)도 여기 있다 | `mountAvatar`, `mountOwner`, `preloadAvatars`, `depthZ`, `covered`, `spriteRect`, `avatarStill`, `blockedOf`, `emptyCells`, `sayPoint`, `overlaps`, `GREET_DEFAULT` |
| `src/idle-talk.js` | 실험실의 심심할 때 혼잣말(`idle-talk`). 켜고 바탕화면을 30초 동안 그냥 두면 내 아바타가 걸어서 갈 수 있는 가구 하나로 가서 그 가구의 혼잣말을 하고, 그 뒤로 40~60초마다 되풀이한다. 같은 가구를 연달아 고르지 않는다. 마우스나 키를 건드리면 가던 길을 버리고 처음부터 다시 잰다. 언제 쉴지와 할 말(분신사바의 공포 모드에서는 그 줄)은 `os.js`가 정한다 | `createIdleTalk` |
| `src/pet.js` | 내 집의 방에 사는 픽셀 펫(F30, 강아지, 고양이, 기니피그, 병아리, 비둘기, 코끼리, 코알라, 공룡 가운데 고른 것, 고르기 전에는 회색 고양이). 빈 바닥 칸에 앉아 1초마다 숨을 쉬고 3~6초마다 눈을 깜박이다가 종류의 성격(`data/pets.js`의 `mood`, `moodOf`)대로 쉬고 몇 칸 떨어진 빈칸으로 아바타의 절반 빠르기로 걷고(혼자 놀기), 누르거나 오른쪽 단추 메뉴(`showMenu`)의 쓰다듬기를 고르면 아바타가 옆 칸으로 와서 쓰다듬어 펫이 눈을 감고 하트가 1초 뜬다. 강아지와 병아리(성격 `follow`)는 혼자 노는 대신 처음부터 아바타가 지나온 칸을 같은 빠르기로 밟아 바로 뒤 칸까지 따라온다(`watch`, `retrace`, 아바타의 길은 막지 않는다). 할 일을 시키는 단추와 메뉴 줄은 2026-11-24에 뺐다. 고양이(성격 `perch`)는 혼자 놀다 가끔 가구 옆 칸으로 걸어가 윗면에 뛰어올라 웅크린 그림으로 쉬다가 뛰어내리고(`perchTrip`, `climb`, `descend`), 방에 처음 나올 때 가구 위에서 시작하기도 하며, 아바타가 그 가구를 쓰러 오거나(`vacate`) 방 꾸미기에서 그 가구를 옮기면 뛰어내린다. 병아리는 열 번 쓰다듬으면 닭이 되고 따라오기를 멈춘다(`patted`, `GROW_PATS`). 쓰다듬은 횟수는 모든 펫이 센다. 펫 창(`src/apps/pet-app.js`)의 쓰다듬기 단추는 이 펫의 `pat`을 부른다. `data/pets.js`의 그림에서 숨 쉬는 장과 눈 감은 장을 만들고 고른 색으로 칠하는 곳이기도 하다(펫 창도 쓴다). 가구와 아바타의 칸과 앞뒤는 `src/avatar.js`의 규칙을 같이 쓴다. 집 저장 형식과 링크에는 아무것도 담지 않는다.
말풍선 암호로 날아온 비둘기 떼(`src/pigeon.js`)도 한 마리씩 이 코드로 걷고(내려앉은 칸 둘레에서만, `host.roam`), 창문이나 현관문에서 날개를 치며 날아 들어오고 나가며(`flyIn`, `flyOut`, 나는 길과 빠르기는 `flightAt`, 나는 동안의 앞뒤는 내려앉을 칸으로 정한다) 머리 위에 말풍선을 띄운다(`say`). 다 내려앉을 때까지와 날아오르기 전에는 붙잡아 두어 앉아만 있는다(`hold`). 그 비둘기는 누르면 쓰다듬는 대신 날아간다(`host.shy`). 내 펫과 날아온 비둘기, 비둘기끼리는 서로의 칸과 그 둘레 한 칸에 들어가지 않고, 혼자 노는 펫은 걸음마다 다시 본다(`host.others`, known-issues 103) | `mountPet`, `petChoice`, `petSvg`, `petPuppet`, `petCell`, `petRoot`, `patted`, `flyMs`, `flightAt`, `flightSeen`, `PET_KINDS`, `PET_COLS`, `PET_ROWS`, `NO_PET`, `GROW_PATS` |
| `src/pigeon.js` | 말풍선 암호 999999999로 부르는 비둘기 떼(F32). 방 벽에 창문(id가 window로 끝나는 벽 가구)이 있으면 그 가운데 하나로, 없으면 현관문으로 아홉 마리까지 한 마리씩 날아 들어와 빈 바닥 칸에 서로 한 칸씩 띄워 내려앉고(`seats`), 두세 마리가 차례로 "구구" 한다(`sing`). 12~18초가 지나거나 아바타가 어느 비둘기의 둘레 여덟 칸에 들어오거나(`watch`) 비둘기 하나를 누르면 떼 전체가 차례로 날아올라 가장 가까운 창문이나 현관문으로 나간다(`leave`). 다가온 아바타에 놀라 날아갈 때만 새소리를 한 번 낸다. 드나드는 비둘기끼리 공중에서 겹치지 않게 날 때를 정하고(`book`), 앉은 비둘기 위로 날지 않게 차례를 바꾸며(`arrivals`, `queue`), 나는 동안 가구에 가려지는 칸에는 앉지 않는다(`hidden`). 걷기와 날기는 `src/pet.js`의 `mountPet`이 맡는다. 부르는 곳은 `src/os.js`의 `callPigeon`이다 | `visitFlock`, `isWindow`, `COO` |
| `src/rules.js` | 배치 규칙. 화면과 상관없는 계산만 있어서 공유 링크 검사에도 같이 쓴다. 현관문 자리 검사(`coversDoor`)는 방 꾸미기에서 새로 걸 때만 쓴다(불러올 때 쓰면 예전에 걸어 둔 가구가 사라진다). 책상과 식탁 위의 물건은 놓인 칸이 아니라 윗면 그림 안에 모아 그린다(`drawnAt`. 끌어 놓을 때는 거꾸로 `fromTop`). 펫(고양이)이 올라가 앉을 가구 위 자리(`perchesOf`)도 책상 위 물건의 지지 규칙(`supportOf`)과 같이 여기서 구한다. 예전 배치를 지금 규칙에 맞게 옮길 때 놓을 빈 자리는 `nearestSpot`이 찾는다 | `canPlace`, `coversDoor`, `supportOf`, `insideBox`, `drawnAt`, `fromTop`, `perchesOf`, `nearestSpot`, `dims`, `isWall` |
| `src/iso.js` | 아이소메트릭 좌표 바꾸기(칸과 화면 픽셀), 가구 상자 크기와 놓이는 자리(`placementOf`), 방 배경 그림(방 벽의 현관문과 벽지, 바닥 무늬 포함), 벽지와 바닥 단추의 작은 그림 | `tile`, `toTile`, `boxSize`, `placementOf`, `placeEl`, `sceneSVG`, `wallSwatchSVG`, `floorSwatchSVG` 등 |
| `src/shelf.js` | 방 꾸미기 아래 가구 선반. 넘기기, 카드 끌기와 눌러서 꺼내기 | `mountShelf`, `filterShelf` |
| `src/share.js` | 집 상태 검사와 방 글자 만들기, 읽기. 서버에 두는 방 글자이고, 예전 긴 링크(`#r=...`, 그 전에는 `#room=...`)도 같은 글자라 여기서 연다. 가구 하나를 2바이트로 담는 짧은 형식이고 가구 번호는 `LINK_CODES`(끝에만 더한다). 링크에는 화면 보호기 인사말과 고른 벽지, 주인 사진 번호, 주인의 미니게임 최고 기록(F34), 고른 펫(F36, 넷 가운데 하나라도 있으면 형식 5)도 담긴다. 주인 사진이 내 그림이면 사진 번호 자리에 255와 그림 바이트를 담는다. 짧은 링크(`#s=`)의 방 번호와 QR이 여는 휴대폰 사진 화면(`#p=`, F40)의 방 번호도 여기서 읽는다. 칸을 줄이기 전의 책상(`OLD_DESK`)이 든 저장본과 링크는 여기서 새 책상으로 바꾸며 위의 물건을 옮긴다(`shrinkDesks`). 주인 이름 검사(`ownerName`)는 이름 바꾸기 창도 같이 쓴다. 책과 작품의 열쇠(F38)는 물건마다 적지 않고 가구마다 한 줄로 이어 `likes.keys`에 담고 풀 때 돌려준다(`packKeys`, `unpackKeys`) | `sanitizeHome`, `ownerName`, `encodeHome`, `decodeHome`, `linkCode`, `linkId`, `photoId`, `LINK_CODES` |
| `src/cloud.js` | 서버(Firebase의 Firestore)에 공유한 방을 올리고 받아 오기(링크로 온 친구 집과 link 이웃집). SDK 없이 REST 주소를 fetch로 부르고, 쓰기는 익명 로그인 토큰으로 한다. 링크를 만든 뒤에는 방을 고칠 때마다 서버의 방도 따라 고친다. 코르크 보드 쪽지(방 문서 아래 `notes`)를 최근 것부터 12장씩 받고, 붙이고, 지우고, 주인이 들어올 때 가장 최근 쪽지 한 장으로 새 쪽지를 확인한다. 링크를 지우면 쪽지도 지운다. 책, 작품, CD(물건)마다 친구의 좋아요와 댓글(F38, 방 문서 아래 물건 문서마다 둔 좋아요 `hearts`와 댓글 `comments`)을 받고, 누르고 취소하고, 남기고 지우며, 링크를 지우면 물건 표시로 찾아 모두 지운다("좋아요와 댓글" 절). 이름을 바꾸면 쪽지에 쓴 닉네임도 예전 이름일 때 새 이름으로 바꾼다(`renameNick`). 링크를 만든 방에 아이디를 달고(서버의 `handles` 컬렉션에 아이디마다 문서 하나, 먼저 정한 한 사람만 쓴다) 아이디로 방 번호를 찾으며, 링크를 지우면 아이디도 지운다. 서버의 방이 남의 것이거나 익명 계정이 없어졌을 때만 방 번호를 잊고 알린다(`forget`). 비밀번호가 있는 사용자(F36)의 방은 서버의 방이 마지막에 본 판 그대로일 때만 올리고, 다른 브라우저에서 바뀌었거나 지워졌는지 가린다(`uploadGuarded`). 익명 계정에 비밀번호를 붙이고 바꾸며, 아이디와 비밀번호로 로그인해 계정과 방을 받고, 토큰이 끊긴 비밀번호 사용자는 잊지 않고 로그인이 풀렸다고만 남긴다("비밀번호" 절). 내 방과 계정에 하는 일은 다른 탭에서 사용자가 바뀌었으면 하지 않는다(`checkStamp`). 보안 규칙은 `firestore.rules` | `fetchHome`, `share`, `unshare`, `sharedId`, `syncLater`, `syncNow`, `claimHandle`, `dropHandle`, `findHandle`, `myHandle`, `normalHandle`, `handleFrom`, `HANDLE_RE`, `fetchNotes`, `postNote`, `removeNote`, `fetchHearts`, `setHeart`, `fetchComments`, `postComment`, `removeComment`, `THING_RE`, `COMMENT`, `latestNoteAt`, `markNotesSeen`, `notesSeenAt`, `myUid`, `lastNick`, `renameNick`, `lostRoom`, `markLostTold`, `onLost`, `hasPassword`, `readMine`, `isFresh`, `isKnown`, `landed`, `acceptServer`, `forgetRemoved`, `pauseSync`, `sentCode`, `lastEdited`, `markEdited`, `onServerRoom`, `onRemoved`, `NOTE`, `MAX_CODE`, `CloudError` |
| `src/likes.js` | 주인이 가구마다 담아 두는 것(집 상태의 `likes`). 가구별 칸과 개수, 글자 수 제한, 저장본과 링크에서 온 값 검사, 주소 검사(`safeLink`), 라디오 CD 링크 알아보기(`parseMusic`), 그림 주소 검사(`safeImage`), 새 책과 작품의 색 고르기(`nextColor`), 바꾸고 저장하기. 친구의 좋아요와 댓글(F38)을 찾는 물건의 열쇠도 여기서 짓는다(책과 작품은 제목으로 지어 담고 고쳐도 그대로 두며, CD는 주소로 짓는다. `keyOf`, `thingOf`) | `sanitizeLikes`, `setLike`, `safeLink`, `safeImage`, `parseMusic`, `nextColor`, `line`, `para`, `isOwner`, `LIMIT`, `keyOf`, `thingOf`, `KEY_RE`, `KEY_LENGTH` |
| `src/reactions.js` | 친구가 주인의 책, 작품, CD에 남기는 좋아요와 댓글(F38). 책장, TV, 라디오 가까이 보기가 같이 쓴다. 고른 물건 아래 줄의 하트(손님만), "좋아요 N개"(누르면 누른 사람이 아이디 @나 이름으로 뜨는 작은 종이), "댓글 N개"(누르면 넣는 칸 자리에 뜨는 댓글 창, 손님은 닉네임과 댓글 60자로 남긴다)를 만든다. 주인은 아무 댓글이나, 손님은 자기 댓글만 지운다. 서버에 방이 없는 곳에서는 코르크 보드와 같은 안내를 띄우고, 튜토리얼 연습 방에는 줄을 두지 않는다. 받은 좋아요와 첫 장의 댓글은 가까이 보기를 닫을 때까지 기억한다. 서버 일은 `src/cloud.js`의 "좋아요와 댓글" 절 | `createReactions` |
| `src/look.js` | 내 아바타가 입은 옷(F14). 옷장에서 고른 옷 id를 사용자의 키 `agarago.look`에 저장하고 읽는다(기본 모습이면 키를 지운다). 방과 따로 둬서 친구 집에서도 내 옷을 입고, 서버에서 받은 방의 옷(로그인, 다른 브라우저에서 갈아입음)도 이걸로 쓴다 | `myLook`, `setMyLook` |
| `src/look-link.js` | 아바타의 옷(F14)을 방 글자에 담기. 옷 id 검사(목록에 직접 있고 기본 모습이 아닌 옷만), 방 글자의 옷 번호(`data/avatars.js`의 차례), 방 글자를 만들 집에 내 옷을 붙이기. 데이터 파일만 부른다(`src/share.js`가 부르고 Node로 도는 링크 점검도 부른다) | `sanitizeLook`, `lookCode`, `lookOf`, `withLook` |
| `src/pet-link.js` | 고른 펫(F30)을 방 글자에 담기(F36). 방 글자에서 펫을 가리키는 번호 목록(끝에만 더한다), 집 상태의 `pet` 검사, 방 글자를 만들 집에 펫을 붙이기. 다른 파일을 불러오지 않는다(`src/share.js`가 부르고 Node로 도는 링크 점검도 부른다) | `PET_CODES`, `MAX_PATS`, `sanitizePet`, `withPet` |
| `src/room-merge.js` | 같은 사용자의 방을 두 브라우저에서 고쳤을 때 어느 쪽을 쓸지 정하기(세 갈래 비교, F36). 바탕, 이 컴퓨터, 서버의 방 글자를 풀어 지금 형식으로 다시 적어 견주고, 방과 펫과 기록을 나눠 결론을 낸다. 순수 함수라 Node로 도는 링크 점검이 잰다 | `mergeRooms`, `decide`, `sameCode` |
| `src/home-sync.js` | 내 방을 서버의 방과 맞추기(F36). 부팅할 때 서버의 방을 미리 읽고, 내 컴퓨터로 들어갈 때 환영 화면에서 4초까지 기다려 쓸 방을 정하며, 앉아 있는 동안 올리기가 거절되거나 다시 로그인하면 조용한 때를 기다려 방을 바꾸거나 두 곳에서 고친 방 창을 띄운다. 비밀번호가 있는 사용자만 해당한다 | `createHomeSync` |
| `src/records.js` | 친구 집에서 방 주인의 미니게임 기록과 겨루기(F34). 겨루는 게임 목록(링크에 담는 순서라 끝에만 더한다), 집 상태의 `records` 검사, 이 컴퓨터의 최고 기록(`<앱 id>.best`)을 링크에 담을 집에 붙이기. 다른 파일을 불러오지 않는다(`src/share.js`가 부르고 Node로 도는 링크 점검도 부른다) | `RECORD_APPS`, `MAX_RECORD`, `sanitizeRecords`, `myRecords`, `withRecords` |

| `src/furniture-line.js` | 기믹이 없는 가구를 눌렀을 때 아바타가 하는 혼잣말 한 줄을 꺼낸다. 가구 목록의 `say`를 쓰고, 없으면 "옷장이네."처럼 이름을 말한다. `{시각}`은 지금 시각("3시 40분")으로 바뀐다. `os.js`의 가구 누르기와 실험실의 심심할 때 혼잣말(`src/idle-talk.js`)이 같이 쓴다 | `furnitureLine` |
| `src/radio-notes.js` | 라디오 음표. 라디오의 음악 창에서 음악이 나오는 동안 바탕화면 방의 라디오 위로 도트 음표 세 개를 번갈아 띄운다(움직임 줄이기면 움직이지 않는 하나). 음표는 가구 상자의 자식이 아니라 라디오 상자 바로 뒤에 같은 자리, 같은 앞뒤 순서로 붙인 상자에 넣는다(known-issues 22). `src/os.js`가 음악이 바뀔 때(`radioPlaying`)와 방을 다시 그릴 때 부른다 | `placeRadioNotes` |

## src/apps/: 기본 앱

`data/apps.js`의 `builtin: '<이름>'`은 `src/apps/<이름>-app.js`와 짝입니다. 앱 파일마다 `open...App(os, app)` 함수 하나가 창을 엽니다.

| 파일 | 하는 일 |
| --- | --- |
| `src/apps/index.js` | 기본 앱 등록부(`BUILTIN_APPS`). 새 기본 앱은 여기에 한 줄 더한다 |
| `src/apps/room-app.js` | 방 꾸미기. 공간 탭(바탕화면에 보이는 공간부터), 벽지와 바닥 고르기(벽이 있는 공간에서만), 선반, 창 크기에 맞춰 1280×840 방을 줄이기 |
| `src/apps/folder-app.js` | 폴더(시작 메뉴의 게임 폴더). 그 폴더에 속한 앱 아이콘을 보여 준다. 게임 폴더는 앱의 `group` 칸으로 묶음을 나눠 묶음 이름 아래에 늘어놓는다 |
| `src/apps/two-rooms-app.js` | "두 곳에서 고친 방" 창(F36). 두 방의 그림(`src/room-image.js`)을 줄여 나란히 보이고 고친 시각과 가구 수, "이 방 남기기" 단추를 둔다. 저절로 뜨는 창이라 언제 띄울지는 `src/home-sync.js`가 정한다 |
| `src/apps/share-app.js` | 공유하기. "링크 만들기"로 방을 서버에 올려 링크(`#s=`)를 만들고 복사하거나 지우며(이웃집에 고정한 방은 지울 수 없고 이유를 보인다), 링크를 만든 뒤에는 방에 아이디를 정하거나 지우고(칸에는 닉네임에서 쓸 수 있는 글자를 미리 넣는다), 인사말(화면 보호기와 친구가 들어올 때의 주인 아바타 말풍선이 같이 쓴다, 칸은 `src/user-greeting.js`)을 적고 화면 보호기를 미리 보고, 공간마다 방 그림을 PNG 파일로 내려받는다(그림은 `src/room-image.js`가 만든다). 링크가 있으면 링크 줄 오른쪽에 휴대폰 사진 화면(`#p=`)을 여는 QR 코드를 보인다(F40, `src/qr.js`). 올린 방을 더는 고칠 수 없게 되었을 때 뜨는 "공유 링크 끊김" 창(`openLinkLost`)도 여기 있다 |
| `src/apps/mine-app.js` | 나도 만들기와 내 컴퓨터로. 친구 컴퓨터를 구경하는 손님에게만 보이는 아이콘으로, 이 컴퓨터에 내 집이 없으면 로그인 화면으로, 있으면 곧장 내 바탕화면으로 보낸다 |
| `src/apps/music-app.js` | 배경음악. 내 방에서 틀 곡 고르기와 배경음악만 끄고 켜기. 창이 열려 있는 동안은 고른 곡을 들려준다 |
| `src/apps/pet-app.js` | 펫. 내 방의 펫(F30)을 한 창에서 돌본다(바탕화면과 시작 메뉴의 "펫", 친구 집에서는 숨고 연습 방에서는 임시 설정을 쓴다). 위에는 큰 그림과 이름, 하는 일, 쓰다듬은 횟수(병아리면 닭이 되기까지 남은 횟수), 가운데에는 쓰다듬기 단추(방의 펫의 `pat`을 부른다)와 그 종류의 성격 한 줄(`data/pets.js`의 `trait`), 아래에는 종류 여덟 가지와 "없음", 그 종류의 색 네 가지를 같은 폭의 그림 단추로 둔다. 누르면 바로 설정(`pet`)에 저장하고 방의 펫과 큰 그림이 따라 바뀐다. 닭은 병아리 단추가 맡는다. 창 폭은 종류 수로, 높이는 펫 한 칸 크기로 정한다(`LABEL_W`, `HEAD_H`, `OTHER_H`). 2026-11-18에 시작 메뉴에서 따로 열던 펫 바꾸기 창을 이 창으로 합쳤다 |
| `src/apps/camera-app.js` | 디카 액정 켜짐과 웹캠 포토부스, 앨범의 화면입니다. 액정 연출 뒤 웹캠을 요청하고, 네 가지 레트로 프레임, 촬영과 자동 저장, 사진 선택·삭제·PNG 내려받기를 제공합니다. 촬영·최소화·닫기·앨범으로 전환할 때 웹캠을 끄고, 늦게 허용된 웹캠도 정리합니다 |
| `src/apps/diary-app.js` | 시험지와 같은 `openCloseup`으로 가구 자리에서 확대하며 주변을 어둡게 합니다. 표지와 여러 장 펼침 연출, 꽃 테두리·도트 종이·바인더 링 속지이며, 펼침이 끝난 뒤에만 기록과 작성 칸을 표시합니다. 주인만 200자 글을 남기며 날짜와 초 단위 시각을 표시합니다. 표지 아래 비공개 안내는 가운데 정렬이고, 저장 결과·오류는 속지 안에 표시합니다. 문자·한글 조합·삭제·줄바꿈 키에는 기존 타자 효과음을 연결합니다. 지난 기록 목록만 세로로 스크롤하며 바깥 화면으로 전파하지 않습니다. 손님과 연습 방에서는 표지만 보이고, 사용자 전환 시 내용을 거둡니다. 쓰다가 내려놓은 글은 이 탭의 메모리에 두었다가 같은 사용자가 다시 펼치면 채웁니다 |
| `src/diary-store.js` | 비공개 다이어리를 `STORAGE_DIARY`에 저장합니다. 보이는 글자 단위로 200자를 검사하고, 저장 직전에 사용자 전환을 확인하며 Web Locks로 동시 저장을 순서대로 처리합니다. 기존 사용자 서랍과 초기화가 함께 보관·삭제하며, 집과 공유 링크에는 넣지 않습니다 |
| `src/camera-photo.js` | 미리 보기와 촬영이 함께 쓰는 디카 필터와 프레임입니다. 640×480 센서의 색 보정·고정 입자·가장자리 음영, 좌우 뒤집기와 가운데 자르기를 거쳐 1280×960 사진을 만듭니다. 날짜 스탬프·핑크 스티커·파스텔 메모·35mm 필름은 Canvas로 그립니다 |
| `src/camera-album.js` | 사진 Blob을 IndexedDB `agarago.camera`에 저장하고 사용자별로 읽고 지웁니다. 앨범 번호는 `agarago.camera-album`에 있어 기존 사용자 서랍과 함께 바뀝니다. 서버나 공유 링크로 사진을 보내지 않습니다. 저장 완료는 트랜잭션 완료 뒤에 알립니다. 사진은 `wipeUser`가 닿지 않는 곳에 있어, 사용자를 지우는 곳(`src/login.js`, `src/sign-in.js`)이 `forgetAlbum`으로 그 사용자의 사진을 지웁니다(known-issues 147) |
| `src/apps/labs-app.js` | 실험실. 말풍선에 암호를 말한 뒤에만 아이콘이 보이고(`data/apps.js`의 `labs: true`), 실험실 항목(`src/labs.js`)을 확인란으로 켜고 끈다. "실험실 닫기"는 모든 항목을 끄고 아이콘을 숨긴다. 창 높이는 항목 수에 맞춰 늘어난다 |
| `src/apps/frame-app.js` | 팀원 앱(`apps/`의 웹페이지)을 iframe 창으로 띄운다. 엉뚱한 페이지로 넘어가면 다시 열기 안내 |
| `src/apps/link-app.js` | `href`가 있는 앱. 새 탭에서 열린다는 것과 주소를 보여 준 뒤 "새 탭에서 열기"로 연다(창 안에서 돌지 않는 남의 게임). 주소가 여럿이면(`links`, 난이도 등) 단추를 하나씩 둔다. 안내와 단추(`linkPrompt`)는 옛날 컴퓨터와 게임기도 같이 쓴다. 열리는 곳은 한 줄로 쓰고 넘치면 말줄임표로 끝내며, 화면에 붙인 뒤 `fitHost`가 전체 주소를 title에 넣는다(TV의 열리는 곳도 쓴다) |
| `src/apps/console-app.js` | 가구 기믹: 게임기. 가까이 보기 화면에 게임기를 들고 게임 폴더의 게임을 폴더와 같은 묶음으로 늘어놓는다. 단추 셋(십자 단추 고르기, A 시작, B 나가기)의 하는 일을 단추 아래에 새긴다. 게임 고르기 화면은 940×600이고, 고른 게임은 게임기 화면 쪽으로 한 번 더 당겨 바탕화면을 거의 채운 큰 화면(1120×700)에서 한다(다른 사이트 게임이 그보다 크면 줄여서), B로 첫 화면에 돌아오며 첫 화면의 B는 게임기를 내려놓는다. 주인은 칸의 별로 추천 게임을 네 개까지(`LIMIT.games`) 골라 맨 위의 추천 게임 줄(`.console-picks`)에 세운다 |
| `src/apps/bookshelf-app.js` | 가구 기믹: 책장. 고른 책의 표지(같은 디자인에 제목과 작가, 무작위 색)와 남긴 구절이 크게 뜨고, 선반의 책등이나 방향키로 넘긴다. 책등의 제목은 한 줄에 들지 않으면 두 줄로 쓴다(`fitSpine`). 주인은 5권까지 넣고 고치고 뺀다(고칠 때 책의 열쇠를 그대로 넘긴다). 고른 책의 남긴 말 아래 줄에 친구의 좋아요와 댓글 단추가 있다(`src/reactions.js`, F38). 틀은 도트 그림 한 장(`assets/closeup/shelf-frame.png`)이고 글과 단추가 그 위에 올라간다(`.shelf-closeup`) |
| `src/apps/radio-app.js` | 가구 기믹: 라디오. 주인이 넣은 CD(스포티파이, 애플 뮤직, 유튜브 링크)를 펼치고, 고른 CD가 라디오에 들어가 돌면 공식 플레이어를 옆의 작은 창에 띄운다. 음악 창은 라디오를 내려놓아도 남고 그동안 사이트 배경음악을 멈춘다. 주인은 CD마다 이름과 색(`CD_COLORS`)을 정하고 고친다. 유튜브 플레이어는 IFrame Player API로 재생하지 못한 영상을 알아채 아래 안내 줄에 할 일을 쓰고, 재생목록 CD에는 플레이어 아래에 곡 넘기기 단추(이전 곡, 다음 곡)와 "목록 보기" 단추, 이전 곡과 다음 곡의 이름 두 줄을 두며(곡 정보는 `src/apps/radio-tracks.js`가 맡는다), 떠 있는 동안 `os.showingVideo`로 화면 효과와 화면 보호기를 끈다. 라디오의 틀은 도트 그림 한 장(`assets/closeup/radio-frame.png`)이고 CD 창, 표시창, 단추가 그 위에 올라간다(`.radio-body`). CD를 넣고 고치는 칸은 라디오 앞에 뜨고 그동안 라디오의 단추는 쉰다(`restKeys`). 라디오 아래 줄에 라디오에 든 CD의 좋아요와 댓글 단추가 있고 댓글 창도 넣는 칸 자리에 뜬다(`src/reactions.js`, F38). 음악 창의 음악이 실제로 나오는지(유튜브는 플레이어가 알리는 재생 상태, 스포티파이와 애플 뮤직은 플레이어 안을 누른 뒤부터, `hearing`)를 방에 알려 라디오 위에 음표를 띄운다(`os.radioPlaying`, `src/radio-notes.js`). 실험실의 친구 집 배경음악(`home-bgm`)을 켜면 친구 집에 들어올 때 첫 유튜브 CD의 음악 창을 저절로 연다(`startHomeMusic`, 스위치는 `syncHomeMusic`) |
| `src/apps/radio-tracks.js` | 라디오의 유튜브 재생목록 CD에 쓰는 곡 정보(`hasTracks`, `createTracks`, `trackTitle`). 플레이어(IFrame Player API)에서 곡 id와 지금 번호를 읽어 음악 창의 이전 곡, 다음 곡 이름 두 줄과 "목록 보기"로 따로 여는 곡 목록 창(곡을 누르면 `playVideoAt`)을 맞춘다. 곡 이름은 유튜브 oEmbed로 곡 id마다 받고, 보이는 줄만 물으며, 한꺼번에 묻는 수를 제한하고 곡마다 받아 둔다 |
| `src/apps/tv-app.js` | 가구 기믹: TV. 주인이 고른 영화와 TV 시리즈의 포스터를 추천 줄로 늘어놓고 휠과 방향키로 넘긴다. 주인은 위키데이터로 이름을 찾아 연도, 감독, 링크를 채우고 포스터 그림 주소와 추천 이유를 넣는다. TV 아래 줄에 고른 작품의 좋아요와 댓글 단추가 있고 댓글 창은 화면 안에 뜬다(`src/reactions.js`, F38. 고칠 때 작품의 열쇠를 그대로 넘긴다). 내 컴퓨터의 진짜 집에서 켜면 화면 맨 아래 띠에 숨은 기능의 소문(`src/secrets.js`의 `HINTS`) 한 줄이 뜨고 켤 때마다 다음 소문으로 넘어간다(`nextHint`, 차례는 설정 `tvHint`). 틀은 도트 그림 한 장(`assets/closeup/tv-frame.png`)이고 화면이 그 위에 올라간다(`.tv-set`, `.tv-screen`) |
| `src/apps/corkboard-app.js` | 가구 기믹: 코르크 보드(방명록, 시험). 가까이 보기 화면의 코르크 판에 손님이 붙인 쪽지가 최근 것부터 12장씩 붙는다. 손님은 색을 골라 닉네임과 글을 써 붙이고 자기 쪽지를 지우며, 주인은 모든 쪽지를 지운다. 쪽지는 서버(`src/cloud.js`)에 있어 짧은 링크를 만든 방에서만 쓴다(그 링크로 온 손님과 서버에서 받은 이웃집의 손님). 미니게임 결과 화면의 쪽지 단추로 열면 쪽지를 받은 뒤 남길 말 칸에 기록을 넣은 채 쪽지 쓰기를 연다(F34) |
| `src/apps/computer-app.js` | 가구 기믹: 옛날 컴퓨터. 주인이 즐겨찾기에 넣은 사이트(여섯 개까지)를 브라우저 즐겨찾기처럼 지구본 아이콘과 이름으로 한 줄씩 늘어놓고, 고른 사이트가 어느 곳의 새 탭에서 열리는지 보여 준 뒤 연다. 주인에게는 사이트를 넣고 고치고 지우는 칸이 있다. 줄의 모양은 `style.css`의 `.fav-row` |
| `src/apps/wardrobe-app.js` | 가구 기믹: 옷장(F14). 이미지 담당이 보낸 옷장 화면 그림 위에 옷 여덟 칸(윗줄 1, 3, 5, 7번, 아랫줄 2, 4, 6, 8번)을 놓고, 누르면 갈아입고 입은 옷을 다시 누르면 벗는다. 입은 옷의 칸에는 "착용 중"이 붙는다. 친구 집의 옷장에서도 내 옷을 갈아입는다 |
| `src/apps/test-paper-app.js` | 가구 기믹: 시험지(F35). 주인에게는 정답을 표시한 정답지와 문제 내기 칸(문제 셋, 보기 넷, 정답 동그라미), 손님에게는 푸는 시험지가 뜬다. 손님이 채점하면 빨간 동그라미와 빗금, 점수(`scoreOf`), 100점 도장을 차례로 그리고, 고른 답을 이 브라우저에 남기며(`STORAGE_QUIZ`), 짧은 링크로 온 손님은 점수를 코르크 보드 쪽지로 남긴다 |

## data/: 목록

| 파일 | 하는 일 |
| --- | --- |
| `data/apps.js` | 앱 목록. 바탕화면 아이콘, 시작 메뉴, 게임 폴더가 모두 여기서 만들어진다. 게임 묶음의 이름과 순서(`GAME_GROUPS`)와 아이콘 툴팁(`hostTip`)도 여기에 있다. 칸의 뜻은 파일 맨 위에 있다 |
| `data/furniture.js` | 가구 목록. 공간, 자리(벽, 바닥, 책상이나 식탁 위), 크기, 색, 기믹, 기믹이 없는 가구를 눌렀을 때 하는 혼잣말(`say`), 고양이가 올라가 앉는 윗면 높이와 자리(`perch`, `perchAt`)와 책상, 식탁의 윗면이 차지하는 칸(`tabletop`), 물건의 밑면(`base`), 상자보다 넓은 그림(`bleed`). 그림에서 잰 값이라 그림을 바꾸면 다시 잰다. 아바타가 쓸 때와 방 꾸미기에서 놓을 때 내는 소리(`sound`, `placeSound`)는 `src/sound.js`의 `EFFECTS` 이름이다. 칸의 뜻은 파일 맨 위에 있고, 튜토리얼 기본 가구는 맨 아래에 있다 |
| `data/neighbors.js` | 이웃집 목록. 닉네임(link 줄은 서버에서 방을 받기 전에만 보인다)과 그 집 링크 번호(`link`, `#s=` 뒤 여덟 글자). 예전 방식인 긴 링크 글자(`room`) 줄도 받지만 보낸 때의 모습에 멈춰 있다. link 줄에 방의 복사본(`keep`)을 더하면 고정한 집이 된다. 로그인 화면과 이웃집 목록 창에 나온다. 넣는 법은 파일 맨 위에 있다 |
| `data/avatars.js` | 아바타의 옷 목록(맨 앞이 기본 모습 `DEFAULT_LOOK`, 차례는 링크에 담는 번호라 끝에만 더한다)과 그림 규격(스프라이트 시트의 칸 크기와 순서, 발끝과 머리 꼭대기 자리, 그림 파일의 배율 `SHEET_SCALE`). 칸의 뜻은 파일 맨 위에 있다 |
| `data/user-pictures.js` | 사용자 사진 여덟 장(강아지, 고양이, 꽃, 축구공, 기타, 로켓, 케이크, 오리). 24×24칸 글자 격자와 바탕 색, 글자마다의 색. 새 사진은 끝에 더하고 있던 id는 바꾸지 않는다. 고르는 사진이 아닌 로그인 칸의 열쇠 그림(`KEY_PICTURE`)은 목록 밖에 있다 |
| `data/pets.js` | 내 방의 펫(F30)의 그림과 색. 종류 여덟 가지(강아지, 고양이, 기니피그, 병아리, 비둘기, 코끼리, 코알라, 공룡)와 병아리가 자란 닭마다 24×20칸 글자 격자로 그린 앉은 그림과 걷는 그림 두 장, 숨 쉴 때 빼는 줄, 색 네 가지. 고양이에는 가구 위에서 쓰는 웅크린 그림(`loaf`)도 있다. 비둘기에는 말풍선 암호로 날아올 때 쓰는 나는 그림 두 장(`fly1`, `fly2`)도 있다. 아직 고르지 않았을 때의 펫(`DEFAULT_PET`)도 여기 있다. 종류마다의 성격(`mood`)은 기본값(`DEFAULT_MOOD`)과 다른 값만 적는다(아바타를 따라다니는지, 벽 앞과 가구 옆을 좋아하는지, 쉬는 시간, 걷는 칸 수, 쓰다듬으면 폴짝 뛰는지, 바닥을 쪼는지, 가구에 올라가는지). 그 성격을 펫 창에 보이는 한 줄은 `trait`다. 칸의 뜻과 자라는 종류(`grow`, `grown`), 성격 값의 뜻은 파일 맨 위에 있다 |
| `data/wall-patterns.js` | 방 벽지 목록(F13). 맨 앞은 기본 벽이고, 나머지는 가구 그림 담당이 가구 그림의 색에 맞춰 다시 찍은 하트, 구름, 초록 줄무늬, 잔꽃무늬, 민트 줄무늬, 리본(2026-12-05). 글자 격자와 바탕 색, 글자마다의 색, 벽지 단추에 보여 줄 자리(`swatch`). 공유 링크가 순서 번호를 담으므로 새 벽지는 끝에 더한다 |
| `data/floor-patterns.js` | 방 바닥 목록(F13). 맨 앞은 기본 바닥(칸마다 두 색을 번갈아 칠함)이고, 나머지는 가구 그림 담당이 가구 그림의 색에 맞춰 다시 찍은 파랑 체크, 분홍 체크, 털 카펫(id는 예전 이름 red-check), 나무, 분홍 나무, 헤링본(2026-12-05). 위에서 본 모양의 글자 격자와 바탕 색, 글자마다의 색, 바닥 단추에 보여 줄 자리(`swatch`). 공유 링크가 순서 번호를 담으므로 새 바닥은 끝에 더한다 |
| `data/door.js` | 방의 현관문 그림. 정면에서 본 36×72점 글자 격자와 색, 손잡이. 점의 수와 글자는 `python tools/check.py`가 본다 |

## apps/: 팀원 앱

| 경로 | 하는 일 |
| --- | --- |
| `apps/README.md` | 앱 만드는 법(사람용). 시작하기, 가구에 붙이기, SDK, 지킬 것 |
| `apps/aga-sdk.js` | 앱이 불러 쓰는 SDK. 창 닫기와 제목, 기록 저장(`AGA.save`, `AGA.load`), 게임판 맞추기(`AGA.fitCanvas`), 시작 카드와 판 위 한 줄 안내와 단추 하나(`AGA.gameCard`의 `card.tip`, `card.action`), 친구 집의 주인 기록과 쪽지(`AGA.info().ownerBest`, `AGA.leaveNote`, F34), 창이 가려지고 다시 보일 때(`AGA.onHide`, `AGA.onShow`), 커서 |
| `apps/_template/` | 새 앱의 틀. 복사해서 시작한다. `_`로 시작하는 폴더는 화면에 나오지 않는다 |
| `apps/tidy-up/` | 짐 정리. 같은 물건 두 개가 닿으면 커지는 게임(아가라고요용으로 만든 예시) |
| `apps/file-ten/` | 파일 정리 10. 바탕화면처럼 끌어서 네모로 파일을 고르고, 숫자 합이 10이면 지우는 게임(아가라고요용으로 만든 예시). 100초 동안 겨루는 보통 모드는 막히면 새 판을 깔고 끝나면 바로 지울 수 있던 묶음을 보여 준다. 캐주얼 모드는 끝까지 다 지울 수 있는 판을 거꾸로 쌓아 만든다 |

자리를 채우려고 넣은 기존 게임 다섯 개(Be the Bee, ENIGMA, See you on the other side, Eyes on You, 충전이 필요해!)는 레포 밖 다른 주소에 있고 `data/apps.js`에 주소만 적혀 있습니다.

## assets/

| 경로 | 하는 일 |
| --- | --- |
| `assets/favicon.png` | 브라우저 탭 아이콘. 32×32px 작은 집 |
| `assets/avatars/` | 아바타의 옷마다 그림 시트 `<옷 id>.png`(규격은 `data/avatars.js` 맨 위). 이미지 담당이 보낸 옷 그림(31×40점)을 점 격자로 되돌리고 걷는 칸 둘을 더한 것이다. `basic.png`는 기본 모습(팬티에 모자)이다 |
| `assets/sounds/` | 효과음과 배경음악 mp3. 팀 드라이브의 원본을 줄이고 잘라 넣었다(어디서 무엇을 잘랐는지는 `docs/requirements.md`의 "소리"). 배경음악은 `bgm-`로, 펫을 쓰다듬을 때의 소리는 `pet-`로, 가구를 쓸 때의 소리는 `use-`로, 방 꾸미기에서 가구를 놓을 때의 소리는 `furniture-`로 시작한다 |
| `assets/furniture/` | 가구 그림. `<가구 id>.png`, 돌려 놓은 모습은 `<가구 id>-r.png`(없으면 좌우로 뒤집어 쓴다). 첫 그림은 식탁(`dining-table.png`)이다 |
| `assets/closeup/` | 가구 가까이 보기의 틀 그림. `tv-frame.png`는 방의 TV 그림과 같은 회보라 TV에 분홍 점무늬 천 덮개를 씌운 정면 도트 그림이다(111×79점, 한 점은 1픽셀이고 화면에서는 무대 8px). 화면 구멍(왼쪽 위 8, 15점, 크기 95×56점)이 `style.css`의 TV 절 숫자와 한 쌍이다. `shelf-frame.png`는 방의 책장 그림과 같은 흰 책장의 정면 도트 그림이다(126×92점. 윗칸은 왼쪽 위 9, 18점에서 108×44점, 그 아래로 널 3점과 아래 칸 19점). `radio-frame.png`는 방의 라디오 그림과 같은 은회색 라디오의 정면 도트 그림이다(88×53점. CD 창은 36, 29점에서 16×16점, 표시창은 30, 47점에서 28×4점, 단추 줄은 33, 21점). 두 그림의 색은 모두 방의 그림에서 뽑았고, 점 한 칸과 `style.css` 숫자의 짝은 TV와 같다. `closet-frame.png`는 이미지 담당이 보낸 옷장 화면 그림을 점 격자로 다시 찍은 것이다(122×90점. 칸은 왼쪽 위 8, 15점부터 25×29점, 칸 사이 가로 2점, 세로 3점). `closet-ring.png`는 마우스를 올린 옷장 칸의 노란 테두리다(25×29점, 틀의 칸 겉선과 같은 모양) |
| `assets/radio-notes/` | 음악이 나오는 동안 방의 라디오 위로 떠오르는 음표(`src/radio-notes.js`). `note-1.png`(노란 ♪), `note-2.png`(분홍 ♫), `note-3.png`(하늘색 ♪)이고 한 점이 1픽셀이다. 화면에서는 한 점을 펫과 같은 정수 화면 픽셀(무대 2px 안팎)로 키워 방의 픽셀 가구와 점 크기가 같다. 겉선은 가구 그림과 같은 짙은 보라(#272236)를 한 칸 펜 굵기로 둘렀다. 크기는 그림에서 읽으므로 그림판에서 고쳐도 숫자를 고치지 않는다 |
| `assets/fonts/` | 사이트가 쓰는 글자와 한글 완성형 2,350자만 남긴 작은 글꼴 AgaUI(보통 `aga-ui.woff2`, 굵게 `aga-ui-bold.woff2`), 들어 있는 글자 목록(`aga-ui.txt`), 갈무리 라이선스(`OFL.txt`). `tools/ui_font.py`가 만든다. 이름을 바꾼 까닭과 다시 만드는 법은 `assets/fonts/README.md` |

## tools/: 도구

| 파일 | 하는 일 |
| --- | --- |
| `tools/serve.py` | 개발 서버. `python tools/serve.py` 후 http://localhost:8123. 캐시를 막아 고친 파일이 바로 보인다. 연결이 한꺼번에 몰려도 거부하지 않게 대기열을 늘려 두었고, localhost가 늦지 않게 IPv6와 IPv4를 함께 받으며 연결을 이어 쓴다(known-issues 56) |
| `tools/check.py` | 자동 점검. 목록과 파일 경로(이웃집 줄의 방 글자 `room`, `keep` 포함), 서버의 방을 지우는 `unshare()`를 부르는 파일이 `pinnedHere`도 보는지, `src/cloud.js`의 한도와 아이디 꼴이 `firestore.rules`와 같은지(방 글자 수, 쪽지, `HANDLE_RE`), 가구 그림 이름, 기믹이 없는 가구의 혼잣말(`say`)이 있는지와 말풍선 한 줄(13자)에 드는지, 가구 그림이 칸에 맞는지(경고. PNG를 직접 풀어 바닥 튀어나옴, 칸 채움, 벽 가구 정면을 잰다), 칸을 줄이기 전의 책상 id를 새 가구에 다시 쓰지 않았는지(`OLD_DESK`), 저장 키, npm 파일, 비밀 값, 방 그림의 바탕 색, 라디오 CD 색의 개수, 자바스크립트 문법, 이 파일 지도, 배포할 때 `tools/stamp.py`가 채울 자리, 작은 글꼴에 없는 사이트 글자(경고)와 글꼴 미리 받기 주소, `known-issues.md` 제목의 영역 태그와 번호, 새 항목의 길이, 줄 끝(CRLF와 LF)이 달라진 파일(경고. 작업 트리가 index와 다른 파일과, main과 견줘 줄 끝만 바뀐 줄이 있는 파일. git이 있을 때만), 가까이 보기 틀 그림(TV, 책장, 라디오)의 크기와 `style.css`에 적은 점 수가 같은지와 그 위에 올릴 자리가 그림 안에 드는지(`CLOSEUP_FRAMES`) |
| `tools/stamp.py` | 배포할 때 `index.html`에 파일 내용 지문(`?v=`)을 붙이고, `src/main.js`에서 import로 닿는 모듈을 미리 받을 줄(modulepreload)을 채운다. GitHub Actions가 돌리므로 사람은 돌리지 않는다 |
| `tools/ui_font.py` | 갈무리11에서 사이트가 화면에 쓰는 글자와 한글 완성형 2,350자만 남긴 작은 글꼴 AgaUI를 만든다. 사이트에 새 글자를 넣어 `tools/check.py`가 경고할 때만 돌린다(fonttools와 brotli 필요, 완성형 안의 한글은 경고하지 않는다). 글자 모으는 부분은 check.py도 쓴다 |
| `tools/smoke.mjs` | 눌러 보기 점검(스모크 테스트). `node tools/smoke.mjs`로 돌린다(PC에 따라 몇 분에서 십몇 분, Node 22 이상과 크롬이나 엣지 필요). 화면 없는 크롬으로 전원, 새 사용자(사진 고르기와 그림 파일 찾아보기)와 튜토리얼 건너뛰기, 점검용 집의 바탕화면(아이콘과 창 제목 줄의 두 번 누르기, 가구의 한 번 누르기(기믹이 없는 가구의 혼잣말이 말풍선 한 줄로 뜨는지, 진짜 마우스로 스탠드와 책장을 이어 두 번 누르면 한 번만 쓰고 둘째 누르기가 막 열린 가까이 보기에 닿지 않는지 포함), 아바타의 키, 현관문으로 여는 이웃집 목록 창), 기본 앱 창(공유하기의 링크 만들기와 지우기, 아이디 정하기와 지우기 포함)과 미니게임 창, 가구 가까이 보기(라디오의 음악 창에서 음악이 나오는 동안만 방의 라디오 위에 음표가 뜨는지와 유튜브의 재생 상태, 애플 뮤직 플레이어 안 누르기, 가까이 보기를 닫거나 밤으로 바꾸거나 방 꾸미기에서 라디오를 옮겨도 음표가 라디오 위에 있는지, 움직임 줄이기면 움직이지 않는 음표 하나인지 포함), 방 꾸미기의 끌기와 돌리기, 창이 뒤로 갈 때 소리 끄기(새 탭으로 가리기, 바꿔 끼운 `document.hasFocus`, 게임 창 안을 진짜로 누르기), 연습 방에서 튜토리얼을 첫 단계부터 끝까지 하기(말하기 단계의 테두리가 아바타에서 입력 칸으로 옮겨 가는지와 아바타 누르기와 Enter 둘 다로 칸이 열리는지, 그때 말한 실험실 암호가 실험실을 열지 않는지), 아바타 머리 위의 말하기 표시(튜토리얼 카드가 떠 있는 동안 숨고, 건너뛴 뒤와 손님 화면에서 처음 말하기 전까지 머리 위 자리에 뜨는지), 손님으로 들어가기(예전 긴 링크), 이웃집(link 이웃집의 받는 동안 자리, 받은 뒤의 서버 주인 이름, 아바타가 현관문 앞까지 걸은 뒤 뜨는 목록 창의 받는 중인 줄과 놀러 가기, 서버에 방이 없거나 보여 줄 이웃이 없거나 서버에 닿지 못할 때), 깨진 링크와 HTML이 든 링크, 짧은 링크(`#s=`)의 방, 아이디로 찾아가기(이웃집 목록 창 아래 칸의 빈 칸, 틀린 꼴, 없는 아이디, 방이 없는 아이디, 내 방의 아이디, 서버에 닿지 못할 때, 그 방에 손님으로 들어가 코르크 보드가 그 방 번호를 쓰는지. 로그인 화면 오른쪽 단의 칸은 처음 온 사람의 두 단과 오른쪽 단의 사진 칸 격자(무리마다 제목 한 번, 폭 120px 칸 3열, 칸 사진이 상자에 다 드는지), 빈 칸과 없는 아이디의 노란 풍선, 최근에 놀러 간 집 세 집과 이웃집이 다 섰을 때 풍선까지 가운데 띠 안에 드는지, 사용자를 만들지 않고 손님으로 들어가 코르크 보드가 그 방 번호를 쓰는지, 친구 링크로 왔을 때 칸이 빠지는지), 최근에 놀러 간 집(짧은 링크와 아이디로 들어가면 남는지, 세 집 한도와 다시 간 집을 맨 앞으로, 이웃집과 이 컴퓨터가 올린 방은 적지 않는지, 기억한 이름과 사진으로 바로 섰다가 서버의 지금 모습을 따라가는지, 서버에 방이 없으면 빠지는지, 누르면 그 방에 들어가는지와 서버의 답을 받기 전에 눌렀을 때, 친구 링크로 오면 빠지는지), 실험실(암호와 켜기, "담긴 가구 반짝임"이 내 집과 친구 집과 이웃집에서 담아 둔 가구에만 뜨는지), 말풍선 암호 999999999의 비둘기 떼(현관문과 창문 앞에 여러 마리가 서로 띄워 내려앉기, 두세 마리가 차례로 우는 "구구", 아바타가 다가가거나 머무는 시간이 지나거나 누르면 모두 조금씩 어긋나게 날아가기, 움직임 줄이기, 친구 집에서는 오지 않기), TV의 소문 띠(켤 때마다 다음 소문, 손님의 TV에는 없음), 칸을 줄이기 전의 책상이 든 집(주인 화면과 손님 화면이 같은지, 물건이 둘 놓인 책상에 셋째가 올라가지 않는지, 고쳐 저장하고 다시 열어도 그대로인지), 아이디와 비밀번호(`account` 절. 비밀번호 만들기와 바꾸기, 거절되거나 답을 잃은 요청, 다시 로그인, 로그인 칸, 다른 사용자가 있을 때의 로그인, 이 컴퓨터에서 지우기, 새 기능 안내, 다른 탭에서 사용자가 바뀐 경우, 사용자 서랍(F37. 다른 사용자 칸으로 바꿔 들어가기와 그 사용자의 것이 돌아오는지, 새 사용자 만들기와 튜토리얼이 사용자를 따라가는지, 다섯 명 한도와 1920×1080 사진 크기에서도 왼쪽 단이 가운데 띠 안에 드는지, 서랍의 사용자 지우기와 실패했을 때 앞 사용자를 다시 앉히는지, 내 사용자를 지운 뒤 앉는 사용자, 저장소가 꽉 찼을 때, 바꾸다 꺼졌을 때)), 이 컴퓨터 초기화의 지우기(최근에 놀러 간 집의 기억도 지우는지)를 차례로 눌러 본다. 칸마다 한도까지 가장 나쁜 글로 채운 집(`LONG`)의 주인 화면과 손님 화면, 긴 이름의 이웃집이 든 목록 창도 연다. 화면마다 hidden인데 보이는 요소와 창 안에서 가로로 넘친 상자, 상자 밖으로 나가거나 말없이 잘린 글(말줄임표로 끝났는데 접근성 이름·설명이 없는 글 포함)도 센다. 서버와 다른 사이트에는 요청을 보내지 않고(서버의 방과 링크 만들기, 유튜브 oEmbed는 페이지 안의 `fetch`를 바꿔 껴서 대신 답하고, Firebase 주소와 유튜브 플레이어는 받지 않게 막는다. link 이웃집은 `data/neighbors.js`를 가로채 한 줄을 더해 본다. 라디오의 유튜브 재생목록 CD에 뜨는 이전 곡, 다음 곡 단추와 곡 이름, 곡 목록 창은 유튜브 API(`window.YT`)를 가짜(`fakePlayer`)로 바꿔 끼우고 곡 이름을 가짜 oEmbed(`fakeYouTube`)로 받아 켜지고 쉬는 때, 보내는 명령, 이름이 바뀌는 때, 목록 창의 줄을 본다. 책, 작품, CD의 좋아요와 댓글(F38)은 가짜 서버가 규칙처럼 남의 아이디와 남의 댓글 지우기를 막으며 손님과 주인의 화면, 링크를 지울 때 모두 지우는 것을 본다), 그림의 모양과 소리 자체는 보지 않는다(소리는 배경음악이 꺼지고 켜지는지만 본다) |
| `tools/camera-smoke.mjs` | 디카 포토부스 점검입니다. `node tools/camera-smoke.mjs`로 실제 웹캠 대신 Canvas 영상을 써서 액정 켜짐, 필터와 프레임·실제 PNG, 앨범 자동 저장·재열기·삭제·사용자 분리·저장 실패, 권한 거절과 웹캠 정리를 봅니다. 전체 눌러 보기 점검도 같은 함수를 부릅니다 |
| `tools/photo-smoke.mjs` | 방 사진 QR(F40) 점검. `node tools/photo-smoke.mjs`로 돌린다(30초쯤, `node tools/smoke.mjs`도 끝에 부른다). 휴대폰 사진 화면이 375px와 320px 폭에서 방 그림과 단추를 넘치지 않게 보이는지, 없는 방의 안내, 방에 들어가기, 짧은 링크는 그대로인지, 공유하기 창의 QR이 담는 주소와 라이브러리를 받지 못했을 때의 안내를 본다. 서버의 방과 QR 라이브러리는 크롬의 요청 가로채기로 대신 답하고(`fakePhotoServer`, `tools/css-diff.mjs`도 쓴다), QR이 실제로 읽히는지는 보지 않는다 |
| `tools/diary-smoke.mjs` | 다이어리의 확대·배경 어두워짐·내려놓기·표지 안내·펼침 전후의 내용 표시·속지·타자 효과음과 음소거·누적 기록의 마우스 휠 스크롤, 200자와 한글 조합·이모지, 날짜·시각, 재열기·손님 비공개·사용자 분리·저장 실패를 실제 크롬에서 확인합니다. 전체 눌러 보기 점검에서도 같은 함수를 실행합니다 |
| `tools/tutorial-smoke.mjs` | 긴 진행률 게이지·탁자 위 라디오·옷 입기·방에서 직접 펫 쓰다듬기·건너뛰기 위치·툴팁 제거와 연습 상태 복원을 실제 크롬에서 확인합니다 |
| `tools/expo-smoke.mjs` | 과제전 자동 초기화(F39)를 실제 크롬에서 본다. 시간을 `?expo=6,3`으로 줄여 경고 창과 닫기, 우리 키와 디카 앨범 지우기, 다른 사이트 키 남기기, 같은 출처 iframe 안의 입력, 꺼진 화면에서 바로 지우기, `?expo=off`를 본다. `tools/smoke.mjs`도 끝에 부른다 |
| `tools/link-fuzz.mjs` | 공유 링크 무작위 점검. `node tools/link-fuzz.mjs`로 돌린다(1분쯤, Node 22.7 이상). 무작위로 꾸민 집 2만 개를 링크로 만들었다 풀어 같은 집이 나오는지, 망가진 링크와 아무 값을 넣어도 멈추지 않고 규칙을 지키는 집만 돌려주는지, 담는 칸을 모두 한도까지 채운 방이 서버 한도(`src/cloud.js`의 `MAX_CODE`) 안에 드는지, 칸을 줄이기 전의 책상이 든 방을 옮겨도 사라지는 가구가 없고 저장본과 링크가 같은 방이 되는지, 이 컴퓨터와 서버의 방을 견준 결론(`src/room-merge.js`)이 맞는지, 책과 작품의 열쇠(F38)가 열쇠 없는 옛 링크에서도 같게 지어지고 제목을 고치거나 다른 물건을 빼도 그대로인지 본다. `src/share.js`, `src/likes.js`, `src/rules.js`, `src/custom-picture.js`, `src/pet-link.js`, `src/room-merge.js`를 고치거나 가구에 담는 것의 칸을 더하거나 한도를 늘렸을 때 돌린다 |
| `tools/css-diff.mjs` | 모양 비교. `node tools/css-diff.mjs`로 돌린다(5분쯤, Node 22 이상과 크롬이나 엣지, git 필요). 화면 183가지(꺼진 화면부터 손님 화면까지, 휴대폰 사진 화면, 다른 사용자가 있는 로그인 화면, 오른쪽 단추 메뉴와 단추에 마우스를 올리거나 누른 상태 포함)를 열어, 같은 페이지에서 스타일시트만 마지막 커밋의 것으로 바꿔 끼우고 모든 요소의 계산된 속성을 낮과 밤에서 견준다. 모양을 바꾸지 않는 `style.css` 정리라면 "다른 곳 0개"가 나와야 하고, 모양을 일부러 바꿨다면 바뀐 요소와 속성의 목록이 나온다. 고친 선택자 가운데 연 화면에 맞는 요소가 없던 것과 움직임을 고친 것은 "재지 못함"으로 적는다. `--base=<커밋이나 브랜치>`로 견줄 대상을 바꾼다 |
| `tools/headless.mjs` | 화면 없는 크롬을 모는 공용 부분. 이 폴더를 `tools/serve.py`로 빈 포트에 띄우고 크롬이나 엣지를 새 사용자 폴더로 띄워 페이지 안에서 함수를 돌린다. 크롬과는 파이프로 이야기해서 PC가 대기 모드에 들어갔다 나와도 이어진다. 가구와 담아 둔 것이 있는 점검용 집(`TEST_HOME`)과 그 집을 내 집으로 심는 함수, 서버 요청을 막고 올린 방의 기록을 심는 함수(`plantCloud`), 요청 가로채기 같은 크롬 이벤트를 받는 `on`도 여기에 있다. `tools/smoke.mjs`, `tools/night-contrast.mjs`, `tools/css-diff.mjs`가 같이 쓴다 |
| `tools/night-contrast.mjs` | 밤 모드 글자 대비 점검. `node tools/night-contrast.mjs`로 돌린다(15초쯤, Node 22 이상과 크롬이나 엣지 필요). 이 폴더를 `tools/serve.py`로 빈 포트에 띄우고 화면 없는 크롬으로 바탕화면까지 들어가(사용자를 만들기 전에 로그인 화면도 친구 아이디 칸의 오류 풍선을 띄운 채 밤 설정을 끄고 켜며 잰다. 밤은 바탕화면에만 든다), 창 다섯 개와 사진 바꾸기 창, 이름 바꾸기 창, 이웃집 목록 창(현관문으로 연다. 아이디 칸을 빈 채로 보내 오류 줄도 띄운다), 시작 메뉴를 연 채 2005 화면의 낮과 밤에서 글자마다 바탕과의 대비를 잰다. 이어서 점검용 집을 심어 가구를 눌러 여는 화면 여덟 개(책장과 그 댓글 창, TV, 게임기, 라디오, 코르크 보드, 시험지, 컴퓨터)와 그 안의 넣는 칸도 잰다. 낮에는 4.5:1 이상인데 밤에 그 아래로 떨어지는 글자를 실패로 알린다. 방 그림 안의 글자(그림 없는 가구의 이름)는 재지 않는다. 원래 있고 읽히는 예외는 파일 맨 위의 `EXCEPTIONS`에, 여는 창은 `OPEN`에, 가구 화면은 `SCREENS`에 적는다 |
| `tools/admin-password.mjs` | 관리자 도구. 방 주인의 계정에 비밀번호를 넣고, 그 방에 로그인 아이디가 없으면 만든다(F36). 비밀번호를 잊은 주인에게 새 비밀번호를 넣거나, 비밀번호를 만들기 전에 저장소가 비어 방을 고칠 수 없게 된 주인의 익명 계정에 비밀번호를 달 때 쓴다. 이 PC가 아니라 Google Cloud Shell에서 프로젝트 주인의 구글 계정으로 `node admin-password.mjs <방 번호>`로 돌린다(Node 18 이상, 다른 파일을 부르지 않는다). 버릴 시험 계정으로 같은 일을 먼저 해 보고 지운 뒤 아이디와 비밀번호를 묻고, y로 확인을 받은 다음에만 진짜 계정에 한다. 비밀번호는 화면과 파일에 남기지 않는다. 이메일 꼴과 아이디 규칙(`emailOf`, `HANDLE_RE`, `normalHandle`, `ROOM_RE`, `MIN_PASSWORD`)은 `src/cloud.js`와 글자까지 같아야 하고 `python tools/check.py`가 견준다 |

## docs/: 설명 문서

| 파일 | 하는 일 |
| --- | --- |
| `docs/guide.md` | 사람이 읽는 설명서. 사이트가 어떻게 동작하고 왜 이렇게 만들었는지 |
| `docs/requirements.md` | 요구 사항. 기능 목록과 상태, 가구와 인터랙션, 소리, 아직 정하지 않은 것과 정한 것 |
| `docs/tasks.md` | 할 일 목록. 담당(역할 이름)과 상태 |
| `docs/checklists.md` | PR을 올리기 전, 합치기 전, 발표 전에 사람이 확인할 것 |
| `docs/known-issues-archive.md` | 없어진 기능(볼록 화면, 1998과 2010, 시대 덮어쓰기)에서 생긴 함정. 번호는 `known-issues.md`와 이어진다 |
| `docs/file-map.md` | 이 문서 |

## worklog/: 작업 일지

작업 한 덩어리(대개 PR 하나)마다 한 편씩 쌓입니다. 파일 이름은 `날짜-GitHub아이디-주제.md`이고, 형식은 `worklog/README.md`에 있습니다.
어떤 코드가 왜 그렇게 생겼는지 궁금하면 그 파일 이름으로 이 폴더를 검색해 보면 됩니다.

## .github/: GitHub 설정

| 파일 | 하는 일 |
| --- | --- |
| `.github/workflows/pages.yml` | main에 합쳐지면 지문을 찍어 묶음으로 올리고(build), 그 묶음을 GitHub Pages로 배포한다(deploy) |
| `.github/workflows/check.yml` | PR마다 `tools/check.py`를 돌린다 |
| `.github/pull_request_template.md` | PR 설명 칸에 미리 채워지는 질문과 확인 항목 |
| `.github/ISSUE_TEMPLATE/bug.yml` | Issues의 버그 제보 양식 |
| `.github/ISSUE_TEMPLATE/idea.yml` | Issues의 아이디어 양식 |

`.claude/launch.json`은 Claude 데스크톱 앱이 개발 서버를 띄울 때 쓰는 설정입니다.

## 누가 누구를 부르나

```
index.html
└─ src/main.js ─── expo.js(맨 먼저 부른다) ── own-keys.js, camera-album.js(forgetAlbum)
   ├─ settings.js, cursors.js, share.js(photoId)
   ├─ src/photo-view.js (주소가 #p=일 때만 받는다) ── cloud.js(fetchHome), share.js(decodeHome), room-image.js
   └─ src/os.js ── win.js, icons.js, sdk-host.js, share.js, cloud.js, tutorial.js, furniture-line.js, secrets.js, horror.js, radio-notes.js, room.js(renderStatic), avatar.js ── iso.js, rules.js, room.js(zOf), data/avatars.js
      ├─ src/login.js ── share.js, cloud.js, neighbors.js(handleInput), user-pictures.js, room.js(preloadFurniture), icons.js(iconEl) ── data/user-pictures.js, custom-picture.js
      │  ├─ sign-in.js ── cloud.js(logIn, adoptLogin, canReturn, unshare), home-store.js, seat.js, room-merge.js(sameCode)
      │  └─ user-drawers.js ── home-store.js(userKeys, wipeUser, usePet), seat.js(reseat), share.js(sanitizeHome), user-pictures.js(pictureOf) (sign-in.js, neighbors.js, os.js도 읽는다)
      ├─ src/user-name.js ── share.js(ownerName), cloud.js(renameNick), user-pictures.js(사진 바꾸기 창의 단추가 거꾸로 openNameWindow를 부른다)
      ├─ src/user-greeting.js ── likes.js(line) (apps/share-app.js도 읽는다)
      ├─ src/user-account.js ── cloud.js(linkPassword, changePassword, logBackIn), user-pictures.js, neighbors.js(brLines)
      ├─ src/home-sync.js ── cloud.js(readMine, acceptServer), room-merge.js, home-store.js ── records.js, user-pictures.js, settings.js
      │                   └─ apps/two-rooms-app.js ── room-image.js
      ├─ src/seat.js (cloud.js, settings.js, user-pictures.js, home-sync.js도 읽는다)
      └─ src/apps/index.js
         ├─ room-app.js ── room.js ── rules.js, iso.js
         │                └─ shelf.js
         ├─ share-app.js ── qr.js(CDN의 qrcode-generator), cloud.js, user-account.js(openAccountWindow), user-greeting.js(greetingField), avatar.js(GREET_DEFAULT), room-image.js ── room.js(imageFor, zOf), iso.js(placementOf, sceneSVG), rules.js, avatar.js(avatarStill)
         ├─ folder-app.js, music-app.js, mine-app.js
         └─ frame-app.js ── iframe 안의 apps/<id>/index.html ── apps/aga-sdk.js
data/apps.js, data/furniture.js, src/config.js, src/util.js는 여러 곳에서 읽는다
```

## style.css 안의 순서

위에서부터 이 순서로 놓여 있습니다. 찾을 때는 절 제목(`/* ---------- 창 ---------- */` 같은 줄)으로 검색합니다.

1. 글꼴(`@font-face`), 색과 글꼴 변수(`:root`), 화면 안 커서, 첫 화면 가림막
2. 모니터: 몸체, 화면 둘레, 이름표, 스피커, 물리 버튼
3. 방: 방 색, 밤 그늘, 드래그 중 격자, 가구 상자(담긴 가구의 반짝임 별 `.has-like::after` 포함, 라디오 음표 `.radio-note` 포함)
4. 가구 선반, 위쪽 이름표와 버튼
5. 창: 방 꾸미기 앱, iframe 앱, 배경음악 앱, 게임 폴더
6. 아이콘, 바탕화면, 작업 표시줄과 시작 메뉴
7. 부팅, 로그인
8. 화면 효과(깜빡임, 구석 그늘), 모니터 OSD, 신호 없음 상자, 전원 연출(디가우스), 화면 보호기
9. 공간 탭, 밤 모드, 분신사바(공포 모드의 어둠, 깜박임, 기운 벽 가구), 돌리기 안내, 튜토리얼
10. 가구 가까이 보기(`src/closeup.js`): 바탕을 덮는 층과 아래 줄, 게임기, 책장, 라디오와 음악 창, TV, 코르크 보드, 시험지, 옷장, 다이어리. 가까이 보기 안의 넣는 칸(`.like-card`)은 "창" 절의 넣는 칸 규칙 옆에 있다
11. 휴대폰 사진 화면(F40, `src/photo-view.js`): QR이 여는 주소(`#p=`)에서 모니터를 숨기고 보이는 세로 한 단
