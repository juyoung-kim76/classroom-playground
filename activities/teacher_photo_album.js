const endpoint = 'https://isqcrxyrixfrdvppcgzz.supabase.co';
const publicKey = 'sb_publishable_fYeOZtfFuxKdsJovcaU8ew_P7-No5G3';
const storage = '/storage/v1/object';
const bucket = 'teacher-photos';
const pageSize = 30;
const get = id => document.getElementById(id);
const dialog = get('album');
const login = get('album-login');
const gallery = get('album-gallery');
const list = get('album-list');
const preview = get('album-preview');
const message = get('album-status');
let session;
let pendingPhoto;
let selectedPhoto;
let previewUrl;
let offset = 0;
let busy = false;
const uploaded = new Map();

async function request(path, options = {}) {
  const headers = new Headers(options.headers);
  headers.set('apikey', publicKey);
  if (session) headers.set('Authorization', 'Bearer ' + session.access_token);
  const response = await fetch(endpoint + path, { ...options, headers, cache: 'no-store' });
  if (!response.ok) {
    if (response.status === 401 && session) clearSession();
    throw new Error('Photo album request failed');
  }
  return response;
}

function json(method, body) {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}

function clearPreview() {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = null;
  selectedPhoto = null;
  preview.removeAttribute('src');
  get('album-download').removeAttribute('href');
  preview.hidden = true;
  get('album-preview-actions').hidden = true;
}

function clearSession() {
  session = null;
  pendingPhoto = null;
  uploaded.clear();
  login.reset();
  gallery.hidden = true;
  login.hidden = false;
  list.replaceChildren();
  clearPreview();
}

async function run(action, failure) {
  if (busy) return;
  busy = true;
  message.textContent = '처리 중이에요…';
  try {
    await action();
  } catch {
    message.textContent = failure;
  } finally {
    busy = false;
  }
}

async function loadList(append = false) {
  const response = await request(storage + '/list/' + bucket, json('POST', {
    prefix: session.user.id,
    limit: pageSize,
    offset: append ? offset : 0,
    sortBy: { column: 'name', order: 'desc' },
  }));
  const photos = await response.json();
  if (!append) {
    clearPreview();
    list.replaceChildren();
    offset = 0;
  }
  offset += photos.length;
  for (const photo of photos) {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    const date = new Date(photo.created_at);
    button.textContent = Number.isNaN(date.valueOf()) ? '사진 열기' : date.toLocaleString('ko-KR');
    button.addEventListener('click', () => run(() => openPhoto(photo.name), '사진을 열지 못했어요.'));
    item.append(button);
    list.append(item);
  }
  get('album-more').hidden = photos.length < pageSize;
  message.textContent = offset ? '사진을 선택해 주세요.' : '저장된 사진이 없어요.';
}

function objectPath(name) {
  return session.user.id + '/' + encodeURIComponent(name);
}

async function openPhoto(name) {
  const response = await request(storage + '/authenticated/' + bucket + '/' + objectPath(name));
  const blob = await response.blob();
  clearPreview();
  if (!dialog.open) return;
  selectedPhoto = name;
  previewUrl = URL.createObjectURL(blob);
  preview.src = previewUrl;
  preview.hidden = false;
  const download = get('album-download');
  download.href = previewUrl;
  download.download = '교실사진-' + name;
  get('album-preview-actions').hidden = false;
  message.textContent = '';
}

function openAlbum(photoUrl = null) {
  if (busy) return;
  pendingPhoto = photoUrl;
  get('album-upload').hidden = !pendingPhoto;
  message.textContent = '';
  dialog.showModal();
  if (session) run(() => loadList(), '목록을 불러오지 못했어요.');
}

get('album-open').addEventListener('click', () => openAlbum());
get('album-save').addEventListener('click', () => {
  const url = get('save').getAttribute('href');
  if (url) openAlbum(url);
});
dialog.addEventListener('close', () => {
  clearPreview();
  pendingPhoto = null;
  get('album-upload').hidden = true;
  login.reset();
});

login.addEventListener('submit', event => {
  event.preventDefault();
  const fields = new FormData(login);
  run(async () => {
    const email = fields.get('email');
    const password = fields.get('password');
    login.reset();
    const response = await request('/auth/v1/token?grant_type=password', json('POST', { email, password }));
    session = await response.json();
    login.hidden = true;
    gallery.hidden = false;
    try {
      await loadList();
    } catch {
      message.textContent = '로그인했지만 사진함을 열지 못했어요. 사진함 설정을 확인해 주세요.';
    }
  }, '로그인하지 못했어요. 이메일과 비밀번호를 확인해 주세요.');
});

get('album-upload').addEventListener('click', () => {
  if (!session || !pendingPhoto) return;
  const source = pendingPhoto;
  run(async () => {
    if (!uploaded.has(source)) {
      const blob = await (await fetch(source)).blob();
      const name = Date.now() + '-' + crypto.randomUUID() + '.png';
      await request(storage + '/' + bucket + '/' + objectPath(name), {
        method: 'POST', headers: { 'Content-Type': 'image/png' }, body: blob,
      });
      uploaded.set(source, name);
    }
    get('album-upload').hidden = true;
    try {
      await loadList();
      message.textContent = '사진함에 저장했어요.';
    } catch {
      message.textContent = '사진은 저장했어요. 목록은 새로고침해 주세요.';
    }
  }, '저장하지 못했어요. 사진을 다시 열어 시도하거나 이 기기에 저장해 주세요.');
});

get('album-reload').addEventListener('click', () => run(() => loadList(), '목록을 불러오지 못했어요.'));
get('album-more').addEventListener('click', () => run(() => loadList(true), '다음 사진을 불러오지 못했어요.'));
get('album-delete').addEventListener('click', () => {
  if (busy || !selectedPhoto || !confirm('사진함에서 이 사진을 삭제할까요?')) return;
  const name = selectedPhoto;
  run(async () => {
    await request(storage + '/' + bucket, json('DELETE', { prefixes: [session.user.id + '/' + name] }));
    for (const [url, filename] of uploaded) if (filename === name) uploaded.delete(url);
    clearPreview();
    try {
      await loadList();
      message.textContent = '사진을 삭제했어요.';
    } catch {
      message.textContent = '삭제했어요. 목록은 새로고침해 주세요.';
    }
  }, '삭제하지 못했어요. 다시 시도해 주세요.');
});
get('album-logout').addEventListener('click', () => {
  if (busy) return;
  clearSession();
  message.textContent = '로그아웃했어요.';
});
window.addEventListener('pagehide', clearSession);
