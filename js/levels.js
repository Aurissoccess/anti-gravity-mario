/**
 * Level Manager & Map Data Parser.
 * Defines tile structures, background aesthetics, trigger zones, and entity spawns.
 */

class Tile {
    constructor(x, y, width, height, type = 'SOLID', color = '#4a5568') {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        this.type = type; // SOLID, ONE_WAY, SPIKE
        this.color = color;
        this.isSolid = (type === 'SOLID');
        this.isOneWay = (type === 'ONE_WAY');
        this.isSpike = (type === 'SPIKE');
    }

    draw(ctx, cameraX, cameraY) {
        const drawX = this.x - cameraX;
        const drawY = this.y - cameraY;

        ctx.save();
        if (this.isSpike) {
            ctx.fillStyle = '#ff3860';
            ctx.beginPath();
            ctx.moveTo(drawX, drawY + this.height);
            ctx.lineTo(drawX + this.width / 2, drawY);
            ctx.lineTo(drawX + this.width, drawY + this.height);
            ctx.closePath();
            ctx.fill();
        } else if (this.isOneWay) {
            ctx.fillStyle = '#48bb78';
            ctx.fillRect(drawX, drawY, this.width, 6);
            ctx.fillStyle = 'rgba(72, 187, 120, 0.3)';
            ctx.fillRect(drawX, drawY + 6, this.width, this.height - 6);
        } else {
            // Brick / Solid Block Rendering with retro border highlights
            ctx.fillStyle = this.color;
            ctx.fillRect(drawX, drawY, this.width, this.height);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
            ctx.lineWidth = 2;
            ctx.strokeRect(drawX, drawY, this.width, this.height);
        }
        ctx.restore();
    }
}

class Level {
    constructor(id, name, width, height, theme = 'OVERWORLD') {
        this.id = id;
        this.name = name;
        this.width = width;
        this.height = height;
        this.theme = theme;
        this.tiles = [];
        this.triggerZones = [];
        this.enemies = [];
        this.coins = [];
        this.gravityOrbs = [];
        this.flagpole = null;
        this.playerSpawn = { x: 60, y: 380 };
    }

    getIntersectingTiles(bounds) {
        const result = [];
        for (let tile of this.tiles) {
            if (
                bounds.x < tile.x + tile.width &&
                bounds.x + bounds.width > tile.x &&
                bounds.y < tile.y + tile.height &&
                bounds.y + bounds.height > tile.y
            ) {
                result.push(tile);
            }
        }
        return result;
    }

    drawBackground(ctx, cameraX, cameraY, canvasWidth, canvasHeight) {
        ctx.save();
        if (this.theme === 'OVERWORLD') {
            const grad = ctx.createLinearGradient(0, 0, 0, canvasHeight);
            grad.addColorStop(0, '#0f172a');
            grad.addColorStop(1, '#1e293b');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, canvasWidth, canvasHeight);

            // Parallax Mountains / Hills
            ctx.fillStyle = 'rgba(30, 41, 59, 0.6)';
            for (let i = 0; i < 10; i++) {
                const hX = (i * 300) - (cameraX * 0.2) % 300;
                ctx.beginPath();
                ctx.arc(hX + 150, canvasHeight + 100, 200, Math.PI, 0);
                ctx.fill();
            }
        } else if (this.theme === 'COSMOS') {
            ctx.fillStyle = '#05050f';
            ctx.fillRect(0, 0, canvasWidth, canvasHeight);

            // Parallax Stars
            ctx.fillStyle = '#ffffff';
            for (let i = 0; i < 60; i++) {
                const sx = (i * 137.5) % canvasWidth;
                const sy = (i * 93.1) % canvasHeight;
                const alpha = (Math.sin(Date.now() * 0.003 + i) + 1) / 2;
                ctx.globalAlpha = alpha;
                ctx.fillRect(sx, sy, 2, 2);
            }
            ctx.globalAlpha = 1.0;
        }
        ctx.restore();
    }

    drawTriggerZones(ctx, cameraX, cameraY) {
        for (let z of this.triggerZones) {
            const drawX = z.x - cameraX;
            const drawY = z.y - cameraY;

            ctx.save();
            if (z.type === 'ZERO_G') {
                ctx.fillStyle = 'rgba(0, 242, 254, 0.15)';
                ctx.strokeStyle = '#00f2fe';
                ctx.lineWidth = 2;
                ctx.setLineDash([6, 6]);
                ctx.fillRect(drawX, drawY, z.width, z.height);
                ctx.strokeRect(drawX, drawY, z.width, z.height);

                // Zero-G Zone Label
                ctx.font = '10px "Press Start 2P"';
                ctx.fillStyle = '#00f2fe';
                ctx.textAlign = 'center';
                ctx.fillText('ZERO-G ZONE', drawX + z.width / 2, drawY + 20);
            }
            ctx.restore();
        }
    }
}

