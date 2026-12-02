# boddy 学习搭子 v1 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 交付 v1"打底四件套"——今天的计划 + 专注计时 + 背诵陪练 + 语文默写，娃端大图块+语音、家长端 PIN 进入、离线优先、Supabase 跨设备同步。

**Architecture:** 本地优先 SPA：所有读写走 IndexedDB（Dexie），后台与 Supabase 做 last-write-wins 同步（删除用 tombstone）。娃端/家长端两条路由，全部交互"听+点"。朗读走浏览器 SpeechSynthesis 的薄封装。

**Tech Stack:** Vite + React 18 + TypeScript、Dexie.js、@supabase/supabase-js、Vitest + @testing-library/react（假 timer/假 fetch）、vite-plugin-pwa。

**Spec:** /home/p1369407/.opencode/plan/2026-12-02-studybuddy-design.md（动工时移入仓库 `docs/superpowers/specs/`）

## Global Constraints

- 零 AI 调用；零语音识别；默写只写在纸上（决策 3、5；非目标）。
- 娃端 UI：不依赖识字——按钮必须同时有 `aria-label` 文字和 `speak()` 语音；图标+大字。
- 家庭 PIN 固定 **6 位数字**，只做家长端入口开关，不是安全边界。
- Supabase 一个家庭一个项目，anon key 打进构建产物；表全部带 `updated_at`、`deleted` 列。
- 日期一律本地日 `YYYY-MM-DD` 字符串（`new Date().toLocaleDateString('sv')` 风格），不用 UTC。
- 时间：专注一节默认 **20 分钟**，休息倒计时默认 **3 分钟且不可跳过**（决策 9）。
- 回炉粒度：**句子级 / 词级**，不是整篇（决策 12）。
- 每个 Task 完成即 `git commit`；测试文件与源码同 PR。
- 环境：本机 WSL 的 node 指向 Windows 挂载（`node -v` 不可用）。Task 1 第一步必须解决：在 Linux 侧装 Node ≥ 20（nvm 或 apt），此后所有命令用 Linux 侧 node/npm。

## Review Focus

规格隐含、但没有哪个 Task 会自然测到的输入/场景，逐条在所属 Task 里钉测试：

1. **断网使用**：同步失败不能让娃端报错或丢输入——写入先落本地、同步队列可重放（Task 10 测；Task 2 的 repo 必须与网络无关）。
2. **设备无中文 TTS 音色**：`speak()` 必须静默降级为屏上大字文本，不抛错、流程不卡（Task 3 测）。
3. **家长粘贴脏格式**：课文多余空行/行内空格/中英标点混用，分句结果仍需可用且不丢句（Task 6 测）。
4. **7 岁乱点**：快速双击"完成"、休息中狂点屏幕、重复进背诵——状态机幂等、休息不可跳过（Task 4、5 测）。
5. **跨午夜/改日期**：昨晚没做完的任务今天仍可见（顺延），不会凭空消失或重复（Task 4 测）。

---

## 数据结构（各 Task 共用，Task 2 落地）

```ts
// src/data/types.ts
export type TaskType = 'recite' | 'dictation' | 'custom';
export interface Task {
  id: string;                 // crypto.randomUUID()
  date: string;               // 'YYYY-MM-DD' 本地日
  type: TaskType;
  refId?: string;             // recite→piece.id, dictation→wordList.id
  title: string;              // 家长可读标题；娃端主要靠语音+图标
  order: number;              // 当日展示序
  done: boolean;
  isReview?: boolean;         // 来自"回炉建议"（决策 8）
  doneAt?: string;            // ISO
  updatedAt: string;          // ISO，LWW 依据
  deleted: boolean;           // tombstone
}
export interface Piece {      // 背诵一篇：课文/古诗
  id: string; kind: 'text' | 'poem'; title: string;
  sentences: string[];        // 录入时分句，家长可编辑
  updatedAt: string; deleted: boolean;
}
export type SentenceLevel = 'new' | 'sticky' | 'known';
export interface SentenceStatus {
  id: string;                 // `${pieceId}:${idx}`
  pieceId: string; idx: number;
  level: SentenceLevel;       // sticky=背不熟需回炉
  lastSeenAt: string; updatedAt: string; deleted: boolean;
}
export interface WordList {
  id: string; name: string; words: string[];
  updatedAt: string; deleted: boolean;
}
export interface WordStatus { // 词级对错
  id: string;                 // `${listId}:${word}`
  listId: string; word: string;
  lastResult: 'right' | 'wrong';
  wrongCount: number; lastSeenAt: string; updatedAt: string; deleted: boolean;
}
export interface Session {    // 家长报表与回炉的原始记录
  id: string; date: string;
  kind: 'focus' | 'recite' | 'dictation';
  taskId?: string; refId?: string;
  detail: { sentencesSticky?: number[]; wordsWrong?: string[]; focusMinutes?: number };
  startedAt: string; updatedAt: string; deleted: boolean;
}
```

