/**
 * Game Entities: Player (Mario), Enemies (Goomba), Collectibles (Coins, Gravity Orbs),
 * Trampolines, and Flagpole.
 */

class Entity {
    constructor(x, y, width, height) {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        this.vx = 0;
        this.vy = 0;
        this.isAlive = true;
    }

    getBounds() {
        return { x: this.x, y: this.y, width: this.width, height: this.height };
    }

    update(dt, physicsWorld) {
        // Base entity logic
    }

    draw(ctx, cameraX, cameraY) {
        // Base render logic
    }
}

class Player extends Entity {
    constructor(x, y) {
        super(x, y, 28, 36);
        this.moveSpeed = 260;
        this.jumpForce = 520;
        this.isGrounded = false;
        this.isCeilingGrounded = false;
        this.facing = 1; // 1 = right, -1 = left
        this.intendedGravity = GRAVITY_MODES.NORMAL;
        
        // Stamina System
        this.stamina = 100;
        this.maxStamina = 100;
        this.staminaDrainRate = 18; // per second when inverted
        this.staminaRegenRate = 35;  // per second when on ground in normal mode
        this.cooldownTimer = 0;

        // Visual / Animation State
        this.animFrame = 0;
        this.animTimer = 0;
        this.invulnerableTimer = 0;
    }

    toggleGravity(physicsWorld, particles) {
        if (this.cooldownTimer > 0) return false;

        if (physicsWorld.mode === GRAVITY_MODES.NORMAL) {
            if (this.stamina < 15) return false; // Needs minimum stamina to flip
            this.intendedGravity = GRAVITY_MODES.INVERTED;
            physicsWorld.mode = GRAVITY_MODES.INVERTED;
            this.stamina -= 15;
            audio.playGravityFlip();
            if (particles) particles.emitGravityFlip(this.x + this.width / 2, this.y + this.height / 2, 'INVERTED');
        } else if (physicsWorld.mode === GRAVITY_MODES.INVERTED) {
            this.intendedGravity = GRAVITY_MODES.NORMAL;
            physicsWorld.mode = GRAVITY_MODES.NORMAL;
            audio.playGravityFlip();
            if (particles) particles.emitGravityFlip(this.x + this.width / 2, this.y + this.height / 2, 'NORMAL');
        }

        this.cooldownTimer = 0.3; // 300ms cooldown
        return true;
    }

    handleInput(keys, physicsWorld, dt, particles) {
        // Horizontal movement
        if (keys['ArrowRight'] || keys['KeyD']) {
            this.vx = this.moveSpeed;
            this.facing = 1;
        } else if (keys['ArrowLeft'] || keys['KeyA']) {
            this.vx = -this.moveSpeed;
            this.facing = -1;
        } else {
            // Apply friction
            this.vx *= (physicsWorld.mode === GRAVITY_MODES.ZERO ? 0.96 : 0.82);
            if (Math.abs(this.vx) < 5) this.vx = 0;
        }

        // Zero-G Thruster vertical controls
        if (physicsWorld.mode === GRAVITY_MODES.ZERO) {
            if (keys['ArrowUp'] || keys['KeyW']) {
                this.vy = -180;
                if (particles && Math.random() < 0.3) particles.emitZeroGTrail(this.x + 14, this.y + 36);
            } else if (keys['ArrowDown'] || keys['KeyS']) {
                this.vy = 180;
                if (particles && Math.random() < 0.3) particles.emitZeroGTrail(this.x + 14, this.y);
            } else {
                this.vy *= 0.95; // Light floating resistance
            }
        }

        // Jumping
        if ((keys['Space'] || keys['KeyW'] || keys['ArrowUp']) && !this.jumpPressedLastFrame) {
            if (physicsWorld.mode === GRAVITY_MODES.NORMAL && this.isGrounded) {
                this.vy = -this.jumpForce;
                this.isGrounded = false;
                audio.playJump();
                if (particles) particles.emitJumpDust(this.x + 14, this.y + 36, 1);
            } else if (physicsWorld.mode === GRAVITY_MODES.INVERTED && this.isGrounded) {
                this.vy = this.jumpForce; // Jump downwards when upside down
                this.isGrounded = false;
                audio.playJump();
                if (particles) particles.emitJumpDust(this.x + 14, this.y, -1);
            }
        }
        this.jumpPressedLastFrame = (keys['Space'] || keys['KeyW'] || keys['ArrowUp']);

        // Gravity Toggle
        if ((keys['ShiftLeft'] || keys['ShiftRight'] || keys['KeyG']) && !this.gravPressedLastFrame) {
            this.toggleGravity(physicsWorld, particles);
        }
        this.gravPressedLastFrame = (keys['ShiftLeft'] || keys['ShiftRight'] || keys['KeyG']);
    }

