import { useSyncExternalStore } from "react";
import type { AutoRouterApprovalOption, AutoRouterDecision } from "./autoRouter";

import type { ComposerThreadDraftState } from "../../composerDraftStore";

const STORAGE_KEY = "t3code.autoRouter.enabled.v1";

export interface AutoRouterPendingApproval {
  readonly prompt: string;
  readonly draft: WeakRef<ComposerThreadDraftState>;
  readonly replay: boolean;
  readonly boostSourceRunId?: string | undefined;
  readonly decision: Pick<
    AutoRouterDecision,
    "approvalOptions" | "approvalTitle" | "suggestUltra" | "reason"
  >;
  readonly dispatchMode: string;
  readonly submissionIntent: string;
}

export interface AutoRouterConfirmation {
  readonly key: string;
  readonly approval: AutoRouterPendingApproval;
  readonly option: AutoRouterApprovalOption;
}

export interface AutoRouterPendingAction {
  readonly sourceRunId?: string | undefined;
  readonly id: number;
  readonly threadKey: string;
  readonly kind: "escalate" | "retry-helium-low";
  readonly prompt?: string | null | undefined;
  readonly runModel?: string | undefined;
  readonly runEffort?: string | null | undefined;
}

type Listener = () => void;

const listeners = new Set<Listener>();
let cachedEnabled: boolean | undefined;
let lastDecisionByThreadKey = new Map<string, AutoRouterDecision>();
let pendingApprovalByThreadKey = new Map<string, AutoRouterPendingApproval>();
let pendingActionSeq = 0;
let pendingActionByThreadKey = new Map<string, AutoRouterPendingAction>();

function readPersistedEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function emit(): void {
  for (const listener of listeners) listener();
}

function storageChanged(event: StorageEvent) {
  if (event.key !== null && event.key !== STORAGE_KEY) return;
  cachedEnabled = readPersistedEnabled();
  if (!cachedEnabled) pendingApprovalByThreadKey.clear();
  emit();
}

function subscribe(listener: Listener): () => void {
  if (!listeners.size) window.addEventListener("storage", storageChanged);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) window.removeEventListener("storage", storageChanged);
  };
}

export function getAutoRouterEnabled(): boolean {
  if (cachedEnabled === undefined) {
    cachedEnabled = readPersistedEnabled();
  }
  return cachedEnabled;
}

export function setAutoRouterEnabled(enabled: boolean): void {
  const next = Boolean(enabled);
  if (getAutoRouterEnabled() === next) return;
  cachedEnabled = next;
  if (!next) {
    pendingApprovalByThreadKey = new Map();
    pendingActionByThreadKey = new Map();
  }
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
    } catch {
      // Ignore storage failures (private mode / quota).
    }
  }
  emit();
}

export function toggleAutoRouter(): void {
  setAutoRouterEnabled(!getAutoRouterEnabled());
}

export function recordAutoRouterDecision(threadKey: string, decision: AutoRouterDecision): void {
  const next = new Map(lastDecisionByThreadKey);
  next.delete(threadKey);
  next.set(threadKey, decision);
  if (next.size > 64) next.delete(next.keys().next().value!);
  lastDecisionByThreadKey = next;
  emit();
}

export function getAutoRouterLastDecision(threadKey: string | null): AutoRouterDecision | null {
  if (!threadKey) return null;
  return lastDecisionByThreadKey.get(threadKey) ?? null;
}

export function setAutoRouterPendingApproval(
  threadKey: string,
  approval: AutoRouterPendingApproval | null,
): void {
  const next = new Map(pendingApprovalByThreadKey);
  if (approval === null) {
    next.delete(threadKey);
  } else {
    next.delete(threadKey);
    next.set(threadKey, approval);
    if (next.size > 32) next.delete(next.keys().next().value!);
  }
  pendingApprovalByThreadKey = next;
  emit();
}

export function getAutoRouterPendingApproval(
  threadKey: string | null,
): AutoRouterPendingApproval | null {
  if (!threadKey) return null;
  return pendingApprovalByThreadKey.get(threadKey) ?? null;
}

export function useAutoRouterEnabled(): boolean {
  return useSyncExternalStore(subscribe, getAutoRouterEnabled, () => false);
}

export function useAutoRouterLastDecision(threadKey: string | null): AutoRouterDecision | null {
  return useSyncExternalStore(
    subscribe,
    () => getAutoRouterLastDecision(threadKey),
    () => null,
  );
}

export function useAutoRouterPendingApproval(
  threadKey: string | null,
): AutoRouterPendingApproval | null {
  return useSyncExternalStore(
    subscribe,
    () => getAutoRouterPendingApproval(threadKey),
    () => null,
  );
}

export function requestAutoRouterAction(input: {
  readonly sourceRunId?: string | undefined;
  readonly threadKey: string;
  readonly kind: "escalate" | "retry-helium-low";
  readonly prompt?: string | null | undefined;
  readonly runModel?: string | undefined;
  readonly runEffort?: string | null | undefined;
}): void {
  if (!input.threadKey) return;
  pendingActionSeq += 1;
  const next = new Map(pendingActionByThreadKey);
  next.set(input.threadKey, {
    id: pendingActionSeq,
    threadKey: input.threadKey,
    kind: input.kind,
    sourceRunId: input.sourceRunId,
    prompt: input.prompt,
    runModel: input.runModel,
    runEffort: input.runEffort,
  });
  if (next.size > 16) next.delete(next.keys().next().value!);
  pendingActionByThreadKey = next;
  emit();
}

export function consumeAutoRouterAction(threadKey: string): AutoRouterPendingAction | null {
  const action = pendingActionByThreadKey.get(threadKey) ?? null;
  if (!action) return null;
  const next = new Map(pendingActionByThreadKey);
  next.delete(threadKey);
  pendingActionByThreadKey = next;
  emit();
  return action;
}

export function useAutoRouterPendingAction(
  threadKey: string | null,
): AutoRouterPendingAction | null {
  return useSyncExternalStore(
    subscribe,
    () => (threadKey ? (pendingActionByThreadKey.get(threadKey) ?? null) : null),
    () => null,
  );
}
