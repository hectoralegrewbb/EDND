import { describe, expect, it, vi } from 'vitest';
import { LifecycleManager } from '../../src/platform/lifecycle';
import type { HostState, LifecycleSource } from '../../src/platform/lifecycle';

function fixture(initial: Partial<HostState> = {}) {
  let host: HostState = { focused: true, visible: true, pagePresent: true, ...initial };
  let notify: ((state: HostState) => void) | undefined;
  const unsubscribe = vi.fn();
  const source: LifecycleSource = {
    read: () => host,
    subscribe(listener) {
      notify = listener;
      return unsubscribe;
    },
  };

  return {
    manager: new LifecycleManager(source),
    unsubscribe,
    change(patch: Partial<HostState>) {
      host = { ...host, ...patch };
      notify?.(host);
    },
  };
}

describe('lifecycle manager', () => {
  it('starts from booting and requires a start before running', () => {
    const { manager } = fixture();
    expect(manager.getSnapshot().state).toBe('booting');
    expect(manager.resume()).toBe(false);
    manager.start();
    expect(manager.getSnapshot().state).toBe('running');
    manager.dispose();
  });

  it('requires explicit confirmation after blur and focus', () => {
    const { manager, change } = fixture();
    manager.start();
    change({ focused: false });
    expect(manager.getSnapshot().state).toBe('paused');
    expect(manager.resume()).toBe(false);
    change({ focused: true });
    expect(manager.getSnapshot().canResume).toBe(true);
    expect(manager.getSnapshot().state).toBe('paused');
    expect(manager.resume()).toBe(true);
    expect(manager.getSnapshot().state).toBe('running');
    manager.dispose();
  });

  it('keeps independent blockers until all have cleared', () => {
    const { manager, change } = fixture();
    manager.start();
    change({ focused: false, visible: false });
    expect(manager.getSnapshot().state).toBe('suspended');
    change({ focused: true });
    expect(manager.resume()).toBe(false);
    change({ pagePresent: false, visible: true });
    expect(manager.getSnapshot().state).toBe('suspended');
    change({ pagePresent: true });
    expect(manager.getSnapshot().state).toBe('paused');
    expect(manager.resume()).toBe(true);
    manager.dispose();
  });

  it('preserves manual pause across host events', () => {
    const { manager, change } = fixture();
    manager.start();
    manager.pause();
    change({ visible: false });
    change({ visible: true });
    expect(manager.getSnapshot().reasons).toContain('manual');
    expect(manager.getSnapshot().state).toBe('paused');
    expect(manager.resume()).toBe(true);
    manager.dispose();
  });

  it('does not start running when the host was hidden during boot', () => {
    const { manager, change } = fixture({ visible: false });
    change({ visible: true });
    manager.start();
    expect(manager.getSnapshot().state).toBe('paused');
    expect(manager.resume()).toBe(true);
    manager.dispose();
  });

  it('deduplicates events and releases subscriptions exactly once', () => {
    const { manager, change, unsubscribe } = fixture();
    const listener = vi.fn();
    const stop = manager.subscribe(listener);
    manager.start();
    manager.start();
    change({ focused: true });
    expect(listener).toHaveBeenCalledTimes(1);
    stop();
    manager.pause();
    manager.dispose();
    manager.dispose();
    change({ visible: false });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(unsubscribe).toHaveBeenCalledTimes(1);
    expect(manager.getSnapshot().state).toBe('disposed');
    expect(manager.resume()).toBe(false);
    expect(() => manager.subscribe(listener)).toThrow('disposed');
  });

  it('returns immutable snapshots and reasons', () => {
    const { manager } = fixture();
    manager.start();
    const before = manager.getSnapshot();
    manager.pause();
    expect(before.state).toBe('running');
    expect(Object.isFrozen(before)).toBe(true);
    expect(Object.isFrozen(manager.getSnapshot().reasons)).toBe(true);
    manager.dispose();
  });
});
