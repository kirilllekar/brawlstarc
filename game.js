const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

canvas.width = 1280;
canvas.height = 720;

const TILE_SIZE = 64;
const MAP_WIDTH = 20;
const MAP_HEIGHT = 12;

let currentMode = 'crystal';
let trophies = 0;
let gameState = 'menu';

const keys = {};
const mouse = { x: 0, y: 0, down: false };

class Particle {
    constructor(x, y, vx, vy, life, color, size) {
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.life = life;
        this.maxLife = life;
        this.color = color;
        this.size = size;
        this.active = true;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.vx *= 0.98;
        this.vy *= 0.98;
        this.life--;
        if (this.life <= 0) this.active = false;
    }

    draw(ctx) {
        const alpha = this.life / this.maxLife;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x - this.size/2, this.y - this.size/2, this.size, this.size);
        ctx.globalAlpha = 1;
    }
}

class ParticleSystem {
    constructor() {
        this.particles = [];
    }

    emit(x, y, count, color, speed = 3, size = 4, life = 30) {
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const vel = Math.random() * speed;
            this.particles.push(new Particle(
                x, y,
                Math.cos(angle) * vel,
                Math.sin(angle) * vel,
                life + Math.random() * 10,
                color,
                size + Math.random() * 2
            ));
        }
    }

    update() {
        this.particles = this.particles.filter(p => {
            p.update();
            return p.active;
        });
    }

    draw(ctx) {
        this.particles.forEach(p => p.draw(ctx));
    }
}

class Bullet {
    constructor(x, y, angle, speed, damage, owner, isSuper = false) {
        this.x = x;
        this.y = y;
        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed;
        this.damage = damage;
        this.owner = owner;
        this.isSuper = isSuper;
        this.radius = isSuper ? 8 : 5;
        this.active = true;
        this.life = 60;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.life--;
        if (this.life <= 0) this.active = false;
    }

    draw(ctx) {
        ctx.fillStyle = this.isSuper ? '#ff6b6b' : '#ffd700';
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.stroke();
    }
}

class Map {
    constructor() {
        this.tiles = [];
        this.bushes = [];
        this.generate();
    }

    generate() {
        this.tiles = [];
        this.bushes = [];
        
        for (let y = 0; y < MAP_HEIGHT; y++) {
            this.tiles[y] = [];
            for (let x = 0; x < MAP_WIDTH; x++) {
                if (x === 0 || x === MAP_WIDTH-1 || y === 0 || y === MAP_HEIGHT-1) {
                    this.tiles[y][x] = 'wall';
                } else if (Math.random() < 0.1) {
                    this.tiles[y][x] = 'wall';
                } else if (Math.random() < 0.15) {
                    this.tiles[y][x] = 'bush';
                    this.bushes.push({x, y});
                } else {
                    this.tiles[y][x] = 'empty';
                }
            }
        }

        for (let i = 0; i < 5; i++) {
            const bx = Math.floor(Math.random() * (MAP_WIDTH - 4)) + 2;
            const by = Math.floor(Math.random() * (MAP_HEIGHT - 4)) + 2;
            for (let dy = -1; dy <= 1; dy++) {
                for (let dx = -1; dx <= 1; dx++) {
                    const tx = bx + dx;
                    const ty = by + dy;
                    if (tx > 0 && tx < MAP_WIDTH-1 && ty > 0 && ty < MAP_HEIGHT-1) {
                        this.tiles[ty][tx] = 'bush';
                        if (!this.bushes.find(b => b.x === tx && b.y === ty)) {
                            this.bushes.push({x: tx, y: ty});
                        }
                    }
                }
            }
        }
    }

