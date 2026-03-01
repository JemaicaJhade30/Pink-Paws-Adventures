// DOM elements
const startBtn = document.getElementById("startBtn");
const startScreen = document.getElementById("startScreen");
const ui = document.getElementById("ui");
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const characterLabel = document.getElementById("character");
const characterButtons = document.querySelectorAll(".character-option");
const gameOverScreen = document.getElementById("gameOverScreen");
const playAgainBtn = document.getElementById("playAgainBtn");
const winScreen = document.getElementById("winScreen");
const winOkBtn = document.getElementById("winOkBtn");
const mazeWarning = document.getElementById("mazeWarning");

// Game variables
let score = 0;
let lives = 3;
let level = 1;
let currentAdventure = 1;
let selectedAdventure = 1;
let nextLevelScore = 10;
let heartSpeed = 2;
let obstacleSpeed = 3;
let gameRunning = false;
let hitPaused = false;
let hitPauseStart = 0;
const HIT_PAUSE_MS = 1000; // 1 second pause to emphasize hit
let lastHitTree = null;
let pendingGameOver = false;

// Characters (all available from the start)
const characters = [
  { name: "Panda", emoji: "🐼" },
  { name: "Cat", emoji: "🐱" },
  { name: "Dog", emoji: "🐶" },
  { name: "Rabbit", emoji: "🐰" }
];
let currentCharacter = 0;
let selectedCharacter = 0;

// Player
let player = {
  x: 100,
  y: 350,
  size: 50,
  velocityY: 0,
  gravity: 0.8,
  jumpPower: -20,
  grounded: false
};

// Hearts
let hearts = [];
for (let i = 0; i < 5; i++) {
  hearts.push({
    x: Math.random() * 700 + 50,
    y: Math.random() * 250 + 50,
    size: 30
  });
}

// Obstacles you must avoid (flowers)
let obstacles = [];
for (let i = 0; i < 5; i++) {
  obstacles.push({
    x: Math.random() * 700 + 50,
    y: 400,
    width: 40,
    height: 40
  });
}

// Trees in the middle lane (dangerous obstacles)
let trees = [];
for (let i = 0; i < 3; i++) {
  trees.push({
    // start off to the right so they're spaced out
    x: canvas.width + i * 260,
    // slightly above the ground, in the middle path
    y: 320,
    width: 40,
    height: 60,
    wasHit: false // track if this specific tree already took a life
  });
}

// Fallen trees (Adventure 2 only – distractions/obstacles)
let fallenTrees = [];
function initFallenTrees() {
  fallenTrees = [];
  for (let i = 0; i < 3; i++) {
    fallenTrees.push({
      x: canvas.width + i * 280,
      y: 340,
      width: 50,
      height: 35,
      wasHit: false
    });
  }
}

// Adventure 2: catching game – objects fall from top
const ADVENTURE2_FALL_SPEED = 3;
let adventure2Hearts = [];
let adventure2Flowers = [];
let adventure2FallingTrees = [];

function initAdventure2() {
  adventure2Hearts = [];
  adventure2Flowers = [];
  adventure2FallingTrees = [];
  for (let i = 0; i < 6; i++) {
    adventure2Hearts.push({
      x: Math.random() * (canvas.width - 40),
      y: -50 - i * 80,
      size: 32
    });
  }
  for (let i = 0; i < 4; i++) {
    adventure2Flowers.push({
      x: Math.random() * (canvas.width - 40),
      y: -80 - i * 100,
      width: 40,
      height: 40
    });
  }
  for (let i = 0; i < 3; i++) {
    adventure2FallingTrees.push({
      x: Math.random() * (canvas.width - 50),
      y: -100 - i * 120,
      width: 45,
      height: 55
    });
  }
}

// Adventure 3: maze – 0=path, 1=wall, 2=heart, 3=goal
const MAZE_COLS = 17;
const MAZE_ROWS = 11;
const CELL_W = Math.floor(800 / MAZE_COLS);
const CELL_H = Math.floor(500 / MAZE_ROWS);
let maze = [];       // 2D grid [row][col]
let mazePlayerCol = 1;
let mazePlayerRow = 1;
let mazePlayerX = 0;  // pixel position for smooth movement
let mazePlayerY = 0;
let mazeTargetCol = 1;
let mazeTargetRow = 1;
const MAZE_MOVE_SPEED = 9;           // snappier movement
const MAZE_LERP = 0.22;             // smooth ease toward target (0.2–0.3 feels good)
const MAZE_CHANGE_DIR_DIST = 6;     // allow new direction when this close to cell center

