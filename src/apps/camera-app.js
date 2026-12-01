// 디카 액정 → 포토부스 → 이 브라우저의 사용자별 앨범. 액정 연출 뒤 웹캠을 요청한다.
import { h, reduceMotion } from '../util.js';
import { prime, play } from '../sound.js';
import { createCameraAlbum } from '../camera-album.js';
import { PHOTO_W as W, PHOTO_H as H, CAMERA_FRAMES, createCameraRenderer, paintCameraFrame } from '../camera-photo.js';

export function openCameraApp(os, app) {
  os.hideToast?.();
  return os.wm.open({
    key: app.id, app, title: '디카', width: 640, height: 710,
    build(body, win) {
      body.classList.add('camera-app');
      const album = createCameraAlbum();
      const render = createCameraRenderer();
      let stream = null, raw = null, current = null;
      let turn = 0, animation = 0, albumTurn = 0;
      let closed = false, starting = false, storing = false, booting = true, browsing = false;
      let photos = [];
      const urls = new Set();
      const thumbUrls = new Set();
      const timers = new Set();
      const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); };
      const video = h('video', { className: 'camera-video', autoplay: true, playsInline: true, muted: true, hidden: true });
      video.muted = true;
      const photo = h('canvas', { className: 'camera-photo', hidden: true, 'aria-label': '2005 디카 필터가 적용된 미리 보기' });
      photo.width = W; photo.height = H;
      const placeholder = h('div', { className: 'camera-placeholder' }, h('b', {}, 'AGA DIGITAL'), h('span', {}, '액정을 켜는 중입니다.'));
      const lcd = h('div', { className: 'camera-screen is-booting' }, video, photo, placeholder,
        h('div', { className: 'camera-lcd-info', 'aria-hidden': 'true' }, h('span', {}, '4:3 FINE'), h('span', {}, '2005 DIGICAM')));
      const status = h('p', { className: 'meta camera-status', role: 'status' }, '액정을 켜는 중입니다.');
      const picker = h('select', { 'aria-label': '사진 프레임', onchange: () => {
        if (raw && !browsing) { redraw(); persist(); }
      } }, CAMERA_FRAMES.map(([value, text]) => h('option', { value }, text)));
      const on = h('button', { type: 'button', className: 'btn', onclick: start }, '카메라 켜기');
      const shutter = h('button', { type: 'button', className: 'btn camera-shutter', onclick: shoot }, '사진 찍기');
      const save = h('button', { type: 'button', className: 'btn', onclick: download }, '사진을 PNG로 내려받기');
      const remove = h('button', { type: 'button', className: 'btn', onclick: () => { confirm.hidden = false; } }, '사진 삭제');
      const takeTab = h('button', { type: 'button', className: 'btn', onclick: () => {
        if (browsing) { view(false); start(); }
      } }, '촬영');
      const albumTab = h('button', { type: 'button', className: 'btn', onclick: () => view(true) }, '앨범 0');
      const thumbs = h('div', { className: 'camera-album-strip', hidden: true, 'aria-label': '이 브라우저에 저장된 사진' });
      const confirm = h('div', { className: 'camera-delete-confirm', hidden: true },
        h('span', {}, '이 사진을 앨범에서 삭제할까요?'),
        h('button', { type: 'button', className: 'btn', onclick: erase }, '사진 삭제'),
        h('button', { type: 'button', className: 'btn', onclick: () => { confirm.hidden = true; } }, '취소'));
      const framePicker = h('label', { className: 'camera-frame-picker' }, '프레임 ', picker, h('span', {}, '2005 디카 필터'));
      lcd.append(confirm);

      function controls() {
        on.disabled = booting || starting || storing || !!stream;
        on.hidden = shutter.hidden = browsing;
        on.textContent = raw ? '다시 촬영하기' : '카메라 켜기';
        shutter.disabled = !stream || starting || storing || video.readyState < 2;
        save.disabled = !current?.blob || storing || starting;
        remove.hidden = !browsing;
        remove.disabled = !current || storing;
        picker.disabled = booting || starting || storing || browsing;
        framePicker.hidden = browsing;
        takeTab.disabled = albumTab.disabled = booting || storing;
        takeTab.setAttribute('aria-pressed', String(!browsing));
        albumTab.setAttribute('aria-pressed', String(browsing));
      }
      function redraw() {
        const g = photo.getContext('2d');
        g.drawImage(raw, 0, 0);
        paintCameraFrame(g, picker.value, current.createdAt);
      }
      function stopCamera() {
        cancelAnimationFrame(animation);
        const got = stream;
        stream = null;
        for (const track of got?.getTracks() || []) track.stop();
        video.srcObject = null;
        controls();
      }
      function preview(now = 0) {
        if (!stream || closed) return;
        if (video.readyState >= 2 && (!preview.last || now - preview.last >= 85)) {
          render(video, photo);
          paintCameraFrame(photo.getContext('2d'), picker.value, Date.now());
          preview.last = now;
        }
        animation = requestAnimationFrame(preview);
      }
      async function start() {
        if (booting || starting || storing || stream) return;
        const my = ++turn;
        starting = true;
        controls();
        status.textContent = '카메라를 켜는 중입니다.';
        try {
          if (!navigator.mediaDevices?.getUserMedia) throw new Error('unsupported');
          const got = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: W }, height: { ideal: H } } });
          if (closed || my !== turn) { got.getTracks().forEach(t => t.stop()); return; }
          stream = got;
          for (const track of got.getVideoTracks()) track.addEventListener('ended', () => {
            if (stream !== got || closed) return;
            stopCamera();
            status.textContent = '카메라 연결이 끊겼습니다. 연결을 확인한 뒤 다시 켜 주세요.';
          }, { once: true });
          video.srcObject = got;
          await video.play();
          if (closed || my !== turn) return;
          raw = current = null;
          photo.hidden = false;
          placeholder.hidden = true;
          preview.last = 0;
          preview();
          status.textContent = '프레임을 고른 뒤 사진 찍기를 눌러 주세요. 앨범에 자동 저장됩니다.';
        } catch (err) {
          if (closed || my !== turn) return;
          stopCamera();
          status.textContent = ({
            NotAllowedError: '카메라 사용이 허용되지 않았습니다. 브라우저의 카메라 권한을 확인한 뒤 다시 켜 주세요.',
            NotFoundError: '연결된 카메라를 찾지 못했습니다. 카메라를 연결한 뒤 다시 켜 주세요.',
            NotReadableError: '카메라를 켜지 못했습니다. 다른 프로그램에서 사용 중인지 확인해 주세요.',
          })[err.name] || '카메라를 켜지 못했습니다. 크롬이나 엣지에서 카메라 권한을 확인해 주세요.';
        } finally { if (!closed && my === turn) { starting = false; controls(); } }
      }
      async function refresh() {
        const my = ++albumTurn;
        const loaded = await album.list();
        if (closed || my !== albumTurn) return;
        photos = loaded;
        albumTab.textContent = `앨범 ${photos.length}`;
        for (const url of thumbUrls) URL.revokeObjectURL(url);
        thumbUrls.clear();
        thumbs.replaceChildren(...photos.map(item => {
          const url = URL.createObjectURL(item.blob);
          thumbUrls.add(url);
          const date = new Date(item.createdAt).toLocaleString('ko-KR');
          return h('button', { type: 'button', className: 'camera-thumb', dataset: { id: item.id }, 'aria-label': `${date} 사진 보기`, 'aria-pressed': String(item.id === current?.id), onclick: () => select(item) },
            h('img', { src: url, alt: '', loading: 'lazy' }), h('span', {}, new Date(item.createdAt).toLocaleDateString('ko-KR')));
        }));
      }
      async function persist() {
        storing = true;
        const shot = { id: current.id, createdAt: current.createdAt, frame: picker.value };
        controls();
        status.textContent = '앨범에 저장하는 중입니다.';
        try {
          shot.blob = await new Promise((resolve, reject) => photo.toBlob(b => b ? resolve(b) : reject(new Error('photo-blob')), 'image/png'));
          current = shot;
          await album.save(shot);
          await refresh();
          if (!closed) status.textContent = '앨범에 저장했습니다. 사진을 PNG로 내려받을 수도 있습니다.';
        } catch {
          if (!closed) status.textContent = '앨범에 저장하지 못했습니다. 사진을 PNG로 내려받은 뒤 저장 공간을 확인해 주세요.';
        } finally { storing = false; if (!closed) controls(); }
      }
      function shoot() {
        if (!stream || starting || storing || video.readyState < 2 || !video.videoWidth) return;
        prime('use-camera');
        raw = document.createElement('canvas');
        raw.width = W; raw.height = H;
        render(video, raw);
        current = { id: crypto.randomUUID(), createdAt: Date.now() };
        redraw();
        stopCamera();
        play('use-camera');
        lcd.classList.add('is-flashing');
        later(() => lcd.classList.remove('is-flashing'), 220);
        persist();
      }
      async function select(item) {
        if (storing || closed) return;
        current = item;
        raw = null;
        confirm.hidden = true;
        const image = await createImageBitmap(item.blob);
        if (!closed && current?.id === item.id) {
          photo.getContext('2d').drawImage(image, 0, 0);
          photo.hidden = false;
          placeholder.hidden = true;
          status.textContent = `${new Date(item.createdAt).toLocaleString('ko-KR')}에 촬영한 사진입니다.`;
          for (const thumb of thumbs.children) thumb.setAttribute('aria-pressed', String(thumb.dataset.id === item.id));
          controls();
        }
        image.close();
      }
      function view(showAlbum) {
        if (storing || booting) return;
        ++turn;
        starting = false;
        stopCamera();
        browsing = showAlbum;
        confirm.hidden = true;
        thumbs.hidden = !browsing;
        if (browsing && photos.length) select(photos.find(p => p.id === current?.id) || photos[0]);
        else {
          raw = current = null;
          photo.hidden = true;
          placeholder.hidden = false;
          placeholder.replaceChildren(h('b', {}, browsing ? 'NO IMAGES' : 'PHOTO BOOTH'), h('span', {}, browsing ? '아직 촬영한 사진이 없습니다.' : '카메라를 켜서 추억을 남겨 보세요.'));
          status.textContent = browsing ? '촬영한 사진이 이 브라우저의 앨범에 자동 저장됩니다.' : '카메라 켜기를 누르면 웹캠을 사용합니다. 마이크는 사용하지 않습니다.';
        }
        controls();
      }
      async function erase() {
        if (!current || storing) return;
        const item = current;
        storing = true;
        confirm.hidden = true;
        controls();
        try {
          await album.remove(item.id);
          await refresh();
          storing = false;
          if (!closed) { current = null; view(true); status.textContent = '앨범에서 사진을 삭제했습니다.'; }
        } catch {
          storing = false;
          if (!closed) status.textContent = '사진을 삭제하지 못했습니다. 다시 눌러 주세요.';
        } finally { if (!closed) controls(); }
      }
      function download() {
        if (!current?.blob || storing) return;
        const url = URL.createObjectURL(current.blob);
        urls.add(url);
        const a = h('a', { href: url, download: `agarago-photo-${current.createdAt}.png` });
        document.body.append(a);
        a.click(); a.remove();
        later(() => { URL.revokeObjectURL(url); urls.delete(url); }, 30000);
      }
      function pause() {
        if (!document.hidden && !win.el.hidden) return;
        const wasOn = !!stream || starting;
        ++turn;
        starting = false;
        stopCamera();
        if (wasOn) {
          photo.hidden = !raw;
          placeholder.hidden = !!raw;
          status.textContent = '카메라가 꺼졌습니다. 다시 켜서 촬영해 주세요.';
        }
      }
      const observer = new MutationObserver(pause);
      observer.observe(win.el, { attributes: true, attributeFilter: ['hidden'] });
      document.addEventListener('visibilitychange', pause);
      body.append(h('div', { className: 'camera-shell' },
        h('div', { className: 'camera-brand' }, h('b', {}, 'AGA DIGITAL'), h('span', {}, 'DIGITAL STILL CAMERA')),
        h('div', { className: 'camera-tabs' }, takeTab, albumTab), lcd, thumbs, framePicker,
        h('div', { className: 'camera-actions' }, on, shutter, save, remove),
        h('div', { className: 'camera-storage-note' }, '앨범은 이 브라우저에 저장됩니다.')), status);
      controls();
      refresh().catch(() => { if (!closed && !booting) status.textContent = '앨범을 불러오지 못했습니다. 사진은 PNG로 내려받아 주세요.'; });
      later(() => {
        booting = false;
        lcd.classList.remove('is-booting');
        body.classList.add('camera-ready');
        view(false);
        start();
      }, reduceMotion ? 0 : 650);
      return () => {
        closed = true;
        ++turn; ++albumTurn;
        stopCamera();
        raw = current = null;
        photo.width = 0;
        observer.disconnect();
        document.removeEventListener('visibilitychange', pause);
        for (const timer of timers) clearTimeout(timer);
        for (const url of [...urls, ...thumbUrls]) URL.revokeObjectURL(url);
        urls.clear(); thumbUrls.clear();
      };
    },
  });
}
