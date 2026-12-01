// 미리 보기와 촬영이 같은 640×480 센서, 색 보정, 고정 입자를 거친다. 결과는 1280×960이다.
export const PHOTO_W = 1280;
export const PHOTO_H = 960;
export const CAMERA_FRAMES = [['date', '날짜 스탬프'], ['pink', '핑크 스티커'], ['blue', '파스텔 메모'], ['film', '35mm 필름']];

export function createCameraRenderer() {
  const sensor = document.createElement('canvas');
  sensor.width = 640;
  sensor.height = 480;
  const g = sensor.getContext('2d', { willReadFrequently: true });
  return (video, target) => {
    const sw = Math.min(video.videoWidth, video.videoHeight * 4 / 3);
    const sh = sw * 3 / 4;
    g.setTransform(-1, 0, 0, 1, 640, 0);
    g.drawImage(video, (video.videoWidth - sw) / 2, (video.videoHeight - sh) / 2, sw, sh, 0, 0, 640, 480);
    const pixels = g.getImageData(0, 0, 640, 480);
    const d = pixels.data;
    for (let i = 0; i < d.length; i += 4) {
      const gray = d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114;
      const grain = (((i / 4 * 13) ^ (i >> 8)) & 15) - 7;
      d[i] = ((d[i] - gray) * .86 + gray - 128) * 1.08 + 137 + grain;
      d[i + 1] = ((d[i + 1] - gray) * .86 + gray - 128) * 1.04 + 134 + grain;
      d[i + 2] = ((d[i + 2] - gray) * .86 + gray - 128) * .98 + 128 + grain;
    }
    g.putImageData(pixels, 0, 0);
    const p = target.getContext('2d');
    p.drawImage(sensor, 0, 0, PHOTO_W, PHOTO_H);
    const shade = p.createRadialGradient(640, 460, 260, 640, 480, 850);
    shade.addColorStop(0, '#352b2700');
    shade.addColorStop(1, '#352b2733');
    p.fillStyle = shade;
    p.fillRect(0, 0, PHOTO_W, PHOTO_H);
  };
}

const dateStamp = time => {
  const d = new Date(time);
  return [d.getFullYear() % 100, d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('.');
};

export function paintCameraFrame(g, frame, time) {
  g.save();
  const stamp = (x, y) => {
    g.font = 'bold 30px monospace';
    g.textAlign = 'right';
    g.fillStyle = '#392715';
    g.fillText(dateStamp(time), x + 2, y + 2);
    g.fillStyle = '#ffc074';
    g.fillText(dateStamp(time), x, y);
  };
  if (frame === 'film') {
    g.fillStyle = '#222126';
    g.fillRect(0, 0, 64, PHOTO_H);
    g.fillRect(PHOTO_W - 64, 0, 64, PHOTO_H);
    g.fillRect(0, 0, PHOTO_W, 24);
    g.fillRect(0, PHOTO_H - 24, PHOTO_W, 24);
    g.fillStyle = '#eee5c8';
    for (let y = 42; y < PHOTO_H - 32; y += 80) {
      g.fillRect(16, y, 28, 42);
      g.fillRect(PHOTO_W - 44, y, 28, 42);
    }
    stamp(PHOTO_W - 92, PHOTO_H - 48);
  } else if (frame === 'date') {
    g.strokeStyle = '#f2e6c8';
    g.lineWidth = 24;
    g.strokeRect(0, 0, PHOTO_W, PHOTO_H);
    stamp(PHOTO_W - 40, PHOTO_H - 40);
  } else {
    const pink = frame === 'pink';
    g.fillStyle = pink ? '#f8dfeb' : '#d7e5ec';
    g.fillRect(0, 0, PHOTO_W, 42);
    g.fillRect(0, 0, 42, PHOTO_H);
    g.fillRect(PHOTO_W - 42, 0, 42, PHOTO_H);
    g.fillRect(0, PHOTO_H - 112, PHOTO_W, 112);
    g.fillStyle = pink ? '#b45b7a' : '#557d97';
    for (let x = 0; x < PHOTO_W; x += 32) {
      g.fillRect(x, 0, 16, 12);
      g.fillRect(x + 16, PHOTO_H - 12, 16, 12);
    }
    g.font = 'bold 32px monospace';
    g.textAlign = 'left';
    g.fillText(pink ? 'sweet little memories' : 'one fine day', 66, PHOTO_H - 48);
    const heart = ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'];
    for (let y = 0; y < heart.length; y++) for (let x = 0; x < 7; x++) {
      if (heart[y][x] === '1') g.fillRect(66 + x * 8, 64 + y * 8, 8, 8);
    }
    stamp(PHOTO_W - 60, PHOTO_H - 48);
  }
  g.restore();
}
