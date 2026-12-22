const get = id => document.getElementById(id);
const video = get('video');
const canvas = get('view');
const stage = canvas.closest('.stage');
const context = canvas.getContext('2d');
const cameraFrame = document.createElement('canvas');
const frameContext = cameraFrame.getContext('2d', { alpha: false });
const start = get('start');
const stop = get('stop');
const capture = get('capture');
const background = get('background');
const matte = document.createElement('canvas');
const matteContext = matte.getContext('2d');
const person = document.createElement('canvas');
const personContext = person.getContext('2d');
const snow = Array.from({ length: 48 }, (_, i) => ({
  x: (i * 0.618034) % 1,
  y: (i * 0.414214) % 1,
  speed: 0.04 + (i % 7) * 0.012,
  size: 0.0015 + (i % 4) * 0.001,
}));
let winterPromise;
let winterImage;
let maskPixels;
let winterFrameTime;
let winterReady = false;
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

// The left rim is drawn in local coordinates and mirrored for the right eye.
const sunglassRim = new Path2D('M-25-13 Q-16-17-4-15 Q9-14 23-10 L22-3 Q18 1 16 9 Q12 17 0 17 Q-13 18-19 10 Q-23 4-24-5 L-26-8 Z');
const sunglassLens = new Path2D('M-20-10 Q-13-14-3-12 Q9-11 16-8 Q20-6 17 1 Q14 11 8 13 Q0 16-10 12 Q-16 10-18 3 Q-21-4-20-10 Z');
const sunglassBridge = new Path2D('M0-11 C.42-11 .46-7 .5-7 C.54-7 .58-11 1-11 L1-3 C.6-3 .57 0 .5 0 C.43 0 .4-3 0-3 Z');
const sunglassHighlight = new Path2D('M-22-11 Q-10-16 10-12 L20-10');

function drawSunglasses({ eyes, angle, scaleY }) {
  const [left, right] = eyes;
  const span = Math.hypot(right.x - left.x, right.y - left.y);
  context.save();
  context.translate(left.x, left.y);
  context.rotate(angle);
  context.scale(span, scaleY);
  context.fillStyle = '#17191b';
  context.fill(sunglassBridge);
  context.restore();

  for (const [index, eye] of eyes.entries()) {
    context.save();
    context.translate(eye.x, eye.y);
    context.rotate(angle);
    context.scale((index === 0 ? 1 : -1) * eye.width / 30, scaleY);

    const frame = context.createLinearGradient(0, -16, 0, 18);
    frame.addColorStop(0, '#494b4d');
    frame.addColorStop(0.3, '#17191b');
    frame.addColorStop(1, '#090a0c');
    context.fillStyle = frame;
    context.fill(sunglassRim);

    const tint = context.createLinearGradient(-15, -12, 13, 15);
    tint.addColorStop(0, '#626973');
    tint.addColorStop(0.38, '#454b53');
    tint.addColorStop(1, '#292e35');
    context.fillStyle = tint;
    context.fill(sunglassLens);
    context.strokeStyle = '#737679';
    context.lineWidth = 0.9;
    context.stroke(sunglassHighlight);
    ellipse(-22, -7.5, 1.7, 0.9, '#d4d5d3');
    context.restore();
  }
}

const costumeJacket = new Path2D('M-37 57 Q-59 62-76 81 L-91 96 Q-88 108-77 110 L-47 94 L-49 154 Q0 164 49 154 L47 94 L77 110 Q88 108 91 96 L76 81 Q59 62 37 57 Z');
const costumeCollar = new Path2D('M-31 55 Q0 72 31 55 L24 72 Q0 96-24 72 Z');
const costumeHelmet = new Path2D('M-61 39 C-74-15-66-73-5-76 C60-79 74-33 65 16 Q64 41 51 51 L43 40 Q53 10 46-12 C32-35-37-35-49-11 Q-55 14-43 42 L-53 52 Z');
const costumeRim = new Path2D('M-53 1 Q-65 35-42 55 Q-24 72 0 72 Q24 72 42 55 Q65 35 53 1 L45 3 Q53 29 35 48 Q21 62 0 65 Q-21 62-35 48 Q-53 29-45 3 Z');
const costumeFaceOpening = new Path2D('M-50-15 Q0-41 50-15 Q57 24 37 49 Q20 65 0 69 Q-20 65-37 49 Q-57 24-50-15 Z');
const costumeBrim = new Path2D('M-61-23 Q-11-52 60-22 L55-11 Q-2-34-57-12 Z');

