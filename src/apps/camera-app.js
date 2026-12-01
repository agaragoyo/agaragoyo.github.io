// 방에 놓은 디카의 포토부스. 사용자가 카메라를 켜고, 촬영한 사진은 PNG로 내려받는다.
// 사진은 창 안에만 둔다. 미리 보기와 사진은 좌우를 뒤집고 가운데를 자른 같은 4:3 화면이다.
import { h } from '../util.js';
import { prime, play } from '../sound.js';

const W = 1280;
const H = 960;
const FRAMES = [['none', '프레임 없음'], ['pink', '분홍'], ['blue', '하늘'], ['film', '필름']];

function paintFrame(g, frame) {
  if (frame === 'none') return;
  const film = frame === 'film';
  g.save();
  g.strokeStyle = { pink: '#ffd8e6', blue: '#d8edff', film: '#252534' }[frame];
  g.lineWidth = film ? 72 : 48;
  g.strokeRect(0, 0, W, H);
  g.fillStyle = film ? '#fff6de' : '#fff';
  if (film) {
    for (let y = 30; y < H; y += 80) {
      g.fillRect(8, y, 18, 34);
      g.fillRect(W - 26, y, 18, 34);
    }
  } else {
    for (const [x, y] of [[44, 44], [W - 44, 44], [44, H - 44], [W - 44, H - 44]]) {
      g.fillRect(x - 20, y - 6, 40, 12);
      g.fillRect(x - 6, y - 20, 12, 40);
    }
  }
  g.restore();
}

