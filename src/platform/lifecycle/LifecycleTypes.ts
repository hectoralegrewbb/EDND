export type LifecycleState = 'booting' | 'running' | 'paused' | 'suspended' | 'disposed';

export type PauseReason = 'manual' | 'blur' | 'hidden' | 'page-hidden' | 'resume-required';

export interface HostState {
  readonly focused: boolean;
  readonly visible: boolean;
  readonly pagePresent: boolean;
}

export interface LifecycleSnapshot {
  readonly state: LifecycleState;
  readonly reasons: readonly PauseReason[];
  readonly canResume: boolean;
}

export interface LifecycleSource {
  read(): HostState;
  subscribe(listener: (state: HostState) => void): () => void;
}

export type LifecycleListener = (snapshot: LifecycleSnapshot) => void;
