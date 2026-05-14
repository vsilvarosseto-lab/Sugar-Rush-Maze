const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const bgCanvas = document.getElementById('bg-particles');
const bgCtx = bgCanvas.getContext('2d');

// Game Constants
const GRID_SIZE = 10;
const CELL_SIZE = 60;
const PLAYER_SPEED = 3;
const ENEMY_BASE_SPEED = 1.5;

// State
let gameState = 'MENU';
let currentLevel = 1;
let score = 0;
let lives = 3;
let selectedChar = 'brigadeirinho';
let jumpEnergy = 0;
let sugarTrailActive = false;
let sugarTrailTime = 0;
let floatingTexts = [];
let jumpParticles = [];

// Entities
let player = {
    gridX: 1, gridY: 1,
    x: 60, y: 60,
    targetX: 60, targetY: 60,
    dir: { x: 0, y: 0 },
    nextDir: { x: 0, y: 0 },
    isJumping: false,
    isInvulnerable: false,
    jumpTimer: 0,
    particles: []
};

let enemies = [];
let staticHazards = [];
let sweets = [];
let sugarGems = [];
let trailPoints = [];
let levelGrid = [];

// Assets
const images = {};

// Draw an image clipped to a circle (hides rectangular backgrounds)
function drawClippedImage(theCtx, img, cx, cy, size) {
    theCtx.save();
    theCtx.beginPath();
    theCtx.arc(cx, cy, size / 2, 0, Math.PI * 2);
    theCtx.closePath();
    theCtx.clip();
    theCtx.drawImage(img, cx - size / 2, cy - size / 2, size, size);
    theCtx.restore();
}

function loadAssets() {
    var allKeys = ['brigadeirinho', 'bolinho', 'sorvetinho', 'balinha', 'monster'];
    allKeys.forEach(function (key) {
        var img = new Image();
        img.src = key + '.png';
        images[key] = img;
    });
    console.log('Loading image-based assets');
}

// --- Level Generation ---
function generateLevel(level) {
    levelGrid = [];
    for (let y = 0; y < GRID_SIZE; y++) {
        levelGrid[y] = [];
        for (let x = 0; x < GRID_SIZE; x++) {
            levelGrid[y][x] = 0;
        }
    }

    // Borders
    for (let i = 0; i < GRID_SIZE; i++) {
        levelGrid[0][i] = 1;
        levelGrid[GRID_SIZE - 1][i] = 1;
        levelGrid[i][0] = 1;
        levelGrid[i][GRID_SIZE - 1] = 1;
    }

    // Random Walls (but keeping paths open)
    const wallCount = 10 + Math.min(level, 20);
    for (let i = 0; i < wallCount; i++) {
        let rx = Math.floor(Math.random() * (GRID_SIZE - 2)) + 1;
        let ry = Math.floor(Math.random() * (GRID_SIZE - 2)) + 1;
        if (rx === 1 && ry === 1) continue; // Don't block start
        levelGrid[ry][rx] = 1;
    }

    // Place Sweets
    sweets = [];
    for (let y = 1; y < GRID_SIZE - 1; y++) {
        for (let x = 1; x < GRID_SIZE - 1; x++) {
            if (levelGrid[y][x] === 0) {
                sweets.push({ x: x * CELL_SIZE + CELL_SIZE / 2, y: y * CELL_SIZE + CELL_SIZE / 2, collected: false });
            }
        }
    }

    // Place Sugar Gems (Corners)
    sugarGems = [
        { x: 1 * CELL_SIZE + CELL_SIZE / 2, y: (GRID_SIZE - 2) * CELL_SIZE + CELL_SIZE / 2, active: true },
        { x: (GRID_SIZE - 2) * CELL_SIZE + CELL_SIZE / 2, y: 1 * CELL_SIZE + CELL_SIZE / 2, active: true }
    ];

    // Place Enemies
    enemies = [];
    const enemyCount = 1 + Math.floor(level / 10);
    for (let i = 0; i < enemyCount; i++) {
        enemies.push({
            x: (GRID_SIZE - 2) * CELL_SIZE + CELL_SIZE / 2,
            y: (GRID_SIZE - 2) * CELL_SIZE + CELL_SIZE / 2,
            type: 'mobile',
            speed: ENEMY_BASE_SPEED + (level * 0.05),
            frozen: 0
        });
    }

    staticHazards = [];
    const hazardCount = Math.floor(level / 5);
    for (let i = 0; i < hazardCount; i++) {
        let rx, ry;
        let attempts = 0;
        do {
            rx = Math.floor(Math.random() * (GRID_SIZE - 2)) + 1;
            ry = Math.floor(Math.random() * (GRID_SIZE - 2)) + 1;
            attempts++;
            if (attempts > 100) break;
        } while (levelGrid[ry][rx] !== 0 || (rx === 1 && ry === 1));
        if (attempts <= 100) {
            staticHazards.push({ x: rx * CELL_SIZE + CELL_SIZE / 2, y: ry * CELL_SIZE + CELL_SIZE / 2, frozen: 0 });
        }
    }

    player.x = 1 * CELL_SIZE;
    player.y = 1 * CELL_SIZE;
    player.targetX = player.x;
    player.targetY = player.y;
    player.dir = { x: 0, y: 0 };
    player.nextDir = { x: 0, y: 0 };
    player.isJumping = false;
    player.isInvulnerable = false;
    trailPoints = [];
    floatingTexts = [];
    jumpParticles = [];
}

