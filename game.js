// game.js

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const bgImg = new Image();
bgImg.src = "./assets/background.jpg";

const myheroImg = new Image();
myheroImg.src = "./assets/red-one.png";
const bunnyImg = new Image();
bunnyImg.src = "./assets/Eggs_in_Nest.webp";

// timing
let lastTime = 0;

// States: chatting, returning, playing, win
let gameState = "chat";

// Physics and vertical limits
const gravity = 0.4;
const floorY = 200; // bottom "ground line"
const maxY = floorY; // cannot go below this
const minY = canvas.height * 0.73; // hero can move between minY..maxY (lower half)

const hero = {
  x: 100,
  y: maxY,
  baseY: maxY, // NEW: tracks the ground level the hero is currently on
  r: 12,
  vx: 0,
  vy: 0,
  speed: 2.2,
  jumping: false,
  color: "dodgerblue",
};

// Bunny AFTER third obstacle
const bunny = {
  x: 640,
  y: maxY,
  w: 32,
  h: 24,
  vx: 0,
  color: "white",
};

// Obstacles
const obstacles = {
  // 1st: step propeller, high in hero band
  prop1: {
    x: 230,
    y: 200, // top of hero band
    halfLength: 60,
    angle: 0,
    stepDeg: (25 * Math.PI) / 180,
    stepInterval: 2000,
    lastStep: 0,
  },
  // 2nd: continuous propeller, low in hero band
  prop2: {
    x: 420,
    y: 200,
    halfLength: 60,
    angle: 0,
    angularSpeed: (0.4 * Math.PI) / 180,
  },
  // 3rd: vertical sliders
  slider: {
    x: 560,
    w: 35,
    h: 15,
    gap: 30,
    baseY: (minY + maxY) / 2,
    range: (200 - 200) / 2 - 20,
    speed: 1.2,
    t: 0,
  },
};

// Input
const keys = new Set();
window.addEventListener("keydown", (e) => keys.add(e.code));
window.addEventListener("keyup", (e) => keys.delete(e.code));

bgImg.onload = () => requestAnimationFrame(loop);

function loop(ts) {
  const dt = ts - lastTime;
  lastTime = ts;

  update(dt);
  draw();

  requestAnimationFrame(loop);
}

// ================== UPDATE ==================

function update(dt) {
  switch (gameState) {
    case "chat":
      if (!update.chatTime) update.chatTime = 0;
      update.chatTime += dt;
      if (update.chatTime > 1500) {
        hero.vx = -hero.speed;
        bunny.vx = hero.speed;
        gameState = "runBack";
      }
      break;

    case "runBack":
      hero.x += hero.vx;
      bunny.x += bunny.vx;

      if (hero.x <= 80) hero.vx = 0;
      if (bunny.x >= 720) bunny.vx = 0;

      if (hero.vx === 0 && bunny.vx === 0) gameState = "play";
      break;

    case "play":
      handleInput();
      applyPhysics(hero);

      updateProp1(dt);
      updateProp2();
      updateSlider();
      checkHeroReachBunny();
      break;

    case "win":
      // freeze
      break;
  }
}

function handleInput() {
  // Side-to-side (Corridor)
  if (keys.has("ArrowLeft")) hero.x -= hero.speed;
  if (keys.has("ArrowRight")) hero.x += hero.speed;

  // Up/Down (Change Lanes)
  if (keys.has("ArrowUp")) {
    hero.baseY -= hero.speed * 2;
  }
  if (keys.has("ArrowDown")) {
    hero.baseY += hero.speed * 2;
  }

  // Clamp the lane movement to your allowed area
  if (hero.baseY < minY) hero.baseY = minY;
  if (hero.baseY > maxY + (maxY - minY)) hero.baseY = maxY + (maxY - minY); // Allow movement to the upper lane

  // If not in the middle of a jump arc, the hero stays at the lane level
  if (!hero.jumping) {
    hero.y = hero.baseY;
  }

  // Jump with Space
  if (keys.has("Space") && !hero.jumping) {
    hero.jumping = true;
    hero.vy = -8;
  }
}

function applyPhysics(p) {
  if (p.jumping) {
    p.vy += gravity;
    p.y += p.vy;

    // Land on the CURRENT lane level
    if (p.y >= p.baseY) {
      p.y = p.baseY;
      p.vy = 0;
      p.jumping = false;
    }
  }
}

// ============ OBSTACLE UPDATES ============

