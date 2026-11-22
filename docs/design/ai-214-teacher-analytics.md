# UI Design — Teacher Analytics (AI-214)

> **Ticket:** AI-214 (parent AI-23) · **Status:** Design
> **Backend contract:** `course-qa-agent-be/docs/design/ai-214-teacher-analytics.md`

This document is the design spec and hand-over reference for the teacher-facing
analytics tab: three charts plus a deterministic action-suggestion list, all fed
by one backend endpoint. It covers the UI only; the aggregates, the topic
heuristic and the suggestion thresholds are specified in the backend doc.

## 1. Purpose and user

The trainer of a class (primary or co-trainer) needs to answer three questions
about their class without reading a transcript:

1. **Are students using the assistant?** — volume over time.
2. **What are they asking about?** — topic distribution.
3. **Are the answers good?** — like/dislike distribution.

The page then turns those numbers into a short list of concrete actions
("add material on Pointers", "review answers on Recursion"). Students never see
this surface: the backend returns `403` for anyone who is not an admin or a
trainer of the class, and the tab is only registered in the teacher layout.

## 2. Route and navigation

- Route: `/teacher/class/[id]/analytics` (client component).
- Registered as a tab in `app/(shell)/teacher/class/[id]/layout.tsx`, inserted
  directly after `overview`:

  ```tsx
  { id: "analytics", label: "Analytics", href: `/teacher/class/${id}/analytics` },
  ```

- One line added to the `tabs` array; nothing else in the layout changes. The
  layout already provides the scroll container and `PageContainer`, so the page
  renders inside the standard class workspace chrome.
- The student class layout has no analytics destination.

## 3. Layout

Top to bottom:

```
┌──────────────────────────────────────────────────────────────┐
│ Analytics                                    [7][30][90] ngày│
│ Số liệu tổng hợp từ hoạt động hỏi đáp của lớp.                │
├──────────────────────────────────────────────────────────────┤
│ ┌── Câu hỏi theo thời gian ────────────────────────────────┐ │
│ │ 12 câu hỏi · 14 câu trả lời · 8 sinh viên                │ │
│ │ ┌──────────────────────────────────────────────────────┐ │ │
│ │ │        ╱╲      ╱╲                                    │ │ │
│ │ │   ╱╲  ╱  ╲    ╱  ╲___                                │ │ │
│ │ │ ──╱  ╲╱    ╲__╱                                     │ │ │
│ │ └──────────────────────────────────────────────────────┘ │ │
│ │ 24/10        01/11        08/11        15/11      22/11   │ │
│ └──────────────────────────────────────────────────────────┘ │
│ ┌── Chủ đề được hỏi nhiều ─────────────────────────────────┐ │
│ │ Pointers        ████████████████████  13  (87%)          │ │
│ │ Data Structures ██                     1  (7%)           │ │
│ │ ⚠ Chỉ 93% câu hỏi được gán chủ đề tự động.               │ │
│ └──────────────────────────────────────────────────────────┘ │
│ ┌── Chất lượng câu trả lời ────────────────────────────────┐ │
│ │        ╭───────╮                                         │ │
│ │       │  45.5%  │   ● Hài lòng        5                  │ │
│ │        ╰───────╯    ● Chưa hài lòng   6                  │ │
│ │                     ● Chưa đánh giá   5                  │ │
│ └──────────────────────────────────────────────────────────┘ │
│ ┌── Gợi ý hành động ───────────────────────────────────────┐ │
│ │ [Cao] 13 câu hỏi về Pointers nhưng 38% phải dùng web…    │ │
│ │ [Cao] Chất lượng trả lời về Pointers chỉ đạt 40%…        │ │
│ └──────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────┘
```

- The window selector is a three-button segmented control (`7 / 30 / 90 ngày`)
  in the page header, right-aligned. Default `30`.
- The three chart cards stack vertically at every breakpoint. Two columns would
  squeeze the Vietnamese topic names in the bar chart.
- The suggestion list is the last card. It is not a chart and has no fixed
  height.

## 4. Component scope and file changes