// --- Input ---
window.addEventListener('keydown', function (e) {
    if (gameState !== 'PLAYING') return;
    if (e.key === 'ArrowUp' || e.key === 'w') player.nextDir = { x: 0, y: -1 };
    if (e.key === 'ArrowDown' || e.key === 's') player.nextDir = { x: 0, y: 1 };
    if (e.key === 'ArrowLeft' || e.key === 'a') player.nextDir = { x: -1, y: 0 };
    if (e.key === 'ArrowRight' || e.key === 'd') player.nextDir = { x: 1, y: 0 };
    if (e.key === ' ' && jumpEnergy >= 100) startJump();
});

// Mobile Controls
document.getElementById('ctrl-up').addEventListener('touchstart', function () { player.nextDir = { x: 0, y: -1 }; });
document.getElementById('ctrl-down').addEventListener('touchstart', function () { player.nextDir = { x: 0, y: 1 }; });
document.getElementById('ctrl-left').addEventListener('touchstart', function () { player.nextDir = { x: -1, y: 0 }; });
document.getElementById('ctrl-right').addEventListener('touchstart', function () { player.nextDir = { x: 1, y: 0 }; });
document.getElementById('jump-btn-mobile').addEventListener('touchstart', function () {
    if (jumpEnergy >= 100) startJump();
});

function startJump() {
    if (player.isJumping) return;
    player.isJumping = true;
    player.jumpTimer = 60; // 1 second at 60fps
    jumpEnergy = 0;
    document.getElementById('jump-bar').style.width = '0%';
    try { audio.playJump(); } catch (e) { }
    spawnJumpParticles(player.x + CELL_SIZE / 2, player.y + CELL_SIZE / 2);
}

