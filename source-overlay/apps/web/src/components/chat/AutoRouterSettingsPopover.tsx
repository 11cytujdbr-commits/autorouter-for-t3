import type { RuntimeMode } from "@t3tools/contracts";
import { useLayoutEffect, useRef, useState } from "react";
import {
  LockIcon,
  PenLineIcon,
  PlayIcon,
  RotateCcwIcon,
  ShieldCheckIcon,
  ShieldOffIcon,
  Volume2Icon,
  VolumeXIcon,
  XIcon,
} from "lucide-react";
import type { ProviderInstanceEntry } from "../../providerInstances";
import { configuredModelIssue, configuredSlotIssue, type AutoRouterCatalogProvider, type AutoRouterCurrentSelection } from "./autoRouter";
import { previewAutoRouterRules } from "./autoRouterRulePreview";
import { autoRouterDiagnosticRows, disambiguateCatalogLabel, localizeConfiguredSlotIssue, localizeAutoRouterReason } from "./autoRouterPresentation";
import type { RuntimeModeOption } from "./ComposerFooterControls";
import { cn } from "~/lib/utils";
import { Button } from "../ui/button";
import {
  AUTOROUTER_PUBLIC_BETA,
  SOUNDBOX_OPTIONS,
  buildAutoRouterUserConfig,
  formatSlotRef,
  parseSlotRef,
  parseKeywordList,
  playSoundBoxChoice,
  resetAutoRouterRuleSettings,
  updateAutoRouterSettings,
  useAutoRouterSettings,
  type AutoRouterSlotRef,
  type SoundChoiceId,
} from "./autoRouterSettings";

function SlotSelect({
  label,
  autoLabel,
  missingLabel,
  value,
  providers,
  excluded,
  isRu,
  onChange,
}: {
  readonly label: string;
  readonly autoLabel: string;
  readonly missingLabel: string;
  readonly value: AutoRouterSlotRef;
  readonly providers: ReadonlyArray<ProviderInstanceEntry>;
  readonly excluded: readonly string[];
  readonly isRu: boolean;
  readonly onChange: (next: AutoRouterSlotRef) => void;
}) {
  const catalog: AutoRouterCatalogProvider[] = providers.map((entry) => ({
    ...entry,
    authStatus: entry.snapshot.auth.status,
    authLabel: entry.snapshot.auth.label,
    hasCustomEndpoint: Boolean(entry.snapshot.auth.endpoint),
    subProviders: entry.snapshot.subProviders,
  }));
  const selectedSlot = parseSlotRef(value);
  const issue = selectedSlot ? configuredSlotIssue(catalog, selectedSlot, null, excluded) : null;
  const enabledProviders = catalog.filter(
    (entry) =>
      entry.enabled &&
      entry.installed &&
      entry.isAvailable &&
      entry.authStatus !== "unauthenticated" &&
      (entry.status === "ready" || entry.status === "warning") &&
      entry.models.length > 0,
  );
  const currentMissing =
    value !== "auto" &&
    !enabledProviders.some((entry) =>
      entry.models.some((model) => formatSlotRef(entry.instanceId, model.slug) === value),
    );
  return (
    <label className="block space-y-0.5">
      <div className="flex items-center gap-2">
      <span className="w-20 shrink-0 text-[11px] text-muted-foreground">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-7 min-w-0 flex-1 rounded-md border border-border/70 bg-background px-1.5 text-xs outline-none focus:border-primary"
      >
        <option value="auto">{autoLabel}</option>
        {currentMissing ? (
          <option value={value}>
            ({missingLabel}) {value}
          </option>
        ) : null}
        {enabledProviders.map((entry) => (
          <optgroup key={entry.instanceId} label={disambiguateCatalogLabel(entry, catalog, (p) => p.displayName, (p) => p.instanceId)}>
            {entry.models.map((model) => {
              const ref = formatSlotRef(entry.instanceId, model.slug);
              return (
                <option
                  key={ref}
                  value={ref}
                  disabled={configuredModelIssue(entry, model, null, excluded) !== null}
                >
                  {disambiguateCatalogLabel(model, entry.models, (m) => m.shortName || m.name || m.slug, (m) => m.slug)}
                </option>
              );
            })}
          </optgroup>
        ))}
      </select>
      </div>
      {issue ? (
        <span data-chat-autorouter-slot-warning="true" className="ml-20 block pl-2 text-[10px] text-amber-500 [overflow-wrap:anywhere]">
          {localizeConfiguredSlotIssue(issue, isRu)}. {isRu ? "Auto подберёт доступный вариант, если есть." : "Auto will try an available alternative."}
        </span>
      ) : null}
    </label>
  );
}

