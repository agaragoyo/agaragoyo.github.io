// 사진은 서버에 보내지 않고 IndexedDB에 둔다. 사용자 서랍에는 앨범 번호만 들어간다.
// IndexedDB는 사용자를 지우는 wipeUser(저장소의 키만 지운다)가 닿지 않는다. 사용자를 지우는 곳(src/login.js, src/sign-in.js)은
// 지우기 전에 앨범 번호를 읽어 두었다가 지운 뒤에 forgetAlbum으로 그 사용자의 사진을 지운다(known-issues 147).
import { loadJSON } from './util.js';

export const ALBUM_KEY = 'agarago.camera-album';
const DB = 'agarago.camera';
const isOwner = v => typeof v === 'string' && /^[\da-f-]{36}$/.test(v);

// 서랍 칸에 든 앨범 번호(저장소에 쓴 그대로의 글)를 읽는다. 없거나 모양이 틀리면 null이다
export const albumOf = raw => {
  try {
    const v = JSON.parse(raw);
    return isOwner(v) ? v : null;
  } catch { return null; }
};
// 앉은 사용자의 앨범 번호. 디카를 연 적이 없는 사용자는 null이다
export const seatedAlbum = () => {
  const v = loadJSON(ALBUM_KEY);
  return isOwner(v) ? v : null;
};

function openAlbum() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    let blocked = false;
    req.onupgradeneeded = () => {
      const store = req.result.createObjectStore('photos', { keyPath: 'id' });
      store.createIndex('owner', 'owner');
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => { blocked = true; reject(new Error('album-blocked')); };
    req.onsuccess = () => {
      const db = req.result;
      if (blocked) { db.close(); return; }
      db.onversionchange = () => db.close();
      resolve(db);
    };
  });
}

// 요청 성공이 아니라 트랜잭션 완료를 기다린다. 저장 공간이 꽉 찬 경우도 실패로 알린다.
async function transact(mode, action) {
  const db = await openAlbum();
  return new Promise((resolve, reject) => {
    let result;
    try {
      const tx = db.transaction('photos', mode);
      tx.oncomplete = () => { db.close(); resolve(result); };
      tx.onabort = tx.onerror = () => { db.close(); reject(tx.error || new Error('album-write')); };
      action(tx.objectStore('photos'), value => { result = value; });
    } catch (err) { db.close(); reject(err); }
  });
}

export function createCameraAlbum() {
  let owner = seatedAlbum();
  let storageError = null;
  if (!owner) {
    owner = crypto.randomUUID();
    try { localStorage.setItem(ALBUM_KEY, JSON.stringify(owner)); } catch (err) { storageError = err; }
  }
  // 앨범 번호를 저장하지 못했으면 사진도 두지 않는다. 다음에 열 때 번호가 바뀌어 그 사진을 다시 찾지 못한다
  const run = (mode, action) => (storageError ? Promise.reject(storageError) : transact(mode, action));
  return {
    list: () => run('readonly', (store, done) => {
      const req = store.index('owner').getAll(owner);
      req.onsuccess = () => done(req.result.sort((a, b) => b.createdAt - a.createdAt));
    }),
    save: photo => run('readwrite', store => { store.put({ ...photo, owner }); }),
    remove: id => run('readwrite', store => {
      const req = store.get(id);
      req.onsuccess = () => { if (req.result?.owner === owner) store.delete(id); };
    }),
  };
}

// 사용자를 지운 뒤에 부른다. owner는 지우기 전에 읽어 둔 그 사용자의 앨범 번호다(seatedAlbum, albumOf).
// 이 컴퓨터에 남은 사용자가 없으면(alone) 앨범을 통째로 지워, 이 함수가 생기기 전에 지운 사용자의 사진까지 남기지 않는다.
// 부르는 쪽이 기다리지 않아도 되게 실패는 콘솔에만 남긴다.
export function forgetAlbum(owner, alone = false) {
  if (typeof indexedDB === 'undefined') return Promise.resolve();
  const gone = alone
    ? new Promise((resolve, reject) => {
      const req = indexedDB.deleteDatabase(DB);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    })
    : isOwner(owner)
      ? transact('readwrite', store => {
        const req = store.index('owner').getAllKeys(owner);
        req.onsuccess = () => { for (const id of req.result) store.delete(id); };
      })
      : Promise.resolve();
  return gone.catch(err => console.warn('디카 사진을 지우지 못했다', err));
}