// --- Update ---
function update() {
    if (gameState !== 'PLAYING') return;
    if (levelGrid.length === 0) return;

    // Movement
    if (player.x === player.targetX && player.y === player.targetY) {
        // At a junction
        var nextX = player.x + player.nextDir.x * CELL_SIZE;
        var nextY = player.y + player.nextDir.y * CELL_SIZE;
        var gx = Math.round(nextX / CELL_SIZE);
        var gy = Math.round(nextY / CELL_SIZE);

        if (gy >= 0 && gy < GRID_SIZE && gx >= 0 && gx < GRID_SIZE && levelGrid[gy][gx] === 0) {
            player.dir = { x: player.nextDir.x, y: player.nextDir.y };
        } else {
            // Can't move in nextDir, try current dir
            nextX = player.x + player.dir.x * CELL_SIZE;
            nextY = player.y + player.dir.y * CELL_SIZE;
            gx = Math.round(nextX / CELL_SIZE);
            gy = Math.round(nextY / CELL_SIZE);
            if (gy < 0 || gy >= GRID_SIZE || gx < 0 || gx >= GRID_SIZE || levelGrid[gy][gx] !== 0) {
                player.dir = { x: 0, y: 0 };
            }
        }

        player.targetX = player.x + player.dir.x * CELL_SIZE;
        player.targetY = player.y + player.dir.y * CELL_SIZE;
    }

    player.x += player.dir.x * PLAYER_SPEED;
    player.y += player.dir.y * PLAYER_SPEED;

    // Boundary check
    if (player.dir.x > 0 && player.x > player.targetX) player.x = player.targetX;
    if (player.dir.x < 0 && player.x < player.targetX) player.x = player.targetX;
    if (player.dir.y > 0 && player.y > player.targetY) player.y = player.targetY;
    if (player.dir.y < 0 && player.y < player.targetY) player.y = player.targetY;

    // Jump
    if (player.isJumping) {
        player.jumpTimer--;
        if (player.jumpTimer <= 0) player.isJumping = false;
    }

    // Sugar Trail
    if (sugarTrailActive) {
        sugarTrailTime--;
        if (sugarTrailTime % 5 === 0) {
            trailPoints.push({ x: player.x + CELL_SIZE / 2, y: player.y + CELL_SIZE / 2, life: 600 });
        }
        if (sugarTrailTime <= 0) sugarTrailActive = false;
    }

    // Update Trail
    trailPoints = trailPoints.filter(function (p) {
        p.life--;
        return p.life > 0;
    });

    // Sweets Collision
    var px = player.x + CELL_SIZE / 2;
    var py = player.y + CELL_SIZE / 2;

    sweets.forEach(function (s) {
        if (!s.collected && Math.hypot(px - s.x, py - s.y) < 20) {
            s.collected = true;
            score += 3;
            jumpEnergy = Math.min(100, jumpEnergy + 5);
            document.getElementById('score-val').textContent = score;
            document.getElementById('jump-bar').style.width = jumpEnergy + '%';
            try { audio.playCollect(); } catch (e) { }
            spawnFloatingText("+3", s.x, s.y);
        }
    });

    // Sugar Gem Collision
    sugarGems.forEach(function (g) {
        if (g.active && Math.hypot(px - g.x, py - g.y) < 25) {
            g.active = false;
            sugarTrailActive = true;
            sugarTrailTime = 600; // 10 seconds
            try { audio.playSparkle(); } catch (e) { }
        }
    });

    // Enemies
    enemies.forEach(function (e) {
        if (e.frozen > 0) {
            e.frozen--;
            return;
        }

        // Simple pursuit
        var dx = px - e.x;
        var dy = py - e.y;
        var dist = Math.hypot(dx, dy);
        if (dist > 0) {
            e.x += (dx / dist) * e.speed;
            e.y += (dy / dist) * e.speed;
        }

        // Trail collision
        trailPoints.forEach(function (p) {
            if (Math.hypot(e.x - p.x, e.y - p.y) < 20) {
                e.frozen = 600;
            }
        });

        // Player collision
        if (Math.hypot(px - e.x, py - e.y) < 30) {
            if (player.isJumping && player.jumpTimer < 50 && player.jumpTimer > 10) {
                // Kill enemy
                e.x = -1000; // Remove
                score += 5;
                document.getElementById('score-val').textContent = score;
                try { audio.playKill(); } catch (e2) { }
                spawnFloatingText("+5", px, py, true);
            } else if (!player.isInvulnerable) {
                takeDamage();
            }
        }
    });

    // Static Hazards
    staticHazards.forEach(function (h) {
        if (h.frozen > 0) {
            h.frozen--;
            return;
        }
        trailPoints.forEach(function (p) {
            if (Math.hypot(h.x - p.x, h.y - p.y) < 20) {
                h.frozen = 600;
            }
        });
        if (!player.isJumping && Math.hypot(px - h.x, py - h.y) < 25) {
            takeDamage();
        }
    });

    // Update Particles
    jumpParticles = jumpParticles.filter(function (p) {
        p.x += p.vx;
        p.y += p.vy;
        p.life--;
        return p.life > 0;
    });

    // Update Floating Text
    floatingTexts = floatingTexts.filter(function (t) {
        t.y -= 1;
        t.life--;
        return t.life > 0;
    });

    // Check Win
    if (sweets.length > 0 && sweets.every(function (s) { return s.collected; })) {
        nextLevel();
    }
}

function takeDamage() {
    lives--;
    try { audio.playDamage(); } catch (e) { }
    var hearts = document.querySelectorAll('.heart');
    if (hearts[lives]) hearts[lives].classList.add('broken');

    if (lives <= 0) {
        gameOver();
    } else {
        player.isInvulnerable = true;
        setTimeout(function () { player.isInvulnerable = false; }, 2000);
    }
}

function nextLevel() {
    currentLevel++;
    if (currentLevel > 100) {
        victory();
    } else {
        document.getElementById('level-val').textContent = currentLevel;
        generateLevel(currentLevel);
    }
}

