const get = id => document.getElementById(id);
const video = get('video');
const canvas = get('view');
const context = canvas.getContext('2d');
const start = get('start');
const stop = get('stop');
const capture = get('capture');
const status = get('status');
const propButtons = document.querySelectorAll('[data-prop]');
const props = new Set();
let camera;
let detectorPromise;
let version = 0;
let animation = 0;
let pose = null;
let photoUrl;

const hat = new Path2D('M-52 3 Q-48-73-5-86 Q24-98 61-49 Q40-57 29-45 L48 3 Z');
const beard = new Path2D('M-50-11 Q-42-23-30-7 Q-20 3-10-5 Q0-11 10-5 Q20 3 30-7 Q42-23 50-11 Q53 12 36 22 Q31 43 13 44 Q0 57-13 44 Q-31 43-36 22 Q-53 12-50-11 Z');

function ellipse(x, y, rx, ry, color) {
  context.beginPath();
  context.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
  context.fillStyle = color;
  context.fill();
}

function drawHat() {
  context.fillStyle = '#bf263c';
  context.fill(hat);
  ellipse(62, -48, 12, 12, '#fffbf3');
  context.beginPath();
  context.roundRect(-55, -6, 110, 17, 8);
  context.fill();
}

function drawBeard() {
  context.fillStyle = '#e4e8ea';
  context.fill(beard);
  context.save();
  context.translate(0, -3);
  context.scale(.95, .91);
  context.fillStyle = '#fffdf7';
  context.fill(beard);
  context.restore();
}

function drawNose() {
  ellipse(0, 0, 13, 10, '#ca213b');
  ellipse(-4, -4, 4, 2.5, '#ff8b8d');
}

function drawAntlers() {
  context.lineCap = 'round';
  context.lineJoin = 'round';
  for (const side of [-1, 1]) {
    context.save();
    context.scale(side, 1);
    context.strokeStyle = '#7a472d';
    context.lineWidth = 8;
    context.stroke(new Path2D('M30 1 Q40-18 47-45 L53-73 M44-38 L26-54 L21-69 M47-45 L66-54 L71-67'));
    context.lineWidth = 3;
    context.strokeStyle = '#ab7850';
    context.stroke(new Path2D('M31-1 Q40-18 47-45 L53-71'));
    context.restore();
  }
}

const accessories = [
  { id: 'antlers', anchor: 'head', draw: drawAntlers },
  { id: 'hat', anchor: 'head', draw: drawHat },
  { id: 'beard', anchor: 'jaw', draw: drawBeard },
  { id: 'nose', anchor: 'nose', draw: drawNose }
];

function facePose(points) {
  const point = index => ({ x: (1 - points[index].x) * canvas.width, y: points[index].y * canvas.height });
  const leftEye = point(263);
  const rightEye = point(33);
  const forehead = point(10);
  const chin = point(152);
  const leftSide = point(454);
  const rightSide = point(234);
  const angle = Math.atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x);
  const width = Math.hypot(rightSide.x - leftSide.x, rightSide.y - leftSide.y);
  const height = Math.hypot(chin.x - forehead.x, chin.y - forehead.y);
  return {
    angle,
    scaleX: Math.max(width, height * .42) / 100,
    scaleY: height / 112,
    head: forehead,
    jaw: chin,
    nose: point(4),
    radius: Math.max(width, height)
  };
}

function drawFrame() {
  context.setTransform(-1, 0, 0, 1, canvas.width, 0);
  context.drawImage(video, 0, 0, canvas.width, canvas.height);
  context.resetTransform();
  if (!pose) return;
  for (const { id, anchor, draw } of accessories) {
    if (!props.has(id)) continue;
    context.save();
    const origin = pose[anchor];
    context.translate(origin.x, origin.y);
    context.rotate(pose.angle);
    context.scale(pose.scaleX, pose.scaleY);
    if (id === 'beard') context.translate(0, -16);
    draw();
    context.restore();
  }
}

function loadDetector() {
  if (!detectorPromise) {
    detectorPromise = import('./camera-assets/vision_bundle.mjs').then(async ({ FaceLandmarker, FilesetResolver }) => {
      const assets = await FilesetResolver.forVisionTasks('./camera-assets/wasm');
      return FaceLandmarker.createFromOptions(assets, {
        baseOptions: { modelAssetPath: './camera-assets/face_landmarker.task' },
        runningMode: 'VIDEO',
        numFaces: 1,
      });
    }).catch(error => {
      detectorPromise = null;
      throw error;
    });
  }
  return detectorPromise;
}

function stopCamera(message) {
  version += 1;
  cancelAnimationFrame(animation);
  camera?.getTracks().forEach(track => track.stop());
  camera = null;
  video.srcObject = null;
  pose = null;
  canvas.hidden = true;
  get('placeholder').hidden = false;
  start.disabled = false;
  stop.disabled = true;
  capture.disabled = true;
  if (message) status.textContent = message;
}

