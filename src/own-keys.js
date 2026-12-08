// 이 사이트의 저장소 키인지 가린다. 배포 주소에 따라 다른 사이트와 저장소를 같이 쓸 수 있으므로 우리 키만 고른다(known-issues 17).
// 우리 키: 'agarago.'로 시작하는 것과, apps/ 안 앱이 자기 id로 시작하게 만든 것('tidy-up.best').
// 사용자를 지우는 src/home-store.js와 과제전 초기화 src/expo.js가 같이 쓴다. src/expo.js는 다른 모듈이 저장소를 읽기 전에 지워야 하므로,
// 이 파일은 저장소를 읽는 모듈(settings.js 같은)을 부르지 않는다.
import { APPS } from '../data/apps.js';

const OWN_APPS = APPS.filter(a => a.src?.startsWith('apps/')).map(a => `${a.id}.`);
export const ownKey = key => key.startsWith('agarago.') || OWN_APPS.some(p => key.startsWith(p));