    update(dt, physicsWorld, particles) {
        // Cooldown timer update
        if (this.cooldownTimer > 0) this.cooldownTimer -= dt;
        if (this.invulnerableTimer > 0) this.invulnerableTimer -= dt;

        // Stamina drain & regen
        if (physicsWorld.mode === GRAVITY_MODES.INVERTED) {
            this.stamina -= this.staminaDrainRate * dt;
            if (this.stamina <= 0) {
                this.stamina = 0;
                // Force back to normal gravity due to energy exhaustion
                this.intendedGravity = GRAVITY_MODES.NORMAL;
                physicsWorld.mode = GRAVITY_MODES.NORMAL;
                audio.playHurt();
                if (particles) particles.emitGravityFlip(this.x + 14, this.y + 18, 'NORMAL');
            }
        } else if (physicsWorld.mode === GRAVITY_MODES.NORMAL && this.isGrounded) {
            this.stamina = Math.min(this.maxStamina, this.stamina + this.staminaRegenRate * dt);
        }

        // Apply Gravity
        const g = physicsWorld.getGravityVector();
        this.vx += g.x * dt;
        this.vy += g.y * dt;

        // Animation timer
        if (Math.abs(this.vx) > 10) {
            this.animTimer += dt;
            if (this.animTimer > 0.1) {
                this.animFrame = (this.animFrame + 1) % 4;
                this.animTimer = 0;
            }
        } else {
            this.animFrame = 0;
        }
    }

    draw(ctx, cameraX, cameraY, mode) {
        const drawX = this.x - cameraX;
        const drawY = this.y - cameraY;

        ctx.save();

        // Invulnerability flicker
        if (this.invulnerableTimer > 0 && Math.floor(Date.now() / 80) % 2 === 0) {
            ctx.globalAlpha = 0.4;
        }

        ctx.translate(drawX + this.width / 2, drawY + this.height / 2);

        // Flip vertically if inverted gravity
        if (mode === GRAVITY_MODES.INVERTED) {
            ctx.scale(1, -1);
        }
        // Flip horizontally based on facing direction
        if (this.facing === -1) {
            ctx.scale(-1, 1);
        }

        // --- Render Mario Retro Sprite ---
        // Hat & Shirt Red (#ff2a2a), Overalls Blue (#0055ff), Skin (#ffcc99)
        const isZeroG = (mode === GRAVITY_MODES.ZERO);

        // Zero-G Aura Glow
        if (isZeroG) {
            ctx.shadowColor = '#00f2fe';
            ctx.shadowBlur = 12;
        }

        // Overalls / Body
        ctx.fillStyle = isZeroG ? '#00c3ff' : '#0055ff';
        ctx.fillRect(-10, -6, 20, 20);

        // Shirt / Arms
        ctx.fillStyle = '#ff2a2a';
        ctx.fillRect(-12, -10, 24, 10);
        ctx.fillRect(this.animFrame % 2 === 0 ? -12 : -10, 4, 6, 10);
        ctx.fillRect(this.animFrame % 2 === 0 ? 6 : 4, 4, 6, 10);

        // Head / Skin
        ctx.fillStyle = '#ffcc99';
        ctx.fillRect(-8, -18, 16, 10);

        // Eyes & Mustache
        ctx.fillStyle = '#000000';
        ctx.fillRect(2, -14, 4, 4); // Eye
        ctx.fillRect(0, -10, 10, 4); // Mustache

        // Red Cap
        ctx.fillStyle = '#ff2a2a';
        ctx.fillRect(-10, -22, 20, 6);
        ctx.fillRect(-4, -20, 14, 4);

        // Shoes
        ctx.fillStyle = '#8b4513';
        ctx.fillRect(-10, 14, 8, 4);
        ctx.fillRect(2, 14, 8, 4);

        ctx.restore();
    }
}