function trackFace(detector, runningVersion) {
  let lastFrame = -1;
  let faceWasVisible;
  function frame(now) {
    if (version !== runningVersion) return;
    if (video.readyState >= 2 && lastFrame !== video.currentTime) {
      lastFrame = video.currentTime;
      try {
        const [face] = detector.detectForVideo(video, now).faceLandmarks;
        pose = face ? facePose(face) : null;
        drawFrame();
      } catch {
        stopCamera('얼굴 추적 중 문제가 생겼어요. 카메라를 다시 켜 주세요.');
        return;
      }
      if (Boolean(pose) !== faceWasVisible) {
        faceWasVisible = Boolean(pose);
        capture.disabled = !pose;
        status.textContent = pose ? '소품을 고르고 사진을 찍어요.' : '얼굴이 화면에 보이도록 맞춰요.';
      }
    }
    animation = requestAnimationFrame(frame);
  }
  animation = requestAnimationFrame(frame);
}

start.addEventListener('click', async () => {
  if (!navigator.mediaDevices?.getUserMedia) {
    status.textContent = '카메라를 사용하려면 HTTPS 주소에서 활동을 열어요.';
    return;
  }
  const runningVersion = ++version;
  start.disabled = true;
  stop.disabled = false;
  status.textContent = '카메라 사용을 허용해 주세요.';
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 540 } }
    });
    if (version !== runningVersion) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }
    camera = stream;
    for (const track of stream.getVideoTracks()) {
      track.addEventListener('ended', () => {
        if (version === runningVersion) stopCamera('카메라 연결이 끊어졌어요.');
      }, { once: true });
    }
    video.srcObject = stream;
    await video.play();
    if (version !== runningVersion) return;
    status.textContent = '얼굴 추적을 준비하고 있어요.';
    const detector = await loadDetector();
    if (version !== runningVersion) return;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.hidden = false;
    get('placeholder').hidden = true;
    trackFace(detector, runningVersion);
  } catch (error) {
    if (version !== runningVersion) return;
    const message = error.name === 'NotAllowedError' ? '브라우저에서 카메라 사용을 허용하고 다시 켜 주세요.'
      : error.name === 'NotFoundError' ? '연결된 카메라를 찾을 수 없어요.'
      : '카메라 또는 얼굴 추적을 시작할 수 없어요. 연결을 확인하고 다시 시도해 주세요.';
    stopCamera(message);
  }
});
stop.addEventListener('click', () => stopCamera('카메라를 껐어요.'));

function toggleProp(button) {
  const id = button.dataset.prop;
  if (props.has(id)) props.delete(id);
  else props.add(id);
  button.setAttribute('aria-pressed', String(props.has(id)));
}

for (const button of propButtons) {
  let origin;
  let ghost;
  let dragged = false;
  function clearDrag() {
    origin = null;
    ghost?.remove();
    ghost = null;
  }
  button.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    dragged = false;
    origin = { x: event.clientX, y: event.clientY, id: event.pointerId };
    button.setPointerCapture(event.pointerId);
  });
  button.addEventListener('pointermove', event => {
    if (origin?.id !== event.pointerId) return;
    if (!ghost && Math.hypot(event.clientX - origin.x, event.clientY - origin.y) >= 8) {
      dragged = true;
      ghost = document.createElement('span');
      ghost.className = 'ghost';
      ghost.textContent = button.textContent.trim();
      ghost.setAttribute('aria-hidden', 'true');
      document.body.append(ghost);
    }
    if (!ghost) return;
    ghost.style.left = event.clientX + 'px';
    ghost.style.top = event.clientY + 'px';
  });
  button.addEventListener('pointerup', event => {
    if (origin?.id !== event.pointerId) return;
    clearDrag();
    if (!dragged) return;
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * canvas.width / rect.width;
    const y = (event.clientY - rect.top) * canvas.height / rect.height;
    if (pose && document.elementFromPoint(event.clientX, event.clientY) === canvas
      && Math.hypot(x - pose.nose.x, y - pose.nose.y) < pose.radius) {
      props.add(button.dataset.prop);
      button.setAttribute('aria-pressed', 'true');
    } else {
      status.textContent = '카메라에 얼굴을 맞추고 얼굴 위에 소품을 놓아요.';
    }
  });
  button.addEventListener('lostpointercapture', clearDrag);
  button.addEventListener('click', event => {
    if (!dragged || event.detail === 0) toggleProp(button);
    dragged = false;
  });
}

capture.addEventListener('click', () => {
  if (!pose) return;
  drawFrame();
  canvas.toBlob(blob => {
    if (!blob) return;
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    photoUrl = URL.createObjectURL(blob);
    get('snapshot').src = photoUrl;
    get('save').href = photoUrl;
    get('photo').hidden = false;
    status.textContent = '사진을 찍었어요. 아래에서 저장할 수 있어요.';
  }, 'image/png');
});

window.addEventListener('pagehide', () => {
  stopCamera();
  if (photoUrl) URL.revokeObjectURL(photoUrl);
  photoUrl = null;
  get('photo').hidden = true;
});
