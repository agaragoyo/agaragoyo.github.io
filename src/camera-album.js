// 사진은 서버에 보내지 않고 IndexedDB에 둔다. 사용자 서랍에는 앨범 번호만 들어간다.
import { loadJSON } from './util.js';

const KEY = 'agarago.camera-album';
const DB = 'agarago.camera';

export function createCameraAlbum() {
  let owner = loadJSON(KEY);
  let storageError = null;
  if (typeof owner !== 'string' || !/^[\da-f-]{36}$/.test(owner)) {
    owner = crypto.randomUUID();
    try { localStorage.setItem(KEY, JSON.stringify(owner)); } catch (err) { storageError = err; }
  }
  function open() {
    return new Promise((resolve, reject) => {
      if (storageError) { reject(storageError); return; }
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
    const db = await open();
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
  return {
    list: () => transact('readonly', (store, done) => {
      const req = store.index('owner').getAll(owner);
      req.onsuccess = () => done(req.result.sort((a, b) => b.createdAt - a.createdAt));
    }),
    save: photo => transact('readwrite', store => { store.put({ ...photo, owner }); }),
    remove: id => transact('readwrite', store => {
      const req = store.get(id);
      req.onsuccess = () => { if (req.result?.owner === owner) store.delete(id); };
    }),
  };
}
