const get = id => document.getElementById(id);
const board = get('board');
const choices = get('choices');
const instruction = get('instruction');
const feedback = get('feedback');
const sizes = ['큰 눈덩이', '중간 눈덩이', '작은 눈덩이'];
const animals = [
  { label: '토끼', print: '🐇' }, { label: '새', print: '🐦' }, { label: '여우', print: '🦊' },
];
const patterns = [[0, 1], [0, 1, 1], [0, 1, 2]];
const targets = [
  { label: '왼쪽 파란 과녁', color: '#165caf' },
  { label: '가운데 빨간 과녁', color: '#c82e3b' },
  { label: '오른쪽 노란 과녁', color: '#b86b04' },
];
const missions = [{ target: 0, goal: 2 }, { target: 1, goal: 3 }, { target: 2, goal: 1 }];
const clothing = [
  { label: '빨간 모자', part: 'hat', color: '#d1384f', icon: '🎩' },
  { label: '보라 모자', part: 'hat', color: '#7546ab', icon: '🎩' },
  { label: '초록 목도리', part: 'scarf', color: '#218766', icon: '🧣' },
  { label: '파란 목도리', part: 'scarf', color: '#2879af', icon: '🧣' },
  { label: '노란 단추', part: 'buttons', color: '#efae28', icon: '🟡' },
  { label: '분홍 단추', part: 'buttons', color: '#e66d99', icon: '🟣' },
];
const landscape = new Image();
landscape.src = 'snow-playground.webp';
let mode = 'build';
let selected, count, round, armed, patternIndex, outfit, showingHint;
let audio;
let scene;

function button(label, className, action) {
  const element = document.createElement('button');
  element.type = 'button';
  element.textContent = label;
  if (className) element.className = className;
  if (action) element.addEventListener('click', action);
  return element;
}

function sound() {
  if (get('sound').getAttribute('aria-pressed') !== 'true' || !window.AudioContext) return;
  audio ||= new AudioContext();
  audio.resume().catch(() => {});
  const tone = audio.createOscillator();
  const level = audio.createGain();
  const now = audio.currentTime;
  tone.frequency.setValueAtTime(430, now);
  tone.frequency.exponentialRampToValueAtTime(190, now + .12);
  level.gain.setValueAtTime(.11, now);
  level.gain.exponentialRampToValueAtTime(.001, now + .16);
  tone.connect(level).connect(audio.destination);
  tone.start(now);
  tone.stop(now + .17);
}

function reset() {
  selected = null;
  count = 0;
  round = 0;
  armed = false;
  patternIndex = 0;
  outfit = {};
  showingHint = false;
  render();
  feedback.textContent = '';
}

function render(focus) {
  board.replaceChildren();
  choices.replaceChildren();
  board.dataset.mode = mode;
  get('save').hidden = mode !== 'build' || count !== 3;
  get('hint').hidden = (mode === 'build' && count === 3)
    || (mode === 'tracks' && count === 6)
    || (mode === 'throw' && count === missions[round].goal);
  if (mode === 'build') renderBuild();
  else if (mode === 'throw') renderThrow();
  else renderTracks();
  if (focus) document.querySelector(focus)?.focus();
}

function placeBall(size, slot) {
  if (mode !== 'build' || count === 3 || size === null) {
    feedback.textContent = '먼저 눈덩이를 골라요.';
    return;
  }
  if (size !== count || Number(slot.dataset.size) !== count) {
    feedback.textContent = '크기와 놓을 자리를 다시 살펴봐요.';
    return;
  }
  count++;
  selected = null;
  showingHint = false;
  sound();
  render(count === 3 ? '.choice' : '[data-ball]');
  feedback.textContent = count === 3 ? '눈사람을 완성했어요! 이제 꾸며 봐요.' : '잘 놓았어요. 다음 눈덩이를 골라요.';
}