export function openCameraApp(os, app) {
  os.hideToast?.();
  return os.wm.open({
    key: app.id, app, title: '디카', width: 640, height: 650,
    build(body, win) {
      body.classList.add('camera-app');
      let stream = null;
      let raw = null;
      let turn = 0;
      let closed = false;
      let starting = false;
      const urls = new Set();
      const video = h('video', { className: 'camera-video', autoplay: true, playsInline: true, muted: true, hidden: true });
      video.muted = true;
      const photo = h('canvas', { className: 'camera-photo', hidden: true, 'aria-label': '촬영한 사진' });
      const frame = h('canvas', { className: 'camera-frame', 'aria-hidden': 'true' });
      for (const c of [photo, frame]) { c.width = W; c.height = H; }
      const placeholder = h('p', { className: 'camera-placeholder' }, '카메라를 켜서 촬영해 보세요.');
      const status = h('p', { className: 'meta camera-status', role: 'status' }, '카메라를 켜기 전에는 웹캠을 사용하지 않습니다.');
      const picker = h('select', { 'aria-label': '사진 프레임', onchange: redraw },
        FRAMES.map(([value, text]) => h('option', { value }, text)));
      const on = h('button', { type: 'button', className: 'btn', onclick: start }, '카메라 켜기');
      const shutter = h('button', { type: 'button', className: 'btn', disabled: true, onclick: shoot }, '사진 찍기');
      const save = h('button', { type: 'button', className: 'btn', disabled: true, onclick: download }, '사진을 PNG로 내려받기');

      function redraw() {
        const g = frame.getContext('2d');
        g.clearRect(0, 0, W, H);
        paintFrame(g, picker.value);
        if (raw) {
          const p = photo.getContext('2d');
          p.clearRect(0, 0, W, H);
          p.drawImage(raw, 0, 0);
          paintFrame(p, picker.value);
        }
      }

      function controls() {
        on.disabled = starting || !!stream;
        on.textContent = raw ? '다시 촬영하기' : '카메라 켜기';
        shutter.disabled = !stream || video.readyState < 2;
        save.disabled = !raw || starting;
      }

      function stopCamera() {
        const current = stream;
        stream = null;
        for (const track of current?.getTracks() || []) track.stop();
        video.srcObject = null;
        video.hidden = true;
        placeholder.hidden = !!raw;
        controls();
      }

      async function start() {
        if (starting || stream) return;
        const my = ++turn;
        starting = true;
        controls();
        status.textContent = '카메라를 켜는 중입니다.';
        try {
          if (!navigator.mediaDevices?.getUserMedia) throw new Error('unsupported');
          const got = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: W }, height: { ideal: H } } });
          // 권한을 기다리는 사이 창을 닫거나 화면을 떠났으면 늦게 켜진 카메라도 끈다.
          if (closed || my !== turn) { got.getTracks().forEach(t => t.stop()); return; }
          stream = got;
          for (const track of got.getVideoTracks()) track.addEventListener('ended', () => {
            if (stream !== got || closed) return;
            stopCamera();
            status.textContent = '카메라 연결이 끊겼습니다. 연결을 확인한 뒤 다시 켜 주세요.';
          }, { once: true });
          video.srcObject = got;
          video.hidden = false;
          photo.hidden = true;
          placeholder.hidden = true;
          await video.play();
          if (closed || my !== turn) return;
          raw = null;
          status.textContent = '프레임을 고른 뒤 사진 찍기를 눌러 주세요.';
        } catch (err) {
          if (closed || my !== turn) return;
          stopCamera();
          photo.hidden = !raw;
          status.textContent = ({
            NotAllowedError: '카메라 사용이 허용되지 않았습니다. 브라우저의 카메라 권한을 확인한 뒤 다시 켜 주세요.',
            NotFoundError: '연결된 카메라를 찾지 못했습니다. 카메라를 연결한 뒤 다시 켜 주세요.',
            NotReadableError: '카메라를 켜지 못했습니다. 다른 프로그램에서 사용 중인지 확인해 주세요.',
          })[err.name] || '카메라를 켜지 못했습니다. 크롬이나 엣지에서 카메라 권한을 확인해 주세요.';
        } finally {
          if (!closed && my === turn) { starting = false; controls(); }
        }
      }

      function shoot() {
        if (!stream || video.readyState < 2 || !video.videoWidth || !video.videoHeight) return;
        prime('use-camera');
        raw = document.createElement('canvas');
        raw.width = W;
        raw.height = H;
        const g = raw.getContext('2d');
        const sw = Math.min(video.videoWidth, video.videoHeight * W / H);
        const sh = sw * H / W;
        g.translate(W, 0);
        g.scale(-1, 1);
        g.drawImage(video, (video.videoWidth - sw) / 2, (video.videoHeight - sh) / 2, sw, sh, 0, 0, W, H);
        redraw();
        stopCamera();
        photo.hidden = false;
        play('use-camera');
        status.textContent = '사진을 촬영했습니다. 창을 닫기 전에 PNG로 내려받아 주세요.';
      }

      function download() {
        if (!raw) return;
        save.disabled = true;
        photo.toBlob(blob => {
          if (closed) return;
          save.disabled = false;
          if (!blob) { status.textContent = '사진 파일을 만들지 못했습니다. 다시 촬영해 주세요.'; return; }
          const url = URL.createObjectURL(blob);
          urls.add(url);
          const a = h('a', { href: url, download: `agarago-photo-${Date.now()}.png` });
          document.body.append(a);
          a.click();
          a.remove();
          setTimeout(() => { URL.revokeObjectURL(url); urls.delete(url); }, 30000);
        }, 'image/png');
      }

      function pause() {
        if (!document.hidden && !win.el.hidden) return;
        const wasOn = !!stream || starting;
        ++turn;
        starting = false;
        stopCamera();
        if (wasOn) status.textContent = '카메라가 꺼졌습니다. 다시 켜서 촬영해 주세요.';
      }
      const observer = new MutationObserver(pause);
      observer.observe(win.el, { attributes: true, attributeFilter: ['hidden'] });
      document.addEventListener('visibilitychange', pause);
      body.append(
        h('div', { className: 'camera-screen' }, video, photo, placeholder, frame),
        h('label', { className: 'camera-frame-picker' }, '프레임 ', picker),
        h('div', { className: 'camera-actions' }, on, shutter, save), status);
      redraw();
      return () => {
        closed = true;
        ++turn;
        stopCamera();
        raw = null;
        photo.width = frame.width = 0;
        observer.disconnect();
        document.removeEventListener('visibilitychange', pause);
        for (const url of urls) URL.revokeObjectURL(url);
        urls.clear();
      };
    },
  });
}
