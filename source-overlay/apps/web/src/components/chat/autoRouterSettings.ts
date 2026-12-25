import { useSyncExternalStore } from "react";

export const AUTOROUTER_PUBLIC_BETA = import.meta.env?.VITE_AUTOROUTER_PUBLIC_BETA === "1";

export type SoundChoiceId = "off" | "random_done" | "xp_orb" | "bark_fart" | "bonk" | "bruh";
export type AutoRouterSlotRef = string; // "auto" or "${instanceId}::${modelSlug}"
export type AutoRouterLocale = "en" | "ru";

export interface AutoRouterSettings {
  readonly locale: AutoRouterLocale;
  readonly simpleSlot: AutoRouterSlotRef;
  readonly mediumSlot: AutoRouterSlotRef;
  readonly complexSlot: AutoRouterSlotRef;
  readonly fallbackSlot: AutoRouterSlotRef;
  readonly excludedKeywords: string;
  readonly askBeforeHeliumExtra: boolean;
  readonly askBeforeAstra: boolean;
  readonly economicProfile: boolean;
  readonly learnedRoutingBeta: boolean;
  readonly simpleKeywords: string;
  readonly mediumKeywords: string;
  readonly complexKeywords: string;
  readonly soundEnabled: boolean;
  readonly soundVolume: number;
  readonly soundDone: SoundChoiceId;
  readonly soundError: SoundChoiceId;
}

export const DEFAULT_AUTOROUTER_SETTINGS: AutoRouterSettings = {
  locale: "en",
  simpleSlot: "auto",
  mediumSlot: "auto",
  complexSlot: "auto",
  fallbackSlot: "auto",
  excludedKeywords: "",
  askBeforeHeliumExtra: true,
  askBeforeAstra: true,
  economicProfile: true,
  learnedRoutingBeta: false,
  simpleKeywords: "",
  mediumKeywords: "",
  complexKeywords: "",
  soundEnabled: false,
  soundVolume: 0.12,
  soundDone: "random_done",
  soundError: "bruh",
};

export const SOUNDBOX_OPTIONS: ReadonlyArray<{
  readonly id: SoundChoiceId;
  readonly label: string;
  readonly file?: string;
}> = [
  { id: "random_done", label: "Random (XP Orb / bark_fart)" },
  { id: "xp_orb", label: "Minecraft XP Orb", file: "xp_orb.mp3" },
  { id: "bark_fart", label: "bark_fart", file: "bark_fart.mp3" },
  { id: "bonk", label: "bonk", file: "bonk.mp3" },
  { id: "bruh", label: "bruh", file: "bruh.mp3" },
  { id: "off", label: "Off" },
];

const STORAGE_KEY = "t3code.autoRouter.config.v1";

type Listener = () => void;
const listeners = new Set<Listener>();
let cachedSettings: AutoRouterSettings | undefined;