function bindDrag(choice, size) {
  let start;
  let moved = false;
  let suppressClick = false;
  choice.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    start = [event.clientX, event.clientY];
    moved = false;
    suppressClick = false;
    choice.setPointerCapture(event.pointerId);
  });
  choice.addEventListener('pointermove', event => {
    if (!start) return;
    if (Math.hypot(event.clientX - start[0], event.clientY - start[1]) > 9) {
      moved = true;
      choice.style.transform = 'translate(' + (event.clientX - start[0]) + 'px,' + (event.clientY - start[1]) + 'px)';
      choice.style.zIndex = '5';
      choice.style.position = 'relative';
      choice.style.pointerEvents = 'none';
    }
  });
  const clear = () => {
    start = null;
    choice.removeAttribute('style');
  };
  choice.addEventListener('pointercancel', clear);
  choice.addEventListener('pointerup', event => {
    if (!start) return;
    const slot = moved ? document.elementFromPoint(event.clientX, event.clientY)?.closest('.slot') : null;
    suppressClick = moved;
    clear();
    if (slot) placeBall(size, slot);
  });
  choice.addEventListener('click', event => {
    if (suppressClick && event.detail) return;
    selected = size;
    for (const control of choices.querySelectorAll('[data-ball]')) {
      control.setAttribute('aria-pressed', String(control === choice));
    }
    feedback.textContent = sizes[size] + '를 골랐어요. 놓을 자리를 눌러요.';
  });
}

function renderBuild() {
  instruction.textContent = count === 3 ? '눈사람을 꾸며요' : '눈덩이를 아래부터 하나씩 놓아요';
  const stack = document.createElement('div');
  stack.className = count === 3 ? 'snow-stack complete' : 'snow-stack';
  board.append(stack);
  if (count === 3) {
    scene = document.createElement('canvas');
    scene.width = 700;
    scene.height = 750;
    scene.className = 'art';
    scene.setAttribute('role', 'img');
    scene.setAttribute('aria-label', '우리가 꾸민 눈사람');
    stack.append(scene);
    for (const item of clothing) {
      const control = button(item.icon + ' ' + item.label, 'choice', () => {
        outfit[item.part] = outfit[item.part] === item.color ? undefined : item.color;
        sound();
        render('[data-garment="' + item.color + '"]');
        feedback.textContent = outfit[item.part] ? item.label + '을 골랐어요.' : '소품을 뺐어요.';
      });
      control.dataset.garment = item.color;
      control.setAttribute('aria-pressed', String(outfit[item.part] === item.color));
      choices.append(control);
    }
    paintSnowman(scene.getContext('2d'));
    return;
  }
  for (const size of [2, 1, 0]) {
    const slot = button(size < count ? '' : ['아래', '가운데', '위'][size], 'slot', () => placeBall(selected, slot));
    slot.dataset.size = size;
    slot.classList.toggle('hint', showingHint && size === count);
    slot.classList.toggle('filled', size < count);
    slot.disabled = size < count;
    slot.setAttribute('aria-label', ['아래 자리', '가운데 자리', '위 자리'][size]);
    stack.append(slot);
  }
  for (const size of [1, 2, 0].filter(size => size >= count)) {
    const choice = button(sizes[size], 'choice');
    const snowball = document.createElement('span');
    snowball.className = 'ball-icon';
    snowball.setAttribute('aria-hidden', 'true');
    choice.prepend(snowball);
    choice.dataset.ball = size;
    choice.setAttribute('aria-pressed', String(selected === size));
    choice.classList.toggle('hint', showingHint && size === count);
    bindDrag(choice, size);
    choices.append(choice);
  }
}