function drawPororo({ eyes, angle, scaleX, scaleY }, winterBackground) {
  const [left, right] = eyes;
  context.save();
  context.translate((left.x + right.x) / 2, (left.y + right.y) / 2);
  context.rotate(angle);
  context.scale(scaleX, scaleY);

  if (winterBackground) {
    context.save();
    context.clip(costumeFaceOpening);
    context.resetTransform();
    context.drawImage(cameraFrame, 0, 0);
    context.restore();
  }

  const jacket = context.createLinearGradient(-45, 59, 47, 156);
  jacket.addColorStop(0, '#16aaf0');
  jacket.addColorStop(1, '#005395');
  context.fillStyle = jacket;
  context.fill(costumeJacket);
  ellipse(-88, 101, 10, 12, '#f6a21b');
  ellipse(88, 101, 10, 12, '#f6a21b');
  context.fillStyle = '#ec8610';
  context.fill(costumeCollar);
  context.strokeStyle = '#72c5f0';
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(0, 89);
  context.lineTo(0, 153);
  context.stroke();

  context.fillStyle = '#0d5b94';
  context.fill(costumeRim);
  const shell = context.createLinearGradient(-17, -74, 23, 48);
  shell.addColorStop(0, '#fff477');
  shell.addColorStop(0.48, '#ffd72f');
  shell.addColorStop(1, '#d9950b');
  context.fillStyle = shell;
  context.fill(costumeHelmet);
  context.fillStyle = '#ffde38';
  context.fill(costumeBrim);
  context.fillStyle = '#1664a3';
  context.fillRect(-18, -73, 36, 29);
  context.font = 'bold 25px sans-serif';
  context.textAlign = 'center';
  context.lineWidth = 2;
  context.strokeStyle = '#fff5d7';
  context.strokeText('P', 0, -51);
  context.fillStyle = '#f88513';
  context.fillText('P', 0, -51);
  context.restore();

  // Position each open goggle rim around its own eye as the head turns.
  context.save();
  context.translate(left.x, left.y);
  context.rotate(angle);
  const eyeSpan = Math.hypot(right.x - left.x, right.y - left.y);
  context.fillStyle = '#b95012';
  const leftRim = left.width * 24 / 30;
  const rightRim = right.width * 24 / 30;
  const strap = 9 * scaleX;
  context.fillRect(-leftRim - strap, -4 * scaleY, strap, 8 * scaleY);
  context.fillRect(eyeSpan + rightRim, -4 * scaleY, strap, 8 * scaleY);
  context.fillRect(leftRim, -4 * scaleY, Math.max(0, eyeSpan - leftRim - rightRim), 8 * scaleY);
  context.restore();
  for (const eye of eyes) {
    context.save();
    context.translate(eye.x, eye.y);
    context.rotate(angle);
    context.scale(eye.width / 30, scaleY);
    context.beginPath();
    context.ellipse(0, 0, 24, 23, 0, 0, Math.PI * 2);
    context.strokeStyle = '#ba4d08';
    context.lineWidth = 8;
    context.stroke();
    context.strokeStyle = '#ff9618';
    context.lineWidth = 5;
    context.stroke();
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
  const point = index => ({ x: points[index].x * canvas.width, y: points[index].y * canvas.height });
  const leftEye = point(33);
  const rightEye = point(263);
  const eyes = [[leftEye, point(133)], [rightEye, point(362)]].map(([outer, inner]) => ({
    x: (outer.x + inner.x) / 2,
    y: (outer.y + inner.y) / 2,
    width: Math.hypot(outer.x - inner.x, outer.y - inner.y),
  }));
  const forehead = point(10);
  const chin = point(152);
  const leftSide = point(234);
  const rightSide = point(454);
  const angle = Math.atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x);
  const width = Math.hypot(rightSide.x - leftSide.x, rightSide.y - leftSide.y);
  const height = Math.hypot(chin.x - forehead.x, chin.y - forehead.y);
  return {
    angle,
    eyes,
    scaleX: Math.max(width, height * .42) / 100,
    scaleY: height / 112,
    head: forehead,
    jaw: chin,
    nose: point(4),
  };
}

