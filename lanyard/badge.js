const badge = document.getElementById('idLanyard');
const homepage = document.getElementById('homepage');
const taskPanel = document.getElementById('panel-tasks');
const stage = document.getElementById('idLanyardStage');
const flipButton = document.getElementById('idLanyardFlip');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const paper = '#fffaf4';
const ink = '#2b1206';
const accent = '#b7430e';
const width = 640;
const height = 900;
let controller;
let pendingScene;
let profileKey = '';
let version = 0;
let inView = false;

function loadImage(url) {
  if (!url) return Promise.resolve(null);
  return new Promise(resolve => {
    const image = new Image();
    const finish = result => {
      clearTimeout(timeout);
      image.onload = null;
      image.onerror = null;
      resolve(result);
    };
    const timeout = setTimeout(() => finish(null), 3500);
    image.crossOrigin = 'anonymous';
    image.referrerPolicy = 'no-referrer';
    image.onload = () => finish(image);
    image.onerror = () => finish(null);
    image.src = url;
  });
}

function artwork(w = width, h = height) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return [canvas, canvas.getContext('2d')];
}

function print(ctx, text, x, y, size, color = ink, weight = 700, maxWidth = width - 96) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px Inter, system-ui, sans-serif`;
  ctx.fillText(text, x, y, maxWidth);
}

function printName(ctx, name) {
  ctx.font = '800 53px Inter, system-ui, sans-serif';
  const words = name.split(/\s+/);
  let firstLine = words.shift() || '';
  while (words.length && ctx.measureText(`${firstLine} ${words[0]}`).width <= width - 96) {
    firstLine += ` ${words.shift()}`;
  }
  if (words.length) {
    print(ctx, firstLine, 48, 728, 53, ink, 800);
    print(ctx, words.join(' '), 48, 791, 53, ink, 800);
  } else {
    print(ctx, firstLine, 48, 780, 58, ink, 800);
  }
}

function frontArt(profile, portrait, logo) {
  const [canvas, ctx] = artwork();
  if (!ctx) return '';
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = accent;
  ctx.fillRect(48, 116, 36, 6);
  print(ctx, 'TSA EXTERNAL', 48, 167, 36, ink, 800);
  if (logo) ctx.drawImage(logo, 515, 104, 77, 77);

  const frame = { x: 48, y: 204, width: 544, height: 467 };
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(frame.x, frame.y, frame.width, frame.height, 22);
  ctx.clip();
  ctx.fillStyle = '#f5e5d6';
  ctx.fillRect(frame.x, frame.y, frame.width, frame.height);
  if (portrait) {
    const scale = Math.max(frame.width / portrait.width, frame.height / portrait.height);
    const w = portrait.width * scale;
    const h = portrait.height * scale;
    ctx.drawImage(portrait, frame.x + (frame.width - w) / 2, frame.y + (frame.height - h) * 0.4, w, h);
  } else {
    ctx.textAlign = 'center';
    print(ctx, profile.initials, width / 2, 519, 207, '#9a3f16', 800, frame.width - 34);
  }
  ctx.restore();

  printName(ctx, profile.name);
  print(ctx, profile.role.toUpperCase(), 48, 844, 34, accent, 800);
  ctx.fillStyle = accent;
  ctx.fillRect(0, height - 15, width, 15);
  return canvas.toDataURL('image/jpeg', 0.93);
}

function backArt(logo) {
  const [canvas, ctx] = artwork();
  if (!ctx) return '';
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, width, height);
  if (logo) ctx.drawImage(logo, 232, 177, 176, 176);
  ctx.textAlign = 'center';
  print(ctx, 'TSA External', width / 2, 441, 62, paper, 800);
  print(ctx, 'TechSystems Association', width / 2, 518, 34, '#ffd4b4');
  print(ctx, 'External Affairs Committee', width / 2, 562, 34, '#ffd4b4');
  print(ctx, 'Bicol University · Polangui', width / 2, 792, 31, paper, 600);
  ctx.fillStyle = '#ff7a1a';
  ctx.fillRect(0, height - 15, width, 15);
  return canvas.toDataURL('image/png');
}

function strapArt() {
  const [canvas, ctx] = artwork(380, 86);
  if (!ctx) return '';
  ctx.fillStyle = '#25211f';
  ctx.fillRect(0, 0, 380, 86);
  ctx.fillStyle = '#39322e';
  ctx.fillRect(0, 3, 380, 2);
  ctx.fillRect(0, 81, 380, 2);
  ctx.textAlign = 'center';
  print(ctx, 'TSA', 190, 57, 38, '#efddd0', 800, 350);
  return canvas.toDataURL('image/png');
}

function showScene(ready) {
  badge.classList.toggle('has-lanyard-scene', ready);
  flipButton.parentElement.hidden = !ready;
}

function removeScene() {
  version++;
  showScene(false);
  controller?.destroy();
  controller = undefined;
}

function canMount() {
  return homepage.classList.contains('active') && taskPanel.classList.contains('active') && !reducedMotion.matches;
}

async function syncBadge() {
  if (!canMount()) {
    profileKey = '';
    removeScene();
    return;
  }
  if (!inView) return;

  const avatar = document.getElementById('idCardAvatar');
  const profile = {
    name: document.getElementById('idCardName').textContent,
    role: document.getElementById('idCardRole').textContent,
    initials: avatar.dataset.initials || avatar.textContent,
    photo: avatar.querySelector('img')?.src || ''
  };
  const key = JSON.stringify(profile);
  if (key === profileKey) return;
  profileKey = key;
  removeScene();
  const attempt = version;

  try {
    const [portrait, logo] = await Promise.all([
      loadImage(profile.photo), loadImage(new URL('../icons/icon-192.png', import.meta.url))
    ]);
    if (version !== attempt || !canMount()) return;
    // Keep the HTML portrait if its image host does not allow WebGL textures.
    if (profile.photo && !portrait) return;
    pendingScene ||= import('./scene.js').catch(error => {
      pendingScene = undefined;
      throw error;
    });
    const { createLanyard } = await pendingScene;
    if (version !== attempt || !canMount()) return;
    controller = createLanyard(stage, {
      frontImage: frontArt(profile, portrait, logo),
      backImage: backArt(logo),
      strapImage: strapArt(),
      cardColor: paper,
      strapColor: '#25211f',
      strapWidth: 0.67,
      metal: 'silver',
      finish: 'matte',
      size: 0.69,
      strapLength: 0.34,
      damping: 0.68,
      elasticity: 0.43,
      breeze: 0,
      intro: false,
      onReady: () => { if (version === attempt) showScene(true); },
      onUnavailable: () => { if (version === attempt) removeScene(); }
    });
  } catch {
    if (version === attempt) removeScene();
  }
}

flipButton.addEventListener('click', () => controller?.flip());
badge.addEventListener('badgeprofilechange', syncBadge);
const panelObserver = new MutationObserver(syncBadge);
panelObserver.observe(homepage, { attributes: true, attributeFilter: ['class'] });
panelObserver.observe(taskPanel, { attributes: true, attributeFilter: ['class'] });
reducedMotion.addEventListener('change', syncBadge);
new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting;
  if (inView) syncBadge();
}).observe(badge);