// Temp hearts: pop in every 5s, disappear after 5s
const TEMP_HEART_SPAWN_INTERVAL = 5000;
const TEMP_HEART_DURATION = 5000;
let mazeTempHearts = [];  // { col, row, spawnTime }
let lastMazeHeartSpawn = 0;

// Snake: patrols and bites player
const SNAKE_COUNT = 3;
let snakes = []; // { col, row, waypointIndex }
let snakeMoveTimer = 0;
const SNAKE_MOVE_INTERVAL = 320;   // faster = more challenging
const SNAKE_CHASE_CHANCE = 0.55;   // 55% of moves snake tries to move toward player
// Snake blocks the main corridor (row 7) and path to flag – back and forth
const SNAKE_WAYPOINTS = [
  [2,7],[5,7],[8,7],[11,7],[14,7],
  [11,7],[8,7],[5,7],[2,7],[5,7],[8,7],[11,7]
];

// Healing: every 5 hearts = +1 life (max 3)
let mazeHealThreshold = 0;
const HEARTS_TO_HEAL = 5;
const MAX_LIVES_MAZE = 3;

// Brief invincibility after bite so you can escape
let mazeBiteInvincibleUntil = 0;
const BITE_INVINCIBLE_MS = 1800;

function initAdventure3() {
  // New maze layout: different winding path, snake corridor on row 7 – 1=wall, 0=path, 2=heart, 3=goal
  maze = [
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
    [1,0,0,1,0,0,1,1,0,0,1,1,0,0,1,0,1],
    [1,0,1,1,0,1,1,1,0,1,1,1,0,1,1,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,1],
    [1,1,1,1,1,1,1,0,1,1,1,1,1,0,1,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,0,1,1,1,1,1,1,1,1,1,1,1,1,1,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,0,1,1,1,1,1,1,1,1,1,1,1,1,1,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,3,1]
  ];
  // 5 hearts on path cells in this layout
  const heartSpots = [
    [1, 2],
    [3, 5],
    [5, 8],
    [7, 7],
    [9, 4]
  ];
  heartSpots.forEach(([r, c]) => { if (maze[r][c] === 0) maze[r][c] = 2; });
  mazePlayerCol = 1;
  mazePlayerRow = 1;
  mazeTargetCol = 1;
  mazeTargetRow = 1;
  mazePlayerX = 1 * CELL_W + CELL_W / 2;
  mazePlayerY = 1 * CELL_H + CELL_H / 2;
  mazeTempHearts = [];
  lastMazeHeartSpawn = Date.now();
  // Initialize 3 snakes along the corridor with staggered waypoints
  snakes = [];
  for (let i = 0; i < SNAKE_COUNT; i++) {
    const startIndex = (i * 3) % SNAKE_WAYPOINTS.length;
    const wp = SNAKE_WAYPOINTS[startIndex];
    snakes.push({
      col: wp[0],
      row: wp[1],
      waypointIndex: startIndex
    });
  }
  snakeMoveTimer = 0;
  score = 0;
  lives = MAX_LIVES_MAZE;  // 3 attempts (bites) before game over
  mazeHealThreshold = 0;
  mazeBiteInvincibleUntil = Date.now() + 1200;  // start with short invincibility
}

function resetGameState() {
  score = 0;
  lives = 3;
  level = 1;
  currentAdventure = selectedAdventure;
  nextLevelScore = 10;
  heartSpeed = 2;
  obstacleSpeed = 3;

  player.x = 100;
  player.y = 350;
  player.velocityY = 0;
  player.grounded = false;
  lastHitTree = null;
  hitPaused = false;
  pendingGameOver = false;

  // Rebuild hearts
  hearts = [];
  for (let i = 0; i < 5; i++) {
    hearts.push({
      x: Math.random() * 700 + 50,
      y: Math.random() * 250 + 50,
      size: 30
    });
  }

  // Rebuild flowers
  obstacles = [];
  for (let i = 0; i < 5; i++) {
    obstacles.push({
      x: Math.random() * 700 + 50,
      y: 400,
      width: 40,
      height: 40
    });
  }

  // Rebuild trees with wide spacing
  trees = [];
  for (let i = 0; i < 3; i++) {
    trees.push({
      x: canvas.width + i * 260,
      y: 320,
      width: 40,
      height: 60,
      wasHit: false
    });
  }

  // Adventure 2: init falling-objects catching game
  if (currentAdventure === 2) {
    initAdventure2();
  } else if (currentAdventure === 3) {
    initAdventure3();
  } else {
    fallenTrees = [];
  }

  document.getElementById("score").innerText = score;
  document.getElementById("lives").innerText = lives;
  document.getElementById("adventureDisplay").innerText = currentAdventure;
}

