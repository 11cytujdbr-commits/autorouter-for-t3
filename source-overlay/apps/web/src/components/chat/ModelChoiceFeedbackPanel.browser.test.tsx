import { describe, expect, it } from "vite-plus/test";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { ModelChoiceFeedback } from "./ModelChoiceFeedbackPanel";
import { FEEDBACK_KEY, readModelFeedback } from "./modelChoiceFeedback";
describe("local model feedback", () => {
  it("only writes on a vote, disables a second click and clears with confirmation", async () => {
    localStorage.removeItem(FEEDBACK_KEY);
    const el = document.createElement("div");
    document.body.append(el);
    const root = createRoot(el);
    const click = async (label: string) => { const btn = [...el.querySelectorAll("button")].find(b => b.textContent === label); expect(btn).toBeDefined(); await act(async () => btn!.click()); };
    try {
      await act(async () => root.render(<ModelChoiceFeedback model="gpt-6-luna" provider="opencode" ru={true} />));
      await click("Оценить выбранную модель"); expect(localStorage.getItem(FEEDBACK_KEY)).toBeNull();
      await click("Подошла"); await click("Нужна мощнее");
      expect(readModelFeedback(localStorage).counts).toEqual([{model:"gpt-6-luna",provider:"opencode",rating:"fit",count:1}]);
      await click("Стереть оценки"); await click("Отмена"); expect(readModelFeedback(localStorage).counts).toHaveLength(1);
      await click("Стереть оценки"); await click("Стереть"); expect(localStorage.getItem(FEEDBACK_KEY)).toBeNull();
      await act(async () => root.render(<ModelChoiceFeedback key="en" model="gemini-helium" provider="antigravity" ru={false} />));
      await click("Rate the selected model"); await click("Needed a stronger model"); expect(readModelFeedback(localStorage).counts[0]?.rating).toBe("stronger");
    } finally { await act(async () => root.unmount()); el.remove(); localStorage.removeItem(FEEDBACK_KEY); }
  });
});
