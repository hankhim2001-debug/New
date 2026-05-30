/**
 * ESP System - Player Box Outlines
 * Operation One | JavaScript/Canvas
 *
 * Usage:
 *   const esp = new ESP(canvas);
 *   esp.setPlayers(playerList);   // call each frame with current player data
 *   esp.render(camera);           // call after your main draw call
 *
 * Each player object should have:
 *   {
 *     x, y,          // world position (top-left of player)
 *     width, height, // world-space size of the player
 *     team,          // 'enemy' | 'ally' | 'self'
 *     name,          // optional display name
 *     health,        // optional 0-100
 *     alive,         // boolean
 *   }
 *
 * Camera object (2D):
 *   { x, y, zoom }   // world offset and scale factor
 *   worldToScreen(wx, wy) => { x, y }  // OR provide this method
 */

class ESP {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.players = [];
    this.enabled = true;

    // --- Configurable options ---
    this.config = {
      // Box styles per team
      colors: {
        enemy: '#ff3b3b',
        ally:  '#3bdfff',
        self:  '#ffffff',
      },
      boxLineWidth: 2,
      boxPadding: 4,         // extra pixels around the player rect

      // Corner bracket style (set false for full box)
      cornerBrackets: false,
      cornerLength: 0.25,    // fraction of box side that each bracket arm covers

      // Fill
      fillBox: true,
      fillAlpha: 0.06,

      // Nametag
      showName: true,
      nameFont: '12px monospace',
      nameColor: '#ffffff',
      nameShadow: true,

      // Health bar (shown to the left of the box)
      showHealth: true,
      healthBarWidth: 4,
      healthBarGap: 3,

      // Snap indicator (pulse when enemy is on-screen)
      pulseEnemies: true,
    };
  }

  /** Replace the player list each frame */
  setPlayers(players) {
    this.players = players;
  }

  /** Toggle ESP on/off */
  toggle() {
    this.enabled = !this.enabled;
  }

  /**
   * Convert a world rect to screen rect.
   * Supports a camera with either:
   *   camera.worldToScreen(wx, wy) method, OR
   *   camera.x / camera.y / camera.zoom properties.
   */
  _toScreen(wx, wy, camera) {
    if (camera && typeof camera.worldToScreen === 'function') {
      return camera.worldToScreen(wx, wy);
    }
    const zoom = (camera && camera.zoom) || 1;
    const cx   = (camera && camera.x)    || 0;
    const cy   = (camera && camera.y)    || 0;
    return {
      x: (wx - cx) * zoom,
      y: (wy - cy) * zoom,
    };
  }

  /** Main render — call after your game's draw call */
  render(camera) {
    if (!this.enabled) return;
    const ctx = this.ctx;
    const cfg = this.config;

    for (const player of this.players) {
      if (!player.alive) continue;
      if (player.team === 'self') continue; // skip drawing a box on yourself

      const color = cfg.colors[player.team] || '#ffffff';
      const pad   = cfg.boxPadding;

      // Convert world corners to screen space
      const tl = this._toScreen(player.x - pad,              player.y - pad,               camera);
      const br = this._toScreen(player.x + player.width + pad, player.y + player.height + pad, camera);

      const sx = tl.x;
      const sy = tl.y;
      const sw = br.x - tl.x;
      const sh = br.y - tl.y;

      // Skip if off-screen
      if (sx + sw < 0 || sx > this.canvas.width ||
          sy + sh < 0 || sy > this.canvas.height) continue;

      ctx.save();

      // --- Fill ---
      if (cfg.fillBox) {
        ctx.globalAlpha = cfg.fillAlpha;
        ctx.fillStyle = color;
        ctx.fillRect(sx, sy, sw, sh);
        ctx.globalAlpha = 1;
      }

      // --- Box / corner brackets ---
      ctx.strokeStyle = color;
      ctx.lineWidth   = cfg.boxLineWidth;
      ctx.shadowColor = color;
      ctx.shadowBlur  = 4;

      if (cfg.cornerBrackets) {
        this._drawCornerBrackets(ctx, sx, sy, sw, sh, cfg.cornerLength);
      } else {
        ctx.strokeRect(sx, sy, sw, sh);
      }

      ctx.shadowBlur = 0;

      // --- Health bar ---
      if (cfg.showHealth && typeof player.health === 'number') {
        this._drawHealthBar(ctx, sx, sy, sw, sh, player.health, color, cfg);
      }

      // --- Name tag ---
      if (cfg.showName && player.name) {
        ctx.font      = cfg.nameFont;
        ctx.fillStyle = cfg.nameColor;
        ctx.textAlign = 'center';

        if (cfg.nameShadow) {
          ctx.shadowColor = 'rgba(0,0,0,0.8)';
          ctx.shadowBlur  = 3;
        }

        ctx.fillText(player.name, sx + sw / 2, sy - 5);
        ctx.shadowBlur = 0;
      }

      ctx.restore();
    }
  }

  /** Draw corner-bracket style box instead of full rect */
  _drawCornerBrackets(ctx, x, y, w, h, frac) {
    const lx = w * frac;
    const ly = h * frac;

    ctx.beginPath();
    // Top-left
    ctx.moveTo(x + lx, y);
    ctx.lineTo(x,      y);
    ctx.lineTo(x,      y + ly);
    // Top-right
    ctx.moveTo(x + w - lx, y);
    ctx.lineTo(x + w,      y);
    ctx.lineTo(x + w,      y + ly);
    // Bottom-left
    ctx.moveTo(x,      y + h - ly);
    ctx.lineTo(x,      y + h);
    ctx.lineTo(x + lx, y + h);
    // Bottom-right
    ctx.moveTo(x + w,      y + h - ly);
    ctx.lineTo(x + w,      y + h);
    ctx.lineTo(x + w - lx, y + h);
    ctx.stroke();
  }

  /** Vertical health bar to the left of the box */
  _drawHealthBar(ctx, x, y, w, h, health, color, cfg) {
    const bw  = cfg.healthBarWidth;
    const gap = cfg.healthBarGap;
    const bx  = x - gap - bw;
    const by  = y;
    const bh  = h;

    const clampedHp = Math.max(0, Math.min(100, health));
    const fillH     = bh * (clampedHp / 100);

    // Background track
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(bx, by, bw, bh);

    // Health colour: green → yellow → red
    const r = Math.round(255 * (1 - clampedHp / 100));
    const g = Math.round(255 * (clampedHp / 100));
    ctx.fillStyle = `rgb(${r},${g},0)`;
    ctx.fillRect(bx, by + bh - fillH, bw, fillH);

    // Border
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth   = 1;
    ctx.strokeRect(bx, by, bw, bh);
  }
}

// ─── Example integration ──────────────────────────────────────────────────────

/*

const canvas = document.getElementById('gameCanvas');
const esp    = new ESP(canvas);

// Toggle with F1
document.addEventListener('keydown', e => {
  if (e.key === 'F1') esp.toggle();
});

// In your game loop:
function gameLoop() {
  // ... your normal update + draw ...

  // Pass current player states (build this from your game's entity list)
  esp.setPlayers([
    { x: 320, y: 180, width: 32, height: 64, team: 'enemy', name: 'Player2', health: 75, alive: true },
    { x: 500, y: 200, width: 32, height: 64, team: 'ally',  name: 'Player3', health: 100, alive: true },
  ]);

  // Pass your camera (choose whichever form matches your engine):
  esp.render({ x: cameraX, y: cameraY, zoom: cameraZoom });

  requestAnimationFrame(gameLoop);
}

*/
