/**
 * Dynamic Particle System for visual feedback.
 */
class Particle {
    constructor(x, y, vx, vy, color, size, life, shape = 'circle') {
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.color = color;
        this.size = size;
        this.life = life;
        this.maxLife = life;
        this.shape = shape;
    }

    update(dt) {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.life -= dt;
    }

    draw(ctx, cameraX = 0, cameraY = 0) {
        const alpha = Math.max(0, this.life / this.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = this.color;
        
        const drawX = this.x - cameraX;
        const drawY = this.y - cameraY;

        if (this.shape === 'circle') {
            ctx.beginPath();
            ctx.arc(drawX, drawY, this.size, 0, Math.PI * 2);
            ctx.fill();
        } else if (this.shape === 'rect') {
            ctx.fillRect(drawX - this.size / 2, drawY - this.size / 2, this.size, this.size);
        } else if (this.shape === 'star') {
            ctx.fillRect(drawX - this.size / 2, drawY - 1, this.size, 2);
            ctx.fillRect(drawX - 1, drawY - this.size / 2, 2, this.size);
        }
        ctx.restore();
    }
}

class ParticleSystem {
    constructor() {
        this.particles = [];
    }

    update(dt) {
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.update(dt);
            if (p.life <= 0) {
                this.particles.splice(i, 1);
            }
        }
    }

    draw(ctx, cameraX, cameraY) {
        this.particles.forEach(p => p.draw(ctx, cameraX, cameraY));
    }

    // --- Presets ---

    emitGravityFlip(x, y, mode) {
        const color = mode === 'INVERTED' ? '#ed64a6' : mode === 'ZERO' ? '#00f2fe' : '#48bb78';
        for (let i = 0; i < 24; i++) {
            const angle = (Math.PI * 2 * i) / 24;
            const speed = 120 + Math.random() * 100;
            const vx = Math.cos(angle) * speed;
            const vy = Math.sin(angle) * speed;
            this.particles.push(new Particle(x, y, vx, vy, color, 3 + Math.random() * 3, 0.4 + Math.random() * 0.2, 'circle'));
        }
    }

    emitJumpDust(x, y, dirY = 1) {
        for (let i = 0; i < 10; i++) {
            const vx = (Math.random() - 0.5) * 80;
            const vy = dirY * (20 + Math.random() * 40);
            this.particles.push(new Particle(x + (Math.random() - 0.5) * 20, y, vx, vy, '#cbd5e0', 2 + Math.random() * 2, 0.3, 'circle'));
        }
    }

    emitCoinSparkle(x, y) {
        for (let i = 0; i < 12; i++) {
            const vx = (Math.random() - 0.5) * 120;
            const vy = (Math.random() - 0.5) * 120;
            this.particles.push(new Particle(x, y, vx, vy, '#ffd700', 3 + Math.random() * 3, 0.5, 'star'));
        }
    }

    emitZeroGTrail(x, y) {
        const vx = (Math.random() - 0.5) * 20;
        const vy = (Math.random() - 0.5) * 20;
        this.particles.push(new Particle(x, y, vx, vy, '#00f2fe', 2, 0.4, 'circle'));
    }

    emitCelebration(x, y) {
        const colors = ['#ff3860', '#00f2fe', '#ffd700', '#9d4edd', '#48bb78'];
        for (let i = 0; i < 40; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 80 + Math.random() * 180;
            const color = colors[Math.floor(Math.random() * colors.length)];
            this.particles.push(new Particle(
                x, y, 
                Math.cos(angle) * speed, 
                Math.sin(angle) * speed, 
                color, 
                3 + Math.random() * 4, 
                0.8 + Math.random() * 0.4, 
                'star'
            ));
        }
    }
}
