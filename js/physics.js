/**
 * Physics Engine handling variable gravity, AABB collisions, 
 * One-way platforms, and Trigger Zones.
 */
const GRAVITY_MODES = {
    NORMAL: 'NORMAL',
    INVERTED: 'INVERTED',
    ZERO: 'ZERO'
};

class PhysicsWorld {
    constructor(tileSize = 32) {
        this.tileSize = tileSize;
        this.gravityValue = 1200; // px/s^2
        this.mode = GRAVITY_MODES.NORMAL;
    }

    getGravityVector() {
        switch (this.mode) {
            case GRAVITY_MODES.INVERTED:
                return { x: 0, y: -this.gravityValue };
            case GRAVITY_MODES.ZERO:
                return { x: 0, y: 0 };
            case GRAVITY_MODES.NORMAL:
            default:
                return { x: 0, y: this.gravityValue };
        }
    }

    // AABB Collision check
    checkAABB(a, b) {
        return (
            a.x < b.x + b.width &&
            a.x + a.width > b.x &&
            a.y < b.y + b.height &&
            a.y + a.height > b.y
        );
    }

    /**
     * Resolves entity collisions against static tiles and platforms in level.
     */
    resolveTileCollisions(entity, level, dt) {
        entity.isGrounded = false;
        entity.isCeilingGrounded = false;

        // Apply Movement in X
        entity.x += entity.vx * dt;
        let bounds = entity.getBounds();
        let tiles = level.getIntersectingTiles(bounds);

        for (let tile of tiles) {
            if (tile.isSolid) {
                if (entity.vx > 0) {
                    entity.x = tile.x - entity.width;
                    entity.vx = 0;
                } else if (entity.vx < 0) {
                    entity.x = tile.x + tile.width;
                    entity.vx = 0;
                }
                bounds = entity.getBounds();
            }
        }

        // Apply Movement in Y
        entity.y += entity.vy * dt;
        bounds = entity.getBounds();
        tiles = level.getIntersectingTiles(bounds);

        for (let tile of tiles) {
            if (tile.isSolid) {
                if (entity.vy > 0) { // Moving downward
                    entity.y = tile.y - entity.height;
                    entity.vy = 0;
                    if (this.mode === GRAVITY_MODES.NORMAL) {
                        entity.isGrounded = true;
                    } else if (this.mode === GRAVITY_MODES.INVERTED) {
                        entity.isCeilingGrounded = true;
                    }
                } else if (entity.vy < 0) { // Moving upward
                    entity.y = tile.y + tile.height;
                    entity.vy = 0;
                    if (this.mode === GRAVITY_MODES.INVERTED) {
                        entity.isGrounded = true; // Grounded on ceiling!
                    } else if (this.mode === GRAVITY_MODES.NORMAL) {
                        entity.isCeilingGrounded = true;
                    }
                }
                bounds = entity.getBounds();
            } else if (tile.isOneWay) {
                // One-way platform logic
                const prevBottom = entity.y - entity.vy * dt + entity.height;
                const prevTop = entity.y - entity.vy * dt;

                if (this.mode === GRAVITY_MODES.NORMAL && entity.vy > 0 && prevBottom <= tile.y + 8) {
                    entity.y = tile.y - entity.height;
                    entity.vy = 0;
                    entity.isGrounded = true;
                } else if (this.mode === GRAVITY_MODES.INVERTED && entity.vy < 0 && prevTop >= tile.y + tile.height - 8) {
                    entity.y = tile.y + tile.height;
                    entity.vy = 0;
                    entity.isGrounded = true;
                }
            }
        }
    }

    /**
     * Checks if player is inside trigger zones (Zero-G fields, Gravity Flip zones)
     */
    checkTriggerZones(player, level) {
        const pBounds = player.getBounds();
        let inZeroGZone = false;

        for (let zone of level.triggerZones) {
            if (this.checkAABB(pBounds, zone)) {
                if (zone.type === 'ZERO_G') {
                    inZeroGZone = true;
                } else if (zone.type === 'GRAVITY_FLIP') {
                    if (!zone.triggered) {
                        zone.triggered = true;
                        player.toggleGravity(this);
                    }
                }
            } else if (zone.type === 'GRAVITY_FLIP') {
                zone.triggered = false; // Reset trigger when stepping out
            }
        }

        if (inZeroGZone && this.mode !== GRAVITY_MODES.ZERO) {
            this.mode = GRAVITY_MODES.ZERO;
        } else if (!inZeroGZone && this.mode === GRAVITY_MODES.ZERO) {
            // Restore player's previous gravity mode
            this.mode = player.intendedGravity || GRAVITY_MODES.NORMAL;
        }
    }
}