function drawFrame() {
  const winterBackground = winterReady && background.getAttribute('aria-pressed') === 'true';
  const costume = pose && props.has('pororo');
  if (winterBackground) {
    drawWinterScene();
    if (!costume) context.drawImage(person, 0, 0);
  } else {
    context.drawImage(cameraFrame, 0, 0);
  }
  if (!pose) return;
  if (costume) {
    drawPororo(pose, winterBackground);
    return;
  }
  if (props.has('sunglasses')) drawSunglasses(pose);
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

function drawWinterScene() {
  const { width, height } = canvas;
  const scale = Math.max(width / winterImage.width, height / winterImage.height);
  const imageWidth = winterImage.width * scale;
  const imageHeight = winterImage.height * scale;
  // Keep the snowman in view on narrow camera frames.
  context.drawImage(winterImage, (width - imageWidth) * 0.1, (height - imageHeight) / 2,
    imageWidth, imageHeight);
  context.fillStyle = 'rgba(255, 255, 255, 0.78)';
  context.beginPath();
  for (const flake of snow) {
    const x = (flake.x * width + Math.sin(winterFrameTime * 0.7 + flake.y * 12) * width * 0.025);
    const y = ((flake.y + winterFrameTime * flake.speed) % 1) * height;
    const radius = flake.size * Math.min(width, height);
    context.moveTo(x + radius, y);
    context.arc(x, y, radius, 0, Math.PI * 2);
  }
  context.fill();
}

function updateWinterFrame(segmenter, now) {
  winterReady = false;
  segmenter.segmentForVideo(cameraFrame, now, ({ confidenceMasks }) => {
    const mask = confidenceMasks.at(-1);
    if (!mask) return;
    if (!maskPixels || matte.width !== mask.width || matte.height !== mask.height) {
      matte.width = mask.width;
      matte.height = mask.height;
      maskPixels = matteContext.createImageData(mask.width, mask.height);
    }
    const confidence = mask.getAsFloat32Array();
    for (let i = 0; i < confidence.length; i++) {
      maskPixels.data[i * 4 + 3] = (confidence[i] - 0.25) * 637.5;
    }
    matteContext.putImageData(maskPixels, 0, 0);
    if (person.width !== canvas.width || person.height !== canvas.height) {
      person.width = canvas.width;
      person.height = canvas.height;
    }
    personContext.globalCompositeOperation = 'copy';
    personContext.drawImage(cameraFrame, 0, 0);
    personContext.globalCompositeOperation = 'destination-in';
    personContext.drawImage(matte, 0, 0, person.width, person.height);
    winterFrameTime = now / 1000;
    winterReady = true;
  });
}

function loadWinterScene() {
  if (!winterPromise) {
    const image = new Image();
    image.src = './camera-assets/winter-background.webp';
    winterPromise = image.decode().then(async () => {
      const { ImageSegmenter, FilesetResolver } = await import('./camera-assets/vision_bundle.mjs');
      const assets = await FilesetResolver.forVisionTasks('./camera-assets/wasm');
      const segmenter = await ImageSegmenter.createFromOptions(assets, {
        baseOptions: { modelAssetPath: './camera-assets/selfie_segmenter.tflite' },
        runningMode: 'VIDEO',
        outputConfidenceMasks: true,
      });
      winterImage = image;
      return segmenter;
    }).catch(error => {
      winterPromise = null;
      throw error;
    });
  }
  return winterPromise;
}

function winterUnavailable() {
  winterReady = false;
  background.disabled = true;
  background.textContent = '눈사람 배경을 불러오지 못했어요';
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
  video.hidden = true;
  pose = null;
  winterReady = false;
  canvas.hidden = true;
  stage.classList.remove('tracking', 'drop-ready');
  get('placeholder').hidden = false;
  start.disabled = false;
  stop.disabled = true;
  capture.disabled = true;
  if (message) status.textContent = message;
}

function trackFace(detector, segmenter, runningVersion) {
  let lastFrame = -1;
  let faceWasVisible;
  function frame(now) {
    if (version !== runningVersion) return;
    if (video.readyState >= 2 && lastFrame !== video.currentTime) {
      lastFrame = video.currentTime;
      try {
        if (cameraFrame.width !== video.videoWidth || cameraFrame.height !== video.videoHeight) {
          cameraFrame.width = canvas.width = video.videoWidth;
          cameraFrame.height = canvas.height = video.videoHeight;
        }
        // Use the same mirrored pixels for inference, preview and photography.
        frameContext.setTransform(-1, 0, 0, 1, cameraFrame.width, 0);
        frameContext.drawImage(video, 0, 0);
        const [face] = detector.detectForVideo(cameraFrame, now).faceLandmarks;
        pose = face ? facePose(face) : null;
        if (segmenter && background.getAttribute('aria-pressed') === 'true') {
          try {
            updateWinterFrame(segmenter, now);
          } catch {
            segmenter = null;
            winterUnavailable();
          }
        }
        drawFrame();
      } catch {
        stopCamera('얼굴 추적 중 문제가 생겼어요. 카메라를 다시 켜 주세요.');
        return;
      }
      if (Boolean(pose) !== faceWasVisible) {
        faceWasVisible = Boolean(pose);
        capture.disabled = !pose;
        status.textContent = pose ? '얼굴을 찾았어요. 소품을 고르거나 사진을 찍어요.'
          : '얼굴이 화면에 보이도록 맞춰요. 고른 소품은 얼굴을 찾으면 붙어요.';
      }
    }
    animation = requestAnimationFrame(frame);
  }
  animation = requestAnimationFrame(frame);
}

function isTouchClick(event) {
  return event.pointerType === 'touch' || event.sourceCapabilities?.firesTouchEvents;
}

function bindCameraButton(button, activate) {
  let touchStart;
  button.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch' && event.isPrimary) touchStart = event;
  });
  button.addEventListener('pointercancel', () => { touchStart = null; });
  button.addEventListener('pointerup', event => {
    if (touchStart?.pointerId !== event.pointerId) return;
    const distance = Math.hypot(event.clientX - touchStart.clientX, event.clientY - touchStart.clientY);
    touchStart = null;
    if (distance < 12 && !button.disabled) activate();
  });
  button.addEventListener('click', event => {
    if (!isTouchClick(event)) activate();
  });
}