class LevelFactory {
    static createLevel1() {
        const lvl = new Level(1, "1-1: Gravity Intro", 2400, 540, 'OVERWORLD');
        const T = 32;

        // Ground Floor
        for (let x = 0; x < 2400; x += T) {
            if ((x >= 700 && x <= 860) || (x >= 1400 && x <= 1560)) continue; // Pit Gaps!
            lvl.tiles.push(new Tile(x, 476, T, T * 2, 'SOLID', '#2d3748'));
        }

        // Ceiling Floor (for Inverted Walking)
        for (let x = 300; x < 2200; x += T) {
            lvl.tiles.push(new Tile(x, 0, T, T, 'SOLID', '#1a202c'));
        }

        // Platform Obstacles & Ceiling Bridges
        // Low Platforms
        for (let x = 300; x < 500; x += T) {
            lvl.tiles.push(new Tile(x, 360, T, T, 'SOLID', '#4a5568'));
        }
        // Ceiling Hanging Platforms
        for (let x = 600; x < 850; x += T) {
            lvl.tiles.push(new Tile(x, 120, T, T, 'SOLID', '#4a5568'));
        }

        // Mid Pit Bridge (One-Way Platform)
        for (let x = 700; x <= 860; x += T) {
            lvl.tiles.push(new Tile(x, 380, T, 16, 'ONE_WAY'));
        }

        // High Ceilings & Spike Hazard on floor requiring Gravity Flip!
        for (let x = 1100; x <= 1300; x += T) {
            lvl.tiles.push(new Tile(x, 444, T, 32, 'SPIKE'));
        }

        // Coins Placement
        for (let x = 320; x <= 480; x += 40) lvl.coins.push(new Coin(x, 320));
        for (let x = 620; x <= 830; x += 40) lvl.coins.push(new Coin(x, 150));
        for (let x = 1120; x <= 1280; x += 40) lvl.coins.push(new Coin(x, 60)); // Inverted coins near ceiling!

        // Gravity Orbs
        lvl.gravityOrbs.push(new GravityOrb(950, 320));
        lvl.gravityOrbs.push(new GravityOrb(1600, 240));

        // Enemies
        lvl.enemies.push(new Goomba(450, 448));
        lvl.enemies.push(new Goomba(680, 92)); // Upside down goomba on ceiling platform!
        lvl.enemies.push(new Goomba(1650, 448));

        // Flagpole Finish
        lvl.flagpole = new Flagpole(2200, 316);

        return lvl;
    }

    static createLevel2() {
        const lvl = new Level(2, "1-2: Zero-G Cosmos", 2600, 540, 'COSMOS');
        const T = 32;

        // Ground start island
        for (let x = 0; x < 400; x += T) {
            lvl.tiles.push(new Tile(x, 476, T, T * 2, 'SOLID', '#2b1055'));
        }

        // ZERO-G ZONE Trigger Box in the center
        lvl.triggerZones.push({
            x: 450,
            y: 40,
            width: 1200,
            height: 460,
            type: 'ZERO_G'
        });

        // Floating Islands in Zero-G
        const islands = [
            { x: 550, y: 350, w: 4 },
            { x: 800, y: 200, w: 3 },
            { x: 1100, y: 380, w: 4 },
            { x: 1380, y: 180, w: 5 }
        ];

        islands.forEach(isl => {
            for (let i = 0; i < isl.w; i++) {
                lvl.tiles.push(new Tile(isl.x + i * T, isl.y, T, T, 'SOLID', '#4a154b'));
            }
        });

        // Landing Floor after Zero-G Zone
        for (let x = 1700; x < 2600; x += T) {
            lvl.tiles.push(new Tile(x, 476, T, T * 2, 'SOLID', '#2b1055'));
        }

        // Floating Coins inside Zero-G
        for (let i = 0; i < 15; i++) {
            const cx = 500 + i * 75;
            const cy = 100 + Math.sin(i * 0.8) * 120 + 120;
            lvl.coins.push(new Coin(cx, cy));
        }

        // Gravity Orbs & Enemies
        lvl.gravityOrbs.push(new GravityOrb(850, 160));
        lvl.gravityOrbs.push(new GravityOrb(1420, 140));

        lvl.enemies.push(new Goomba(250, 448));
        lvl.enemies.push(new Goomba(1850, 448));
        lvl.enemies.push(new Goomba(2050, 448));

        // Flagpole
        lvl.flagpole = new Flagpole(2400, 316);

        return lvl;
    }

    static createLevel3() {
        const lvl = new Level(3, "1-3: Anti-Gravity Master", 2800, 540, 'OVERWORLD');
        const T = 32;

        // Ground Floor with multiple Spikes and Ceiling corridors
        for (let x = 0; x < 500; x += T) {
            lvl.tiles.push(new Tile(x, 476, T, T * 2, 'SOLID', '#1a202c'));
        }
        for (let x = 0; x < 2800; x += T) {
            lvl.tiles.push(new Tile(x, 0, T, T, 'SOLID', '#1a202c')); // Ceiling throughout
        }

        // Spike Pit Field (Requires Gravity Flip to run on ceiling!)
        for (let x = 500; x < 1200; x += T) {
            lvl.tiles.push(new Tile(x, 476, T, T, 'SPIKE'));
        }

        // Mid Zero-G Transition Zone
        lvl.triggerZones.push({
            x: 1300,
            y: 80,
            width: 800,
            height: 380,
            type: 'ZERO_G'
        });

        // Ending Ground
        for (let x = 2100; x < 2800; x += T) {
            lvl.tiles.push(new Tile(x, 476, T, T * 2, 'SOLID', '#1a202c'));
        }

        // Ceiling Coins & Orbs
        for (let x = 540; x < 1180; x += 60) {
            lvl.coins.push(new Coin(x, 50));
        }
        for (let x = 1350; x < 2000; x += 80) {
            lvl.coins.push(new Coin(x, 200 + Math.cos(x) * 80));
        }

        lvl.gravityOrbs.push(new GravityOrb(1250, 200));
        lvl.gravityOrbs.push(new GravityOrb(2050, 300));

        // Enemies
        lvl.enemies.push(new Goomba(700, 32)); // Ceiling goomba
        lvl.enemies.push(new Goomba(950, 32)); // Ceiling goomba
        lvl.enemies.push(new Goomba(2250, 448));
        lvl.enemies.push(new Goomba(2450, 448));

        lvl.flagpole = new Flagpole(2600, 316);

        return lvl;
    }
}