---

### Task 1: 项目脚手架

**Files:**
- Create: `package.json` `vite.config.ts` `tsconfig.json` `.eslintrc.cjs` `index.html` `src/main.tsx` `src/App.tsx`（路由骨架：`/kid` `/parent`）`src/test/setup.ts`
- Test: `src/App.test.tsx`

**Interfaces:**
- Produces: `npm run dev / test / build`；路由常量 `ROUTES = { kid: '/kid', parent: '/parent' }`

- [ ] **Step 1: 环境与骨架**。若 Linux 侧无 node：装 Node ≥20（`nvm install 22`）。`npm create vite@latest . -- --template react-ts`，加 `vitest @testing-library/react @testing-library/jest-dom jsdom dexie` 与 scripts（`test: vitest run`）。
- [ ] **Step 2: 写失败测试** `src/App.test.tsx`：`renders_kid_home_placeholder`（访问 `/kid` 出现"开始"占位）与 `renders_parent_login_placeholder`（访问 `/parent` 出现 PIN 输入占位）。运行 `npm run test -- src/App.test.tsx`，确认 FAIL。
- [ ] **Step 3: 实现** react-router 双路由 + 两个占位页，测试 PASS。
- [ ] **Step 4: Commit** `git init && git add -A && git commit -m "chore: scaffold vite+react+vitest with kid/parent routes"`（顺带建 `.gitignore`：`node_modules/ .env dist/`）。

### Task 2: 本地数据层（Dexie + repos）

**Files:**
- Create: `src/data/types.ts`（上方数据结构）`src/data/db.ts` `src/data/repos.ts`
- Test: `src/data/repos.test.ts`（用 `dexie` 的 fake-indexeddb：`npm i -D fake-indexeddb`）

**Interfaces:**
- Produces（Task 4–10 全靠这些签名）:
  - `db: Dexie`，表：`tasks, pieces, sentenceStatuses, wordLists, wordStatuses, sessions, meta`
  - `listTasksByDate(date): Promise<Task[]>`（按 order，过滤 deleted）
  - `addTask(t: Omit<Task,'id'|'updatedAt'|'deleted'|'done'> & {done?: boolean}): Promise<Task>`
  - `completeTask(id): Promise<void>`（幂等：重复调用 done 不回退）
  - `upsertPiece(p: Piece): Promise<void>` / `upsertWordList(w: WordList): Promise<void>`
  - `markSentence(pieceId, idx, level): Promise<void>`
  - `markWord(listId, word, result): Promise<void>`（wrong 时 wrongCount+1）
  - `recordSession(s: Session): Promise<void>`
  - `setMeta(key, value)` / `getMeta(key)`
- 约束：**纯本地，无任何网络代码**（Review Focus #1 的前提）。

- [ ] **Step 1: 写失败测试**：`task_crud_roundtrip`、`completeTask_is_idempotent`（双击场景，Review Focus #4）、`markWord_wrong_increments_count`、`listTasksByDate_excludes_deleted_and_sorts`。
- [ ] **Step 2: 运行确认 FAIL**（`npm run test -- src/data`）。
- [ ] **Step 3: 实现** db.ts（Dexie schema + 版本 1）与 repos.ts。每个写操作盖 `updatedAt = new Date().toISOString()`。
- [ ] **Step 4: 测试 PASS，commit** `feat: local-first data layer with dexie repos`。

### Task 3: 语音封装（SpeechSynthesis）

**Files:**
- Create: `src/speech/speak.ts` `src/speech/useSpeak.ts`（React hook 版）
- Test: `src/speech/speak.test.ts`（mock `window.speechSynthesis`）

**Interfaces:**
- Produces: `speak(text: string, opts?: { rate?: number }): Promise<void>`（排队、按句串行，resolve=念完）；`stopSpeak(): void`。中文音色选择：`pickZhVoice()`，找不到 zh-CN 时返回 undefined 走降级。

- [ ] **Step 1: 写失败测试**：`speak_queues_two_utterances_in_order`；`speak_falls_back_silently_when_no_zh_voice`（Review Focus #2：speechSynthesis 存在但 getVoices() 为空 → 不抛错、resolve、并调用注入的 `onDegrade` 回调以便界面亮大字）；`stopSpeak_cancels_queue`。
- [ ] **Step 2: 确认 FAIL。**
- [ ] **Step 3: 实现**：内部队列 + `utterance.onend` resolve；iOS 首次需用户手势——封装里不处理，约定"所有 speak 都在点击回调链里发起"（写进注释）。
- [ ] **Step 4: PASS，commit** `feat: speech wrapper with zh voice fallback`。

