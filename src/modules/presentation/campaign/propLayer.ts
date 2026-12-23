import type Phaser from 'phaser';
import type { CampaignSim, ColumnHazardKind, SectionLayout } from '../../campaign';
import { CELL, enemyStats } from '../../campaign';
import { drawEnemy, spriteSize } from './enemyArt';
import { bakeTexture } from '../art/caveTextures';
import {
  CAT_SIZE,
  drawBell,
  drawCat,
  drawCrumble,
  drawExit,
  drawFirefly,
  drawGate,
  drawHeart,
  drawSpikes,
  drawVent,
  EXIT_SIZE,
  PICKUP_SIZE,
  TILE,
  VENT_SIZE,
} from './propArt';
import { ink } from './worldArt';
import type { WorldArt } from './worldArt';

// Everything in a section that is not rock, Elio or an enemy: pickups, exit,
// cat, crumbling rock, gates, floor and column hazards and projectiles.
// Positions are in art pixels (S per world unit) so nothing lands between pixels.

const steamRamp = [0x6c7290, 0x9ca2ba, 0xcdd1df, 0xf3f4f8] as const;
const gasRamp = [0x3f5a24, 0x6a8a3a, 0x9ab85a, 0xcfe08a] as const;
const emberRamp = [0x8e3424, 0xd4652f, 0xf7a441, 0xffd27a] as const;
const blueRamp = [0x1b3f9c, 0x2f6fe0, 0x56b6ff, 0xa8e6ff] as const;

