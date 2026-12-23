// Bioma 1 · Cavernas de raíces. Ramps tuned to sit next to Elio's concept art
// (near-black outline, warm orange, teal scarf) at the same pixel density.
export const ink = 0x07070d;

export const caveRamp = [0x0b0f17, 0x111a25, 0x172533, 0x1f3242, 0x294253, 0x365466] as const;
export const earthRamp = [0x1a1119, 0x2a1b24, 0x3d2833, 0x553741, 0x704a48] as const;
export const rootRamp = [0x34201a, 0x553223, 0x7a4c30, 0xa0683d, 0xc98d55] as const;
export const mossRamp = [0x24402a, 0x355e30, 0x55873b, 0x84b34c, 0xbfdb74] as const;
export const larvaRamp = [0x3a1f2e, 0x9b5a6e, 0xcf8f88, 0xf0c3a2, 0xfff0d8] as const;
export const steamRamp = [0x6c7290, 0x9ca2ba, 0xcdd1df, 0xf3f4f8] as const;
export const emberRamp = [0x8e3424, 0xd4652f, 0xf7a441, 0xffd27a] as const;
export const glowRamp = [0x1c4a42, 0x2f7a66, 0x52c7ad, 0xa7f5cd, 0xe8fff2] as const;
export const boneRamp = [0x8f7e78, 0xc4b1a3, 0xf1e2c8] as const;
export const hudColors = {
  panel: 0x111a25,
  bevel: 0x365466,
  shade: 0x0b0f17,
  gripEmpty: 0x3d2833,
  gripFull: 0xf7a441,
  gripFullLight: 0xffd27a,
  gripLow: 0xe3605b,
  gripLowLight: 0xff9685,
} as const;

/** Every colour the baked cave art may use; tests check against this list. */
export const cavePalette: readonly number[] = [
  ink,
  ...caveRamp,
  ...earthRamp,
  ...rootRamp,
  ...mossRamp,
  ...larvaRamp,
  ...steamRamp,
  ...emberRamp,
  ...glowRamp,
  ...boneRamp,
  ...Object.values(hudColors),
];