### Task 4: 今天的计划（娃端首页）

**Files:**
- Create: `src/kid/PlanPage.tsx` `src/kid/TaskBlock.tsx` `src/kid/todayPlan.ts`
- Test: `src/kid/PlanPage.test.tsx` `src/kid/todayPlan.test.ts`

**Interfaces:**
- Consumes: Task 2 `listTasksByDate/addTask/completeTask`；Task 3 `useSpeak`
- Produces: `carryOverUndoneTasks(today: string): Promise<Task[]>`（昨日顺延，Review Focus #5）；路由 `/kid` 即计划页；`TaskBlock` props `{ task: Task; onDone: (id: string) => void }`。

- [ ] **Step 1: 写失败测试**（组件测，内存 Dexie）：
  - `shows_tasks_in_order_with_big_blocks`（≥3 个 `role=button`）
  - `double_click_done_marks_once_and_stays_done`（Review Focus #4）
  - `carryover_yesterday_unfinished_into_today`（跨午夜顺延，且不重复：已 carry 过的不再 carry——用 `Task.carriedFrom?: string` 字段实现，加进 types）
  - `tapping_block_speaks_task_title`（speak 被调，mock）
- [ ] **Step 2: 确认 FAIL。**
- [ ] **Step 3: 实现**：进入 `/kid` 先 `carryOverUndoneTasks`；卡片大按钮、图标按 `type` 映射（recite=书、dictation=铅笔、custom=星星）；点"完成"→ `completeTask` + `speak('太棒了！')` + 星星 +1（简单计数存 `meta`，决策 6"埋基础"）。
- [ ] **Step 4: PASS，commit** `feat: kid plan page with carry-over and stars seed`。

### Task 5: 专注计时（20 分钟 + 3 分钟休息）

**Files:**
- Create: `src/kid/FocusTimer.tsx` `src/kid/focusFlow.ts`
- Test: `src/kid/focusFlow.test.ts` `src/kid/FocusTimer.test.tsx`

**Interfaces:**
- Consumes: Task 3 `speak`；Task 2 `recordSession`
- Produces: 状态机 `createFocusFlow({ focusMin = 20, restMin = 3 }): { state: 'focus'|'rest'|'done'; remainingMs(): number; tick(): void; start(): void; currentTask(): Task | null }`。规则（决策 9）：focus 归零 → 自动进 rest（`speak('休息时间到！小鱼要喝水啦')`）→ rest 期间 **无退出事件**（乱点无效，Review Focus #4）→ rest 归零 → `speak('休息好啦，回去继续！')` → 回到 **刚才未完成任务** 重新开始 focus。

- [ ] **Step 1: 写失败测试**（vitest fake timers）：
  - `focus_twenty_minutes_transitions_to_rest`
  - `rest_ignores_all_user_events_until_done`（连续 dispatch tap 无效）
  - `rest_done_resumes_same_task_focus`
  - `speaks_at_both_transitions`
- [ ] **Step 2: 确认 FAIL。**
- [ ] **Step 3: 实现**：`focusFlow` 纯函数状态机 + `FocusTimer` 组件（圆形进度 + "小鱼"占位图形，CSS 即可；`setInterval(1000)` 驱动 `tick()`）。作为 Task 4 每个任务块的内置节奏：进入任务先起 focus。
- [ ] **Step 4: PASS，commit** `feat: focus/rest timer flow, rest non-skippable`。

### Task 6: 背诵陪练（录入分句 + 逐句陪练）

**Files:**
- Create: `src/data/splitSentences.ts` `src/kid/RecitePage.tsx` `src/parent/PieceEditor.tsx` `src/kid/reciteFlow.ts`
- Test: `src/data/splitSentences.test.ts` `src/kid/reciteFlow.test.ts` `src/parent/PieceEditor.test.tsx`

**Interfaces:**
- Consumes: Task 2 `upsertPiece/markSentence/recordSession/listTasksByDate`；Task 3 `speak`
- Produces: `splitSentences(raw: string): string[]`（按 。！？；换行 切，兼容中英标点、压缩空白）；`createReciteFlow(piece: Piece)`：事件 `know(idx)` / `stick(idx)` / `hint(idx)`（返回首字）/ `finishRound(): RoundResult`（`{ stickyIdxs: number[], passed: boolean }`——全部 known 才 passed）；路由 `/kid/recite/:taskId`、家长端 `/parent` 内的"课文录入"区。

