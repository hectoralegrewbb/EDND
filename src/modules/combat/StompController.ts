import type { CombatRect, CombatSnapshot, StompTarget } from './CombatTypes';

function validateRect(rect: CombatRect): void {
  if (
    ![rect.x, rect.y, rect.width, rect.height].every(Number.isFinite) ||
    rect.width <= 0 ||
    rect.height <= 0
  ) {
    throw new RangeError('Invalid combat rectangle');
  }
}

/** A stomp requires a downward crossing of the target top with horizontal overlap at impact. */
export function isStomp(before: CombatRect, after: CombatRect, target: CombatRect): boolean {
  validateRect(before);
  validateRect(after);
  validateRect(target);
  const startBottom = before.y + before.height;
  const endBottom = after.y + after.height;
  const travel = endBottom - startBottom;
  if (travel <= 0 || startBottom > target.y || endBottom < target.y) return false;

  const t = (target.y - startBottom) / travel;
  const left = before.x + (after.x - before.x) * t;
  const right = before.x + before.width + (after.x + after.width - before.x - before.width) * t;
  return left < target.x + target.width && right > target.x;
}

export class StompController {
  private readonly targets: readonly StompTarget[];
  private readonly defeated = new Set<string>();
  private snapshot: CombatSnapshot;

  constructor(targets: readonly StompTarget[]) {
    const ids = new Set<string>();
    this.targets = Object.freeze(
      targets.map((target) => {
        validateRect(target);
        if (!target.id.trim() || ids.has(target.id)) {
          throw new RangeError('Invalid stomp target id');
        }
        ids.add(target.id);
        return Object.freeze({ ...target });
      }),
    );
    this.snapshot = this.makeSnapshot();
  }

  private makeSnapshot(): CombatSnapshot {
    return Object.freeze({
      activeIds: Object.freeze(
        this.targets.filter((target) => !this.defeated.has(target.id)).map((target) => target.id),
      ),
      defeatedIds: Object.freeze([...this.defeated]),
      stompCount: this.defeated.size,
    });
  }

  update(before: CombatRect, after: CombatRect): CombatSnapshot {
    validateRect(before);
    validateRect(after);
    let changed = false;
    for (const target of this.targets) {
      if (!this.defeated.has(target.id) && isStomp(before, after, target)) {
        this.defeated.add(target.id);
        changed = true;
      }
    }
    if (changed) this.snapshot = this.makeSnapshot();
    return this.snapshot;
  }

  hasDamageContact(player: CombatRect): boolean {
    validateRect(player);
    return this.targets.some(
      (target) =>
        !this.defeated.has(target.id) &&
        player.x < target.x + target.width &&
        player.x + player.width > target.x &&
        player.y < target.y + target.height &&
        player.y + player.height > target.y,
    );
  }

  getSnapshot(): CombatSnapshot {
    return this.snapshot;
  }

  reset(): CombatSnapshot {
    this.defeated.clear();
    this.snapshot = this.makeSnapshot();
    return this.snapshot;
  }
}