function readPersistedSettings(): AutoRouterSettings {
  if (typeof window === "undefined") return DEFAULT_AUTOROUTER_SETTINGS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_AUTOROUTER_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AutoRouterSettings>;
    return {
      locale: parsed.locale === "ru" ? "ru" : "en",
      simpleSlot:
        typeof parsed.simpleSlot === "string" && parsed.simpleSlot.trim().length > 0
          ? parsed.simpleSlot
          : DEFAULT_AUTOROUTER_SETTINGS.simpleSlot,
      mediumSlot:
        typeof parsed.mediumSlot === "string" && parsed.mediumSlot.trim().length > 0
          ? parsed.mediumSlot
          : DEFAULT_AUTOROUTER_SETTINGS.mediumSlot,
      complexSlot:
        typeof parsed.complexSlot === "string" && parsed.complexSlot.trim().length > 0
          ? parsed.complexSlot
          : DEFAULT_AUTOROUTER_SETTINGS.complexSlot,
      fallbackSlot:
        typeof parsed.fallbackSlot === "string" && parsed.fallbackSlot.trim().length > 0
          ? parsed.fallbackSlot
          : DEFAULT_AUTOROUTER_SETTINGS.fallbackSlot,
      excludedKeywords:
        typeof parsed.excludedKeywords === "string"
          ? parsed.excludedKeywords
          : DEFAULT_AUTOROUTER_SETTINGS.excludedKeywords,
      askBeforeHeliumExtra:
        typeof parsed.askBeforeHeliumExtra === "boolean"
          ? parsed.askBeforeHeliumExtra
          : DEFAULT_AUTOROUTER_SETTINGS.askBeforeHeliumExtra,
      askBeforeAstra:
        typeof parsed.askBeforeAstra === "boolean"
          ? parsed.askBeforeAstra
          : DEFAULT_AUTOROUTER_SETTINGS.askBeforeAstra,
      learnedRoutingBeta: parsed.learnedRoutingBeta === true,
      economicProfile: typeof parsed.economicProfile === "boolean" ? parsed.economicProfile : true,
      simpleKeywords:
        typeof parsed.simpleKeywords === "string"
          ? parsed.simpleKeywords
          : DEFAULT_AUTOROUTER_SETTINGS.simpleKeywords,
      mediumKeywords:
        typeof parsed.mediumKeywords === "string"
          ? parsed.mediumKeywords
          : DEFAULT_AUTOROUTER_SETTINGS.mediumKeywords,
      complexKeywords:
        typeof parsed.complexKeywords === "string"
          ? parsed.complexKeywords
          : DEFAULT_AUTOROUTER_SETTINGS.complexKeywords,
      soundEnabled:
        typeof parsed.soundEnabled === "boolean"
          ? parsed.soundEnabled
          : DEFAULT_AUTOROUTER_SETTINGS.soundEnabled,
      soundVolume:
        typeof parsed.soundVolume === "number" && Number.isFinite(parsed.soundVolume)
          ? Math.max(0.01, Math.min(0.5, parsed.soundVolume))
          : DEFAULT_AUTOROUTER_SETTINGS.soundVolume,
      soundDone: isValidSoundId(parsed.soundDone)
        ? parsed.soundDone
        : DEFAULT_AUTOROUTER_SETTINGS.soundDone,
      soundError: isValidSoundId(parsed.soundError)
        ? parsed.soundError
        : DEFAULT_AUTOROUTER_SETTINGS.soundError,
    };
  } catch {
    return DEFAULT_AUTOROUTER_SETTINGS;
  }
}

function isValidSoundId(value: unknown): value is SoundChoiceId {
  return (
    value === "off" ||
    value === "random_done" ||
    value === "xp_orb" ||
    value === "bark_fart" ||
    value === "bonk" ||
    value === "bruh"
  );
}

function emit(): void {
  for (const listener of listeners) listener();
}

function storageChanged(event: StorageEvent) {
  if (event.key !== null && event.key !== STORAGE_KEY) return;
  cachedSettings = readPersistedSettings();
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

export function getAutoRouterSettings(): AutoRouterSettings {
  if (cachedSettings === undefined) {
    cachedSettings = readPersistedSettings();
  }
  return cachedSettings;
}

export function updateAutoRouterSettings(patch: Partial<AutoRouterSettings>): void {
  const next: AutoRouterSettings = {
    ...getAutoRouterSettings(),
    ...patch,
  };
  cachedSettings = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors.
    }
  }
  emit();
}

export function resetAutoRouterRuleSettings(): void {
  updateAutoRouterSettings({
    simpleSlot: "auto",
    mediumSlot: "auto",
    complexSlot: "auto",
    fallbackSlot: "auto",
    excludedKeywords: DEFAULT_AUTOROUTER_SETTINGS.excludedKeywords,
    askBeforeHeliumExtra: DEFAULT_AUTOROUTER_SETTINGS.askBeforeHeliumExtra,
    askBeforeAstra: DEFAULT_AUTOROUTER_SETTINGS.askBeforeAstra,
    economicProfile: DEFAULT_AUTOROUTER_SETTINGS.economicProfile,
    learnedRoutingBeta: false,
    simpleKeywords: "",
    mediumKeywords: "",
    complexKeywords: "",
  });
}