function paintSnowman(ctx) {
  const circle = (x, y, radius, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  ctx.save();
  ctx.translate(350, 0);
  ctx.strokeStyle = '#704935';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-110, 365);
  ctx.lineTo(-235, 240);
  ctx.moveTo(110, 365);
  ctx.lineTo(235, 240);
  ctx.stroke();
  for (const [y, r] of [[545, 172], [365, 133], [195, 105]]) {
    const tint = ctx.createRadialGradient(-38, y - 50, 10, 0, y, r);
    tint.addColorStop(0, '#fff');
    tint.addColorStop(.72, '#f3fcff');
    tint.addColorStop(1, '#abd4e8');
    circle(0, y, r, tint);
  }
  circle(-33, 177, 10, '#16344c');
  circle(33, 177, 10, '#16344c');
  ctx.fillStyle = '#e7771b';
  ctx.beginPath();
  ctx.moveTo(-7, 191);
  ctx.lineTo(59, 210);
  ctx.lineTo(-7, 221);
  ctx.fill();
  ctx.strokeStyle = '#1c3448';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 219, 28, .25, Math.PI - .25);
  ctx.stroke();
  if (outfit.hat) {
    ctx.fillStyle = outfit.hat;
    ctx.fillRect(-68, 39, 136, 66);
    ctx.fillRect(-102, 100, 204, 24);
  }
  if (outfit.scarf) {
    ctx.fillStyle = outfit.scarf;
    ctx.fillRect(-97, 262, 194, 37);
    ctx.fillRect(38, 284, 44, 86);
  }
  for (const y of [327, 372, 419]) circle(0, y, 12, outfit.buttons || '#2e526d');
  ctx.restore();
}

function renderThrow() {
  const mission = missions[round];
  const done = count === mission.goal;
  instruction.textContent = done ? '과녁에 모두 맞혔어요!' : targets[mission.target].label + '에 ' + mission.goal + '번 던져요';
  const grid = document.createElement('div');
  grid.className = 'targets';
  for (const [index, target] of targets.entries()) {
    const control = button('', 'target', () => throwBall(index, control));
    control.setAttribute('aria-label', target.label);
    control.style.setProperty('--target', target.color);
    control.classList.toggle('hint', showingHint && index === mission.target);
    const ring = document.createElement('span');
    ring.className = 'bullseye';
    const stars = document.createElement('span');
    stars.className = 'stars';
    stars.textContent = index === mission.target ? '★'.repeat(count) + '☆'.repeat(mission.goal - count) : '';
    stars.setAttribute('aria-hidden', 'true');
    control.append(ring, target.label, stars);
    grid.append(control);
  }
  board.append(grid);
  if (done) {
    choices.append(button('다음 과녁', 'choice', () => {
      round = (round + 1) % missions.length;
      count = 0;
      render('.launch');
      feedback.textContent = '';
    }));
    return;
  }
  const launch = button('눈덩이', 'launch', () => {
    armed = true;
    launch.setAttribute('aria-pressed', 'true');
    feedback.textContent = '이제 과녁을 눌러요.';
  });
  launch.setAttribute('aria-pressed', String(armed));
  launch.classList.toggle('hint', showingHint && !armed);
  board.append(launch);
}

function throwBall(index, target) {
  const mission = missions[round];
  if (count === mission.goal) return;
  if (!armed) {
    feedback.textContent = '먼저 아래의 눈덩이를 눌러요.';
    return;
  }
  if (index !== mission.target) {
    feedback.textContent = '안내와 같은 과녁을 찾아봐요.';
    return;
  }
  const start = board.querySelector('.launch').getBoundingClientRect();
  const end = target.querySelector('.bullseye').getBoundingClientRect();
  const dx = end.x + (end.width - start.width) / 2 - start.x;
  const dy = end.y + (end.height - start.height) / 2 - start.y;
  armed = false;
  showingHint = false;
  count++;
  sound();
  render(count === mission.goal ? '#choices button' : '.launch');
  feedback.textContent = count + '번 맞혔어요!';
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const ball = document.createElement('span');
  ball.className = 'projectile';
  board.append(ball);
  const animation = ball.animate([
    { transform: 'translateX(-50%)' },
    { transform: 'translate(calc(-50% + ' + dx + 'px), ' + dy + 'px) scale(.32)', opacity: .35 },
  ], { duration: 330, easing: 'ease-out' });
  animation.onfinish = () => ball.remove();
}

