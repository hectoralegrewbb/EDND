export { checkTraversal, findNarrowGaps } from './levelCheck';
export type { NarrowGap, TraversalReport } from './levelCheck';
export { CampaignSim } from './CampaignSim';
export type { CrumbleState, Projectile, SimEvent, PlayerStep } from './CampaignSim';
export {
  buildSection,
  campaignSteps,
  MIN_HEADROOM_ROWS,
  sectionId,
  worldFor,
} from './sectionBuilder';
export type { CampaignStep } from './sectionBuilder';
export { worlds, SECTION_COUNT } from './worlds';
export { enemyStats, isTangible, isBurning } from './enemies';
export type { EnemyState } from './enemies';
export * from './progress';
export * from './CampaignTypes';