export class PropLayer {
  private readonly fine: Phaser.GameObjects.Graphics;
  private readonly fineGlow: Phaser.GameObjects.Graphics;
  private readonly pickups = new Map<string, Phaser.GameObjects.Image>();
  private readonly crumbles = new Map<string, Phaser.GameObjects.Image>();
  private readonly statics: Phaser.GameObjects.GameObject[] = [];
  private readonly gates: Phaser.GameObjects.TileSprite[] = [];
  private readonly exit: Phaser.GameObjects.Image | undefined;
  private readonly cat: Phaser.GameObjects.Image | undefined;
  private readonly key: (name: string) => string;
  private readonly flameRamp: readonly number[];
  /** Breath spots the dragon has already broken open: the hole stays. */
  private readonly burst = new Set<string>();
  private readonly heads = new Map<string, Phaser.GameObjects.Image>();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly layout: SectionLayout,
    private readonly art: WorldArt,
    private readonly s: number,
    private readonly dark: boolean,
  ) {
    const world = layout.worldIndex;
    this.key = (name) => `campaign.prop.${world}.${name}`;
    this.flameRamp = art.backStyle === 'blueCave' ? blueRamp : emberRamp;
    this.fine = scene.add.graphics().setDepth(11);
    this.fineGlow = scene.add.graphics().setDepth(33);
    for (const hazard of layout.floorHazards) {
      if (hazard.kind !== 'spikes') continue;
      const w = hazard.width * s;
      const h = hazard.height * s;
      const key = bakeTexture(scene, `campaign.spikes.${w}x${h}`, w + 2, h + 2, (pen) =>
        drawSpikes(pen, w, h),
      );
      this.statics.push(
        scene.add
          .image(hazard.x * s - 1, hazard.y * s, key)
          .setOrigin(0, 0)
          .setDepth(-9),
      );
    }
    for (const hazard of layout.timedHazards) {
      const key = bakeTexture(scene, this.key('vent'), VENT_SIZE.width, VENT_SIZE.height, (pen) =>
        drawVent(pen, art, false),
      );
      const cx = (hazard.x + hazard.width / 2) * s;
      const bottom = (hazard.y + hazard.height) * s;
      this.statics.push(
        scene.add.image(Math.round(cx), bottom, key).setOrigin(0.5, 1).setDepth(-9),
      );
    }
    for (const gate of layout.gates) {
      const key = bakeTexture(scene, this.key('gate'), TILE, TILE, (pen) => drawGate(pen, art));
      this.gates.push(
        scene.add
          .tileSprite(gate.x * s, gate.y * s, gate.width * s, gate.height * s, key)
          .setOrigin(0, 0)
          .setDepth(9),
      );
    }
    if (layout.exit) {
      const frames = [0, 1, 2].map((f) =>
        bakeTexture(scene, `campaign.exit.${f}`, EXIT_SIZE.width, EXIT_SIZE.height, (pen) =>
          drawExit(pen, f),
        ),
      );
      const { x, y, width, height } = layout.exit;
      this.exit = scene.add
        .image(Math.round((x + width / 2) * s), (y + height) * s, frames[0] ?? '')
        .setOrigin(0.5, 1)
        .setDepth(dark ? 32 : 8);
    }
    if (layout.cat) {
      for (const f of [0, 1]) {
        bakeTexture(scene, `campaign.cat.${f}`, CAT_SIZE.width, CAT_SIZE.height, (pen) =>
          drawCat(pen, f),
        );
      }
      const { x, y, width, height } = layout.cat;
      this.cat = scene.add
        .image(Math.round((x + width / 2) * s), (y + height) * s, 'campaign.cat.0')
        .setOrigin(0.5, 1)
        .setDepth(12);
    }
  }

  private pickupKey(kind: string, frame: number): string {
    return bakeTexture(
      this.scene,
      `campaign.pickup.${kind}.${frame}`,
      PICKUP_SIZE,
      PICKUP_SIZE,
      (pen) => {
        if (kind === 'bell') drawBell(pen, frame);
        else if (kind === 'firefly') drawFirefly(pen, frame);
        else drawHeart(pen, kind === 'heartContainer');
      },
    );
  }

  update(sim: CampaignSim, ticks: number): void {
    const s = this.s;
    const g = this.fine;
    const glow = this.fineGlow;
    g.clear();
    glow.clear();

    const seen = new Set<string>();
    for (const pickup of sim.pickups) {
      seen.add(pickup.id);
      const frame = Math.floor(ticks / (pickup.kind === 'firefly' ? 6 : 14)) % 2;
      const key = this.pickupKey(pickup.kind, frame);
      let image = this.pickups.get(pickup.id);
      if (!image) {
        image = this.scene.add.image(0, 0, key).setDepth(this.dark ? 32 : 12);
        this.pickups.set(pickup.id, image);
      }
      const bob = Math.floor(ticks / 15) % 2 === 0 ? 0 : -2;
      image
        .setTexture(key)
        .setPosition(Math.round((pickup.x + 4) * s), Math.round((pickup.y + 4) * s) + bob);
    }
    for (const [id, image] of this.pickups) {
      if (seen.has(id)) continue;
      image.destroy();
      this.pickups.delete(id);
    }

    for (const crumble of sim.crumbles) {
      let image = this.crumbles.get(crumble.id);
      const shaking = crumble.phase === 'shaking';
      const key = bakeTexture(
        this.scene,
        this.key(`crumble.${shaking ? 1 : 0}`),
        TILE,
        TILE,
        (pen) => drawCrumble(pen, this.art, shaking ? 1 : 0),
      );
      if (!image) {
        image = this.scene.add.image(0, 0, key).setOrigin(0, 0).setDepth(-8);
        this.crumbles.set(crumble.id, image);
      }
      const shake = shaking ? (Math.floor(ticks / 2) % 2 ? 2 : -2) : 0;
      image
        .setTexture(key)
        .setPosition(crumble.x * s + shake, crumble.y * s)
        .setVisible(crumble.phase !== 'gone');
    }

    const open = sim.areGatesOpen();
    for (const gate of this.gates) gate.setVisible(!open);
    this.exit?.setTexture(`campaign.exit.${Math.floor(ticks / 10) % 3}`);
    this.cat?.setTexture(`campaign.cat.${Math.floor(ticks / 30) % 2}`);

    for (const hazard of this.layout.floorHazards) {
      if (hazard.kind === 'spikes') continue;
      this.drawLava(hazard.kind === 'blueLava' ? blueRamp : emberRamp, hazard, ticks);
    }
    const snapshots = sim.hazardSnapshots();
    sim.hazards.forEach((hazard, i) => {
      const snap = snapshots[i];
      if (!snap) return;
      const jet = /^(breath|steamJet|flameJet)(Left|Right)$/.exec(hazard.look);
      if (!jet) {
        this.drawColumn(hazard.look as ColumnHazardKind, snap, ticks);
        return;
      }
      const side = jet[2] === 'Left' ? -1 : 1;
      if (jet[1] === 'breath') this.drawBreath(side, snap, ticks);
      else this.drawJet(jet[1] === 'steamJet' ? steamRamp : this.flameRamp, side, snap, ticks);
    });
    const cocoons = this.art.backStyle === 'stalactites';
    for (const dropper of this.layout.sparks) {
      const x = Math.round(dropper.x * s);
      const y = Math.round(dropper.y * s) - 4;
      if (cocoons) {
        // A glowing cocoon hanging on a thread: it drips light goo.
        const target = this.dark ? glow : g;
        const sway = Math.floor((ticks + x) / 40) % 2;
        target.fillStyle(this.art.top[1] ?? ink);
        target.fillRect(x, y + 4, 1, 6);
        target.fillStyle(ink);
        target.fillRect(x - 3 + sway, y + 9, 8, 14);
        target.fillStyle(this.art.top[2] ?? ink);
        target.fillRect(x - 2 + sway, y + 10, 6, 12);
        target.fillStyle(this.art.top[3] ?? ink);
        for (let r = 0; r < 3; r += 1) target.fillRect(x - 2 + sway, y + 12 + r * 4, 6, 1);
        target.fillStyle(this.art.top[4] ?? ink);
        target.fillRect(x - 1 + sway, y + 11, 2, 2);
        continue;
      }
      // Where drops form: a bulge of glowing rock in the ceiling.
      g.fillStyle(this.flameRamp[1] ?? ink);
      g.fillRect(x - 3, y, 6, 2);
      g.fillStyle(this.flameRamp[2] ?? ink);
      g.fillRect(x - 1, y + 2, 2, 2);
    }
    for (const shot of sim.projectiles) {
      const x = Math.round(shot.x * s);
      const y = Math.round(shot.y * s);
      const target = this.dark ? glow : g;
      if (shot.kind === 'spark') {
        if (cocoons) {
          target.fillStyle(ink);
          target.fillRect(x - 1, y - 1, 6, 8);
          target.fillStyle(this.art.top[3] ?? ink);
          target.fillRect(x, y, 4, 6);
          target.fillStyle(this.art.top[4] ?? ink);
          target.fillRect(x + 1, y + 1, 2, 2);
        } else if (this.art.backStyle === 'blueCave') {
          // A falling chunk of rock.
          target.fillStyle(ink);
          target.fillRect(x - 1, y - 1, 8, 8);
          target.fillStyle(this.art.rock[3] ?? ink);
          target.fillRect(x, y, 6, 6);
          target.fillStyle(this.art.rock[4] ?? ink);
          target.fillRect(x, y, 3, 2);
        } else {
          // A drop of lava with a bright core.
          target.fillStyle(ink);
          target.fillRect(x - 1, y - 1, 6, 9);
          target.fillStyle(this.flameRamp[1] ?? ink);
          target.fillRect(x, y, 4, 7);
          target.fillStyle(this.flameRamp[3] ?? ink);
          target.fillRect(x + 1, y + 3, 2, 3);
        }
      } else {
        const ramp = this.flameRamp;
        const flick = Math.floor(ticks / 3) % 2;
        target.fillStyle(ink);
        target.fillRect(x - 1, y - 1, 12, 12);
        target.fillStyle(ramp[1] ?? ink);
        target.fillRect(x, y, 10, 10);
        target.fillStyle(ramp[2] ?? ink);
        target.fillRect(x + 2 + flick, y + 2, 6, 6);
        target.fillStyle(ramp[3] ?? ink);
        target.fillRect(x + 4, y + 3 + flick, 2, 3);
      }
    }
  }

  private drawLava(
    ramp: readonly number[],
    hazard: { x: number; y: number; width: number; height: number },
    ticks: number,
  ): void {
    const g = this.fine;
    const s = this.s;
    const x0 = Math.round(hazard.x * s);
    const y0 = Math.round(hazard.y * s);
    const w = Math.round(hazard.width * s);
    const h = Math.round(hazard.height * s);
    g.fillStyle(ramp[0] ?? ink);
    g.fillRect(x0, y0 + 4, w, h - 4);
    g.fillStyle(ramp[1] ?? ink);
    g.fillRect(x0, y0 + 3, w, 3);
    // A rolling surface: two-pixel crests that travel along.
    for (let x = 0; x < w; x += 2) {
      const crest = (x + Math.floor(ticks / 4)) % 12 < 4 ? 1 : 0;
      g.fillStyle(ramp[2] ?? ink);
      g.fillRect(x0 + x, y0 + 2 - crest, 2, 2 + crest);
      if ((x + Math.floor(ticks / 6)) % 18 === 0) {
        g.fillStyle(ramp[3] ?? ink);
        g.fillRect(x0 + x, y0 + 1 - crest, 2, 1);
      }
    }
    // Bubbles pop now and then.
    const bubble = Math.floor(ticks / 20);
    const bx = x0 + ((bubble * 37) % Math.max(1, w - 4));
    if (bubble % 3 !== 2) {
      g.fillStyle(ramp[3] ?? ink);
      g.fillRect(bx, y0 - (ticks % 20 > 10 ? 2 : 0), 2, 2);
    }
  }

  /** The dragon in the wall: cracks and eyes as a warning, then head and flame. */
  private drawBreath(
    side: -1 | 1,
    hazard: {
      id: string;
      x: number;
      y: number;
      width: number;
      height: number;
      phase: string;
      remainingMs: number | null;
    },
    ticks: number,
  ): void {
    const s = this.s;
    const g = this.fine;
    const flameTarget = this.dark ? this.fineGlow : this.fine;
    const wall = CELL * s;
    const shaftRight = this.layout.width * s - wall;
    const rowY = Math.round(hazard.y * s);
    const bandH = Math.round(hazard.height * s);
    const holeX = side < 0 ? 0 : shaftRight;
    if (hazard.phase === 'active') this.burst.add(hazard.id);
    if (this.burst.has(hazard.id)) {
      // A ragged hole left in the wall.
      g.fillStyle(ink);
      g.fillRect(holeX, rowY - 8, wall, bandH + 16);
      g.fillStyle(this.art.back[0] ?? ink);
      g.fillRect(holeX + 2, rowY - 6, wall - 4, bandH + 12);
      g.fillStyle(this.art.rock[2] ?? ink);
      for (let i = 0; i < 4; i += 1) {
        const jag = (i * 5 + 3) % 7;
        g.fillRect(side < 0 ? holeX + wall - 3 : holeX, rowY - 8 + i * 7, 3, (jag % 3) + 2);
      }
    }
    if (hazard.phase === 'warning') {
      const left = hazard.remainingMs ?? 0;
      const progress = 1 - left / 1400;
      // Cracks spread through the wall, chips fall, eyes open in the dark.
      const shake = Math.floor(ticks / 2) % 2 ? 1 : -1;
      g.fillStyle(ink);
      const reach = Math.round(progress * 12);
      for (let i = 0; i < reach; i += 1) {
        const cx = side < 0 ? wall - 2 - (i % 4) * 3 : shaftRight + 1 + (i % 4) * 3;
        g.fillRect(cx + shake, rowY - 6 + i * 2, 2, 2);
      }
      g.fillStyle(this.art.rock[3] ?? ink);
      for (let i = 0; i < 3; i += 1) {
        const fall = (ticks * 2 + i * 13) % 30;
        g.fillRect(side < 0 ? wall + 2 + i * 3 : shaftRight - 5 - i * 3, rowY + fall, 2, 2);
      }
      if (progress > 0.5 && Math.floor(ticks / 6) % 4 !== 0) {
        const ex = side < 0 ? wall - 8 : shaftRight + 4;
        g.fillStyle(blueRamp[3]);
        g.fillRect(ex, rowY + 2, 2, 2);
        g.fillRect(ex + 4, rowY + 2, 2, 2);
      }
    }
    let head = this.heads.get(hazard.id);
    const active = hazard.phase === 'active';
    if (active && !head) {
      const stats = enemyStats.dragonBoss;
      const size = spriteSize(stats.width, stats.height);
      for (const pose of ['a', 'b'] as const) {
        bakeTexture(
          this.scene,
          `campaign.enemy.dragonBoss.${pose}`,
          size.width,
          size.height,
          (pen) => drawEnemy(pen, 'dragonBoss', pose, stats.width, stats.height),
        );
      }
      head = this.scene.add.image(0, 0, 'campaign.enemy.dragonBoss.a').setDepth(14);
      this.heads.set(hazard.id, head);
    }
    if (head) {
      head
        .setVisible(active)
        .setTexture(`campaign.enemy.dragonBoss.${Math.floor(ticks / 5) % 2 ? 'a' : 'b'}`)
        .setFlipX(side > 0)
        .setOrigin(side < 0 ? 1 : 0, 0.5)
        .setPosition(side < 0 ? wall + 26 : shaftRight - 26, rowY + Math.round(bandH / 2) - 4);
    }
    if (!active) return;
    // The flame: a wavering band from the mouth to the far wall.
    const from = side < 0 ? wall + 20 : shaftRight - 20;
    const to = side < 0 ? shaftRight : wall;
    const len = Math.abs(to - from);
    for (let d = 0; d < len; d += 4) {
      const x = side < 0 ? from + d : from - d - 4;
      const wave = Math.round(Math.sin((d + ticks * 6) / 11) * 2);
      const thick = Math.max(
        4,
        bandH - Math.floor((d / len) * 4) + (Math.floor((d + ticks) / 8) % 2) * 2,
      );
      const top = rowY + Math.round((bandH - thick) / 2) + wave;
      flameTarget.fillStyle(blueRamp[1]);
      flameTarget.fillRect(x, top, 4, thick);
      flameTarget.fillStyle(blueRamp[2]);
      flameTarget.fillRect(x, top + 2, 4, Math.max(2, thick - 4));
      flameTarget.fillStyle(blueRamp[3]);
      flameTarget.fillRect(x, top + Math.floor(thick / 2) - 1, 4, 2);
    }
  }

  /** A pipe in the side wall that blows steam or flame across part of the shaft. */
  private drawJet(
    ramp: readonly number[],
    side: -1 | 1,
    hazard: { x: number; y: number; width: number; height: number; phase: string },
    ticks: number,
  ): void {
    const s = this.s;
    const g = this.fine;
    const target = this.dark ? this.fineGlow : this.fine;
    const wall = CELL * s;
    const shaftRight = this.layout.width * s - wall;
    const rowY = Math.round(hazard.y * s);
    const bandH = Math.round(hazard.height * s);
    // The nozzle: a metal collar sticking out of the rock.
    const nx = side < 0 ? wall - 2 : shaftRight - 8;
    g.fillStyle(ink);
    g.fillRect(nx - 1, rowY - 3, 11, bandH + 6);
    g.fillStyle(steamRamp[1]);
    g.fillRect(nx, rowY - 2, 9, bandH + 4);
    g.fillStyle(steamRamp[3]);
    g.fillRect(nx + 1, rowY - 2, 7, 2);
    g.fillStyle(steamRamp[0]);
    g.fillRect(side < 0 ? nx + 7 : nx, rowY, 2, bandH);
    const mouth = side < 0 ? nx + 9 : nx;
    if (hazard.phase === 'warning') {
      for (let i = 0; i < 3; i += 1) {
        const drift = (ticks + i * 9) % 20;
        target.fillStyle(ramp[2] ?? ink);
        target.fillRect(mouth + side * -1 * (2 + drift), rowY + 2 + ((i * 5) % bandH), 2, 2);
      }
      return;
    }
    if (hazard.phase !== 'active') return;
    const length = Math.round(hazard.width * s) - 8;
    for (let d = 0; d < length; d += 4) {
      const x = side < 0 ? mouth + d : mouth - d - 4;
      const t = d / length;
      const wave = Math.round(Math.sin((d + ticks * 5) / 9) * 2);
      const thick = Math.max(4, Math.round(bandH * (0.6 + t * 0.6)) - (t > 0.85 ? 4 : 0));
      const top = rowY + Math.round((bandH - thick) / 2) + wave;
      target.fillStyle(ramp[1] ?? ink);
      target.fillRect(x, top, 4, thick);
      target.fillStyle(ramp[2] ?? ink);
      target.fillRect(x, top + 1, 4, Math.max(2, thick - 3));
      if (t < 0.6) {
        target.fillStyle(ramp[3] ?? ink);
        target.fillRect(x, top + Math.floor(thick / 2) - 1, 4, 2);
      }
    }
  }

  private drawColumn(
    look: ColumnHazardKind,
    hazard: { x: number; y: number; width: number; height: number; phase: string },
    ticks: number,
  ): void {
    if (hazard.phase === 'rest') return;
    const target = this.dark ? this.fineGlow : this.fine;
    const s = this.s;
    const ramp = look === 'flame' ? this.flameRamp : look === 'gas' ? gasRamp : steamRamp;
    const cx = Math.round((hazard.x + hazard.width / 2) * s);
    const bottom = Math.round((hazard.y + hazard.height) * s) - 6;
    if (hazard.phase === 'warning') {
      // A few puffs or sparks at the grate: the tell before it blows.
      for (let i = 0; i < 3; i += 1) {
        const rise = (ticks + i * 7) % 18;
        target.fillStyle(ramp[2] ?? ink);
        target.fillRect(cx - 6 + i * 5, bottom - rise, 2, 2);
      }
      return;
    }
    const top = Math.round(hazard.y * s);
    const half = Math.round((hazard.width * s) / 2);
    for (let y = bottom; y > top; y -= 4) {
      const t = (bottom - y) / Math.max(1, bottom - top);
      const wobble = Math.round(Math.sin((y + ticks * 2) / 9) * 2);
      const w = Math.max(2, Math.round(half * (look === 'flame' ? 1 - t * 0.7 : 0.7 + t * 0.3)));
      const step = look === 'flame' ? (t < 0.3 ? 3 : t < 0.7 ? 2 : 1) : t < 0.5 ? 3 : 2;
      target.fillStyle(ramp[Math.max(0, step - 1)] ?? ink);
      target.fillRect(cx - w + wobble, y - 4, w * 2, 4);
      target.fillStyle(ramp[step] ?? ink);
      target.fillRect(cx - w + 2 + wobble, y - 4, Math.max(2, w * 2 - 4), 3);
    }
  }

  dispose(): void {
    this.fine.destroy();
    this.fineGlow.destroy();
    for (const image of this.pickups.values()) image.destroy();
    for (const image of this.crumbles.values()) image.destroy();
    for (const object of this.statics) object.destroy();
    for (const gate of this.gates) gate.destroy();
    for (const head of this.heads.values()) head.destroy();
    this.exit?.destroy();
    this.cat?.destroy();
  }
}
