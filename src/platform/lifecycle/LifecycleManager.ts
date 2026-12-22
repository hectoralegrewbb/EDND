import type {
  HostState,
  LifecycleListener,
  LifecycleSnapshot,
  LifecycleSource,
  PauseReason,
} from './LifecycleTypes';

export class LifecycleManager {
  private readonly listeners = new Set<LifecycleListener>();
  private readonly unsubscribeSource: () => void;
  private host: HostState;
  private started = false;
  private manual = false;
  private resumeRequired = false;
  private disposed = false;
  private snapshot: LifecycleSnapshot;

  constructor(source: LifecycleSource) {
    this.host = { ...source.read() };
    this.resumeRequired = this.blocked();
    this.snapshot = this.makeSnapshot();
    this.unsubscribeSource = source.subscribe((host) => {
      if (this.disposed) return;
      this.host = { ...host };
      if (this.blocked()) this.resumeRequired = true;
      this.publish();
    });
  }

  private blocked(): boolean {
    return !this.host.focused || !this.host.visible || !this.host.pagePresent;
  }

  private makeSnapshot(): LifecycleSnapshot {
    const reasons: PauseReason[] = [];
    if (this.manual) reasons.push('manual');
    if (!this.host.focused) reasons.push('blur');
    if (!this.host.visible) reasons.push('hidden');
    if (!this.host.pagePresent) reasons.push('page-hidden');
    if (this.resumeRequired) reasons.push('resume-required');

    let state: LifecycleSnapshot['state'] = 'running';
    if (this.disposed) state = 'disposed';
    else if (!this.started) state = 'booting';
    else if (!this.host.visible || !this.host.pagePresent) state = 'suspended';
    else if (reasons.length > 0) state = 'paused';

    return Object.freeze({
      state,
      reasons: Object.freeze(reasons),
      canResume: state === 'paused' && !this.blocked(),
    });
  }

  private publish(): void {
    const next = this.makeSnapshot();
    if (JSON.stringify(next) === JSON.stringify(this.snapshot)) return;
    this.snapshot = next;
    for (const listener of [...this.listeners]) {
      if (this.snapshot !== next) break;
      if (this.listeners.has(listener)) listener(next);
    }
  }

  start(): void {
    if (this.disposed || this.started) return;
    this.started = true;
    this.publish();
  }

  getSnapshot(): LifecycleSnapshot {
    return this.snapshot;
  }

  pause(): void {
    if (this.disposed || !this.started) return;
    this.manual = true;
    this.resumeRequired = true;
    this.publish();
  }

  resume(): boolean {
    if (!this.snapshot.canResume || this.disposed) return false;
    this.manual = false;
    this.resumeRequired = false;
    this.publish();
    return true;
  }

  subscribe(listener: LifecycleListener): () => void {
    if (this.disposed) throw new Error('LifecycleManager has been disposed');
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.unsubscribeSource();
    this.publish();
    this.listeners.clear();
  }
}
