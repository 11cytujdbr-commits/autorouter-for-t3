import { useState } from "react";
import { choices, clearModelFeedback, readModelFeedback, recordModelFeedback, type Vote } from "./modelChoiceFeedback";

const labels = {
  ru: { title: "Оценить выбранную модель", fit: "Подошла", simpler: "Хватило бы проще", stronger: "Нужна мощнее", privacy: "Только на этом устройстве. Сохраняются счётчики оценок по модели и провайдеру, без переписки. Ничего не отправляется.", done: "Оценка сохранена", failed: "Не удалось открыть локальное хранилище.", export: "Скачать счётчики", clear: "Стереть оценки", confirm: "Стереть все оценки на этом устройстве?", yes: "Стереть", no: "Отмена", cleared: "Оценки стёрты" },
  en: { title: "Rate the selected model", fit: "Good fit", simpler: "A simpler model would do", stronger: "Needed a stronger model", privacy: "Only on this device. Counts by model and provider, without chat content. Nothing is sent.", done: "Rating saved", failed: "Local storage unavailable.", export: "Download counts", clear: "Clear ratings", confirm: "Clear all ratings on this device?", yes: "Clear", no: "Cancel", cleared: "Ratings cleared" },
};
const action = "cursor-pointer rounded border border-border/70 px-2 py-1 text-xs hover:text-foreground focus-visible:outline focus-visible:outline-2";
export function ModelChoiceFeedback({ model, provider, ru }: { model: string; provider: string; ru: boolean }) {
  const t = labels[ru ? "ru" : "en"];
  const [open, setOpen] = useState(false);
  const [voted, setVoted] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [status, setStatus] = useState<"done" | "failed" | "cleared" | null>(null);
  function vote(which: Vote) {
    if (voted) return;
    try { recordModelFeedback(window.localStorage, model, provider, which); setVoted(true); setStatus("done"); }
    catch { setStatus("failed"); }
  }
  function download() {
    try {
      const report = readModelFeedback(window.localStorage);
      const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url; a.download = "t3-model-ratings.json";
      document.body.append(a); a.click(); a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { setStatus("failed"); }
  }
  return <div className="mt-1 basis-full text-xs text-muted-foreground" data-model-choice-feedback>
    <button type="button" className="cursor-pointer rounded px-1 py-1 underline decoration-dotted underline-offset-2 hover:text-foreground" aria-expanded={open} onClick={() => setOpen(!open)}>{t.title}</button>
    {open && <div role="group" aria-label={t.title} className="mt-1 flex flex-col items-start gap-1">
      <p>{t.privacy}</p>
      <div className="flex flex-wrap gap-1">{choices.map(x => <button key={x} type="button" className={action} disabled={voted} onClick={() => vote(x)}>{t[x]}</button>)}</div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={action} onClick={download}>{t.export}</button>
        {!confirm ? <button type="button" className={action} onClick={() => setConfirm(true)}>{t.clear}</button> :
          <><span>{t.confirm}</span><button type="button" className={action} onClick={() => { try { clearModelFeedback(window.localStorage); setVoted(false); setStatus("cleared"); } catch { setStatus("failed"); } setConfirm(false); }}>{t.yes}</button>
          <button type="button" className={action} onClick={() => setConfirm(false)}>{t.no}</button></>}
      </div>
      <span role="status">{status ? t[status] : ""}</span>
    </div>}
  </div>;
}