// Character selection
characterButtons.forEach(btn => {
  btn.addEventListener("click", () => {
    characterButtons.forEach(b => b.classList.remove("selected"));
    btn.classList.add("selected");
    selectedCharacter = parseInt(btn.dataset.index, 10);
    currentCharacter = selectedCharacter;
    characterLabel.innerText = characters[currentCharacter].name;
  });
});

// Adventure selection
const adventureButtons = document.querySelectorAll(".adventure-option");
adventureButtons.forEach(btn => {
  if (!btn) return;
  btn.addEventListener("click", () => {
    adventureButtons.forEach(b => b.classList.remove("selected"));
    btn.classList.add("selected");
    selectedAdventure = parseInt(btn.dataset.adventure, 10);
  });
});

// Controls
let keys = {};
document.addEventListener("keydown", e => {
  const key = e.code || e.key;
  keys[key] = true;

  // Prevent the page from scrolling when using arrows/space
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(key)) {
    e.preventDefault();
  }
});
document.addEventListener("keyup", e => {
  const key = e.code || e.key;
  keys[key] = false;
});

// Start game button
startBtn.addEventListener("click", () => {
  // Make sure we use the last chosen character
  currentCharacter = selectedCharacter;
  characterLabel.innerText = characters[currentCharacter].name;

  resetGameState();
  startScreen.style.display = "none";
  gameOverScreen.style.display = "none";
  if (winScreen) winScreen.style.display = "none";
  if (mazeWarning) mazeWarning.style.display = "none";
  canvas.style.display = "block";
  ui.style.display = "block";
  if (touchControls) touchControls.style.display = "flex";
  gameRunning = true;
});

// Play again from Game Over
playAgainBtn.addEventListener("click", () => {
  resetGameState();
  gameOverScreen.style.display = "none";
  startScreen.style.display = "block";
  canvas.style.display = "none";
  ui.style.display = "none";
  if (touchControls) touchControls.style.display = "none";
   if (mazeWarning) mazeWarning.style.display = "none";
  gameRunning = false;
});

// Acknowledge Win popup
if (winOkBtn) {
  winOkBtn.addEventListener("click", () => {
    resetGameState();
    winScreen.style.display = "none";
    startScreen.style.display = "block";
    canvas.style.display = "none";
    ui.style.display = "none";
    if (touchControls) touchControls.style.display = "none";
    if (mazeWarning) mazeWarning.style.display = "none";
    gameRunning = false;
  });
}

// Touch controls (for touchscreen / PC touch)
const touchControls = document.getElementById("touchControls");
const touchLeft = document.getElementById("touchLeft");
const touchRight = document.getElementById("touchRight");
const touchJump = document.getElementById("touchJump");
const touchDown = document.getElementById("touchDown");

function setTouchKey(key, pressed) {
  if (key === "left") keys["ArrowLeft"] = pressed;
  if (key === "right") keys["ArrowRight"] = pressed;
  if (key === "jump") {
    // Use for jump (Adventure 1) and move up in maze
    keys["Space"] = pressed;
    keys["ArrowUp"] = pressed;
  }
  if (key === "down") keys["ArrowDown"] = pressed;
}

[touchLeft, touchRight, touchJump, touchDown].forEach(btn => {
  if (!btn) return;
  const key =
    btn === touchLeft ? "left" :
    btn === touchRight ? "right" :
    btn === touchJump ? "jump" :
    "down";
  btn.addEventListener("pointerdown", e => {
    e.preventDefault();
    setTouchKey(key, true);
  });
  btn.addEventListener("pointerup", e => {
    e.preventDefault();
    setTouchKey(key, false);
  });
  btn.addEventListener("pointerleave", () => setTouchKey(key, false));
  btn.addEventListener("pointercancel", () => setTouchKey(key, false));
});