| File | Kind | Responsibility |
|---|---|---|
| `lib/analytics-api.ts` | new | Types mirroring the backend schema + `analyticsApi.getClassAnalytics(classId, days)` |
| `lib/analytics-transform.ts` | new | Pure helpers: `bucketSeries`, `normalize`, `topTopics`, `isTopicCoverageLow` |
| `lib/analytics-api.test.ts` | new | URL building, `401` → `sessionExpiredError`, `403` → `Error` with `detail` |
| `lib/analytics-transform.test.ts` | new | Bucketing, normalisation, top-N, coverage flag |
| `components/teacher/analytics/LineChart.tsx` | new | Hand-rolled SVG line chart (questions + answers) |
| `components/teacher/analytics/BarChart.tsx` | new | Horizontal bars for top topics + low-coverage banner |
| `components/teacher/analytics/DonutChart.tsx` | new | SVG donut for answer quality |
| `components/teacher/analytics/SuggestionList.tsx` | new | Severity-badged action list |
| `app/(shell)/teacher/class/[id]/analytics/page.tsx` | new | Page shell: state, window selector, cards |
| `app/(shell)/teacher/class/[id]/layout.tsx` | edit (1 line) | Register the tab |

**Not touched:** `components/teacher/content-gap-overview-card.tsx`. The content
gap dashboard is a different feature with its own data source; sharing
components would couple two independent pages.

## 5. Data and API flow

```
page.tsx
  └─ analyticsApi.getClassAnalytics(id, days)      lib/analytics-api.ts
       └─ GET /api/classes/{id}/analytics?days=N   (FastAPI)
            └─ ClassAnalytics JSON
  └─ bucketSeries(data.questions_over_time.points) lib/analytics-transform.ts
  └─ <LineChart points={bucketed} />
  └─ <BarChart items={data.top_topics.items} coverageLow={…} />
  └─ <DonutChart quality={data.answer_quality} />
  └─ <SuggestionList suggestions={data.suggestions} is_empty={data.is_empty} />
```

- **Every displayed number comes from the response.** The page never sums
  `points` to show a total, never counts `items` to show a topic count. This is
  AC-02: the client must not re-derive an aggregate the backend already
  computed.
- The API client mirrors `lib/content-gap-api.ts`: token from `AUTH_TOKEN_KEY`,
  `sessionExpiredError()` on `401`, `Error(detail)` on any other non-2xx.
- `bucketSeries` exists because a 90-day window would otherwise draw 90 points
  into a ~600 px chart. It downsamples to at most 30 buckets and **preserves the
  sum**, so the chart shape changes but no data is lost.

## 6. States and edge cases

| State | Trigger | Rendering |
|---|---|---|
| `loading` | initial fetch, or window change | Three skeleton cards (`animate-pulse`), header and selector stay interactive |
| `loaded` | `200` with `is_empty === false` | Three charts + suggestion list |
| `empty` | `200` with `is_empty === true` | Single empty card: "Lớp chưa có hoạt động hỏi đáp trong N ngày." + the window selector stays visible so the teacher can widen it. **Not** an error screen (AC-04) |
| `error` | network failure, `403`, `404`, `5xx` | Error card with the message and a `Retry` button, mirroring `student/class/[id]/syllabus/page.tsx` |
| `partial` | `200`, data present, `isTopicCoverageLow(data) === true` | Charts render normally; the bar chart shows a small banner: "Chỉ X% câu hỏi được gán chủ đề tự động." |

Edge cases:

- **Zero topics matched.** `top_topics.items` is empty but questions exist. The
  bar chart shows "Chưa có chủ đề nào được gán." and the coverage banner reads
  0%.
- **Zero ratings.** `answer_quality.helpful + not_helpful === 0`. The donut
  shows a neutral ring and "Chưa có đánh giá nào." instead of a `0%` that would
  read as "everyone hates it".
- **All-zero series.** `normalize([0, 0, 0])` returns zeros, so the line chart
  draws a flat line on the baseline rather than `NaN` coordinates.
- **Window change while a request is in flight.** The `useEffect` carries a
  `cancelled` flag; a stale response never overwrites a newer one.
- **`403`.** The page must not render any data. It shows the error card with the
  backend `detail`, which is the same behaviour as every other teacher route.

## 7. Why hand-rolled SVG, not a chart library

The repo has no chart dependency today. Adding one for a single page costs
bundle size, a new upgrade surface and a new source of theme bugs, for three
charts that are each under 80 lines of SVG:

- **Line chart** — one `polyline` per series inside a `viewBox="0 0 100 100"`
  with `preserveAspectRatio="none"`. Responsive without measuring the container,
  so no `useEffect`, no `ResizeObserver`, no layout shift.
- **Bar chart** — plain `<div>`s with `width: {share * 100}%`. No SVG needed.
- **Donut** — two `<circle>` elements with `stroke-dasharray` / `stroke-dashoffset`.

