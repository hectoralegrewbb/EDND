import type { CombatRect, CombatSnapshot, StompTarget, TargetPosition } from './CombatTypes';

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
  private readonly positions = new Map<string, number>();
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

  update(
    before: CombatRect,
    after: CombatRect,
    positions: readonly TargetPosition[] = [],
  ): CombatSnapshot {
    validateRect(before);
    validateRect(after);
    const nextPositions = new Map<string, number>();
    for (const position of positions) {
      if (
        !Number.isFinite(position.x) ||
        nextPositions.has(position.id) ||
        !this.targets.some((target) => target.id === position.id)
      ) {
        throw new RangeError('Invalid target position');
      }
      nextPositions.set(position.id, position.x);
    }
    let changed = false;
    for (const target of this.targets) {
      const previousX = this.positions.get(target.id) ?? target.x;
      const nextX = nextPositions.get(target.id) ?? previousX;
      const relativeAfter = { ...after, x: after.x - (nextX - previousX) };
      if (
        !this.defeated.has(target.id) &&
        isStomp(before, relativeAfter, { ...target, x: previousX })
      ) {
        this.defeated.add(target.id);
        changed = true;
      }
    }
    for (const [id, x] of nextPositions) this.positions.set(id, x);
    if (changed) this.snapshot = this.makeSnapshot();
    return this.snapshot;
  }

  hasDamageContact(player: CombatRect): boolean {
    validateRect(player);
    return this.targets.some((target) => {
      const x = this.positions.get(target.id) ?? target.x;
      return (
        !this.defeated.has(target.id) &&
        player.x < x + target.width &&
        player.x + player.width > x &&
        player.y < target.y + target.height &&
        player.y + player.height > target.y
      );
    });
  }

  getSnapshot(): CombatSnapshot {
    return this.snapshot;
  }

  reset(): CombatSnapshot {
    this.defeated.clear();
    this.positions.clear();
    this.snapshot = this.makeSnapshot();
    return this.snapshot;
  }
}