// Update game
function update() {
  if (!gameRunning) return;

  // If we are in a short pause after hitting a tree, wait
  if (hitPaused) {
    const now = performance.now();
    if (now - hitPauseStart < HIT_PAUSE_MS) {
      return;
    }
    hitPaused = false;
  }

  // After the pause on the final hit, trigger Game Over
  if (pendingGameOver) {
    pendingGameOver = false;
    lives = 0;
    ui.style.display = "none";
    gameRunning = false;
    gameOverScreen.style.display = "block";
    return;
  }

  // Move player
  if (keys["ArrowRight"] || keys["KeyD"]) player.x += 5;
  if (keys["ArrowLeft"] || keys["KeyA"]) player.x -= 5;

  // Keep player inside the world
  if (player.x < 0) player.x = 0;
  if (player.x + player.size > canvas.width) {
    player.x = canvas.width - player.size;
  }

  // Jump
  if ((keys["Space"] || keys["ArrowUp"] || keys["KeyW"]) && player.grounded) {
    player.velocityY = player.jumpPower;
    player.grounded = false;
  }

  // Gravity
  player.velocityY += player.gravity;
  player.y += player.velocityY;

  // Ground
  if (player.y > 350) {
    player.y = 350;
    player.velocityY = 0;
    player.grounded = true;
  }

  // ---------- Adventure 3: maze (smooth movement, temp hearts, snake) ----------
  if (currentAdventure === 3) {
    const now = Date.now();
    const targetX = mazeTargetCol * CELL_W + CELL_W / 2;
    const targetY = mazeTargetRow * CELL_H + CELL_H / 2;
    const dx = targetX - mazePlayerX;
    const dy = targetY - mazePlayerY;
    const dist = Math.sqrt(dx * dx + dy * dy);

    // Smooth lerp movement
    if (dist > 0.5) {
      const move = Math.min(MAZE_MOVE_SPEED, dist * MAZE_LERP);
      mazePlayerX += (dx / dist) * move;
      mazePlayerY += (dy / dist) * move;
    } else {
      mazePlayerX = targetX;
      mazePlayerY = targetY;
      mazePlayerCol = mazeTargetCol;
      mazePlayerRow = mazeTargetRow;
    }

    // Allow new direction when close to cell center (smooth, responsive control)
    if (dist < MAZE_CHANGE_DIR_DIST) {
      let nextCol = mazeTargetCol;
      let nextRow = mazeTargetRow;
      if (keys["ArrowRight"] || keys["KeyD"]) nextCol++;
      else if (keys["ArrowLeft"] || keys["KeyA"]) nextCol--;
      if (keys["ArrowDown"] || keys["KeyS"]) nextRow++;
      else if (keys["ArrowUp"] || keys["KeyW"]) nextRow--;
      if (nextCol >= 0 && nextCol < MAZE_COLS && nextRow >= 0 && nextRow < MAZE_ROWS && maze[nextRow][nextCol] !== 1) {
        mazeTargetCol = nextCol;
        mazeTargetRow = nextRow;
      }
    }

    // Current cell for collision (based on position)
    const playerCellCol = Math.floor(mazePlayerX / CELL_W);
    const playerCellRow = Math.floor(mazePlayerY / CELL_H);

    // Spawn temp heart every 5 seconds
    if (now - lastMazeHeartSpawn >= TEMP_HEART_SPAWN_INTERVAL) {
      lastMazeHeartSpawn = now;
      const emptyCells = [];
      for (let r = 0; r < MAZE_ROWS; r++) {
        for (let c = 0; c < MAZE_COLS; c++) {
          const hasSnake = snakes.some(s => s.col === c && s.row === r);
          if (maze[r][c] === 0 && !hasSnake && !(c === playerCellCol && r === playerCellRow)) {
            emptyCells.push({ c, r });
          }
        }
      }
      if (emptyCells.length > 0) {
        const spot = emptyCells[Math.floor(Math.random() * emptyCells.length)];
        mazeTempHearts.push({ col: spot.c, row: spot.r, spawnTime: now });
      }
    }
    // Remove expired temp hearts
    mazeTempHearts = mazeTempHearts.filter(h => now - h.spawnTime < TEMP_HEART_DURATION);
    // Collect temp heart
    mazeTempHearts = mazeTempHearts.filter(h => {
      if (playerCellCol === h.col && playerCellRow === h.row) {
        score++;
        return false;
      }
      return true;
    });

    // Fixed hearts (cell 2) and goal (cell 3) – need 5 hearts to finish
    if (playerCellCol >= 0 && playerCellCol < MAZE_COLS && playerCellRow >= 0 && playerCellRow < MAZE_ROWS) {
      const cell = maze[playerCellRow][playerCellCol];
      if (cell === 2) { maze[playerCellRow][playerCellCol] = 0; score++; }
      if (cell === 3) {
        if (score >= 5) {
          ui.style.display = "none";
          gameRunning = false;
          if (winScreen) winScreen.style.display = "block";
        } else if (mazeWarning) {
          // Pop-in / pop-out warning: show briefly then hide
          mazeWarning.style.display = "block";
          setTimeout(() => {
            mazeWarning.style.display = "none";
          }, 2200);
        }
      }
    }

    // Heal: every 5 hearts collected = +1 life (max 3) – heals from snake bite
    while (score >= mazeHealThreshold + HEARTS_TO_HEAL) {
      lives = Math.min(MAX_LIVES_MAZE, lives + 1);
      mazeHealThreshold += HEARTS_TO_HEAL;
    }

     // Snakes: mix of patrol and chase – three snakes are more challenging
     snakeMoveTimer += 16;
     if (snakeMoveTimer >= SNAKE_MOVE_INTERVAL) {
       snakeMoveTimer = 0;
       snakes.forEach(s => {
         const chase = Math.random() < SNAKE_CHASE_CHANCE;
         let nextCol = s.col;
         let nextRow = s.row;
         if (chase) {
           const dc = playerCellCol - s.col;
           const dr = playerCellRow - s.row;
           if (Math.abs(dc) >= Math.abs(dr) && dc !== 0) {
             const step = dc > 0 ? 1 : -1;
             if (s.col + step >= 0 && s.col + step < MAZE_COLS && maze[s.row][s.col + step] !== 1) {
               nextCol = s.col + step;
             }
           }
           if (nextCol === s.col && dr !== 0) {
             const step = dr > 0 ? 1 : -1;
             if (s.row + step >= 0 && s.row + step < MAZE_ROWS && maze[s.row + step][s.col] !== 1) {
               nextRow = s.row + step;
             }
           }
         }
         if (nextCol === s.col && nextRow === s.row) {
           s.waypointIndex = (s.waypointIndex + 1) % SNAKE_WAYPOINTS.length;
           const next = SNAKE_WAYPOINTS[s.waypointIndex];
           if (maze[next[1]][next[0]] !== 1) {
             nextCol = next[0];
             nextRow = next[1];
           }
         }
         s.col = nextCol;
         s.row = nextRow;
       });
     }               

    // Snake bite: if any snake is on the same cell as player (not during invincibility)
    const invincible = now < mazeBiteInvincibleUntil;
    const hitSnake = !invincible && snakes.find(s => s.col === playerCellCol && s.row === playerCellRow);
    if (hitSnake) {
      lives--;
      mazeBiteInvincibleUntil = now + BITE_INVINCIBLE_MS;  // brief escape time after bite
      mazePlayerCol = 1;
      mazePlayerRow = 1;
      mazeTargetCol = 1;
      mazeTargetRow = 1;
      mazePlayerX = 1 * CELL_W + CELL_W / 2;
      mazePlayerY = 1 * CELL_H + CELL_H / 2;
      if (lives <= 0) {
        ui.style.display = "none";
        gameRunning = false;
        gameOverScreen.style.display = "block";
      }
    }

    document.getElementById("score").innerText = score;
    document.getElementById("lives").innerText = lives;
    return;
  }

  // Adventure 1: scroll hearts, flowers, trees to the left
  if (currentAdventure === 1) {
    hearts.forEach(heart => {
      heart.x -= heartSpeed;
      if (heart.x < -heart.size) {
        heart.x = canvas.width + Math.random() * 200;
        heart.y = Math.random() * 250 + 50;
      }
    });
    obstacles.forEach(obs => {
      obs.x -= obstacleSpeed;
      if (obs.x < -obs.width) obs.x = canvas.width + Math.random() * 300;
    });
    trees.forEach(tree => {
      tree.x -= obstacleSpeed * 0.6;
      if (tree.x < -tree.width) {
        tree.x = canvas.width + 400 + Math.random() * 400;
        tree.wasHit = false;
      }
    });
  }

  // Adventure 2: objects fall from top (catching game)
  if (currentAdventure === 2) {
    adventure2Hearts.forEach(heart => {
      heart.y += ADVENTURE2_FALL_SPEED;
      if (heart.y > canvas.height) {
        heart.y = -heart.size - Math.random() * 50;
        heart.x = Math.random() * (canvas.width - heart.size);
      }
    });
    adventure2Flowers.forEach(flower => {
      flower.y += ADVENTURE2_FALL_SPEED;
      if (flower.y > canvas.height) {
        flower.y = -flower.height - Math.random() * 60;
        flower.x = Math.random() * (canvas.width - flower.width);
      }
    });
    adventure2FallingTrees.forEach(tree => {
      tree.y += ADVENTURE2_FALL_SPEED;
      if (tree.y > canvas.height) {
        tree.y = -tree.height - Math.random() * 80;
        tree.x = Math.random() * (canvas.width - tree.width);
      }
    });
  }

  // Heart collision (Adventure 1 only)
  if (currentAdventure === 1) {
  hearts.forEach((heart, index) => {
    if (
      player.x < heart.x + heart.size &&
      player.x + player.size > heart.x &&
      player.y < heart.y + heart.size &&
      player.y + player.size > heart.y
    ) {
      score++;
      hearts.splice(index, 1);
    }
  });
  }

  // Adventure 2: catch hearts = score, flowers = harmless, falling trees = lose life
  if (currentAdventure === 2) {
    adventure2Hearts.forEach((heart, index) => {
      if (player.x < heart.x + heart.size && player.x + player.size > heart.x &&
          player.y < heart.y + heart.size && player.y + player.size > heart.y) {
        score++;
        heart.y = -heart.size - Math.random() * 80;
        heart.x = Math.random() * (canvas.width - heart.size);
      }
    });
    adventure2Flowers.forEach(flower => {
      if (player.x < flower.x + flower.width && player.x + player.size > flower.x &&
          player.y < flower.y + flower.height && player.y + player.size > flower.y) {
        flower.y = -flower.height - Math.random() * 100;
        flower.x = Math.random() * (canvas.width - flower.width);
      }
    });
    adventure2FallingTrees.forEach(tree => {
      if (player.x < tree.x + tree.width && player.x + player.size > tree.x &&
          player.y < tree.y + tree.height && player.y + player.size > tree.y) {
        lives--;
        tree.y = -tree.height - Math.random() * 120;
        tree.x = Math.random() * (canvas.width - tree.width);
        lastHitTree = tree;
        if (lives <= 0) pendingGameOver = true;
        else { hitPaused = true; hitPauseStart = performance.now(); }
      }
    });
  }

// Tree collision (Adventure 1 only)
if (currentAdventure === 1) {
for (let i = 0; i < trees.length; i++) {
  const tree = trees[i];
  if (
    !tree.wasHit && // only count this specific tree once
    player.x < tree.x + tree.width &&
    player.x + player.size > tree.x &&
    player.y < tree.y + tree.height &&
    player.y + player.size > tree.y
  ) {
    tree.wasHit = true;
    lastHitTree = tree;
    lives--;

    if (lives <= 0) {
      pendingGameOver = true;
    }
    // brief pause before continuing the run (or before Game Over)
    hitPaused = true;
    hitPauseStart = performance.now();
    break;
  }
}
  }

  // Adventure 2: flowers are harmless – no extra logic needed (handled above)

  // Update UI
  document.getElementById("score").innerText = score;
  document.getElementById("lives").innerText = lives;

  // Level completion only in Adventure 1
  if (currentAdventure === 1 && score >= nextLevelScore) {
    level++;
    nextLevelScore += 10;
    heartSpeed += 0.5;
    obstacleSpeed += 0.7;
    lives = 3;

    // Reset player position for new level
    player.x = 100;
    player.y = 350;
    player.velocityY = 0;

    // Refresh hearts, obstacles, and trees positions
    hearts.forEach(heart => {
      heart.x = Math.random() * 700 + 50;
      heart.y = Math.random() * 250 + 50;
    });
    obstacles.forEach(obs => {
      obs.x = Math.random() * 700 + 50;
    });
    trees.forEach(tree => {
      tree.x = Math.random() * 800;
      tree.wasHit = false; // new level, trees can count again
    });

    document.getElementById("adventureDisplay").innerText = currentAdventure;
    alert(`Level ${level}! 🎉`);
  }
}