export function formatSlotRef(instanceId: string, model: string): AutoRouterSlotRef {
  return `${instanceId}::${model}`;
}

export function parseSlotRef(
  raw: string | null | undefined,
): { readonly instanceId: string; readonly model: string } | null {
  if (!raw || raw === "auto") return null;
  const idx = raw.indexOf("::");
  if (idx <= 0 || idx >= raw.length - 2) return null;
  return { instanceId: raw.slice(0, idx), model: raw.slice(idx + 2) };
}

export function parseKeywordList(raw: string): ReadonlyArray<string> {
  return raw
    .split(/[,;\n]+/)
    .map((item) => item.trim().toLowerCase())
    .filter((item) => item.length > 0);
}

export function buildAutoRouterUserConfig(settings: AutoRouterSettings) {
  return {
    simpleSlot: parseSlotRef(settings.simpleSlot),
    mediumSlot: parseSlotRef(settings.mediumSlot),
    complexSlot: parseSlotRef(settings.complexSlot),
    fallbackSlot: parseSlotRef(settings.fallbackSlot),
    excludedKeywords: parseKeywordList(settings.excludedKeywords),
    askBeforeHeliumExtra: settings.askBeforeHeliumExtra,
    askBeforeAstra: settings.askBeforeAstra,
    economicProfile: settings.economicProfile,
    learnedRoutingBeta: settings.learnedRoutingBeta,
    simpleKeywords: parseKeywordList(settings.simpleKeywords),
    mediumKeywords: parseKeywordList(settings.mediumKeywords),
    complexKeywords: parseKeywordList(settings.complexKeywords),
  };
}

export function useAutoRouterSettings(): AutoRouterSettings {
  return useSyncExternalStore(subscribe, getAutoRouterSettings, () => DEFAULT_AUTOROUTER_SETTINGS);
}

export function useAutoRouterLocale(): AutoRouterLocale {
  return useAutoRouterSettings().locale;
}

export function getAutoRouterLocale(): AutoRouterLocale {
  return getAutoRouterSettings().locale;
}

let activeAudio: HTMLAudioElement | null = null;

function resolveSoundFile(choice: SoundChoiceId): string | null {
  if (choice === "off") return null;
  if (choice === "random_done") {
    return Math.random() < 0.5 ? "xp_orb.mp3" : "bark_fart.mp3";
  }
  const match = SOUNDBOX_OPTIONS.find((item) => item.id === choice);
  return match?.file ?? null;
}

export function playSoundBoxChoice(choice: SoundChoiceId, volumeOverride?: number): void {
  if (AUTOROUTER_PUBLIC_BETA || typeof window === "undefined") return;
  const settings = getAutoRouterSettings();
  const file = resolveSoundFile(choice);
  if (!file) return;
  try {
    if (activeAudio) {
      activeAudio.pause();
      activeAudio = null;
    }
    const audio = new Audio(`/soundbox/${file}`);
    audio.volume = Math.max(0.01, Math.min(0.5, volumeOverride ?? settings.soundVolume));
    activeAudio = audio;
    void audio.play().catch(() => {
      // Autoplay or missing audio file shouldn't crash UI.
    });
  } catch {
    // Ignore audio API errors.
  }
}

export function playAutoRouterEventSound(kind: "done" | "error"): void {
  if (AUTOROUTER_PUBLIC_BETA) return;
  const settings = getAutoRouterSettings();
  if (!settings.soundEnabled) return;
  playSoundBoxChoice(kind === "error" ? settings.soundError : settings.soundDone);
}
