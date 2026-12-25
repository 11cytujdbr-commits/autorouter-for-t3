# Gemini: качество и расход для AutoRouter (25.12.2026)

## Как устроен лимит
Google публично описывает общий Gemini-пул, расход которого зависит от API-тарифа и выполненной работы; отдельные third-party модели могут иметь иной лимит. Free и Google AI Plus доступны Helium/Hydrogen и недельное окно. Платные AI Pro/Ultra также получают пятитчасовые окна с недельным пределом и дополнительные доступные модели, в том числе Neon и Carbon. Trial имеет более ограниченный доступ; не путать с платным Pro. Argon — Enterprise по текущему документу. Абсолютное число запросов или проценты по одному заданию Google не публикует; ёмкость может изменяться. Сравнение моделей должно быть внутри подтверждённого общего пула и фактического каталога, не по названию модели.

## Standard API, USD за 1 млн токенов
| Модель | Input | Cache read | Output с thinking | Отн. к Helium |
|---|---:|---:|---:|---:|
| gemini-helium | $1.5 | $0.075 | $7.5 | 1× |
| gemini-4-hydrogen | $1.5 | $0.075 | $7.5 | 1× |
| gemini-4-neon | $3 | $0.15 | $15 | 2× |
| gemini-4-carbon | $4 | $0.2 | $20 | 2.67× |
| gemini-4-argon | $4 | $0.2 | $20 | 2.67× |
Одинаковые доли входа/кэша/выхода: Helium и Hydrogen одинаковы, Neon 2×, Carbon/Argon 2.67× за токен. Не означает, что конкретный запрос списывает столько же: количество reasoning, кэш, инструменты меняют расход. Цена актуальна на дату исследования, не используем скидки/старые акции.

## Общий индекс AA v5.1.1 (балл / средний API $ за benchmark task)
| Модель | Minimal | Low | Medium | High | Extra |
|---|---:|---:|---:|---:|---:|
| gemini-helium | 21 / $0.15 | 25 / $0.21 | 40 / $0.91 | 50 / $2.25 | 55 / $3.8 |
| gemini-4-hydrogen | нет данных | 22 / $0.41 | 36 / $0.95 | 47 / $2.19 | 51 / $3.74 |
| gemini-4-neon | нет данных | 39 / $1.02 | 51 / $2.18 | 57 / $4.36 | 59 / $7.54 |
| gemini-4-carbon | нет данных | 50 / $8.05 | 53 / $7.45 | 55 / $8.75 | нет данных |
| gemini-4-argon | нет данных | нет данных | нет данных | нет данных | нет данных |
Minimal Helium есть в API, но Antigravity CLI в текущей документации перечисляет Low/Medium/High/Extra. Не добавлять неподдерживаемый режим. Argon без общего балла: не выдумывать.

## Более полезный для T3 тест: native Antigravity CLI против Codex (Coding Agent Index v2.1)
Проверенная AA оценка агентов, не эксперимент пользователя; доллары означают API cost, не процент подписки. Кодинг-индекс отличается от общего.
| Модель | Effort | Индекс кодинга | API $/задачу | Время мин |
|---|---|---:|---:|---:|
| gemini-helium | low | 14 | 0.22 | 3.9 |
| gemini-helium | medium | 34 | 0.63 | 8.3 |
| gemini-helium | high | 47 | 1.27 | 13.8 |
| gemini-helium | xhigh | 50 | 1.72 | 15.7 |
| gemini-4-hydrogen | high | 50 | 2.25 | 19 |
| gemini-4-hydrogen | xhigh | 52 | 4.42 | 32 |
| gemini-4-neon | high | 55 | 4.1 | 23.3 |
| gemini-4-neon | xhigh | 59 | 6.86 | 30.5 |
| gemini-4-carbon | high | 55 | 9.75 | 33.6 |
| gemini-4-argon | high | 45 | 9.47 | 37.8 |
| GPT-6.3 Astra (Codex) | medium | 50 | 1.05 | 8.1 |
| GPT-6.3 Astra (Codex) | high | 54 | 2.15 | 10.5 |
| GPT-6.2 Sol (Codex) | medium | 45 | 0.57 | 8.4 |
Полные данные по Codex и три составляющих теста в gemini-economics.json.

## Практические выводы
- Helium Low — быстрые простые вопросы; Medium — мелкие правки; High — сложный рабочий код; Extra — опционально после подтверждения. Кодинг-индекс 34→47→50 (Medium/High/Extra), затраты бенчмарка 0.63→1.27→1.72. High даёт крупный прирост, Extra небольшой, но цена на этом тесте растёт примерно на 35% от High.
- Helium относительно Hydrogen: идентичная цена токена, Helium имеет более высокие общие баллы; Hydrogen High немного лучше на конкретном Coding Agent Index (50 против 47), но средняя цена задачи $2.25 против $1.27. Правило пользователя исключать Hydrogen сохранять.
- Neon Medium и Helium High близки по общему индексу (51/50) и общему API cost (2.18/2.25), а Neon High значительно сильнее, но дороже. Не выбирать Neon/Carbon при их отсутствии в каталоге, не пытаться открыть доступ. Neon High vs Carbon High: агентный индекс одинаковый 55, цена $4.10 против $9.75 — Neon выгоднее на этом тесте. Carbon может быть нужен для особых задач, не абсолютный запрет.
- Для программирования использовать отдельный профиль Coding Agent Index, а для обычных разговоров — общий индекс. Один балл не равно вероятность успеха. На разных harness методика и кэш разные, поэтому нельзя переносить API доллары на сравнение процентов двух подписок.
- Приоритет выбора: сначала доступность, качество и пользовательские ограничения, потом стоимость внутри подтверждённого тарифа/пула; сохраняя контекст, следить за 5ч/неделей, неизвестным данным не присваивать выдуманный показатель. Для реального расхода использовать только уже происходящие пользовательские задачи и показания официальных окон без дополнительных запросов; сведения об overage/оплате не менять автоматически.

## Источники
- plans: https://antigravity.google/docs/plans/
- models: https://antigravity.google/docs/models/
- pool: https://antigravity.google/blog/changes-to-antigravity-plans/
- pricing: https://aistudio.google.com/docs/pricing
- cloudPricing: https://cloud.google.com/model-garden/pricing
- neon: https://artificialanalysis.ai/models/comparisons/gemini-helium-vs-gemini-4-neon
- hydrogen: https://artificialanalysis.ai/models/comparisons/gemini-helium-vs-gemini-4-hydrogen
- carbon: https://artificialanalysis.ai/models/comparisons/gemini-helium-vs-gemini-4-carbon
- argon: https://artificialanalysis.ai/models/comparisons/gemini-4-argon-vs-gemini-4-neon
- agents: https://artificialanalysis.ai/agents/coding-agents/comparisons/antigravity-cli-vs-codex