bindCameraButton(start, async () => {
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
    video.hidden = false;
    get('placeholder').hidden = true;
    await video.play();
    if (version !== runningVersion) return;
    status.textContent = '얼굴 추적을 준비하고 있어요.';
    const detector = await loadDetector();
    if (version !== runningVersion) return;
    status.textContent = '눈사람 배경을 준비하고 있어요.';
    const segmenter = await loadWinterScene().catch(() => null);
    if (version !== runningVersion) return;
    background.disabled = false;
    background.textContent = '눈사람 배경';
    if (!segmenter) winterUnavailable();
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.hidden = false;
    stage.classList.add('tracking');
    trackFace(detector, segmenter, runningVersion);
  } catch (error) {
    if (version !== runningVersion) return;
    const message = error.name === 'NotAllowedError' ? '브라우저에서 카메라 사용을 허용하고 다시 켜 주세요.'
      : error.name === 'NotFoundError' ? '연결된 카메라를 찾을 수 없어요.'
      : '카메라 또는 얼굴 추적을 시작할 수 없어요. 연결을 확인하고 다시 시도해 주세요.';
    stopCamera(message);
  }
});
bindCameraButton(stop, () => stopCamera('카메라를 껐어요.'));
bindCameraButton(background, () => {
  const enabled = background.getAttribute('aria-pressed') === 'true';
  background.setAttribute('aria-pressed', String(!enabled));
  winterReady = false;
  if (camera && !canvas.hidden) drawFrame();
});

function selectProp(button, selected) {
  const id = button.dataset.prop;
  if (selected && (id === 'pororo' || props.has('pororo'))) {
    props.clear();
    for (const other of propButtons) other.setAttribute('aria-pressed', 'false');
  }
  if (selected) props.add(id);
  else props.delete(id);
  button.setAttribute('aria-pressed', String(selected));
  if (pose) drawFrame();
  if (selected) {
    status.textContent = pose ? '소품을 붙였어요. 얼굴을 움직여 봐요.'
      : camera ? '소품을 골랐어요. 얼굴을 찾으면 붙어요.'
      : '소품을 골랐어요. 카메라를 켜면 얼굴에 붙일 수 있어요.';
  }
}

function isOverStage(event) {
  const bounds = stage.getBoundingClientRect();
  return event.clientX >= bounds.left && event.clientX <= bounds.right
    && event.clientY >= bounds.top && event.clientY <= bounds.bottom;
}

for (const button of propButtons) {
  let origin;
  let ghost;
  let dragged = false;
  function clearDrag() {
    origin = null;
    ghost?.remove();
    ghost = null;
    stage.classList.remove('drop-ready');
  }
  button.addEventListener('pointerdown', event => {
    if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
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
    stage.classList.toggle('drop-ready', isOverStage(event));
  });
  button.addEventListener('pointerup', event => {
    if (origin?.id !== event.pointerId) return;
    clearDrag();
    if (!dragged) {
      if (event.pointerType === 'touch' && button.contains(document.elementFromPoint(event.clientX, event.clientY))) {
        selectProp(button, !props.has(button.dataset.prop));
      }
      return;
    }
    if (isOverStage(event)) {
      selectProp(button, true);
    } else {
      status.textContent = '소품을 카메라 화면 안에 놓아요.';
    }
  });
  button.addEventListener('lostpointercapture', clearDrag);
  button.addEventListener('keydown', () => { dragged = false; });
  button.addEventListener('click', event => {
    if (!dragged && !isTouchClick(event)) selectProp(button, !props.has(button.dataset.prop));
    dragged = false;
  });
}

bindCameraButton(capture, () => {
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
