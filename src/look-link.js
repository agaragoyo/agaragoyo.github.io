// 아바타의 옷(F14)을 방 글자에 담기. 주인이 옷장에서 고른 옷을 서버의 방과 링크에 실어서, 친구가 그 집에 놀러 가면 주인 아바타가 그 옷을 입고 서 있고,
// 같은 사용자가 다른 브라우저에서 로그인해도 옷이 따라오게 한다(F36).
// 내 옷은 집과 따로 이 브라우저의 사용자 키(src/look.js의 STORAGE_LOOK)에 있다. 방 글자를 만들 때 withLook으로 붙이므로
// (펫의 withPet, 주인 사진의 withPicture와 같다) 집 상태의 look은 링크나 서버에서 연 집에만 있다.
// 기본 모습은 담지 않는다. 그래서 옷을 고르지 않은 방은 옷장을 넣기 전과 글자가 같고, 옷 정보가 없는 예전 링크는 기본 모습으로 열린다.
// 이 파일은 데이터 파일만 불러온다. src/share.js가 이 파일을 부르므로, 브라우저에서만 도는 파일을 부르면
// Node로 도는 링크 점검(tools/link-fuzz.mjs)이 멈춘다(known-issues 110).
import { AVATARS, AVATAR_BY_ID, DEFAULT_LOOK } from '../data/avatars.js';

// 옷 id를 다듬는다. 목록에 있고 기본 모습이 아닌 옷이면 그 id, 아니면 null이라 집 상태에 look을 두지 않는다
// '__proto__' 같은 이름은 목록 객체가 물려받은 것이라 Object.hasOwn으로 목록에 직접 있는 id만 받는다
export const sanitizeLook = raw => (typeof raw === 'string' && Object.hasOwn(AVATAR_BY_ID, raw) && raw !== DEFAULT_LOOK ? raw : null);

// 방 글자에 담는 옷의 번호(data/avatars.js의 AVATARS 순서). 기본 모습이면 0이다
export const lookCode = look => Math.max(AVATARS.findIndex(a => a.id === sanitizeLook(look)), 0);

// 방 글자에서 읽은 번호를 옷 id로. 모르는 번호(뒤에 더한 옷을 모르는 페이지)면 undefined라 기본 모습이다
export const lookOf = code => AVATARS[code]?.id;

// 방 글자를 만들 집에 이 컴퓨터의 내 옷을 붙인다. 친구 집을 복사해 만든 집에 옷이 남아 있어도 내 옷으로 바꾼다
export const withLook = (home, look) => ({ ...home, look: sanitizeLook(look) });
