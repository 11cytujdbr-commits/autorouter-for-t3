import type { ChatComposerProps } from "./ChatComposer";
import type { PromptUltrathink } from "./TraitsPicker";
import type { ProviderInstanceEntry } from "../../providerInstances";
import { type AppModelOption } from "../../modelSelection";
import { useGT, useMessages } from "gt-react";
import { CircleAlertIcon } from "lucide-react";
import { CompactComposerControlsMenu } from "./CompactComposerControlsMenu";
import { ComposerControl } from "./ComposerControl";
import {
  ComposerFooterModeControls,
  ComposerModelPicker,
  type RuntimeModeOption,
} from "./ComposerFooterControls";
import {
  type EnvironmentId,
  type ModelSelection,
  type ProviderDriverKind,
  type ProviderInstanceId,
  type RuntimeMode,
  type ServerProvider,
} from "@t3tools/contracts";
import { GaugeIcon, RouteIcon, SlidersHorizontalIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  type AutoRouterDecision,
} from "./autoRouter";
import { formatAutoRouterDisplayDetail, formatQuotaResetCountdown } from "./autoRouterPresentation";
import { AutoRouterSettingsPopover } from "./AutoRouterSettingsPopover";
import { useAutoRouterLocale } from "./autoRouterSettings";
import type { EffortDisplay } from "@t3tools/contracts/settings";
import { cn } from "~/lib/utils";
import { resolveComposerTraitsInput } from "./composerProviderState";
import { useApplyThreadModelPick } from "./useApplyThreadModelPick";
import { useStableCallback } from "../../hooks/useStableCallback";
import {
  ComposerEffortColumn,
  ComposerPickerFooter,
  describeComposerEffort,
} from "./ComposerModelEffort";
import type { useComposerProviderModel } from "./useComposerProviderModel";
import { resolveComposerControlsOwnership } from "./composerControlsOwnership";

/**
 * The composer footer controls: the model picker (which also holds effort, speed and
 * permissions), mode controls and the overflow menu for blocks that do not fit. Rendered in the
 * expanded footer or the resting controls host.
 */
// Model and effort share one trigger; it stays filled while its popup is open.
const MODEL_TRIGGER_STATES = "data-popup-open:bg-accent data-popup-open:text-foreground";