// --- Render ---
function render() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Background
    ctx.fillStyle = '#FFF5F7';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Only render game elements if we have a valid grid
    if (levelGrid.length === GRID_SIZE) {

        // Background Grid
        ctx.strokeStyle = 'rgba(255, 133, 161, 0.15)';
        ctx.lineWidth = 1;
        for (var i = 0; i <= GRID_SIZE; i++) {
            ctx.beginPath();
            ctx.moveTo(i * CELL_SIZE, 0);
            ctx.lineTo(i * CELL_SIZE, canvas.height);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, i * CELL_SIZE);
            ctx.lineTo(canvas.width, i * CELL_SIZE);
            ctx.stroke();
        }

        // Walls
        for (var y = 0; y < GRID_SIZE; y++) {
            for (var x = 0; x < GRID_SIZE; x++) {
                if (levelGrid[y] && levelGrid[y][x] === 1) {
                    var pad = 2;
                    // Main wall block
                    ctx.fillStyle = '#FF4D8D';
                    ctx.fillRect(x * CELL_SIZE + pad, y * CELL_SIZE + pad, CELL_SIZE - pad * 2, CELL_SIZE - pad * 2);
                    // Glossy highlight
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
                    ctx.fillRect(x * CELL_SIZE + pad + 4, y * CELL_SIZE + pad + 4, CELL_SIZE - pad * 2 - 8, 6);
                }
            }
        }

        // Trail
        trailPoints.forEach(function (p) {
            ctx.fillStyle = 'rgba(255, 255, 255, ' + (p.life / 600) + ')';
            ctx.beginPath();
            ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
            ctx.fill();
        });

        // Sweets
        sweets.forEach(function (s) {
            if (!s.collected) {
                ctx.fillStyle = '#FF1493';
                ctx.beginPath();
                ctx.arc(s.x, s.y, 8, 0, Math.PI * 2);
                ctx.fill();
                // Highlight
                ctx.fillStyle = 'rgba(255,255,255,0.6)';
                ctx.beginPath();
                ctx.arc(s.x - 2, s.y - 2, 3, 0, Math.PI * 2);
                ctx.fill();
            }
        });

        // Gems
        sugarGems.forEach(function (g) {
            if (g.active) {
                ctx.fillStyle = '#00FFFF';
                ctx.beginPath();
                ctx.moveTo(g.x, g.y - 15);
                ctx.lineTo(g.x + 15, g.y);
                ctx.lineTo(g.x, g.y + 15);
                ctx.lineTo(g.x - 15, g.y);
                ctx.fill();
            }
        });

        // Hazards
        staticHazards.forEach(function (h) {
            ctx.fillStyle = h.frozen > 0 ? '#ADD8E6' : '#8B4513';
            ctx.beginPath();
            ctx.moveTo(h.x, h.y - 15);
            ctx.lineTo(h.x + 15, h.y + 15);
            ctx.lineTo(h.x - 15, h.y + 15);
            ctx.closePath();
            ctx.fill();
        });

        // Enemies
        enemies.forEach(function (e) {
            if (e.x < -500) return; // dead
            ctx.save();
            if (e.frozen > 0) { ctx.globalAlpha = 0.5; }
            var monsterImg = images['monster'];
            if (monsterImg && monsterImg.complete && monsterImg.naturalWidth > 0) {
                drawClippedImage(ctx, monsterImg, e.x, e.y, 44);
            } else {
                ctx.fillStyle = e.frozen > 0 ? '#ADD8E6' : '#32CD32';
                ctx.beginPath();
                ctx.arc(e.x, e.y, 15, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = 'white';
                ctx.beginPath();
                ctx.arc(e.x, e.y - 3, 6, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = 'black';
                ctx.beginPath();
                ctx.arc(e.x, e.y - 3, 3, 0, Math.PI * 2);
                ctx.fill();
            }
            if (e.frozen > 0) {
                ctx.globalAlpha = 0.4;
                ctx.fillStyle = '#ADD8E6';
                ctx.beginPath();
                ctx.arc(e.x, e.y, 20, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        });

        // Player
        ctx.save();
        var scale = 1;
        if (player.isJumping) {
            scale = 1 + Math.sin((player.jumpTimer / 60) * Math.PI) * 0.5;
        }

        if (player.isInvulnerable && Math.floor(Date.now() / 100) % 2 === 0) {
            ctx.globalAlpha = 0.4;
        } else {
            ctx.globalAlpha = 1;
        }

        ctx.translate(player.x + CELL_SIZE / 2, player.y + CELL_SIZE / 2);
        ctx.scale(scale, scale);

        // Draw character clipped to circle to hide background
        var img = images[selectedChar];
        if (img && img.complete && img.naturalWidth > 0) {
            ctx.beginPath();
            ctx.arc(0, 0, 24, 0, Math.PI * 2);
            ctx.closePath();
            ctx.clip();
            ctx.drawImage(img, -25, -25, 50, 50);
        } else {
            var charEmoji = {
                'brigadeirinho': '\uD83C\uDF69',
                'bolinho': '\uD83E\uDDC1',
                'sorvetinho': '\uD83C\uDF66',
                'balinha': '\uD83C\uDF6C'
            };
            ctx.font = '40px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(charEmoji[selectedChar] || '\uD83C\uDF6C', 0, 0);
        }

        ctx.restore();
        ctx.globalAlpha = 1;

        // Floating Text
        floatingTexts.forEach(function (t) {
            ctx.globalAlpha = t.life / 60;
            ctx.fillStyle = '#FF85A1';
            ctx.font = t.bold ? 'bold 20px Outfit, sans-serif' : '16px Outfit, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(t.text, t.x, t.y);
        });
        ctx.globalAlpha = 1;

        // Jump Particles
        jumpParticles.forEach(function (p) {
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
        });
    }

    requestAnimationFrame(function () {
        update();
        render();
    });
}

// --- Particles ---
var bgParticles = [];
function updateBG() {
    bgCtx.clearRect(0, 0, bgCanvas.width, bgCanvas.height);
    bgParticles.forEach(function (p) {
        p.y += p.speed;
        if (p.y > bgCanvas.height) p.y = -10;
        bgCtx.fillStyle = p.color;
        bgCtx.beginPath();
        bgCtx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        bgCtx.fill();
    });
    requestAnimationFrame(updateBG);
}

// --- UI Flow ---
document.getElementById('start-btn').onclick = function () {
    showScreen('char-select');
};

document.querySelectorAll('.char-card').forEach(function (card) {
    card.onclick = function () {
        selectedChar = card.dataset.char;
        startGame();
    };
});

document.getElementById('restart-btn').onclick = function () {
    // Reset hearts
    var hearts = document.querySelectorAll('.heart');
    hearts.forEach(function (h) { h.classList.remove('broken'); });
    startGame();
};

function showScreen(id) {
    document.querySelectorAll('.screen').forEach(function (s) { s.classList.add('hidden'); });
    document.getElementById(id).classList.remove('hidden');
}

function startGame() {
    showScreen('game-screen');
    gameState = 'PLAYING';
    currentLevel = 1;
    score = 0;
    lives = 3;
    jumpEnergy = 0;
    sugarTrailActive = false;
    document.getElementById('score-val').textContent = '0';
    document.getElementById('level-val').textContent = '1';
    document.getElementById('jump-bar').style.width = '0%';
    // Reset hearts
    var hearts = document.querySelectorAll('.heart');
    hearts.forEach(function (h) { h.classList.remove('broken'); });
    generateLevel(1);
}

function gameOver() {
    gameState = 'END';
    showScreen('end-screen');
    document.getElementById('end-title').textContent = 'Game Over';
    document.getElementById('end-score').textContent = 'Pontuação: ' + score;
}

function victory() {
    gameState = 'END';
    showScreen('end-screen');
    document.getElementById('end-title').textContent = 'Vitória!';
    document.getElementById('end-score').textContent = 'Você salvou o Reino Açucarado! Pontuação: ' + score;
}

function spawnFloatingText(text, x, y, bold) {
    floatingTexts.push({ text: text, x: x, y: y, life: 60, bold: bold || false });
}

function spawnJumpParticles(x, y) {
    for (var i = 0; i < 10; i++) {
        jumpParticles.push({
            x: x, y: y,
            vx: (Math.random() - 0.5) * 4,
            vy: (Math.random() - 0.5) * 4,
            life: 30,
            size: Math.random() * 4 + 2,
            color: '#FFD1DC'
        });
    }
}

// Init
window.onload = function () {
    bgCanvas.width = window.innerWidth;
    bgCanvas.height = window.innerHeight;
    for (var i = 0; i < 50; i++) {
        bgParticles.push({
            x: Math.random() * bgCanvas.width,
            y: Math.random() * bgCanvas.height,
            size: Math.random() * 5 + 2,
            speed: Math.random() * 1 + 0.5,
            color: ['#FFB7C5', '#E0BBE4', '#B2E2F2', '#FFFACD'][Math.floor(Math.random() * 4)]
        });
    }
    loadAssets();
    updateBG();
    render();
};
