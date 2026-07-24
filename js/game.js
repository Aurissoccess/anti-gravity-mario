/**
 * Main Anti-Gravity Mario Game Engine & State Manager.
 * Orchestrates loop, physics, camera tracking, entities, and UI updates.
 */

const GAME_STATES = {
    MENU: 'MENU',
    PLAYING: 'PLAYING',
    LEVEL_CLEAR: 'LEVEL_CLEAR',
    GAME_OVER: 'GAME_OVER'
};

class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');

        this.width = this.canvas.width;
        this.height = this.canvas.height;

        this.physicsWorld = new PhysicsWorld(32);
        this.particleSystem = new ParticleSystem();
        this.ui = new UIManager();

        this.keys = {};
        this.state = GAME_STATES.MENU;

        this.currentLevelIndex = 0;
        this.levelFactories = [
            LevelFactory.createLevel1,
            LevelFactory.createLevel2,
            LevelFactory.createLevel3
        ];

        this.score = 0;
        this.coins = 0;
        this.lives = 3;
        this.timeRemaining = 300;

        this.cameraX = 0;
        this.cameraY = 0;

        this.lastTime = 0;

        this.initInput();
    }

    initInput() {
        window.addEventListener('keydown', (e) => {
            this.keys[e.code] = true;

            // Audio Mute toggle
            if (e.code === 'KeyM') {
                const muted = audio.toggleMute();
                this.ui.showToast(muted ? '🔇 AUDIO MUTED' : '🔊 AUDIO UNMUTED');
            }

            // Start or Next Level on Space
            if (e.code === 'Space') {
                if (this.state === GAME_STATES.MENU) {
                    this.startNewGame();
                } else if (this.state === GAME_STATES.LEVEL_CLEAR) {
                    if (this.currentLevelIndex < this.levelFactories.length - 1) {
                        this.currentLevelIndex++;
                        this.loadCurrentLevel();
                    } else {
                        this.startNewGame();
                    }
                }
            }

            // Restart Level on R
            if (e.code === 'KeyR') {
                if (this.state === GAME_STATES.GAME_OVER || this.state === GAME_STATES.PLAYING || (this.state === GAME_STATES.LEVEL_CLEAR && this.currentLevelIndex === this.levelFactories.length - 1)) {
                    if (this.lives <= 0) {
                        this.startNewGame();
                    } else {
                        this.loadCurrentLevel();
                    }
                }
            }
        });

        window.addEventListener('keyup', (e) => {
            this.keys[e.code] = false;
        });

        // Click to start audio / game
        this.canvas.addEventListener('click', () => {
            audio.init();
            if (this.state === GAME_STATES.MENU) {
                this.startNewGame();
            }
        });

        // Touch Controls helper for mobile buttons
        const bindTouchButton = (btnId, keyName) => {
            const btn = document.getElementById(btnId);
            if (!btn) return;

            const handleStart = (e) => {
                e.preventDefault();
                audio.init();
                btn.classList.add('active');

                if (this.state === GAME_STATES.MENU) {
                    this.startNewGame();
                    return;
                } else if (this.state === GAME_STATES.LEVEL_CLEAR) {
                    if (this.currentLevelIndex < this.levelFactories.length - 1) {
                        this.currentLevelIndex++;
                        this.loadCurrentLevel();
                    } else {
                        this.startNewGame();
                    }
                    return;
                } else if (this.state === GAME_STATES.GAME_OVER) {
                    this.startNewGame();
                    return;
                }

                this.keys[keyName] = true;
            };

            const handleEnd = (e) => {
                e.preventDefault();
                btn.classList.remove('active');
                this.keys[keyName] = false;
            };

            btn.addEventListener('touchstart', handleStart, { passive: false });
            btn.addEventListener('touchend', handleEnd, { passive: false });
            btn.addEventListener('mousedown', handleStart);
            btn.addEventListener('mouseup', handleEnd);
            btn.addEventListener('mouseleave', handleEnd);
        };

        bindTouchButton('btn-left', 'ArrowLeft');
        bindTouchButton('btn-right', 'ArrowRight');
        bindTouchButton('btn-jump', 'Space');
        bindTouchButton('btn-grav', 'ShiftLeft');
    }

    startNewGame() {
        this.score = 0;
        this.coins = 0;
        this.lives = 3;
        this.currentLevelIndex = 0;
        this.loadCurrentLevel();
        audio.startBGM();
    }

    loadCurrentLevel() {
        this.level = this.levelFactories[this.currentLevelIndex]();
        this.physicsWorld.mode = GRAVITY_MODES.NORMAL;
        
        this.player = new Player(this.level.playerSpawn.x, this.level.playerSpawn.y);
        this.timeRemaining = 300;
        this.state = GAME_STATES.PLAYING;

        this.ui.showToast(`STAGE ${this.level.name}`, 2000);
    }

    update(dt) {
        if (this.state !== GAME_STATES.PLAYING) return;

        // Timer update
        this.timeRemaining -= dt;
        if (this.timeRemaining <= 0) {
            this.handlePlayerDeath();
            return;
        }

        // Input & Physics update for Player
        this.player.handleInput(this.keys, this.physicsWorld, dt, this.particleSystem);
        this.player.update(dt, this.physicsWorld, this.particleSystem);
        this.physicsWorld.resolveTileCollisions(this.player, this.level, dt);
        this.physicsWorld.checkTriggerZones(this.player, this.level);

        // Check level pit bounds death
        if (this.player.y > this.level.height + 100 || this.player.y < -150) {
            this.handlePlayerDeath();
            return;
        }

        // Camera Smooth Tracking
        const targetCamX = this.player.x - this.width / 3;
        this.cameraX += (targetCamX - this.cameraX) * 0.1;
        this.cameraX = Math.max(0, Math.min(this.level.width - this.width, this.cameraX));

        // Update Particles
        this.particleSystem.update(dt);

        // Update Coins & Collisions
        for (let i = this.level.coins.length - 1; i >= 0; i--) {
            const coin = this.level.coins[i];
            coin.update(dt);
            if (this.physicsWorld.checkAABB(this.player.getBounds(), coin.getBounds())) {
                this.coins++;
                this.score += 100;
                audio.playCoin();
                this.particleSystem.emitCoinSparkle(coin.x + 10, coin.y + 10);
                this.level.coins.splice(i, 1);
            }
        }

        // Update Gravity Orbs
        for (let i = this.level.gravityOrbs.length - 1; i >= 0; i--) {
            const orb = this.level.gravityOrbs[i];
            orb.update(dt);
            if (this.physicsWorld.checkAABB(this.player.getBounds(), orb.getBounds())) {
                this.player.stamina = this.player.maxStamina; // Full stamina refill
                this.score += 200;
                audio.playGravityFlip();
                this.particleSystem.emitGravityFlip(orb.x + 12, orb.y + 12, 'ZERO');
                this.ui.showToast('⚡ GRAVITY POWER RECHARGED!', 1500);
                this.level.gravityOrbs.splice(i, 1);
            }
        }

        // Update Enemies & Collisions
        for (let i = this.level.enemies.length - 1; i >= 0; i--) {
            const enemy = this.level.enemies[i];
            enemy.update(dt, this.physicsWorld, this.level);
            this.physicsWorld.resolveTileCollisions(enemy, this.level, dt);

            if (this.physicsWorld.checkAABB(this.player.getBounds(), enemy.getBounds())) {
                // Stomp Detection logic depending on gravity mode!
                let isStomp = false;
                if (this.physicsWorld.mode === GRAVITY_MODES.NORMAL && this.player.vy > 0 && this.player.y < enemy.y) {
                    isStomp = true;
                } else if (this.physicsWorld.mode === GRAVITY_MODES.INVERTED && this.player.vy < 0 && this.player.y > enemy.y) {
                    isStomp = true;
                }

                if (isStomp) {
                    // Stomped Enemy!
                    audio.playStomp();
                    this.score += 200;
                    this.player.vy = (this.physicsWorld.mode === GRAVITY_MODES.INVERTED ? 300 : -300);
                    this.particleSystem.emitCoinSparkle(enemy.x + 14, enemy.y + 14);
                    this.level.enemies.splice(i, 1);
                } else if (this.player.invulnerableTimer <= 0) {
                    // Player Hurt!
                    this.handlePlayerHurt();
                }
            }
        }

        // Check Flagpole Level Completion
        if (this.level.flagpole && this.physicsWorld.checkAABB(this.player.getBounds(), this.level.flagpole.getBounds())) {
            this.handleLevelWin();
        }

        // Update HUD UI
        this.ui.updateHUD(
            this.score,
            this.coins,
            this.level.name,
            this.lives,
            this.timeRemaining,
            this.player.stamina,
            this.player.maxStamina,
            this.physicsWorld.mode
        );
    }

    handlePlayerHurt() {
        this.lives--;
        audio.playHurt();
        this.player.invulnerableTimer = 1.5; // 1.5s invulnerability window
        if (this.lives <= 0) {
            this.state = GAME_STATES.GAME_OVER;
            audio.stopBGM();
        } else {
            this.ui.showToast('💥 OUCH! LIVES LEFT: ' + this.lives, 1500);
        }
    }

    handlePlayerDeath() {
        this.lives--;
        audio.playHurt();
        if (this.lives <= 0) {
            this.state = GAME_STATES.GAME_OVER;
            audio.stopBGM();
        } else {
            this.loadCurrentLevel();
        }
    }

    handleLevelWin() {
        this.state = GAME_STATES.LEVEL_CLEAR;
        audio.playWin();
        this.particleSystem.emitCelebration(this.player.x, this.player.y);
        const isLast = (this.currentLevelIndex === this.levelFactories.length - 1);
        this.ui.showToast(isLast ? '🎉 CONGRATULATIONS! ALL STAGES CLEARED!' : '🚩 STAGE CLEAR!', 3000);
    }

    draw() {
        this.ctx.clearRect(0, 0, this.width, this.height);

        if (this.state === GAME_STATES.MENU) {
            this.ui.drawMenuScreen(this.ctx, this.width, this.height);
            return;
        }

        // Draw Parallax Background
        this.level.drawBackground(this.ctx, this.cameraX, this.cameraY, this.width, this.height);

        // Draw Trigger Zones
        this.level.drawTriggerZones(this.ctx, this.cameraX, this.cameraY);

        // Draw Tiles / Blocks
        this.level.tiles.forEach(tile => tile.draw(this.ctx, this.cameraX, this.cameraY));

        // Draw Collectibles & Entities
        this.level.coins.forEach(coin => coin.draw(this.ctx, this.cameraX, this.cameraY));
        this.level.gravityOrbs.forEach(orb => orb.draw(this.ctx, this.cameraX, this.cameraY));
        if (this.level.flagpole) this.level.flagpole.draw(this.ctx, this.cameraX, this.cameraY);

        // Draw Enemies
        this.level.enemies.forEach(enemy => enemy.draw(this.ctx, this.cameraX, this.cameraY, this.physicsWorld.mode));

        // Draw Player
        this.player.draw(this.ctx, this.cameraX, this.cameraY, this.physicsWorld.mode);

        // Draw Particles
        this.particleSystem.draw(this.ctx, this.cameraX, this.cameraY);

        // Draw State Overlays (Game Over / Win)
        if (this.state === GAME_STATES.GAME_OVER) {
            this.ui.drawGameOverScreen(this.ctx, this.width, this.height);
        } else if (this.state === GAME_STATES.LEVEL_CLEAR) {
            const isLast = (this.currentLevelIndex === this.levelFactories.length - 1);
            this.ui.drawWinScreen(this.ctx, this.width, this.height, isLast);
        }
    }

    loop(timestamp) {
        const dt = Math.min((timestamp - this.lastTime) / 1000, 0.05); // Cap delta time to prevent spiraling
        this.lastTime = timestamp;

        this.update(dt);
        this.draw();

        requestAnimationFrame((t) => this.loop(t));
    }

    start() {
        requestAnimationFrame((t) => {
            this.lastTime = t;
            this.loop(t);
        });
    }
}

// Instantiate and start game when DOM is loaded
window.addEventListener('DOMContentLoaded', () => {
    const game = new Game();
    game.start();
});