    draw(ctx) {
        for (let y = 0; y < MAP_HEIGHT; y++) {
            for (let x = 0; x < MAP_WIDTH; x++) {
                const tile = this.tiles[y][x];
                const px = x * TILE_SIZE;
                const py = y * TILE_SIZE;

                if (tile === 'wall') {
                    ctx.fillStyle = '#34495e';
                    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
                    ctx.strokeStyle = '#2c3e50';
                    ctx.lineWidth = 2;
                    ctx.strokeRect(px, py, TILE_SIZE, TILE_SIZE);
                } else if (tile === 'bush') {
                    ctx.fillStyle = '#27ae60';
                    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
                    ctx.fillStyle = '#229954';
                    for (let i = 0; i < 5; i++) {
                        const cx = px + Math.random() * TILE_SIZE;
                        const cy = py + Math.random() * TILE_SIZE;
                        ctx.beginPath();
                        ctx.arc(cx, cy, 8, 0, Math.PI * 2);
                        ctx.fill();
                    }
                } else {
                    ctx.fillStyle = (x + y) % 2 === 0 ? '#95a5a6' : '#7f8c8d';
                    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
                }
            }
        }
    }

    isWall(x, y) {
        const tx = Math.floor(x / TILE_SIZE);
        const ty = Math.floor(y / TILE_SIZE);
        if (tx < 0 || tx >= MAP_WIDTH || ty < 0 || ty >= MAP_HEIGHT) return true;
        return this.tiles[ty][tx] === 'wall';
    }

    isBush(x, y) {
        const tx = Math.floor(x / TILE_SIZE);
        const ty = Math.floor(y / TILE_SIZE);
        if (tx < 0 || tx >= MAP_WIDTH || ty < 0 || ty >= MAP_HEIGHT) return false;
        return this.tiles[ty][tx] === 'bush';
    }
}

class Player {
    constructor(x, y, isBot = false, team = 0) {
        this.x = x;
        this.y = y;
        this.radius = 20;
        this.speed = 3;
        this.hp = 100;
        this.maxHp = 100;
        this.displayHp = 100;
        this.team = team;
        this.isBot = isBot;
        this.superCharge = 0;
        this.maxSuper = 100;
        this.inBush = false;
        this.shootCooldown = 0;
        this.angle = 0;
        this.active = true;
    }

    update(map, particles) {
        if (this.hp <= 0) {
            this.active = false;
            return;
        }

        this.displayHp += (this.hp - this.displayHp) * 0.1;
        this.inBush = map.isBush(this.x, this.y);

        if (this.shootCooldown > 0) this.shootCooldown--;

        if (this.isBot) {
            this.botAI(map, particles);
        }
    }

    botAI(map, particles) {
        const game = window.game;
        const enemies = game.players.filter(p => p.team !== this.team && p.active);
        if (enemies.length === 0) return;

        let target = enemies[0];
        let minDist = Infinity;
        enemies.forEach(e => {
            const d = Math.hypot(e.x - this.x, e.y - this.y);
            if (d < minDist) {
                minDist = d;
                target = e;
            }
        });

        this.angle = Math.atan2(target.y - this.y, target.x - this.x);

        if (this.hp < 30) {
            this.x -= Math.cos(this.angle) * this.speed;
            this.y -= Math.sin(this.angle) * this.speed;
        } else if (minDist > 200) {
            this.x += Math.cos(this.angle) * this.speed;
            this.y += Math.sin(this.angle) * this.speed;
        }

        if (this.shootCooldown === 0 && minDist < 300) {
            this.shoot(particles);
        }

        if (Math.random() < 0.02 && map.isBush(this.x, this.y)) {
            this.x += (Math.random() - 0.5) * 50;
            this.y += (Math.random() - 0.5) * 50;
        }
    }

    shoot(particles) {
        if (this.shootCooldown > 0) return;
        
        const game = window.game;
        const spread = 0.4;
        const bullets = 5;
        
        for (let i = 0; i < bullets; i++) {
            const angle = this.angle - spread/2 + (spread / (bullets-1)) * i;
            game.bullets.push(new Bullet(
                this.x, this.y, angle, 8, 10, this
            ));
        }

        particles.emit(this.x, this.y, 10, '#ff9ff3', 2, 3, 20);
        this.shootCooldown = 30;
    }