- [ ] **Step 1: 写失败测试**：
  - 分句（Review Focus #3 样本）：`splits_messy_paste_with_blank_lines_and_fullwidth_marks`（输入含连续空行、行尾空格、"，"结尾无标点段 → 无空句、无丢字）
  - 流程：`first_stuck_round_marks_sentence_sticky`；`hint_returns_first_character`；`passed_only_when_all_known`；`next_round_reads_only_sticky_sentences`（第二轮 speak 的句子集合=上轮 stickyIdxs）
- [ ] **Step 2: 确认 FAIL。**
- [ ] **Step 3: 实现**：娃端流程=选篇（speak 报标题）→ buddy 逐句 `speak` → 两按钮"我会了/卡住了"（各带语音）→ 卡住则 `speak(首字)` 再读一遍整句 → 一轮完 `markSentence` + `recordSession`；家长端 `PieceEditor`：textarea 粘贴 → 预览分句列表 → 可增删改单句 → 存 `Piece`。
- [ ] **Step 4: PASS，commit** `feat: recitation practice with sentence-level status`。

### Task 7: 语文默写（词组听写 + 对答案）

**Files:**
- Create: `src/kid/DictationPage.tsx` `src/kid/dictationFlow.ts` `src/parent/WordListEditor.tsx`
- Test: `src/kid/dictationFlow.test.ts` `src/parent/WordListEditor.test.tsx`

**Interfaces:**
- Consumes: Task 2 `upsertWordList/markWord/recordSession`；Task 3 `speak`
- Produces: `createDictationFlow(list: WordList)`：`begin()` 报第一个词；`repeat()` 重报当前词；`wroteIt()` 进对答案态；`grade(word, 'right'|'wrong')` 记账；`finish(): { wrong: string[] }` 写 Session。路由 `/kid/dictate/:taskId`；家长端字词本管理。

- [ ] **Step 1: 写失败测试**：`reports_words_one_by_one_after_wroteIt`；`wrong_word_recorded_in_session_detail`；`grading_is_idempotent_per_word_in_one_round`（重复点同一词只记一次）；`finish_marks_wrong_words_as_sticky_status`（`markWord(…, 'wrong')`）。
- [ ] **Step 2: 确认 FAIL。**
- [ ] **Step 3: 实现**：屏上**不出现答案**直到 `wroteIt()`（防偷看，纸上写的物理约定）；对答案态=大字显示该词 + "对/错"两个大按钮；全部完 → `speak` 报"错 x 个，下次还要练"。
- [ ] **Step 4: PASS，commit** `feat: paper dictation flow with word grading`。

### Task 8: 回炉建议清单

**Files:**
- Create: `src/data/review.ts` `src/parent/ReviewSuggestions.tsx`
- Test: `src/data/review.test.ts`

**Interfaces:**
- Consumes: Task 2 全部 status 表 + `addTask`
- Produces: `getReviewSuggestions(): Promise<ReviewSuggestion[]>`——`{ kind:'recite'|'dictation', refId, title, detail:{stickyIdxs?|wrongWords?}, lastSeenAt }`；规则（决策 8/12）：`level==='sticky'` 的句子按篇聚合、`wrongCount>0` 且近 2 天未再练的词按词本聚合；`addSuggestionToPlan(sug, date): Promise<Task>`（建 `type` 对应任务、`isReview:true`）。

- [ ] **Step 1: 写失败测试**：`sticky_sentences_aggregate_into_recite_suggestion`；`wrong_words_from_two_lists_make_two_suggestions`；`recently_practiced_items_not_suggested`（lastSeenAt 在 48h 内）；`addSuggestionToPlan_creates_isReview_task`。
- [ ] **Step 2: 确认 FAIL → Step 3: 实现 → Step 4: PASS，commit** `feat: review suggestions with one-tap add to plan`。

### Task 9: 家长端（PIN + 排任务 + 基础报表）

**Files:**
- Create: `src/parent/PinGate.tsx` `src/parent/PlanEditor.tsx` `src/parent/DailyReport.tsx` `src/parent/ParentHome.tsx`
- Test: `src/parent/PinGate.test.tsx` `src/parent/DailyReport.test.tsx`

**Interfaces:**
- Consumes: Task 2/8 repos（`listTasksByDate/addTask/getReviewSuggestions` 等）
- Produces: PIN 存 `meta.pin`（6 位数字，首次进入即设置，之后 `PinGate` 校验，sessionStorage 记住本次会话）；`PlanEditor`：日期选择 + 从内容库（Piece/WordList）添加任务 + 排序 + 勾掉/删除（软删）；`DailyReport(date)`：三段列表——已完成 / 未完成 / "不熟明细"（sticky 句子所在篇 + wrong 词）（决策 10，**无统计图**）。