// Draw game
function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (currentAdventure === 3) {
    // Maze: walls, fixed hearts, goal
    for (let r = 0; r < MAZE_ROWS; r++) {
      for (let c = 0; c < MAZE_COLS; c++) {
        const x = c * CELL_W;
        const y = r * CELL_H;
        const cell = maze[r][c];
        if (cell === 1) {
          ctx.fillStyle = "#6b4423";
          ctx.fillRect(x, y, CELL_W, CELL_H);
          ctx.strokeStyle = "#4a2f1a";
          ctx.lineWidth = 2;
          ctx.strokeRect(x, y, CELL_W, CELL_H);
        } else if (cell === 2) {
          ctx.font = (CELL_H * 0.7) + "px Arial";
          ctx.fillText("💖", x + CELL_W * 0.15, y + CELL_H * 0.85);
        } else if (cell === 3) {
          ctx.font = (CELL_H * 0.8) + "px Arial";
          ctx.fillText("🏁", x + CELL_W * 0.1, y + CELL_H * 0.9);
        }
      }
    }
    // Temp hearts (pop in, pop out after 5s)
    const now = Date.now();
    ctx.font = (CELL_H * 0.7) + "px Arial";
    mazeTempHearts.forEach(h => {
      if (now - h.spawnTime < TEMP_HEART_DURATION) {
        const x = h.col * CELL_W + CELL_W * 0.15;
        const y = h.row * CELL_H + CELL_H * 0.85;
        ctx.fillText("💖", x, y);
      }
    });
    // Snakes (3 of them – avoid!)
    ctx.font = (CELL_H * 0.9) + "px Arial";
    snakes.forEach(s => {
      ctx.fillText("🐍", s.col * CELL_W + CELL_W * 0.05, s.row * CELL_H + CELL_H * 0.9);
    });
    // Player (smooth position)
    ctx.font = (CELL_H * 0.9) + "px Arial";
    ctx.fillText(characters[currentCharacter].emoji, mazePlayerX - CELL_W * 0.35, mazePlayerY + CELL_H * 0.35);
    // Invincibility hint (after bite you have a moment to escape)
    if (now < mazeBiteInvincibleUntil) {
      ctx.font = "14px Arial";
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.fillText("safe!", mazePlayerX - 18, mazePlayerY - 8);
      ctx.fillStyle = "#000";
    }
    return;
  }

  // Player (Adventure 1 & 2)
  ctx.font = player.size + "px Arial";
  ctx.fillText(characters[currentCharacter].emoji, player.x, player.y);

  if (currentAdventure === 1) {
    ctx.font = "30px Arial";
    hearts.forEach(heart => ctx.fillText("💖", heart.x, heart.y));
    ctx.font = "40px Arial";
    obstacles.forEach(obs => ctx.fillText("🌸", obs.x, obs.y + obs.height - 10));
    trees.forEach(tree => ctx.fillText("🌳", tree.x, tree.y + tree.height - 10));
  }

  if (currentAdventure === 2) {
    ctx.font = "32px Arial";
    adventure2Hearts.forEach(heart => ctx.fillText("💖", heart.x, heart.y + heart.size));
    ctx.font = "40px Arial";
    adventure2Flowers.forEach(flower => ctx.fillText("🌸", flower.x, flower.y + flower.height - 5));
    adventure2FallingTrees.forEach(tree => ctx.fillText("🌳", tree.x, tree.y + tree.height - 5));
  }

  // Emphasize hit: show impact icon (Adventure 1 only – tree position is stable)
  if (currentAdventure === 1 && hitPaused && lastHitTree) {
    ctx.font = "60px Arial";
    ctx.fillText("💥", lastHitTree.x, lastHitTree.y + lastHitTree.height - 20);
  }
}

// Game loop
function gameLoop() {
  update();
  if (gameRunning) {
    draw();
  }
  requestAnimationFrame(gameLoop);
}

// start the loop; it will wait until gameRunning is true
gameLoop();