import { beforeEach, expect, it, vi } from "vite-plus/test";
import { render } from "../../../test/render";
import { AutoRouterLearnedPreview } from "./AutoRouterLearnedPreview";

const { predict } = vi.hoisted(() => ({ predict: vi.fn() }));
vi.mock("./autoRouterLearnedV3", () => ({ inferAutoRouterLearnedV3: predict }));
beforeEach(() => {
  predict.mockReset().mockReturnValue({ label: "medium" });
});

const base = { draft: "пример", recentTurns: [], ruleTier: "medium", ru: true } as const;

it("debounces edits, uses only the last two turns and does not repeat for a rules/locale update", async () => {
  await using screen = await render(<AutoRouterLearnedPreview {...base} draft=" " />, { router: false });
  expect(screen.container.textContent).toBe("");
  const turns = [{ text: "ignored" }, { text: "a" }, { text: "b" }];
  await screen.rerender(<AutoRouterLearnedPreview {...base} draft="a" recentTurns={turns} />);
  await screen.rerender(<AutoRouterLearnedPreview {...base} recentTurns={turns} />);
  await vi.waitFor(() => expect(screen.container.textContent).toContain("V3 (тест): средняя · совпадает"));
  expect(predict.mock.calls).toEqual([["пример", ["a", "b"]]]);
  await screen.rerender(<AutoRouterLearnedPreview {...base} recentTurns={[...turns]} ruleTier="complex" ru={false} />);
  expect(screen.container.textContent).toContain("medium · differs from rules");
  await new Promise((resolve) => setTimeout(resolve, 350));
  expect(predict).toHaveBeenCalledTimes(1);
});

it("does not compare a follow-up label to a difficulty tier; removes stale results on edit/unmount", async () => {
  await using screen = await render(<AutoRouterLearnedPreview {...base} ruleTier="followup" />, { router: false });
  await vi.waitFor(() => expect(screen.container.textContent).toContain("правила: продолжение"));
  await screen.rerender(<AutoRouterLearnedPreview {...base} draft="different" />);
  expect(screen.container.textContent).toBe("");
  await screen.unmount();
  await new Promise((resolve) => setTimeout(resolve, 350));
  expect(predict).toHaveBeenCalledTimes(1);
});

it("keeps a failed local prediction out of the composer and recovers on the next draft", async () => {
  predict.mockImplementationOnce(() => { throw new Error("model unavailable"); });
  await using screen = await render(<AutoRouterLearnedPreview {...base} ru={false} />, { router: false });
  await vi.waitFor(() => expect(predict).toHaveBeenCalledTimes(1));
  expect(screen.container.textContent).toBe("");
  await screen.rerender(<AutoRouterLearnedPreview {...base} draft="next" ru={false} />);
  await vi.waitFor(() => expect(screen.container.textContent).toBe("V3 (test): medium · matches rules"));
});