function updateProp1(dt) {
  const p = obstacles.prop1;
  p.lastStep += dt;
  if (p.lastStep >= p.stepInterval) {
    p.lastStep -= p.stepInterval;
    p.angle += p.stepDeg;
  }
  if (circleHitsPropeller(hero, p)) resetHero();
}

function updateProp2() {
  const p = obstacles.prop2;
  p.angle += p.angularSpeed;
  if (circleHitsPropeller(hero, p)) resetHero();
}

function updateSlider() {
  const s = obstacles.slider;
  s.t += s.speed;

  const offset = Math.sin(s.t * 0.02) * s.range;

  const rects = [
    { x: s.x, y: s.baseY + offset - s.h - s.gap, w: s.w, h: s.h },
    { x: s.x, y: s.baseY + offset, w: s.w, h: s.h },
    { x: s.x, y: s.baseY + offset + s.h + s.gap, w: s.w, h: s.h },
  ];

  rects.forEach((r) => {
    if (circleRect(hero, r)) resetHero();
  });
}

// ============ WIN CONDITION ============

function checkHeroReachBunny() {
  const dx = hero.x - bunny.x;
  const dy = hero.y - (bunny.y - bunny.h / 2);
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist < hero.r + bunny.w / 2) {
    gameState = "win";
  }
}

// ============ COLLISION HELPERS ============

function circleHitsPropeller(circle, p) {
  const x1 = p.x - Math.cos(p.angle) * p.halfLength;
  const y1 = p.y - Math.sin(p.angle) * p.halfLength;
  const x2 = p.x + Math.cos(p.angle) * p.halfLength;
  const y2 = p.y + Math.sin(p.angle) * p.halfLength;

  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = ((circle.x - x1) * dx + (circle.y - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const px = x1 + t * dx;
  const py = y1 + t * dy;
  const dist2 = (circle.x - px) ** 2 + (circle.y - py) ** 2;

  return dist2 < circle.r * circle.r;
}

function circleRect(circle, rect) {
  const cx = Math.max(rect.x, Math.min(circle.x, rect.x + rect.w));
  const cy = Math.max(rect.y, Math.min(circle.y, rect.y + rect.h));
  const dx = circle.x - cx;
  const dy = circle.y - cy;
  return dx * dx + dy * dy < circle.r * circle.r;
}

function resetHero() {
  hero.x = 80;
  hero.baseY = maxY; // Reset to bottom lane
  hero.y = maxY;
  hero.vx = 0;
  hero.vy = 0;
  hero.jumping = false;
}

// ================== DRAW ==================

function draw() {
  ctx.drawImage(bgImg, 0, 0, canvas.width, canvas.height);

  // hero
  ctx.drawImage(myheroImg, hero.x - hero.r, hero.y - hero.r, hero.r * 2, hero.r * 2);
  // ctx.fillStyle = hero.color;
  // ctx.beginPath();
  // ctx.arc(hero.x, hero.y, hero.r, 0, Math.PI * 2);
  // ctx.fill();

  // bunny
  ctx.drawImage(bunnyImg, bunny.x - bunny.w / 2, bunny.y - bunny.h, bunny.w, bunny.h);
  // ctx.fillStyle = bunny.color;
  // ctx.fillRect(bunny.x - bunny.w / 2, bunny.y - bunny.h, bunny.w, bunny.h);

  // obstacles
  drawPropeller(obstacles.prop1, "orange");
  drawPropeller(obstacles.prop2, "red");
  drawSlider();

  if (gameState === "win") drawWinText();
}

function drawPropeller(p, color) {
  const x1 = p.x - Math.cos(p.angle) * p.halfLength;
  const y1 = p.y - Math.sin(p.angle) * p.halfLength;
  const x2 = p.x + Math.cos(p.angle) * p.halfLength;
  const y2 = p.y + Math.sin(p.angle) * p.halfLength;

  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
  ctx.fill();
}

function drawSlider() {
  const s = obstacles.slider;
  const offset = Math.sin(s.t * 0.02) * s.range;

  const ys = [
    s.baseY + offset - s.h - s.gap,
    s.baseY + offset,
    s.baseY + offset + s.h + s.gap,
  ];

  ctx.fillStyle = "darkslateblue";
  ys.forEach((y) => ctx.fillRect(s.x, y, s.w, s.h));
}

function drawWinText() {
  ctx.fillStyle = "rgba(0,0,0,0.6)";
  ctx.fillRect(0, 0, canvas.width, 40);

  ctx.fillStyle = "white";
  ctx.font = "20px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("You reached the bunny! Game Over.", canvas.width / 2, 26);
}