- [ ] **Step 1: 写失败测试**：`first_visit_asks_set_pin_then_locks`（错 PIN 拒进）；`report_shows_done_undone_and_sticky`（预置数据：2 done 1 undone 1 sticky 篇）；`deleting_task_soft_deletes_with_updatedAt`。
- [ ] **Step 2: 确认 FAIL → Step 3: 实现（PIN 输入用大号数字键盘按钮，家长也少打字）→ Step 4: PASS，commit** `feat: parent PIN gate, plan editor, daily report`。

### Task 10: Supabase 同步层（需要你的凭据）

**Files:**
- Create: `src/sync/supabaseClient.ts` `src/sync/engine.ts` `.env.example`；Modify: `src/main.tsx`（`startSync()`）
- Test: `src/sync/engine.test.ts`（mock fetch/supabase client）

**Interfaces:**
- Consumes: Task 2 全部表（每行已有 `updatedAt/deleted`）
- Produces: `startSync(): void`（online/offline 监听 + 启动拉取 + 30s 轮询 + 队列重放）；`syncNow(): Promise<SyncStatus>`（`{ pending: number; lastError?: string }`）。**冲突策略**：LWW——push 用 upsert 带 `updated_at`；pull 仅取 `updated_at > meta.lastPulledAt` 的行，且 `incoming.updatedAt > local.updatedAt` 才覆盖本地（比较 ISO 串）。本地每个 repo 写操作完成后把 `表名:id` 追加进 Dexie `meta.syncQueue`。

- [ ] **Step 0（人工前置）**: 你在 supabase.com 建免费项目 → 把 URL + anon key 填入 `.env`（`VITE_SUPABASE_URL/ANON_KEY`）。v1 安全口径：**此项目仅你家使用，RLS 策略 `anon select/insert/update: using (true)`**（设计文档决策 11：PIN 不是安全边界）；六张业务表按上方数据结构建表，主键 `id text`。
- [ ] **Step 1: 写失败测试**（不碰真云）：`push_sends_changed_rows_once_and_dequeues`；`pull_lww_keeps_newer_local_row`（本地 updated_at 新 → 不覆盖，Review Focus #1）；`offline_writes_still_succeed_locally_and_queue`（mock fetch reject → repo 照常写入、`syncNow.pending>0`，联网后重放）；`delete_synced_as_tombstone_row`。
- [ ] **Step 2: 确认 FAIL → Step 3: 实现** engine（纯函数 `mergeRows(local[], incoming[])` 便于测试）→ Step 4: PASS。
- [ ] **Step 5: 双设备手动验收**（需凭据就位后）：电脑加任务 → 学习机 30s 内可见；断网完成一篇背诵 → 恢复后家长端见 Session。
- [ ] **Step 6: Commit** `feat: supabase LWW sync with offline queue`。

### Task 11: PWA 化 + 真机验收

**Files:**
- Modify: `vite.config.ts`（`vite-plugin-pwa`：manifest 名/图标/theme、`registerTypeAutoUpdate`）
- Create: `public/icons/*`（192/512）、`docs/device-checklist.md`

**Interfaces:**
- Produces: 可"加到主屏幕"的独立 App；`docs/device-checklist.md` 真机验收清单。

- [ ] **Step 1:** 配 manifest + 图标占位（纯色圆角+字母 B 即可，图标美术留开放点）；`npm run build` 通过。
- [ ] **Step 2:** 写 `docs/device-checklist.md`，覆盖 Review Focus 全部 5 条 + 决策 9 的休息不可跳过，逐项打勾模板：学习机浏览器有无中文音色（设置 PIN → 家长端贴《咏鹅》→ 娃端走通背诵/默写全流程）；iPad Safari 同上 + 主屏幕图标冷启动 + 断飞行模式重跑；跨设备同步互见；夜里 23:59 起任务跨午夜顺延实测。
- [ ] **Step 3:** 你在学习机上跑一遍清单，问题记回 issue，回来修。
- [ ] **Step 4: Commit** `chore: pwa manifest + device acceptance checklist`。

---

## 完成定义（v1 DoD）

1. `npm run test` 全绿；`npm run build` 通过。
2. 学习机与 iPad 上均能：娃独立走通"计划→背诵→默写"（含休息循环）；家长 PIN 进入、贴新课文、看当日报表。
3. 断网全流程无报错；恢复后数据同步无丢失（真机验收 Task 10 Step 5）。
