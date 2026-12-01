// 기본 앱(OS가 직접 그리는 앱) 등록부.
// data/apps.js의 builtin: '<이름>'은 src/apps/<이름>-app.js의 open...App(os, app)과 짝이다(tools/check.py가 확인한다).
// 새 기본 앱을 만들려면 그 파일을 만들고 아래에 한 줄을 더한다. 팀원 앱(iframe)은 여기가 아니라 apps/ 폴더에 만든다.
import { openRoomApp } from './room-app.js';
import { openFolderApp } from './folder-app.js';
import { openShareApp } from './share-app.js';
import { openMusicApp } from './music-app.js';
import { openMineApp } from './mine-app.js';
import { openComputerApp } from './computer-app.js';
import { openConsoleApp } from './console-app.js';
import { openBookshelfApp } from './bookshelf-app.js';
import { openRadioApp } from './radio-app.js';
import { openTvApp } from './tv-app.js';
import { openCorkboardApp } from './corkboard-app.js';
import { openTestPaperApp } from './test-paper-app.js';
import { openWardrobeApp } from './wardrobe-app.js';
import { openLabsApp } from './labs-app.js';
import { openPetApp } from './pet-app.js';
import { openCameraApp } from './camera-app.js';
import { openDiaryApp } from './diary-app.js';

export const BUILTIN_APPS = {
  room: openRoomApp,
  folder: openFolderApp,
  share: openShareApp,
  music: openMusicApp,
  pet: openPetApp, // 내 방의 펫(F30)을 돌보는 창. 펫의 상태와 성격, 쓰다듬기, 종류와 색 고르기
  mine: openMineApp,
  labs: openLabsApp, // 실험실. 말풍선에 암호를 말한 뒤에만 아이콘이 보인다(src/labs.js)
  // 가구 기믹(data/apps.js의 folder: 'furniture'). 주인이 가구에 담아 둔 것(src/likes.js)을 보여 준다
  computer: openComputerApp,
  console: openConsoleApp,
  bookshelf: openBookshelfApp,
  radio: openRadioApp,
  tv: openTvApp,
  corkboard: openCorkboardApp, // 손님이 쪽지를 붙이는 방명록(서버에 둔다, src/cloud.js)
  'test-paper': openTestPaperApp, // 주인이 낸 문제를 손님이 풀어 점수를 받는 시험지
  wardrobe: openWardrobeApp, // 아바타의 옷을 갈아입는 옷장(F14). 친구 집의 옷장에서도 내 옷을 갈아입는다
  camera: openCameraApp, // 웹캠 포토부스. 프레임을 고르고 촬영한 사진을 PNG로 내려받는다.
  diary: openDiaryApp, // 주인 전용 비공개 다이어리. 기록은 방과 따로 이 브라우저에만 둔다.
};

export { openFrameApp } from './frame-app.js';
export { openLinkApp } from './link-app.js';