    useSuper(particles) {
        if (this.superCharge < this.maxSuper) return;

        const game = window.game;
        const spread = 0.8;
        const bullets = 8;
        
        for (let i = 0; i < bullets; i++) {
            const angle = this.angle - spread/2 + (spread / (bullets-1)) * i;
            game.bullets.push(new Bullet(
                this.x, this.y, angle, 10, 25, this, true
            ));
        }

        particles.emit(this.x, this.y, 30, '#ff6b6b', 5, 6, 40);
        game.screenShake = 20;
        this.superCharge = 0;
    }

    draw(ctx) {
        if (!this.active) return;

        const alpha = this.inBush && !this.isBot ? 0.3 : 1;
        ctx.globalAlpha = alpha;

        ctx.fillStyle = this.team === 0 ? '#3498db' : '#e74c3c';
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(this.x, this.y);
        ctx.lineTo(
            this.x + Math.cos(this.angle) * 30,
            this.y + Math.sin(this.angle) * 30
        );
        ctx.stroke();

        ctx.globalAlpha = 1;

        const hpWidth = 40;
        const hpHeight = 6;
        const hpX = this.x - hpWidth/2;
        const hpY = this.y - this.radius - 15;

        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(hpX, hpY, hpWidth, hpHeight);

        const displayHpPercent = this.displayHp / this.maxHp;
        ctx.fillStyle = '#e74c3c';
        ctx.fillRect(hpX, hpY, hpWidth * displayHpPercent, hpHeight);

        const hpPercent = this.hp / this.maxHp;
        ctx.fillStyle = '#f39c12';
        ctx.fillRect(hpX, hpY, hpWidth * hpPercent, hpHeight);
    }

    takeDamage(damage, particles) {
        this.hp -= damage;
        particles.emit(this.x, this.y, 15, '#ff6b6b', 3, 4, 25);
        if (window.game) window.game.screenShake = 10;
    }
}

class Game {
    constructor() {
        this.players = [];
        this.bullets = [];
        this.map = null;
        this.particles = new ParticleSystem();
        this.screenShake = 0;
        this.objectiveCount = 0;
        this.gameTime = 0;
        this.maxGameTime = 180 * 60;
    }

    start() {
        this.map = new Map();
        this.players = [];
        this.bullets = [];
        this.objectiveCount = 0;
        this.gameTime = 0;

        const player = new Player(200, 360, false, 0);
        this.players.push(player);

        for (let i = 0; i < 2; i++) {
            const ally = new Player(200 + i * 50, 360 + i * 50, true, 0);
            this.players.push(ally);
        }

        for (let i = 0; i < 3; i++) {
            const enemy = new Player(1000 + i * 50, 360 + i * 50, true, 1);
            this.players.push(enemy);
        }

        gameState = 'playing';
        document.getElementById('mainMenu').classList.add('hidden');
        document.getElementById('modeMenu').classList.add('hidden');
        document.getElementById('gameHUD').classList.remove('hidden');
    }

    update() {
        if (gameState !== 'playing') return;

        this.gameTime++;
        if (this.gameTime >= this.maxGameTime) {
            this.endGame(false);
            return;
        }

        const player = this.players[0];
        if (player.active) {
            let dx = 0, dy = 0;
            if (keys['w'] || keys['ArrowUp']) dy -= 1;
            if (keys['s'] || keys['ArrowDown']) dy += 1;
            if (keys['a'] || keys['ArrowLeft']) dx -= 1;
            if (keys['d'] || keys['ArrowRight']) dx += 1;

            if (dx !== 0 || dy !== 0) {
                const len = Math.hypot(dx, dy);
                dx /= len;
                dy /= len;
                const newX = player.x + dx * player.speed;
                const newY = player.y + dy * player.speed;

                if (!this.map.isWall(newX, player.y)) player.x = newX;
                if (!this.map.isWall(player.x, newY)) player.y = newY;
            }

            player.angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);

            if (mouse.down && player.shootCooldown === 0) {
                player.shoot(this.particles);
            }

            if (keys[' '] || keys['Shift']) {
                player.useSuper(this.particles);
            }
        }

        this.players.forEach(p => p.update(this.map, this.particles));

