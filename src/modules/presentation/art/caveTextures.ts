import type Phaser from 'phaser';
import { PixelPen } from './pixelPen';
import { drawCaveBackground, drawGoal, drawPlatform } from './caveTerrainArt';
import type { PlatformEdges } from './caveTerrainArt';
import {
  drawLarva,
  drawSpikes,
  drawSteam,
  drawVent,
  LARVA_SIZE,
  SPIKES_SIZE,
  VENT_SIZE,
} from './caveActorArt';
import type { SteamLook } from './caveActorArt';
import { drawGripFrame, drawGripSegment, drawHudPanel, GRIP_SEGMENT } from './caveHudArt';
import type { GripLook } from './caveHudArt';

/** Uploads a pen as a texture once; later calls reuse the cached texture. */
export function bakeTexture(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (pen: PixelPen) => void,
): string {
  if (scene.textures.exists(key)) return key;
  const pen = new PixelPen(width, height);
  draw(pen);
  const texture = scene.textures.createCanvas(key, width, height);
  if (!texture) throw new Error(`Could not create texture ${key}`);
  texture.context.putImageData(new ImageData(pen.data, width, height), 0, 0);
  texture.refresh();
  return key;
}

export const caveKeys = {
  larva: (frame: number) => `cave.larva.${frame}`,
  spikes: 'cave.spikes',
  vent: (hot: boolean) => `cave.vent.${hot ? 'hot' : 'cold'}`,
  steam: (look: SteamLook, frame: number) => `cave.steam.${look}.${frame}`,
  goal: (frame: number) => `cave.goal.${frame}`,
  hudPanel: 'cave.hud.panel',
  gripFrame: 'cave.hud.gripFrame',
  grip: (look: GripLook) => `cave.hud.grip.${look}`,
} as const;

export const STEAM_HEIGHT = 60;
export const GOAL_SIZE = 64;

/** Bakes every shared cave texture; per-level textures are baked by the view. */
export function bakeCaveSprites(scene: Phaser.Scene, steamWidth: number): void {
  for (const frame of [0, 1]) {
    bakeTexture(scene, caveKeys.larva(frame), LARVA_SIZE.width, LARVA_SIZE.height, (pen) =>
      drawLarva(pen, frame),
    );
    bakeTexture(scene, caveKeys.goal(frame), GOAL_SIZE, GOAL_SIZE, (pen) => drawGoal(pen, frame));
    for (const look of ['warning', 'active'] as const) {
      bakeTexture(scene, caveKeys.steam(look, frame), steamWidth, STEAM_HEIGHT, (pen) =>
        drawSteam(pen, look, frame),
      );
    }
  }
  bakeTexture(scene, caveKeys.spikes, SPIKES_SIZE.width, SPIKES_SIZE.height, drawSpikes);
  for (const hot of [false, true]) {
    bakeTexture(scene, caveKeys.vent(hot), VENT_SIZE.width, VENT_SIZE.height, (pen) =>
      drawVent(pen, hot),
    );
  }
  for (const look of ['empty', 'full', 'low'] as const) {
    bakeTexture(scene, caveKeys.grip(look), GRIP_SEGMENT.width, GRIP_SEGMENT.height, (pen) =>
      drawGripSegment(pen, look),
    );
  }
}

export function bakeHudPanel(scene: Phaser.Scene, width: number, height: number): string {
  return bakeTexture(scene, caveKeys.hudPanel, width, height, drawHudPanel);
}

export function bakeGripFrame(scene: Phaser.Scene, width: number, height: number): string {
  return bakeTexture(scene, caveKeys.gripFrame, width, height, drawGripFrame);
}

export function bakeBackground(scene: Phaser.Scene, key: string, width: number, height: number) {
  return bakeTexture(scene, key, width, height, drawCaveBackground);
}

export function bakePlatform(
  scene: Phaser.Scene,
  key: string,
  width: number,
  bodyHeight: number,
  edges: PlatformEdges,
  margins: { readonly top: number; readonly bottom: number },
): string {
  return bakeTexture(scene, key, width, bodyHeight + margins.top + margins.bottom, (pen) =>
    drawPlatform(pen, bodyHeight, edges),
  );
}
