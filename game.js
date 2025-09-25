const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score");
const statusEl = document.getElementById("status");
const bossHpWrapper = document.getElementById("bossHpWrapper");
const bossHpBar = document.getElementById("bossHpBar");

const WIDTH = canvas.width;
const HEIGHT = canvas.height;
const PIX = 20;

// Trạng thái game
let running = false;
let score = 0;

// Máy bay người chơi
const player = {
  x: WIDTH / 2,
  y: HEIGHT - 60,
  w: 20,
  h: 20,
  speed: 5,
  bullets: [],
  fireRate: 200,
  lastShot: 0,
  bulletLevel: 1, // 1: 1 viên, 2: 3 viên, 3: 5 viên
};

// Đạn bắn
let bullets = [];
let enemies = [];
let items = [];
let boss = null;
let bossBullets = [];

let keys = {};
let mouseDown = false;
let lastEnemySpawn = 0;
let enemySpawnInterval = 1000;

// Boss xuất hiện theo điểm
const bossAppearScore = 200;

// Reset game
function resetGame() {
  running = true;
  score = 0;
  scoreEl.textContent = score;
  enemies = [];
  items = [];
  bullets = [];
  boss = null;
  bossBullets = [];
  player.x = WIDTH / 2;
  player.y = HEIGHT - 60;
  player.bulletLevel = 1;
  enemySpawnInterval = 1000;
  statusEl.textContent = "Đang chơi";
  bossHpWrapper.style.display = "none";
}

// Vẽ pixel
function drawPixel(x, y, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x * PIX, y * PIX, PIX, PIX);
}

// Vẽ máy bay
function drawPlane(x, y, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, player.w, player.h);
}

// Spawn enemy
function spawnEnemy() {
  const ex = Math.floor(Math.random() * (WIDTH / PIX)) * PIX;
  enemies.push({
    x: ex,
    y: 0,
    w: 20,
    h: 20,
    speed: 2,
  });
}

// Spawn item nâng cấp súng
function spawnItem(x, y) {
  items.push({
    x,
    y,
    w: 15,
    h: 15,
    type: "upgrade",
  });
}

// Spawn boss
function spawnBoss() {
  boss = {
    x: WIDTH / 2 - 60,
    y: 20,
    w: 120,
    h: 40,
    hp: 20,
    dir: 1,
    speed: 2,
    fireRate: 1500,
    lastShot: 0,
  };
  bossHpWrapper.style.display = "block";
  bossHpBar.style.width = "100%";
}

// Bắn đạn boss
function bossShoot() {
  if (!boss) return;
  const now = Date.now();
  if (now - boss.lastShot > boss.fireRate) {
    bossBullets.push({
      x: boss.x + boss.w / 2 - 5,
      y: boss.y + boss.h,
      w: 10,
      h: 10,
      speed: 3,
    });
    boss.lastShot = now;
  }
}

// Update game
function update(delta) {
  if (!running) return;

  // Di chuyển player
  if (keys["ArrowLeft"]) player.x -= player.speed;
  if (keys["ArrowRight"]) player.x += player.speed;
  if (keys["ArrowUp"]) player.y -= player.speed;
  if (keys["ArrowDown"]) player.y += player.speed;

  // Giữ player trong màn hình
  player.x = Math.max(0, Math.min(WIDTH - player.w, player.x));
  player.y = Math.max(0, Math.min(HEIGHT - player.h, player.y));

  // Bắn đạn nếu giữ chuột
  if (mouseDown) shoot();

  // Update đạn
  bullets.forEach((b, i) => {
    b.y -= b.speed;
    if (b.y < 0) bullets.splice(i, 1);
  });

  // Update enemy
  enemies.forEach((e, i) => {
    e.y += e.speed;
    if (e.y > HEIGHT) enemies.splice(i, 1);
  });

  // Update item
  items.forEach((it, i) => {
    it.y += 2;
    if (it.y > HEIGHT) items.splice(i, 1);
  });

  // Bắn boss nếu đủ điểm
  if (score >= bossAppearScore && !boss) {
    spawnBoss();
  }

  // Update boss
  if (boss) {
    boss.x += boss.dir * boss.speed;
    if (boss.x <= 0 || boss.x + boss.w >= WIDTH) boss.dir *= -1;
    bossShoot();
  }

  // Update boss bullets
  bossBullets.forEach((b, i) => {
    b.y += b.speed;
    if (b.y > HEIGHT) bossBullets.splice(i, 1);
  });

  // Va chạm player vs enemy
  enemies.forEach((e, i) => {
    if (collision(player, e)) {
      gameOver();
    }
  });

  // Va chạm player vs boss bullet
  bossBullets.forEach((b, i) => {
    if (collision(player, b)) {
      gameOver();
    }
  });

  // Va chạm đạn vs enemy
  bullets.forEach((b, bi) => {
    enemies.forEach((e, ei) => {
      if (collision(b, e)) {
        enemies.splice(ei, 1);
        bullets.splice(bi, 1);
        score += 10;
        scoreEl.textContent = score;
        if (Math.random() < 0.2) spawnItem(e.x, e.y);
      }
    });
  });

  // Va chạm đạn vs boss
  if (boss) {
    bullets.forEach((b, bi) => {
      if (collision(b, boss)) {
        bullets.splice(bi, 1);
        boss.hp -= 1;
        bossHpBar.style.width = (boss.hp / 20) * 100 + "%";
        if (boss.hp <= 0) {
          boss = null;
          bossHpWrapper.style.display = "none";
          score += 200;
          scoreEl.textContent = score;
        }
      }
    });
  }

  // Va chạm player vs item
  items.forEach((it, i) => {
    if (collision(player, it)) {
      if (player.bulletLevel < 3) {
        player.bulletLevel++;
      }
      items.splice(i, 1);
    }
  });

  // Spawn enemy (nếu chưa có boss)
  if (!boss) {
    lastEnemySpawn += delta;
    if (lastEnemySpawn >= enemySpawnInterval) {
      spawnEnemy();
      lastEnemySpawn = 0;
      if (enemySpawnInterval > 350) enemySpawnInterval -= 12;
    }
  }
}

