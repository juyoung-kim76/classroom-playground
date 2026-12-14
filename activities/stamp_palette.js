const stampPalette = [
  { name: '노랑', fill: '#f3c544' },
  { name: '초록', fill: '#39985b' },
  { name: '주황', fill: '#ee7c24' },
  { name: '보라', fill: '#8254b5' },
  { name: '분홍', fill: '#ec83b1' },
  { name: '갈색', fill: '#936042' }
].map(color => ({ ...color, shape: 'circle' }));

function pickColor(colors) {
  return colors[Math.floor(Math.random() * colors.length)];
}

function randomStampColors(previous = []) {
  const first = pickColor(stampPalette.filter(color => !previous.includes(color)));
  const remaining = stampPalette.filter(color => color !== first);
  const second = pickColor(remaining);
  return [first, second, pickColor(remaining.filter(color => color !== second))];
}