function renderTracks() {
  const pattern = patterns[patternIndex];
  instruction.textContent = count === 6 ? '발자국 길을 완성했어요!' : '같은 순서로 발자국 길을 이어 봐요';
  const example = document.createElement('div');
  example.className = 'examples';
  example.setAttribute('aria-label', '보기: ' + pattern.map(index => animals[index].label).join(', '));
  example.textContent = pattern.map(index => animals[index].print).join('　');
  const grid = document.createElement('div');
  grid.className = 'tracks';
  for (let i = 0; i < 6; i++) {
    const animal = animals[pattern[i % pattern.length]];
    const slot = button(i < count ? animal.print : '·', 'track', () => placeTrack(i));
    slot.dataset.track = i;
    slot.disabled = i < count;
    slot.classList.toggle('filled', i < count);
    slot.classList.toggle('hint', showingHint && i === count);
    slot.setAttribute('aria-label', (i + 1) + '번째 ' + (i < count ? animal.label + ' 발자국' : '빈 자리'));
    grid.append(slot);
  }
  board.append(example, grid);
  if (count === 6) {
    choices.append(button('다음 규칙', 'choice', () => {
      patternIndex = (patternIndex + 1) % patterns.length;
      count = 0;
      selected = null;
      render('[data-animal]');
      feedback.textContent = '';
    }));
    return;
  }
  for (const index of new Set(pattern)) {
    const animal = animals[index];
    const control = button(animal.print + ' ' + animal.label, 'choice', () => {
      selected = index;
      render('[data-animal="' + index + '"]');
      feedback.textContent = animal.label + '를 골랐어요. 다음 자리를 눌러요.';
    });
    control.dataset.animal = index;
    control.setAttribute('aria-pressed', String(index === selected));
    control.classList.toggle('hint', showingHint && index === pattern[count % pattern.length]);
    choices.append(control);
  }
}

function placeTrack(index) {
  const pattern = patterns[patternIndex];
  if (selected === null) {
    feedback.textContent = '먼저 놓을 동물을 골라요.';
    return;
  }
  if (index !== count || selected !== pattern[count % pattern.length]) {
    feedback.textContent = '보기의 순서와 다음 자리를 다시 살펴봐요.';
    return;
  }
  count++;
  selected = null;
  showingHint = false;
  sound();
  render('#choices button');
  feedback.textContent = count === 6 ? '같은 규칙을 끝까지 이어 놓았어요.' : '잘 놓았어요!';
}

for (const control of document.querySelectorAll('[data-mode]')) {
  control.addEventListener('click', () => {
    if (mode === control.dataset.mode) return;
    mode = control.dataset.mode;
    for (const tab of document.querySelectorAll('nav [data-mode]')) {
      tab.setAttribute('aria-pressed', String(tab === control));
    }
    reset();
  });
}
get('hint').addEventListener('click', () => {
  showingHint = !showingHint;
  render();
  feedback.textContent = showingHint ? '주황색 테두리를 살펴봐요.' : '';
});
get('reset').addEventListener('click', reset);
get('sound').addEventListener('click', event => {
  const control = event.currentTarget;
  control.setAttribute('aria-pressed', String(control.getAttribute('aria-pressed') !== 'true'));
  sound();
});
if (document.fullscreenEnabled) {
  get('fullscreen').hidden = false;
  get('fullscreen').addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      feedback.textContent = '브라우저에서 전체 화면을 열 수 없어요.';
    }
  });
}
get('save').addEventListener('click', () => {
  if (mode !== 'build' || count !== 3) return;
  const output = document.createElement('canvas');
  output.width = 1200;
  output.height = 850;
  const ctx = output.getContext('2d');
  ctx.fillStyle = '#b6dfef';
  ctx.fillRect(0, 0, output.width, output.height);
  if (landscape.naturalWidth) {
    const scale = Math.max(output.width / landscape.naturalWidth, output.height / landscape.naturalHeight);
    const width = landscape.naturalWidth * scale;
    const height = landscape.naturalHeight * scale;
    ctx.drawImage(landscape, (output.width - width) / 2, (output.height - height) / 2, width, height);
  }
  ctx.drawImage(scene, 270, 77, 660, 707);
  const link = document.createElement('a');
  link.download = '우리반-눈사람.png';
  link.href = output.toDataURL('image/png');
  link.click();
});
reset();
