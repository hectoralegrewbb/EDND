import type Phaser from 'phaser';
import { bakeTexture } from '../art/caveTextures';
import { decorFor } from './decorArt';
import type { DecorKind } from './decorArt';
import { planDecor } from './decorPlan';
import type { WorldArt } from './worldArt';

interface Placed {
  readonly image: Phaser.GameObjects.Image;
  readonly kind: DecorKind;
  readonly keys: readonly string[];
  readonly phase: number;
  frame: number;
}

/**
 * Animated decorations of a section. Only the ones near the camera change
 * frames, so a long shaft costs about as much as one screen.
 */
export class DecorLayer {
  private readonly placed: Placed[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    rows: readonly string[],
    art: WorldArt,
    worldIndex: number,
    cellPx: number,
    seed: number,
    darkWorld: boolean,
  ) {
    const kinds = decorFor(art);
    const keysOf = new Map<string, string[]>();
    for (const kind of kinds) {
      keysOf.set(
        kind.id,
        Array.from({ length: kind.frames }, (_, frame) =>
          bakeTexture(
            scene,
            `campaign.decor.${worldIndex}.${kind.id}.${frame}`,
            kind.w,
            kind.h,
            (pen) => kind.paint(pen, frame),
          ),
        ),
      );
    }
    for (const spot of planDecor(rows, kinds, cellPx, seed)) {
      const keys = keysOf.get(spot.kind.id) ?? [];
      const origin = spot.kind.place === 'ground' ? 1 : spot.kind.place === 'hang' ? 0 : 0.5;
      const depth = darkWorld && spot.kind.glow ? 31 : spot.kind.place === 'wall' ? -11.5 : -10;
      const image = scene.add
        .image(
          Math.round(spot.x - spot.kind.w / 2),
          Math.round(spot.y - spot.kind.h * origin),
          keys[0] ?? '',
        )
        .setOrigin(0, 0)
        .setDepth(depth)
        .setFlipX(spot.phase % 2 === 1 && spot.kind.place !== 'wall');
      this.placed.push({ image, kind: spot.kind, keys, phase: spot.phase, frame: 0 });
    }
  }

  get count(): number {
    return this.placed.length;
  }

  update(ticks: number): void {
    const view = this.scene.cameras.main;
    const top = view.scrollY - 48;
    const bottom = view.scrollY + view.height + 48;
    for (const p of this.placed) {
      const y = p.image.y;
      const near = y + p.kind.h >= top && y <= bottom;
      p.image.setVisible(near);
      if (!near) continue;
      const frame = Math.floor((ticks + p.phase) / p.kind.period) % p.kind.frames;
      if (frame === p.frame) continue;
      p.frame = frame;
      p.image.setTexture(p.keys[frame] ?? p.keys[0] ?? '');
    }
  }

  dispose(): void {
    for (const p of this.placed) p.image.destroy();
    this.placed.length = 0;
  }
}