export function AutoRouterSettingsPopover({
  onClose,
  providers = [],
  previewSelection,
  runtimeMode,
  runtimeModeOptions = [],
  onRuntimeModeChange,
}: {
  readonly onClose: () => void;
  readonly providers?: ReadonlyArray<ProviderInstanceEntry>;
  readonly previewSelection?: AutoRouterCurrentSelection | undefined;
  readonly runtimeMode?: RuntimeMode | undefined;
  readonly runtimeModeOptions?: ReadonlyArray<RuntimeModeOption>;
  readonly onRuntimeModeChange?: ((mode: RuntimeMode) => void) | undefined;
}) {
  const settings = useAutoRouterSettings();
  const isRu = settings.locale === "ru";
  const [previewOpen, setPreviewOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const [placement, setPlacement] = useState({ below: false, maxHeight: 0, right: 0 });
  useLayoutEffect(() => {
    const panel = panelRef.current;
    const anchor = panel?.parentElement;
    const owner = panel?.ownerDocument.defaultView;
    if (!panel || !anchor || !owner) return;
    const update = () => {
      const rect = anchor.getBoundingClientRect();
      const viewport = panel.ownerDocument.documentElement;
      const gap = 8;
      const edge = 8;
      const above = Math.max(0, rect.top - edge - gap);
      const below = Math.max(0, viewport.clientHeight - rect.bottom - edge - gap);
      const openBelow = above < 280 && below > above;
      const available = openBelow ? below : above;
      const width = panel.getBoundingClientRect().width;
      const rightEdge = Math.max(width + edge, Math.min(rect.right, viewport.clientWidth - edge));
      const next = {
        below: openBelow,
        maxHeight: Math.floor(Math.min(available, viewport.clientHeight * 0.75)),
        right: Math.round(rect.right - rightEdge),
      };
      setPlacement(previous => previous.below === next.below && previous.maxHeight === next.maxHeight && previous.right === next.right ? previous : next);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(anchor);
    observer.observe(panel.ownerDocument.documentElement);
    owner.addEventListener("resize", update);
    owner.addEventListener("scroll", update, true);
    return () => {
      observer.disconnect();
      owner.removeEventListener("resize", update);
      owner.removeEventListener("scroll", update, true);
    };
  }, []);
  const previews = previewOpen && previewSelection ? previewAutoRouterRules({
    providers: providers.map((entry) => ({
      ...entry, authStatus: entry.snapshot.auth.status, authLabel: entry.snapshot.auth.label,
      hasCustomEndpoint: Boolean(entry.snapshot.auth.endpoint), subProviders: entry.snapshot.subProviders,
    })),
    currentSelection: previewSelection,
    config: buildAutoRouterUserConfig(settings),
    locale: settings.locale,
  }) : [];
  const formatModeMeta = (mode: RuntimeMode) => {
    switch (mode) {
      case "approval-required":
        return {
          title: isRu ? "Спрашивать" : "Ask",
          desc: isRu ? "Спрашивать перед командами и правками" : "Ask before commands & edits",
          Icon: LockIcon,
        };
      case "auto-accept-edits":
        return {
          title: isRu ? "Авто-правки" : "Auto-edits",
          desc: isRu ? "Файлы сам, команды с вопросом" : "Edits allowed, commands ask",
          Icon: PenLineIcon,
        };
      case "auto":
        return {
          title: isRu ? "Умный" : "Smart",
          desc: isRu ? "Обычные действия сам" : "Routine actions allowed",
          Icon: ShieldCheckIcon,
        };
      case "full-access":
        return {
          title: isRu ? "Полный доступ" : "Full access",
          desc: isRu ? "Всё без подтверждений" : "Commands & edits without prompts",
          Icon: ShieldOffIcon,
        };
    }
  };
  const selectedModeMeta = runtimeMode ? formatModeMeta(runtimeMode) : null;
  const formatSoundLabel = (id: SoundChoiceId, fallback: string) => {
    if (!isRu) return fallback;
    if (id === "random_done") return "Случайный (XP Orb / bark_fart)";
    if (id === "off") return "Выкл";
    return fallback;
  };
  const doneOptions = SOUNDBOX_OPTIONS;
  const errorOptions = SOUNDBOX_OPTIONS.filter((item) => item.id !== "random_done");

  return (
    <div
      ref={panelRef}
      data-chat-autorouter-settings="true"
      className={cn(
        "absolute z-50 w-84 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-xl border border-border/80 bg-popover/98 p-3.5 text-popover-foreground shadow-xl backdrop-blur-md",
        placement.below ? "top-full mt-2" : "bottom-full mb-2",
      )}
      style={{ maxHeight: placement.maxHeight > 0 ? placement.maxHeight : undefined, right: placement.right }}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold leading-tight">
            {isRu ? "Настройки AutoRouter" : "AutoRouter Settings"}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {isRu
              ? "Работает с любыми моделями, подключёнными в T3"
              : "Works with any provider connected in T3"}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <div
            data-chat-autorouter-lang="true"
            className="inline-flex rounded-md border border-border/70 bg-muted/40 p-0.5 text-[10px] font-medium"
          >
            {(["en", "ru"] as const).map((lang) => (
              <button
                key={lang}
                type="button"
                aria-pressed={settings.locale === lang}
                onClick={() => updateAutoRouterSettings({ locale: lang })}
                className={cn(
                  "cursor-pointer rounded px-1.5 py-0.5 uppercase leading-none transition-colors",
                  settings.locale === lang
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {lang}
              </button>
            ))}
          </div>
          <Button
            type="button"
            size="xs"
            variant="ghost"
            aria-label={isRu ? "Закрыть настройки AutoRouter" : "Close AutoRouter settings"}
            onClick={onClose}
          >
            <XIcon className="size-3.5" />
          </Button>
        </div>
      </div>

      <div className="space-y-3 text-xs">
        {runtimeMode && onRuntimeModeChange && runtimeModeOptions.length > 0 ? (
          <section
            data-chat-autorouter-access="true"
            className="space-y-2 rounded-lg border border-border/60 bg-muted/25 p-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-medium text-muted-foreground">
                {isRu ? "Доступ нейросети" : "Agent permissions"}
              </p>
              {selectedModeMeta ? (
                <span className="text-[10px] text-muted-foreground">{selectedModeMeta.title}</span>
              ) : null}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {runtimeModeOptions.map((option) => {
                const meta = formatModeMeta(option.mode);
                const active = option.mode === runtimeMode;
                const disabled = Boolean(option.disabledReason);
                const Icon = meta.Icon;
                return (
                  <button
                    key={option.mode}
                    type="button"
                    disabled={disabled}
                    aria-pressed={active}
                    data-chat-autorouter-access-mode={option.mode}
                    onClick={() => onRuntimeModeChange(option.mode)}
                    className={cn(
                      "flex cursor-pointer flex-col items-start gap-0.5 rounded-md border px-2 py-1.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45",
                      active
                        ? option.mode === "full-access"
                          ? "border-amber-500/60 bg-amber-500/12 text-foreground"
                          : "border-primary/60 bg-primary/12 text-foreground"
                        : "border-border/60 bg-background/70 text-muted-foreground hover:bg-accent hover:text-foreground",
                    )}
                  >
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium leading-tight">
                      <Icon className="size-3 shrink-0" aria-hidden="true" />
                      {meta.title}
                    </span>
                    <span className="text-[10px] leading-snug text-muted-foreground">
                      {option.disabledReason ?? meta.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ) : null}
        <section
          data-chat-autorouter-slots="true"
          className="space-y-1.5 rounded-lg border border-border/60 bg-muted/25 p-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-medium text-muted-foreground">
              {isRu ? "Модели по уровням" : "Models by tier"}
            </p>
            <button
              type="button"
              onClick={resetAutoRouterRuleSettings}
              className="inline-flex cursor-pointer items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground"
            >
              <RotateCcwIcon className="size-3" />
              {isRu ? "Сброс правил" : "Reset rules"}
            </button>
          </div>
          <SlotSelect
            label={isRu ? "Лёгкие" : "Simple"}
            autoLabel={isRu ? "Авто (самая лёгкая)" : "Auto (lightest)"}
            missingLabel={isRu ? "недоступна" : "unavailable"}
            value={settings.simpleSlot}
            providers={providers}
            excluded={parseKeywordList(settings.excludedKeywords)}
            isRu={isRu}
            onChange={(simpleSlot) => updateAutoRouterSettings({ simpleSlot })}
          />
          <SlotSelect
            label={isRu ? "Средние" : "Medium"}
            autoLabel={isRu ? "Авто (баланс)" : "Auto (balanced)"}
            missingLabel={isRu ? "недоступна" : "unavailable"}
            value={settings.mediumSlot}
            providers={providers}
            excluded={parseKeywordList(settings.excludedKeywords)}
            isRu={isRu}
            onChange={(mediumSlot) => updateAutoRouterSettings({ mediumSlot })}
          />
          <SlotSelect
            label={isRu ? "Сложные" : "Complex"}
            autoLabel={isRu ? "Авто (самая мощная)" : "Auto (strongest)"}
            missingLabel={isRu ? "недоступна" : "unavailable"}
            value={settings.complexSlot}
            providers={providers}
            excluded={parseKeywordList(settings.excludedKeywords)}
            isRu={isRu}
            onChange={(complexSlot) => updateAutoRouterSettings({ complexSlot })}
          />
          <SlotSelect
            label={isRu ? "Запасная" : "Fallback"}
            autoLabel={isRu ? "Авто (при ошибке)" : "Auto (on error)"}
            missingLabel={isRu ? "недоступна" : "unavailable"}
            value={settings.fallbackSlot}
            providers={providers}
            excluded={parseKeywordList(settings.excludedKeywords)}
            isRu={isRu}
            onChange={(fallbackSlot) => updateAutoRouterSettings({ fallbackSlot })}
          />
          <label className="flex items-start justify-between gap-2 pt-1">
            <span className="min-w-0">
              {isRu ? "Профили качества и расхода" : "Quality & economy profiles"}
              <span className="block text-[10px] text-muted-foreground">{isRu ? "GPT Plus и общий пул Gemini: выбор по тестам, не точный расход." : "GPT Plus and Gemini shared pool: benchmark-based choice, not exact usage."}</span>
            </span>
            <input type="checkbox" checked={settings.economicProfile}
              onChange={(event) => updateAutoRouterSettings({economicProfile:event.target.checked})}
              className="size-3.5 shrink-0 accent-primary" />
          </label>
          <label className="flex items-start justify-between gap-2 pt-1">
            <span className="min-w-0">
              {isRu ? "Умный автовыбор V3 (бета)" : "Smart routing V3 (beta)"}
              <span className="block text-[10px] text-muted-foreground">
                {isRu ? "Локальная оценка может изменить рекомендацию. Существующие ограничения и подтверждения сохраняются." : "Local classification can change the recommendation. Existing restrictions and confirmations remain."}
              </span>
            </span>
            <input type="checkbox" checked={settings.learnedRoutingBeta}
              aria-label={isRu ? "Умный автовыбор V3 (бета)" : "Smart routing V3 (beta)"}
              onChange={(event) => updateAutoRouterSettings({learnedRoutingBeta:event.target.checked})}
              className="size-3.5 shrink-0 accent-primary" />
          </label>
          <label className="block space-y-1 pt-1">
            <span className="text-[11px] text-muted-foreground">
              {isRu ? "Исключить модели (через запятую)" : "Exclude models (comma-separated)"}
            </span>
            <input
              type="text"
              value={settings.excludedKeywords}
              placeholder={isRu ? "например: hydrogen, opus" : "e.g. hydrogen, opus"}
              onChange={(event) =>
                updateAutoRouterSettings({ excludedKeywords: event.target.value })
              }
              className="h-7 w-full rounded-md border border-border/70 bg-background px-2 text-xs outline-none focus:border-primary"
            />
          </label>
        </section>

        <section className="space-y-1.5 rounded-lg border border-border/60 bg-muted/25 p-2.5">
          <p className="text-[11px] font-medium text-muted-foreground">
            {isRu ? "Подтверждения" : "Confirmations"}
          </p>
          <label className="flex cursor-pointer items-center justify-between gap-2">
            <span>{isRu ? "Спрашивать перед Extra / xHigh" : "Ask before Extra / xHigh"}</span>
            <input
              type="checkbox"
              checked={settings.askBeforeHeliumExtra}
              onChange={(event) =>
                updateAutoRouterSettings({ askBeforeHeliumExtra: event.target.checked })
              }
              className="size-3.5 accent-primary"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between gap-2">
            <span>{isRu ? "Спрашивать перед сложной моделью" : "Ask before complex model"}</span>
            <input
              type="checkbox"
              checked={settings.askBeforeAstra}
              onChange={(event) =>
                updateAutoRouterSettings({ askBeforeAstra: event.target.checked })
              }
              className="size-3.5 accent-primary"
            />
          </label>
        </section>

        <section className="space-y-2 rounded-lg border border-border/60 bg-muted/25 p-2.5">
          <p className="text-[11px] font-medium text-muted-foreground">
            {isRu
              ? "Приоритет слов · Сложные → Средние → Лёгкие"
              : "Keywords by priority · Complex → Medium → Simple"}
          </p>
          <label className="block space-y-1">
            <span className="text-[11px] text-muted-foreground">
              {isRu ? "Всегда лёгкая" : "Always simple"}
            </span>
            <input
              type="text"
              value={settings.simpleKeywords}
              placeholder={
                isRu ? "пример: перевод, опечатка, кратко" : "e.g. translate, typo, summary"
              }
              onChange={(event) => updateAutoRouterSettings({ simpleKeywords: event.target.value })}
              className="h-7 w-full rounded-md border border-border/70 bg-background px-2 text-xs outline-none focus:border-primary"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] text-muted-foreground">
              {isRu ? "Всегда средняя" : "Always medium"}
            </span>
            <input
              type="text"
              value={settings.mediumKeywords}
              placeholder={
                isRu ? "пример: рефактор, виджет, верстка" : "e.g. refactor, widget, layout"
              }
              onChange={(event) => updateAutoRouterSettings({ mediumKeywords: event.target.value })}
              className="h-7 w-full rounded-md border border-border/70 bg-background px-2 text-xs outline-none focus:border-primary"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] text-muted-foreground">
              {isRu ? "Всегда сложная" : "Always complex"}
            </span>
            <input
              type="text"
              value={settings.complexKeywords}
              placeholder={
                isRu ? "пример: архитектура, переписать всё" : "e.g. architecture, full rewrite"
              }
              onChange={(event) =>
                updateAutoRouterSettings({ complexKeywords: event.target.value })
              }
              className="h-7 w-full rounded-md border border-border/70 bg-background px-2 text-xs outline-none focus:border-primary"
            />
          </label>
        </section>

        {previewSelection ? (
          <details data-chat-autorouter-rule-preview="true" className="rounded-lg border border-border/60 bg-muted/25 p-2.5"
            onToggle={(event) => setPreviewOpen(event.currentTarget.open)}>
            <summary className="cursor-pointer select-none text-[11px] font-medium text-muted-foreground hover:text-foreground">
              {isRu ? "Проверить правила без отправки" : "Test rules without sending"}
            </summary>
            {previewOpen ? (
              <div className="mt-2 space-y-2">
                <p className="text-[10px] leading-snug text-muted-foreground">
                  {isRu ? "Независимые примеры нового чата, без истории и закрепления провайдера. Только локальный выбор, не ответы моделей." : "Independent new-chat examples, without history or provider lock. Local routing only, not model replies."}
                </p>
                {previews.map(({prompt, decision}) => (
                  <div key={prompt} className="space-y-0.5 rounded-md border border-border/70 bg-background/70 p-2">
                    <p className="text-[11px] leading-snug [overflow-wrap:anywhere]">{prompt}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {autoRouterDiagnosticRows(decision, isRu)[0]?.value}
                    </p>
                    <p className={cn("text-xs font-medium [overflow-wrap:anywhere]", decision.providerUnavailable && "text-amber-500")}>
                      {decision.providerUnavailable ? (isRu ? "Нет подходящей модели" : "No eligible model") :
                        `${decision.shortLabel} · ${decision.selection.instanceId}`}
                    </p>
                    <p className="text-[10px] leading-snug text-muted-foreground [overflow-wrap:anywhere]">
                      {localizeAutoRouterReason(decision.reason, isRu)}
                    </p>
                    {decision.requiresApproval ? (
                      <p className="text-[10px] text-amber-500">{isRu ? "Нужно подтверждение" : "Confirmation required"}</p>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : null}
          </details>
        ) : null}
        {!AUTOROUTER_PUBLIC_BETA ? (
        <section className="space-y-2 rounded-lg border border-border/60 bg-muted/25 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              {settings.soundEnabled ? (
                <Volume2Icon className="size-3.5 text-foreground" />
              ) : (
                <VolumeXIcon className="size-3.5" />
              )}
              {isRu ? "Звуки SoundBox" : "SoundBox alerts"}
            </span>
            <input
              type="checkbox"
              aria-label={isRu ? "Включить звуки SoundBox" : "Enable SoundBox alerts"}
              checked={settings.soundEnabled}
              onChange={(event) => updateAutoRouterSettings({ soundEnabled: event.target.checked })}
              className="size-3.5 accent-primary"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="w-16 shrink-0 text-[11px] text-muted-foreground">
              {isRu ? "Громкость" : "Volume"}
            </span>
            <input
              type="range"
              min={0.01}
              max={0.5}
              step={0.01}
              value={settings.soundVolume}
              onChange={(event) =>
                updateAutoRouterSettings({ soundVolume: Number(event.target.value) })
              }
              className="h-1.5 flex-1 cursor-pointer accent-primary"
            />
            <span className="w-8 shrink-0 text-right font-mono text-[10px] text-muted-foreground">
              {Math.round(settings.soundVolume * 100)}%
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="w-16 shrink-0 text-[11px] text-muted-foreground">
              {isRu ? "Ответ" : "Done"}
            </span>
            <select
              value={settings.soundDone}
              onChange={(event) =>
                updateAutoRouterSettings({ soundDone: event.target.value as SoundChoiceId })
              }
              className="h-7 min-w-0 flex-1 rounded-md border border-border/70 bg-background px-1.5 text-xs outline-none focus:border-primary"
            >
              {doneOptions.map((item) => (
                <option key={item.id} value={item.id}>
                  {formatSoundLabel(item.id, item.label)}
                </option>
              ))}
            </select>
            <Button
              type="button"
              size="xs"
              variant="outline"
              aria-label={isRu ? "Проверить звук ответа" : "Test done sound"}
              onClick={() => playSoundBoxChoice(settings.soundDone, settings.soundVolume)}
            >
              <PlayIcon className="size-3" />
            </Button>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="w-16 shrink-0 text-[11px] text-muted-foreground">
              {isRu ? "Ошибка" : "Error"}
            </span>
            <select
              value={settings.soundError}
              onChange={(event) =>
                updateAutoRouterSettings({ soundError: event.target.value as SoundChoiceId })
              }
              className="h-7 min-w-0 flex-1 rounded-md border border-border/70 bg-background px-1.5 text-xs outline-none focus:border-primary"
            >
              {errorOptions.map((item) => (
                <option key={item.id} value={item.id}>
                  {formatSoundLabel(item.id, item.label)}
                </option>
              ))}
            </select>
            <Button
              type="button"
              size="xs"
              variant="outline"
              aria-label={isRu ? "Проверить звук ошибки" : "Test error sound"}
              onClick={() => playSoundBoxChoice(settings.soundError, settings.soundVolume)}
            >
              <PlayIcon className="size-3" />
            </Button>
          </div>
        </section>
        ) : null}
      </div>
    </div>
  );
}
