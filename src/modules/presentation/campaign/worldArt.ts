// Palettes for the seven worlds, taken from Hector's concept art (Dec 2026).
// Every ramp runs dark to light. One ink colour outlines everything, like Elio.

export const ink = 0x07070d;

export type TopStyle = 'moss' | 'fungus' | 'glowMoss' | 'lichen' | 'ember' | 'brick' | 'blueFire';
export type BackStyle =
  'roots' | 'shaft' | 'stalactites' | 'chimneys' | 'lavafall' | 'ruins' | 'blueCave';

export interface WorldArt {
  /** Back wall, far to near. */
  readonly back: readonly number[];
  /** Rock body of platforms and walls. */
  readonly rock: readonly number[];
  /** What grows or glows on top of the rock. */
  readonly top: readonly number[];
  /** Accent for hazards, drips and glows. */
  readonly accent: readonly number[];
  readonly topStyle: TopStyle;
  readonly backStyle: BackStyle;
}

const moss = [0x24402a, 0x355e30, 0x55873b, 0x84b34c, 0xbfdb74] as const;
const ember = [0x8e3424, 0xd4652f, 0xf7a441, 0xffd27a] as const;
const blueFire = [0x1b3f9c, 0x2f6fe0, 0x56b6ff, 0xa8e6ff, 0xe8fbff] as const;

/** Index 0..6 is the world; -1 (prologue) reuses the first world. */
const arts: readonly WorldArt[] = [
  {
    // 1 · Cavernas de raíces: green forest light, brown roots, mossy ledges.
    back: [0x0c1f1b, 0x12302a, 0x1a4236, 0x255742, 0x356d4c],
    rock: [0x1a1119, 0x2a1b24, 0x3d2833, 0x553741, 0x704a48],
    top: moss,
    accent: [0x34201a, 0x553223, 0x7a4c30, 0xa0683d, 0xc98d55],
    topStyle: 'moss',
    backStyle: 'roots',
  },
  {
    // 2 · Penumbra: violet stone, orange fungus and honey, a shaft of light.
    back: [0x140f22, 0x1f1733, 0x2c2247, 0x3c2f5e, 0x524278],
    rock: [0x1c1628, 0x2e2640, 0x433a58, 0x5c5274, 0x7a7092],
    top: [0x4a2212, 0x7a3c1a, 0xb3642a, 0xe39441, 0xffcb6b],
    accent: [0x6b3414, 0xa85a1c, 0xe0912e, 0xffc65a, 0xfff0b0],
    topStyle: 'fungus',
    backStyle: 'shaft',
  },
  {
    // 3 · Oscuridad: near-black stone, teal glowing moss and mushrooms.
    back: [0x05070c, 0x090e18, 0x0f1726, 0x172236, 0x213049],
    rock: [0x110f1a, 0x1c1a2b, 0x2b2840, 0x3d3957, 0x534e72],
    top: [0x123631, 0x1d5c51, 0x36997f, 0x76dcc0, 0xc8fff0],
    accent: [0x1a3c7a, 0x2c64c4, 0x58a4ff, 0xa9d8ff, 0xe8f6ff],
    topStyle: 'glowMoss',
    backStyle: 'stalactites',
  },
  {
    // 4 · Vapores: grey-green haze, dark slate, yellow lichen, steam pipes.
    back: [0x141b19, 0x1d2824, 0x293732, 0x394a42, 0x506356],
    rock: [0x151716, 0x232624, 0x343832, 0x484c44, 0x60645a],
    top: [0x4f400f, 0x846b12, 0xbd981d, 0xe8c637, 0xfff08a],
    accent: [0x6c6458, 0x9c9282, 0xcfc4ae, 0xf2ead6],
    topStyle: 'lichen',
    backStyle: 'chimneys',
  },
  {
    // 5 · Calor: deep red rock with glowing cracks, lava falls behind.
    back: [0x200b0a, 0x37120e, 0x521a12, 0x732616, 0x9a3a1a],
    rock: [0x1a0b0c, 0x2c1416, 0x421f20, 0x5b2b28, 0x763b31],
    top: ember,
    accent: ember,
    topStyle: 'ember',
    backStyle: 'lavafall',
  },
  {
    // 6 · Ruinas: mauve carved stone, purple haze, lava below.
    back: [0x170f1d, 0x24192d, 0x342540, 0x473457, 0x5e4770],
    rock: [0x221722, 0x3a2838, 0x55394f, 0x734f69, 0x946b86],
    top: [0x3a2838, 0x55394f, 0x734f69, 0x946b86, 0xb98fa8],
    accent: ember,
    topStyle: 'brick',
    backStyle: 'ruins',
  },
  {
    // 7 · Fuego azul: indigo rock, blue flames and falls.
    back: [0x0a0b22, 0x121638, 0x1c2252, 0x29316f, 0x3a4590],
    rock: [0x110f24, 0x1d1a3d, 0x2c2859, 0x3f3a78, 0x5650a0],
    top: blueFire,
    accent: blueFire,
    topStyle: 'blueFire',
    backStyle: 'blueCave',
  },
];

export function worldArt(worldIndex: number): WorldArt {
  return arts[Math.max(0, Math.min(arts.length - 1, worldIndex))] ?? (arts[0] as WorldArt);
}

/** Every colour the world art may use, for the palette test. */
export function worldPalette(art: WorldArt): number[] {
  return [ink, ...art.back, ...art.rock, ...art.top, ...art.accent];
}