// Vẽ game
function render() {
  ctx.clearRect(0, 0, WIDTH, HEIGHT);

  // Vẽ player
  drawPlane(player.x, player.y, "cyan");

  // Vẽ đạn
  bullets.forEach((b) => {
    ctx.fillStyle = "yellow";
    ctx.fillRect(b.x, b.y, b.w, b.h);
  });

  // Vẽ enemy
  enemies.forEach((e) => {
    drawPlane(e.x, e.y, "red");
  });

  // Vẽ item
  items.forEach((it) => {
    ctx.fillStyle = "gold";
    ctx.fillRect(it.x, it.y, it.w, it.h);
  });

  // Vẽ boss
  if (boss) {
    ctx.fillStyle = "purple";
    ctx.fillRect(boss.x, boss.y, boss.w, boss.h);
  }

  // Vẽ boss bullet
  bossBullets.forEach((b) => {
    ctx.fillStyle = "orange";
    ctx.fillRect(b.x, b.y, b.w, b.h);
  });
}

// Hàm bắn đạn
function shoot() {
  const now = Date.now();
  if (now - player.lastShot < player.fireRate) return;

  if (player.bulletLevel === 1) {
    bullets.push({ x: player.x + player.w / 2 - 2, y: player.y, w: 4, h: 10, speed: 6 });
  } else if (player.bulletLevel === 2) {
    bullets.push({ x: player.x + player.w / 2 - 2, y: player.y, w: 4, h: 10, speed: 6 });
    bullets.push({ x: player.x + 2, y: player.y, w: 4, h: 10, speed: 6 });
    bullets.push({ x: player.x + player.w - 6, y: player.y, w: 4, h: 10, speed: 6 });
  } else if (player.bulletLevel === 3) {
    bullets.push({ x: player.x + player.w / 2 - 2, y: player.y, w: 4, h: 10, speed: 6 });
    bullets.push({ x: player.x + 2, y: player.y, w: 4, h: 10, speed: 6 });
    bullets.push({ x: player.x + player.w - 6, y: player.y, w: 4, h: 10, speed: 6 });
    bullets.push({ x: player.x - 8, y: player.y + 5, w: 4, h: 10, speed: 6 });
    bullets.push({ x: player.x + player.w + 4, y: player.y + 5, w: 4, h: 10, speed: 6 });
  }

  player.lastShot = now;
}

// Hàm collision
function collision(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// Game over
function gameOver() {
  running = false;
  statusEl.textContent = "Game Over!";
}

// Vòng lặp game
let lastTime = 0;
function loop(timestamp) {
  const delta = timestamp - lastTime;
  lastTime = timestamp;

  if (running) {
    update(delta);
    render();
  }
  requestAnimationFrame(loop);
}

// Sự kiện
document.addEventListener("keydown", (e) => (keys[e.key] = true));
document.addEventListener("keyup", (e) => (keys[e.key] = false));
canvas.addEventListener("mousedown", () => (mouseDown = true));
canvas.addEventListener("mouseup", () => (mouseDown = false));

document.getElementById("startBtn").addEventListener("click", () => {
  resetGame();
});

// Start loop
requestAnimationFrame(loop);