class Goomba extends Entity {
    constructor(x, y) {
        super(x, y, 28, 28);
        this.speed = 80;
        this.vx = -this.speed;
        this.animTimer = 0;
        this.animFrame = 0;
    }

    update(dt, physicsWorld, level) {
        // Patrol AI
        const g = physicsWorld.getGravityVector();
        this.vy += g.y * dt;

        // Animate
        this.animTimer += dt;
        if (this.animTimer > 0.15) {
            this.animFrame = (this.animFrame + 1) % 2;
            this.animTimer = 0;
        }
    }

    draw(ctx, cameraX, cameraY, mode) {
        const drawX = this.x - cameraX;
        const drawY = this.y - cameraY;

        ctx.save();
        ctx.translate(drawX + this.width / 2, drawY + this.height / 2);

        if (mode === GRAVITY_MODES.INVERTED) {
            ctx.scale(1, -1);
        }

        // Brown Mushroom Body (#8b4513)
        ctx.fillStyle = '#8b4513';
        ctx.beginPath();
        ctx.arc(0, -2, 14, Math.PI, 0);
        ctx.fill();
        ctx.fillRect(-12, -2, 24, 10);

        // Eyes
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-8, -4, 4, 6);
        ctx.fillRect(4, -4, 4, 6);
        ctx.fillStyle = '#000000';
        ctx.fillRect(-6, -2, 2, 4);
        ctx.fillRect(4, -2, 2, 4);

        // Feet
        ctx.fillStyle = '#000000';
        const footOffset = this.animFrame === 0 ? -2 : 2;
        ctx.fillRect(-12 + footOffset, 8, 8, 6);
        ctx.fillRect(4 - footOffset, 8, 8, 6);

        ctx.restore();
    }
}

class Coin extends Entity {
    constructor(x, y) {
        super(x, y, 20, 20);
        this.animTimer = Math.random() * Math.PI * 2;
    }

    update(dt) {
        this.animTimer += dt * 4;
    }

    draw(ctx, cameraX, cameraY) {
        const drawX = this.x - cameraX + this.width / 2;
        const drawY = this.y - cameraY + this.height / 2;

        const scaleX = Math.cos(this.animTimer);

        ctx.save();
        ctx.translate(drawX, drawY);
        ctx.scale(scaleX, 1);

        ctx.fillStyle = '#ffd700';
        ctx.shadowColor = '#ffd700';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffaa00';
        ctx.fillRect(-3, -6, 6, 12);

        ctx.restore();
    }
}

class GravityOrb extends Entity {
    constructor(x, y) {
        super(x, y, 24, 24);
        this.pulse = 0;
    }

    update(dt) {
        this.pulse += dt * 3;
    }

    draw(ctx, cameraX, cameraY) {
        const drawX = this.x - cameraX + 12;
        const drawY = this.y - cameraY + 12;

        ctx.save();
        ctx.translate(drawX, drawY);

        const r = 10 + Math.sin(this.pulse) * 2;
        ctx.fillStyle = '#00f2fe';
        ctx.shadowColor = '#00f2fe';
        ctx.shadowBlur = 12;

        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.4, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }
}

class Flagpole extends Entity {
    constructor(x, y) {
        super(x, y, 16, 160);
        this.flagY = y + 10;
        this.isLowered = false;
    }

    draw(ctx, cameraX, cameraY) {
        const drawX = this.x - cameraX;
        const drawY = this.y - cameraY;

        ctx.save();
        // Pole
        ctx.fillStyle = '#cbd5e0';
        ctx.fillRect(drawX + 6, drawY, 4, 160);

        // Gold Top Ball
        ctx.fillStyle = '#ffd700';
        ctx.shadowColor = '#ffd700';
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.arc(drawX + 8, drawY, 8, 0, Math.PI * 2);
        ctx.fill();

        // Flag
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ff3860';
        ctx.fillRect(drawX + 10, this.flagY - cameraY, 32, 20);

        ctx.restore();
    }
}
