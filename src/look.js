// 내 아바타의 옷(F14). 옷장(src/apps/wardrobe-app.js)에서 고른 옷을 이 브라우저의 사용자 키(STORAGE_LOOK)에 저장한다.
// 방(집 상태)과 따로 둬서 친구 집에 놀러 가도 내 아바타는 내 옷을 입고, 친구 집의 옷장에서 갈아입어도 내 옷이 바뀐다.
// 'agarago.'로 시작하는 사용자의 키라 한 브라우저의 여러 사용자(src/user-drawers.js)는 저마다 옷을 따로 갖고,
// 이 컴퓨터에서 지우기와 초기화가 같이 지운다(src/home-store.js의 userKeys). 기본 모습이면 키를 지운다.
// 서버의 방과 링크에는 src/os.js의 roomCode가 withLook(src/look-link.js)으로 붙여 담는다.
import { STORAGE_LOOK } from './config.js';
import { loadJSON, saveJSON } from './util.js';
import { sanitizeLook } from './look-link.js';
import { DEFAULT_LOOK } from '../data/avatars.js';

// 지금 사용자가 입은 옷의 id. 고른 적이 없거나 목록에 없는 옷이면 기본 모습이다
export const myLook = () => sanitizeLook(loadJSON(STORAGE_LOOK)) || DEFAULT_LOOK;

// 옷을 바꿔 저장한다. 기본 모습이나 null이면 키를 지운다. 서버의 방에서 받은 옷(src/home-store.js의 unpackHome을 부르는 곳)도 이걸로 쓴다
export function setMyLook(look) {
  const clean = sanitizeLook(look);
  if (clean) saveJSON(STORAGE_LOOK, clean);
  else {
    try { localStorage.removeItem(STORAGE_LOOK); } catch { /* 저장소를 못 쓰는 환경 */ }
  }
}
