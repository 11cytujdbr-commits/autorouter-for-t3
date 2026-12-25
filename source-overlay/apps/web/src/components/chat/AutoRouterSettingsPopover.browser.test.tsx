import { beforeEach, expect, it, vi } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import "~/index.css";
import { act, render } from "../../../test/render";
import type { ProviderInstanceEntry } from "../../providerInstances";
import { AutoRouterSettingsPopover } from "./AutoRouterSettingsPopover";
import { DEFAULT_AUTOROUTER_SETTINGS, getAutoRouterSettings, updateAutoRouterSettings } from "./autoRouterSettings";

const models = [
  {slug: "model-mini", name: "Model Mini"},
  {slug: "model-sonnet", name: "Model Sonnet"},
  {slug: "model-opus", name: "Model Opus"},
];
const fixture = (instanceId: string): ProviderInstanceEntry => ({
  instanceId, driverKind: "mock", displayName: "Mock", enabled: true, installed: true,
  status: "ready", isAvailable: true, isDefault: false, models,
  snapshot: {auth:{status:"authenticated"},models},
}) as unknown as ProviderInstanceEntry;
const providers = [fixture("mock-a"),fixture("mock-b")];
const selection = {instanceId:"mock-a",model:"model-mini"};
const mount = (catalog = providers) => render(
  <div style={{position:"absolute", right:12, bottom:12}}>
    <AutoRouterSettingsPopover onClose={()=>{}} providers={catalog} previewSelection={selection} />
  </div>, {router:false},
);

beforeEach(() => updateAutoRouterSettings(DEFAULT_AUTOROUTER_SETTINGS));

it("expands the local three-prompt rule preview and recomputes when a rule is changed",async()=>{
  await using screen = await mount();
  const summary = screen.getByText("Test rules without sending",{exact:true});
  await expect.element(summary).toBeVisible();
  expect(screen.container.textContent).not.toContain("18 × 7");
  await userEvent.click(summary);
  const preview = screen.container.querySelector("[data-chat-autorouter-rule-preview]")!;
  await vi.waitFor(() => {
    expect(preview.textContent).toContain("18 × 7");
    expect(preview.textContent).toContain("Model Mini · mock-a");
    expect(preview.textContent).toContain("Model Sonnet");
    expect(preview.textContent).toContain("Model Opus");
    expect(preview.textContent).toContain("Confirmation required");
  });
  const exclusion = screen.container.querySelector<HTMLInputElement>('input[placeholder="e.g. hydrogen, opus"]');
  expect(exclusion).not.toBeNull();
  await screen.getByPlaceholder("e.g. hydrogen, opus").fill("model-mini");
  await vi.waitFor(() => expect(preview.textContent).not.toContain("Model Mini · mock-a"));
  await userEvent.click(summary);
  await vi.waitFor(() => expect(preview.textContent).not.toContain("18 × 7"));
});

it("shows an unavailable saved slot and distinguishes identical provider names",async()=>{
  await act(async()=>updateAutoRouterSettings({simpleSlot:"missing::model-mini"}));
  await using screen = await mount();
  const warning = screen.container.querySelector("[data-chat-autorouter-slot-warning]");
  expect(warning?.textContent).toContain("provider missing");
  const groups = Array.from(screen.container.querySelectorAll("optgroup")).map(el=>el.label);
  expect(groups).toContain("Mock [mock-a]");
  expect(groups).toContain("Mock [mock-b]");
  await userEvent.click(screen.getByText("Test rules without sending",{exact:true}));
  await vi.waitFor(()=> expect(screen.container.querySelector("[data-chat-autorouter-rule-preview]")?.textContent)
    .toContain("configured model: provider missing"));
});

it("localizes the preview and explicitly handles an empty catalog",async()=>{
  await act(async()=>updateAutoRouterSettings({locale:"ru"}));
  await using screen = await mount([]);
  await userEvent.click(screen.getByText("Проверить правила без отправки",{exact:true}));
  const preview=screen.container.querySelector("[data-chat-autorouter-rule-preview]");
  await vi.waitFor(()=>expect(preview?.textContent).toContain("Нет подходящей модели"));
  expect(preview?.textContent).toContain("18 × 7");
});

it("keeps the popover inside the viewport above a low anchor and below a high anchor",async()=>{
  for (const [top, nearLeft] of [[90, false], [500, false], [90, true]] as const) {
    const wrapper = <div style={{position:"fixed",top,...(nearLeft ? {left:24} : {right:24}),width:28,height:28}}>
      <AutoRouterSettingsPopover onClose={()=>{}} providers={providers} previewSelection={selection} />
    </div>;
    await using screen = await render(wrapper,{router:false});
    const panel = screen.container.querySelector<HTMLElement>("[data-chat-autorouter-settings]")!;
    await vi.waitFor(()=>{
      const rect=panel.getBoundingClientRect();
      expect(rect.top).toBeGreaterThanOrEqual(7);
      expect(rect.bottom).toBeLessThanOrEqual(document.documentElement.clientHeight-7);
      expect(rect.left).toBeGreaterThanOrEqual(7);
      expect(rect.right).toBeLessThanOrEqual(document.documentElement.clientWidth-7);
      expect(panel.scrollHeight).toBeGreaterThan(panel.clientHeight);
    });
  }
});

it("opts into learned routing beta without changing other settings",async()=>{
  await using screen = await mount();
  const checkbox=screen.getByRole("checkbox",{name:"Smart routing V3 (beta)"});
  await expect.element(checkbox).not.toBeChecked();
  const before = getAutoRouterSettings();
  await userEvent.click(checkbox);
  await expect.element(checkbox).toBeChecked();
  expect(getAutoRouterSettings()).toEqual({...before,learnedRoutingBeta:true});
  await userEvent.click(checkbox);
  await expect.element(checkbox).not.toBeChecked();
  expect(getAutoRouterSettings()).toEqual(before);
});