        this.bullets = this.bullets.filter(b => {
            b.update();
            if (!b.active) return false;

            if (this.map.isWall(b.x, b.y)) {
                this.particles.emit(b.x, b.y, 8, '#ffd700', 2, 3, 20);
                return false;
            }

            for (let p of this.players) {
                if (!p.active || p === b.owner || p.team === b.owner.team) continue;
                
                const dist = Math.hypot(p.x - b.x, p.y - b.y);
                if (dist < p.radius + b.radius) {
                    p.takeDamage(b.damage, this.particles);
                    b.owner.superCharge = Math.min(b.owner.maxSuper, b.owner.superCharge + 5);
                    this.particles.emit(b.x, b.y, 12, '#ff9ff3', 3, 4, 25);
                    return false;
                }
            }

            return true;
        });

        this.particles.update();

        if (this.screenShake > 0) this.screenShake--;

        this.updateHUD();

        const activeEnemies = this.players.filter(p => p.team === 1 && p.active);
        if (activeEnemies.length === 0) {
            this.endGame(true);
        }

        const activeAllies = this.players.filter(p => p.team === 0 && p.active);
        if (activeAllies.length === 0) {
            this.endGame(false);
        }
    }

    draw() {
        ctx.save();

        if (this.screenShake > 0) {
            const shakeX = (Math.random() - 0.5) * this.screenShake;
            const shakeY = (Math.random() - 0.5) * this.screenShake;
            ctx.translate(shakeX, shakeY);
        }

        ctx.fillStyle = '#2d3436';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        this.map.draw(ctx);

        this.bullets.forEach(b => b.draw(ctx));
        this.players.forEach(p => p.draw(ctx));
        this.particles.draw(ctx);

        ctx.restore();
    }

    updateHUD() {
        const player = this.players[0];
        if (!player) return;

        const hpPercent = (player.hp / player.maxHp) * 100;
        document.querySelector('.healthBarYellow').style.width = hpPercent + '%';
        
        const displayHpPercent = (player.displayHp / player.maxHp) * 100;
        document.querySelector('.healthBarRed').style.width = displayHpPercent + '%';

        const superPercent = (player.superCharge / player.maxSuper) * 100;
        document.querySelector('.superFill').style.width = superPercent + '%';

        document.getElementById('objectiveCount').textContent = this.objectiveCount;
    }

    endGame(won) {
        gameState = 'result';
        document.getElementById('gameHUD').classList.add('hidden');
        document.getElementById('resultScreen').classList.remove('hidden');
        
        const title = document.getElementById('resultTitle');
        if (won) {
            title.textContent = 'ПОБЕДА!';
            title.style.color = '#ffd700';
            trophies += 10;
            document.getElementById('trophyCount').textContent = trophies;
        } else {
            title.textContent = 'ПОРАЖЕНИЕ';
            title.style.color = '#e74c3c';
        }
    }
}

let game;

document.getElementById('playBtn').addEventListener('click', () => {
    document.getElementById('mainMenu').classList.add('hidden');
    document.getElementById('modeMenu').classList.remove('hidden');
});

document.getElementById('backBtn').addEventListener('click', () => {
    document.getElementById('modeMenu').classList.add('hidden');
    document.getElementById('mainMenu').classList.remove('hidden');
});

document.querySelectorAll('.modeCard').forEach(card => {
    card.addEventListener('click', () => {
        currentMode = card.dataset.mode;
        game = new Game();
        window.game = game;
        game.start();
    });
});

document.getElementById('continueBtn').addEventListener('click', () => {
    document.getElementById('resultScreen').classList.add('hidden');
    document.getElementById('mainMenu').classList.remove('hidden');
});

document.addEventListener('keydown', (e) => {
    keys[e.key] = true;
});

document.addEventListener('keyup', (e) => {
    keys[e.key] = false;
});

canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
    mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
});

canvas.addEventListener('mousedown', () => {
    mouse.down = true;
});

canvas.addEventListener('mouseup', () => {
    mouse.down = false;
});

function gameLoop() {
    if (game && gameState === 'playing') {
        game.update();
        game.draw();
    }
    requestAnimationFrame(gameLoop);
}

gameLoop();