export function ComposerControlsBar(props: {
  environmentId: EnvironmentId;
  workspaceCwd: string | null;
  routeKind: ChatComposerProps["routeKind"];
  routeThreadRef: ChatComposerProps["routeThreadRef"];
  draftId: ChatComposerProps["draftId"];
  selectedProvider: ProviderDriverKind;
  selectedInstanceId: ProviderInstanceId;
  selectedModel: string;
  selectedProviderModels: ServerProvider["models"];
  composerModelOptions: ReturnType<typeof useComposerProviderModel>["composerModelOptions"];
  reportedModelSelection: ChatComposerProps["reportedModelSelection"];
  promptUltrathink: PromptUltrathink;
  onPromptEdit: (edit: (prompt: string) => string) => void;
  effortDisplay: EffortDisplay;
  /** The strip under a new thread names the permissions, so the row does not repeat them. */
  permissionsShownInStrip: boolean;
  compatibleRuntimeMode: RuntimeMode;
  defaultRuntimeMode: RuntimeMode | undefined;
  compatibleRuntimeModeOptions: ReadonlyArray<RuntimeModeOption>;
  handleRuntimeModeChange: (mode: RuntimeMode) => void;
  composerControlsCollapsed: boolean;
  composerControlsHidden: boolean;
  restingHiddenBlockCount: number;
  iconOnlyBlockCount: number;
  showProviderUnavailable: boolean;
  providerSetupInstanceId: ProviderInstanceId | undefined;
  onOpenProviderSetup: ChatComposerProps["onOpenProviderSetup"];
  onAddProvider: (() => void) | undefined;
  providerCatalogPending: boolean;
  isSendBusy: boolean;
  multipleModelsEnabled: boolean;
  multipleModelSelections: ChatComposerProps["multipleModelSelections"];
  onMultipleModelSelectionsChange: ChatComposerProps["onMultipleModelSelectionsChange"];
  selectedModelSelection: ModelSelection;
  onProviderModelSelect: ChatComposerProps["onProviderModelSelect"];
  activeThreadModelSelection: ChatComposerProps["activeThreadModelSelection"];
  selectedModelForPickerWithCustomFallback: string;
  lockedProvider: ChatComposerProps["lockedProvider"];
  lockedContinuationGroupKey: string | null;
  providerInstanceEntries: ReadonlyArray<ProviderInstanceEntry>;
  keybindings: ChatComposerProps["keybindings"];
  modelOptionsByInstance: ReadonlyMap<ProviderInstanceId, ReadonlyArray<AppModelOption>>;
  terminalOpen: boolean;
  modelPickerOpen: boolean;
  onModelPickerOpenChange: (open: boolean) => void;
  modelPickerIconClassName: string | undefined;
  getModelDisabledReason: ChatComposerProps["getModelDisabledReason"];
  autoRouterEnabled?: boolean;
  onToggleAutoRouter?: () => void;
  autoRouterDecision?: AutoRouterDecision | null;
  miniUsageLimits?: {
    readonly text: string;
    readonly tooltip: string;
    readonly lowest: number;
    readonly groups: ReadonlyArray<{
      readonly title: string;
      readonly rows: ReadonlyArray<{ readonly label: string; readonly remaining: number; readonly resetsAt: string | null }>;
    }>;
  } | null;
  onOpenUsageLimits?: (() => void) | undefined;
}) {
  const {
    environmentId,
    routeKind,
    routeThreadRef,
    draftId,
    selectedProvider,
    selectedInstanceId,
    selectedModel,
    selectedProviderModels,
    composerModelOptions,
    reportedModelSelection,
    promptUltrathink,
    onPromptEdit,
    compatibleRuntimeMode,
    defaultRuntimeMode,
    compatibleRuntimeModeOptions,
    handleRuntimeModeChange,
    composerControlsCollapsed,
    composerControlsHidden,
    restingHiddenBlockCount: measuredHiddenBlockCount,
    iconOnlyBlockCount,
    showProviderUnavailable,
    providerSetupInstanceId,
    onOpenProviderSetup,
    onAddProvider,
    providerCatalogPending,
    isSendBusy,
    multipleModelsEnabled,
    multipleModelSelections,
    onMultipleModelSelectionsChange,
    selectedModelSelection,
    onProviderModelSelect,
    activeThreadModelSelection,
    selectedModelForPickerWithCustomFallback,
    lockedProvider,
    lockedContinuationGroupKey,
    providerInstanceEntries,
    keybindings,
    modelOptionsByInstance,
    terminalOpen,
    modelPickerOpen,
    onModelPickerOpenChange,
    modelPickerIconClassName,
    getModelDisabledReason,
    autoRouterEnabled = false,
    onToggleAutoRouter,
    autoRouterDecision = null,
    miniUsageLimits = null,
    onOpenUsageLimits,
  } = props;
  const accessMatchesDefault = compatibleRuntimeMode === defaultRuntimeMode;
  const {
    accessDisplay,
    showModeBlock,
    hiddenBlockCount: restingHiddenBlockCount,
    hiddenBlockIds: hiddenRestingBlockIds,
    overflowShowsPermissions,
    pickerOwnsModeShortcut,
  } = resolveComposerControlsOwnership({
    matchesDefault: accessMatchesDefault || props.permissionsShownInStrip,
    collapsed: composerControlsCollapsed,
    measuredHiddenBlockCount,
  });
  const controlSize = composerControlsCollapsed ? "xs" : "sm";
  const gt = useGT();
  const m = useMessages();
  const applyThreadModelPick = useApplyThreadModelPick();
  const applyRouteThreadModelPick = useStableCallback(() => applyThreadModelPick(routeThreadRef));
  const traitsInput = resolveComposerTraitsInput({
    provider: selectedProvider,
    instanceId: selectedInstanceId,
    ...(routeKind === "server"
      ? { threadRef: routeThreadRef, onDraftModelOptionsChange: applyRouteThreadModelPick }
      : {}),
    ...(routeKind === "draft" && draftId ? { draftId } : {}),
    model: selectedModel,
    models: selectedProviderModels,
    modelOptions: composerModelOptions?.[selectedInstanceId],
    reportedModelSelection,
    promptUltrathink,
    onPromptEdit,
  });
  const effort = describeComposerEffort(traitsInput, props.effortDisplay, controlSize, m);
  const restingBlockDefs = showModeBlock
    ? [
        {
          id: "mode",
          content: (
            <ComposerFooterModeControls
              runtimeMode={compatibleRuntimeMode}
              runtimeModeOptions={compatibleRuntimeModeOptions}
              size={controlSize}
              hidden={composerControlsHidden || restingHiddenBlockCount > 0}
              accessDisplay={accessDisplay}
              emphasized={!accessMatchesDefault}
              onRuntimeModeChange={handleRuntimeModeChange}
            />
          ),
        },
      ]
    : [];
  // Its own element, so typing (which rebuilds the controls around it) leaves it cached.
  const composerModelPicker = (
    <ComposerModelPicker
      environmentId={environmentId}
      workspaceCwd={props.workspaceCwd}
      compact={false}
      isComposerOwned
      // The trigger grows away from this edge when its model or effort label changes.
      popupAlign={composerControlsCollapsed ? "start" : "end"}
      disabled={providerCatalogPending || isSendBusy}
      multipleModelsEnabled={multipleModelsEnabled}
      multipleModelSelections={multipleModelSelections}
      onMultipleModelSelectionsChange={onMultipleModelSelectionsChange}
      selectedModelSelection={selectedModelSelection}
      onProviderModelSelect={onProviderModelSelect}
      activeInstanceId={
        providerCatalogPending
          ? (activeThreadModelSelection?.instanceId ?? selectedInstanceId)
          : selectedInstanceId
      }
      model={
        providerCatalogPending
          ? (activeThreadModelSelection?.model ?? selectedModelForPickerWithCustomFallback)
          : selectedModelForPickerWithCustomFallback
      }
      lockedProvider={lockedProvider}
      lockedContinuationGroupKey={lockedContinuationGroupKey}
      instanceEntries={providerInstanceEntries}
      keybindings={keybindings}
      modelOptionsByInstance={modelOptionsByInstance}
      size={controlSize}
      triggerClassName={cn(
        "group/model-trigger",
        MODEL_TRIGGER_STATES,
        composerControlsCollapsed ? "min-w-13 shrink text-xs!" : "min-w-13",
      )}
      triggerSuffix={effort.suffix}
      triggerDetail={effort.detail}
      triggerShortcuts={
        pickerOwnsModeShortcut ? "composer.effort composer.mode" : "composer.effort"
      }
      effortColumn={<ComposerEffortColumn traits={traitsInput} />}
      footer={
        <ComposerPickerFooter
          traits={traitsInput}
          runtimeMode={compatibleRuntimeMode}
          runtimeModeOptions={compatibleRuntimeModeOptions}
          onRuntimeModeChange={handleRuntimeModeChange}
        />
      }
      terminalOpen={terminalOpen}
      open={modelPickerOpen}
      instanceIndicatorBackground={
        composerControlsCollapsed
          ? "color-mix(in srgb, var(--chat-composer-glass-surface) var(--glass-opacity), transparent)"
          : "var(--contrast-input)"
      }
      {...(modelPickerIconClassName
        ? { activeProviderIconClassName: modelPickerIconClassName }
        : {})}
      onOpenChange={onModelPickerOpenChange}
      getModelDisabledReason={getModelDisabledReason}
      onOpenProviderSetup={onOpenProviderSetup}
      {...(onAddProvider ? { onAddProvider } : {})}
    />
  );
  const [autoSettingsOpen, setAutoSettingsOpen] = useState(false);
  const [limitsOpen, setLimitsOpen] = useState(false);
  const [limitsNow, setLimitsNow] = useState(() => Date.now());
  useEffect(() => {
    if (!limitsOpen) return;
    const timer = window.setInterval(() => setLimitsNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, [limitsOpen]);
  const settingsRef = useRef<HTMLDivElement>(null);
  const limitsRef = useRef<HTMLDivElement>(null);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- listen only while a popup is open
  useEffect(() => {
    if (!autoSettingsOpen && !limitsOpen) return;
    const owner = autoSettingsOpen ? settingsRef.current : limitsRef.current;
    const close = () => { setAutoSettingsOpen(false); setLimitsOpen(false); };
    const outside = (e: PointerEvent) => {
      if (e.target instanceof Node && !owner?.contains(e.target)) close();
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      close();
      owner?.querySelector<HTMLButtonElement>("button[aria-expanded]")?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape, true);
    };
  }, [autoSettingsOpen, limitsOpen]);
  const isRu = useAutoRouterLocale() === "ru";
  const autoRouterSummary =
    autoRouterEnabled && autoRouterDecision
      ? formatAutoRouterDisplayDetail(autoRouterDecision, isRu)
      : null;
  const autoRouterToggle = onToggleAutoRouter ? (
    <div className="relative flex min-w-0 shrink-0 items-center gap-1" ref={settingsRef} data-chat-autorouter="true">
      <ComposerControl
        type="button"
        size={controlSize}
        aria-pressed={autoRouterEnabled}
        aria-label={
          autoRouterSummary
            ? `${isRu ? "Авто-выбор модели" : "Auto model selection"}: ${autoRouterSummary}`
            : autoRouterEnabled
              ? isRu
                ? "Выключить авто-выбор модели"
                : "Disable auto model selection"
              : isRu
                ? "Включить авто-выбор модели"
                : "Enable auto model selection"
        }
        onClick={onToggleAutoRouter}
        data-chat-autorouter-toggle="true"
        title={autoRouterSummary ?? undefined}
        className={cn(
          "shrink-0",
          autoRouterEnabled && "bg-accent text-accent-foreground hover:bg-accent/80",
        )}
      >
        <RouteIcon className="size-3.5" aria-hidden="true" />
        <span data-composer-control-label>{isRu ? "Авто" : "Auto"}</span>
      </ComposerControl>
      <ComposerControl
        type="button"
        size={controlSize}
        aria-label={isRu ? "Настройки AutoRouter и звуков" : "AutoRouter and sound settings"}
        aria-expanded={autoSettingsOpen}
        data-chat-autorouter-settings-btn="true"
        onClick={() => {
          setLimitsOpen(false);
          setAutoSettingsOpen((open) => !open);
        }}
        className={cn(
          "shrink-0 px-1.5 text-muted-foreground hover:text-foreground",
          autoSettingsOpen && "bg-accent text-foreground",
        )}
      >
        <SlidersHorizontalIcon className="size-3.5" aria-hidden="true" />
      </ComposerControl>
      {autoSettingsOpen ? (
        <AutoRouterSettingsPopover
          onClose={() => setAutoSettingsOpen(false)}
          providers={providerInstanceEntries}
          previewSelection={{
            instanceId: selectedInstanceId,
            model: selectedModel,
            driverKind: selectedProvider,
            ...(selectedModelSelection.options ? {options: selectedModelSelection.options} : {}),
          }}
          runtimeMode={compatibleRuntimeMode}
          runtimeModeOptions={compatibleRuntimeModeOptions}
          onRuntimeModeChange={handleRuntimeModeChange}
        />
      ) : null}

    </div>
  ) : null;
  const miniLimitsBadge =
    miniUsageLimits && !composerControlsCollapsed ? (
      <div ref={limitsRef} className="relative shrink-0">
        <ComposerControl
          type="button"
          size={controlSize}
          aria-label={`${isRu ? "Лимиты" : "Usage limits"}: ${miniUsageLimits.tooltip}`}
          aria-expanded={limitsOpen}
          data-chat-mini-usage-limits="true"
          onClick={() => {
            setAutoSettingsOpen(false);
            setLimitsNow(Date.now());
            setLimitsOpen((open) => !open);
          }}
          className={cn(
            "shrink-0 px-1.5 text-xs tabular-nums",
            miniUsageLimits.lowest < 15
              ? "text-rose-500"
              : miniUsageLimits.lowest < 25
                ? "text-amber-500"
                : "text-muted-foreground",
          )}
        >
          <GaugeIcon className="size-3.5" aria-hidden="true" />
          <span data-composer-control-label>{miniUsageLimits.text}</span>
        </ComposerControl>
        {limitsOpen ? (
          <div
            data-chat-limits-popup="true"
            className="absolute bottom-full left-0 z-50 mb-2 max-h-[70vh] w-64 overflow-auto rounded-xl border border-border/80 bg-popover/98 p-3 text-xs text-popover-foreground shadow-xl backdrop-blur-md"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="font-semibold">{isRu ? "Остаток лимитов" : "Remaining limits"}</span>
              <button
                type="button"
                onClick={() => setLimitsOpen(false)}
                className="cursor-pointer text-[11px] text-muted-foreground hover:text-foreground"
              >
                {isRu ? "Закрыть" : "Close"}
              </button>
            </div>
            <div className="space-y-2.5">
              {miniUsageLimits.groups.map((group) => (
                <div key={group.title} className="space-y-1">
                  <div className="text-[11px] font-medium text-muted-foreground">{group.title}</div>
                  {group.rows.map((row, index) => (
                    <div key={`${group.title}:${row.label}:${index}`} className="space-y-0.5">
                      <div className="flex items-center justify-between gap-2 tabular-nums">
                        <span className="truncate text-[11px] text-foreground/85">{row.label}</span>
                        <span
                          className={cn(
                            "text-[11px] font-medium",
                            row.remaining < 15
                              ? "text-rose-500"
                              : row.remaining < 25
                                ? "text-amber-500"
                                : "text-foreground",
                          )}
                        >
                          {row.remaining}%
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all",
                            row.remaining < 15
                              ? "bg-rose-500"
                              : row.remaining < 25
                                ? "bg-amber-500"
                                : "bg-primary",
                          )}
                          style={{ width: `${Math.max(0, Math.min(100, row.remaining))}%` }}
                        />
                      </div>
                      <div
                        data-chat-limits-reset="true"
                        className="text-[10px] tabular-nums text-muted-foreground"
                        title={row.resetsAt && Number.isFinite(Date.parse(row.resetsAt)) ? new Date(row.resetsAt).toLocaleString(isRu ? "ru-RU" : "en-US") : undefined}
                      >
                        {formatQuotaResetCountdown(row.resetsAt, limitsNow, isRu)}
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
            {onOpenUsageLimits ? (
              <button
                type="button"
                onClick={() => {
                  setLimitsOpen(false);
                  onOpenUsageLimits();
                }}
                className="mt-2.5 w-full cursor-pointer rounded-md border border-border/70 px-2 py-1 text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                {isRu ? "Открыть полную панель T3" : "Open full T3 panel"}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    ) : null;
  return showProviderUnavailable ? (
    <ComposerControl
      type="button"
      disabled={!providerSetupInstanceId}
      onClick={() => {
        if (providerSetupInstanceId) {
          onOpenProviderSetup(providerSetupInstanceId);
        }
      }}
      data-chat-provider-unavailable="true"
      className="shrink-0"
    >
      <CircleAlertIcon className="size-4" />
      {providerSetupInstanceId ? gt`Open provider settings` : gt`No provider available`}
    </ComposerControl>
  ) : (
    <>
      {miniLimitsBadge}
      {autoRouterToggle}
      {composerModelPicker}

      <>
        {restingBlockDefs.map((def, index) => {
          const hidden = index >= restingBlockDefs.length - restingHiddenBlockCount;
          return (
            <div
              key={def.id}
              data-resting-block={def.id}
              data-composer-block-icon-only={
                index >= restingBlockDefs.length - iconOnlyBlockCount ? "true" : "false"
              }
              aria-hidden={hidden || undefined}
              inert={hidden || undefined}
              className={cn(
                "flex w-max min-w-max shrink-0 items-center gap-1",
                hidden && "pointer-events-none invisible absolute",
                index >= restingBlockDefs.length - iconOnlyBlockCount &&
                  "[&_[data-composer-control-label]]:pointer-events-none [&_[data-composer-control-label]]:invisible [&_[data-composer-control-label]]:absolute [&_[data-composer-control-label]]:w-max [&_[data-composer-control-label]]:max-w-none [&_[data-composer-control-compact-icon]]:[visibility:inherit] [&_[data-composer-control-compact-icon]]:relative",
              )}
            >
              {def.content}
            </div>
          );
        })}
        <div
          data-resting-controls-overflow
          aria-hidden={hiddenRestingBlockIds.length === 0 || undefined}
          inert={hiddenRestingBlockIds.length === 0 || undefined}
          className={cn(
            "min-w-0 shrink-0",
            hiddenRestingBlockIds.length === 0 && "pointer-events-none invisible absolute",
          )}
        >
          <CompactComposerControlsMenu
            runtimeMode={compatibleRuntimeMode}
            runtimeModeOptions={compatibleRuntimeModeOptions}
            size={controlSize}
            hidden={composerControlsHidden || hiddenRestingBlockIds.length === 0}
            // Permissions join the overflow only when their normal home is in it.
            showPermissions={overflowShowsPermissions}
            onRuntimeModeChange={handleRuntimeModeChange}
          />
        </div>
      </>
    </>
  );
}