**Limits we accept:** no tooltips on hover, no zoom, no animation beyond CSS
transitions. The page is a report, not an exploration tool. If a future ticket
needs interactive charts, that is the moment to evaluate a library — not now.

## 8. Dark theme

Every colour is a CSS variable already defined in `app/globals.css` for both
light and dark:

| Use | Variable | Light | Dark |
|---|---|---|---|
| Questions line | `--foreground` | `#111111` | `oklch(0.985 0 0)` |
| Answers line | `--muted-foreground` | `#5a5a5a` | `oklch(0.708 0 0)` |
| Donut helpful | `--chart-1` | `#5a5a5a` | `oklch(0.87 0 0)` |
| Donut not helpful | `--chart-2` | `#b9b9b9` | `oklch(0.556 0 0)` |
| Donut no feedback | `--chart-3` | `#2b2b2b` | `oklch(0.439 0 0)` |
| Bar fill | `--chart-1` | — | — |

**No hardcoded hex in the chart components.** The one exception is the severity
badge in `SuggestionList`, which reuses the existing error palette
(`#9D4C38` text on `#F7F7F7` with a `#DFB2A6` border) because it is a status
badge, not a data mark, and must match the rest of the app's error styling.

**Verification:** toggle the `dark` class on `<html>` in DevTools and confirm
every chart mark is still distinguishable. Because the variables are already
theme-aware, this is a check rather than a fix.

## 9. Accessibility

- Each chart root carries `role="img"` and a descriptive `aria-label`, e.g.
  `"Câu hỏi theo thời gian trong 30 ngày"`.
- Each chart also renders a visually hidden `<table>` with the underlying
  numbers, so a screen reader can read the data instead of a picture. The table
  uses Tailwind's `sr-only` utility.
- The window selector is a real `<button>` group with `aria-pressed` on the
  active option, not styled `<div>`s.
- Severity is conveyed by text (`Cao` / `Trung bình`), not colour alone.
- Focus rings come from the existing Tailwind defaults; no custom outline is
  removed.

## 10. Test plan

**Unit (vitest, no DOM):**

| File | Cases |
|---|---|
| `lib/analytics-api.test.ts` | URL contains `days=7` / `days=90`; `401` throws `sessionExpiredError`; `403` throws `Error` carrying `detail` |
| `lib/analytics-transform.test.ts` | `bucketSeries` 90 → ≤30 buckets with the same total; `bucketSeries` 5 → same reference; `normalize([0,0,0])` → all zeros, no `NaN`; `normalize([0,10,5])` → `[0,1,0.5]`; `topTopics(8 items, n=5)` → 5; `isTopicCoverageLow` 3 matched / 7 unmatched → `true` |

**Build:** `npm run build` must pass with no new warnings.

**Manual (`npm run dev`):**

1. Open a class with data → the Analytics tab appears, three charts render.
2. Switch `7 → 30 → 90` → numbers and the number of line-chart points change.
3. Open a class with no chat → empty state, not an error screen.
4. Open a class whose questions do not match any category → coverage banner.
5. Kill the network and press Retry → error card, no crash.
6. Toggle `.dark` on `<html>` → charts remain readable.
7. Sign in as a student and open the URL directly → `403`, no data rendered.
8. Sign in as a trainer of another class → `403`.
9. Screen reader → each chart announces its `aria-label` and the hidden table.
10. Zoom to 200% → layout does not break.

## 11. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Topic attribution is a heuristic (no `category_id` on `chat_message`) | The bar chart can under-report topics | The backend returns `matched_questions` / `unmatched_questions`; the UI shows the coverage banner whenever coverage is below 50% |
| The app is effectively light-only today | Dark-theme regressions go unnoticed | All chart colours are CSS variables; the manual check in §8 is part of the test plan |
| `days` window semantics | A teacher may expect "last 30 days" to include today | The backend calendar-aligns the window and returns `window.from` / `window.to`; the page shows the range in the card subtitle |
| Hand-rolled SVG | No tooltips, no zoom | Accepted (§7); revisit only if a ticket asks for interactive charts |
| 90-day window is the slowest request (~400 ms p95) | Slight delay on first load | Skeleton state covers it; the backend benchmark is recorded in the API design doc §8 |

## 12. Branch and merge-request convention

- Design doc: `features/Design_TeacherAnalytics` (one commit).
- Implementation: `features/Implementation_TeacherAnalytics` (one commit).
- Both target `main` via GitLab merge request; GitHub is synced from GitLab,
  never pushed to directly.
