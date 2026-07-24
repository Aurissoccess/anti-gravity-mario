/**
 * UI Manager: Synchronizes HTML HUD elements and renders canvas overlays
 * for Start Menu, Game Over, and Level Complete screens.
 */
class UIManager {
    constructor() {
        this.scoreVal = document.getElementById('score-val');
        this.coinVal = document.getElementById('coin-val');
        this.levelVal = document.getElementById('level-val');
        this.livesContainer = document.getElementById('lives-container');
        this.timeVal = document.getElementById('time-val');
        this.staminaFill = document.getElementById('stamina-fill');
        this.staminaText = document.getElementById('stamina-text');
        this.gravityIcon = document.getElementById('gravity-icon');
        this.gravityText = document.getElementById('gravity-text');
        this.toast = document.getElementById('game-toast');
    }

    updateHUD(score, coins, levelName, lives, timeRemaining, stamina, maxStamina, gravityMode) {
        if (this.scoreVal) this.scoreVal.innerText = String(score).padStart(6, '0');
        if (this.coinVal) this.coinVal.innerText = String(coins).padStart(2, '0');
        if (this.levelVal) this.levelVal.innerText = levelName;
        if (this.livesContainer) {
            let hearts = '';
            for (let i = 0; i < lives; i++) hearts += '❤️';
            this.livesContainer.innerText = hearts || '💀';
        }
        if (this.timeVal) this.timeVal.innerText = String(Math.max(0, Math.ceil(timeRemaining)));

        // Stamina Fill
        const pct = Math.max(0, Math.min(100, (stamina / maxStamina) * 100));
        if (this.staminaFill) {
            this.staminaFill.style.width = `${pct}%`;
            if (pct < 25) {
                this.staminaFill.classList.add('low');
            } else {
                this.staminaFill.classList.remove('low');
            }
        }
        if (this.staminaText) this.staminaText.innerText = `${Math.round(pct)}%`;

        // Gravity Indicator
        if (this.gravityIcon && this.gravityText) {
            this.gravityIcon.className = 'grav-icon';
            if (gravityMode === GRAVITY_MODES.INVERTED) {
                this.gravityIcon.innerText = '↑';
                this.gravityIcon.classList.add('up');
                this.gravityText.innerText = 'INVERTED';
            } else if (gravityMode === GRAVITY_MODES.ZERO) {
                this.gravityIcon.innerText = '•';
                this.gravityIcon.classList.add('zero');
                this.gravityText.innerText = 'ZERO-G';
            } else {
                this.gravityIcon.innerText = '↓';
                this.gravityIcon.classList.add('down');
                this.gravityText.innerText = 'NORMAL';
            }
        }
    }

    showToast(message, duration = 2500) {
        if (!this.toast) return;
        this.toast.innerText = message;
        this.toast.classList.remove('hidden');
        if (this.toastTimeout) clearTimeout(this.toastTimeout);
        this.toastTimeout = setTimeout(() => {
            this.toast.classList.add('hidden');
        }, duration);
    }

    drawMenuScreen(ctx, width, height) {
        ctx.save();
        ctx.fillStyle = 'rgba(11, 13, 25, 0.85)';
        ctx.fillRect(0, 0, width, height);

        // Retro Title
        ctx.font = '28px "Press Start 2P"';
        ctx.fillStyle = '#00f2fe';
        ctx.shadowColor = '#00f2fe';
        ctx.shadowBlur = 20;
        ctx.textAlign = 'center';
        ctx.fillText('ANTI-GRAVITY MARIO', width / 2, height / 2 - 80);

        ctx.font = '14px "Press Start 2P"';
        ctx.fillStyle = '#ff3860';
        ctx.shadowColor = '#ff3860';
        ctx.shadowBlur = 10;
        ctx.fillText('2D PHYSICS PLATFORMER', width / 2, height / 2 - 40);

        // Instruction
        const pulse = Math.floor(Date.now() / 400) % 2 === 0;
        if (pulse) {
            ctx.font = '13px "Press Start 2P"';
            ctx.fillStyle = '#ffd700';
            ctx.shadowBlur = 0;
            ctx.fillText('PRESS SPACE TO START GAME', width / 2, height / 2 + 50);
        }

        ctx.font = '10px "Press Start 2P"';
        ctx.fillStyle = '#a0aec0';
        ctx.fillText('Shift: Anti-Grav | Space: Jump | A/D: Move', width / 2, height / 2 + 110);

        ctx.restore();
    }

    drawGameOverScreen(ctx, width, height) {
        ctx.save();
        ctx.fillStyle = 'rgba(20, 5, 10, 0.9)';
        ctx.fillRect(0, 0, width, height);

        ctx.font = '32px "Press Start 2P"';
        ctx.fillStyle = '#ff3860';
        ctx.shadowColor = '#ff3860';
        ctx.shadowBlur = 20;
        ctx.textAlign = 'center';
        ctx.fillText('GAME OVER', width / 2, height / 2 - 30);

        ctx.font = '12px "Press Start 2P"';
        ctx.fillStyle = '#ffffff';
        ctx.shadowBlur = 0;
        ctx.fillText('PRESS R TO RESTART LEVEL', width / 2, height / 2 + 30);

        ctx.restore();
    }

    drawWinScreen(ctx, width, height, isLastLevel) {
        ctx.save();
        ctx.fillStyle = 'rgba(5, 25, 20, 0.9)';
        ctx.fillRect(0, 0, width, height);

        ctx.font = '26px "Press Start 2P"';
        ctx.fillStyle = '#48bb78';
        ctx.shadowColor = '#48bb78';
        ctx.shadowBlur = 20;
        ctx.textAlign = 'center';
        ctx.fillText(isLastLevel ? 'VICTORY! ALL LEVELS CLEARED!' : 'STAGE CLEAR!', width / 2, height / 2 - 40);

        ctx.font = '12px "Press Start 2P"';
        ctx.fillStyle = '#ffd700';
        ctx.shadowBlur = 0;
        ctx.fillText(isLastLevel ? 'PRESS R TO PLAY AGAIN' : 'PRESS SPACE FOR NEXT STAGE', width / 2, height / 2 + 30);

        ctx.restore();
    }
}
