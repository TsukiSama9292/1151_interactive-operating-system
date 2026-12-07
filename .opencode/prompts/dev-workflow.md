# Dev Workflow — 期末專案開發管線

New work flows through six stages, each a skill. A stage starts only when the
previous one is explicitly agreed — do not skip ahead or combine.

**Prerequisite（硬規則）**：先配置好 hooks（`sh scripts/git-hooks/install.sh`），
確認 `.git/hooks/pre-commit` 與 `.git/hooks/post-commit` 都在，才准進入第一階段。
Issue tracker 為 local markdown：`.scratch/<feature>/`。

1. **grilling** — Clarify the problem. One question at a time, walk each branch
   of the decision tree, resolve dependencies. Look facts up in the environment
   rather than asking; the user owns the DECISIONS. Stop when AI + user share a
   mental model.
2. **to-spec** — No further interview. Distill into `.scratch/<feature-slug>/spec.md`.
   Spec = conceptual consensus, NOT code: Problem Statement, Solution, numbered
   User Stories, Implementation Decisions, Testing Decisions, Out of Scope.
   No file paths or code snippets.
3. **to-tickets** — Split spec into vertical-slice tickets, ONE file each:
   `.scratch/<feature-slug>/issues/<NN>-<slug>.md` (numbered from 01).
   Present, iterate until approved, then write.
4. **implement & tdd** — TDD is the default for game logic (GPU 結算、回合狀態機、
   題目判定)；UI 與視覺可先做後補測試。Each ticket: tests first → minimal
   implementation → full suite green → **code-review before commit** → commit
   （hooks 自動重組 AGENTS.md 並在全量通過後 auto-push）。
5. **code-review** — TWO parallel subagents per ticket:
   - Standards agent: repo conventions（繁中、無 build 依賴、數值集中 data/）+
     functional overlap with existing code.
   - Spec agent: does the work fulfill its `issues/NN-*.md`?
   Fix findings, re-run, then commit. Final ticket also syncs docs.
6. **archive** — spec AND every issue file `Status: completed` → flip spec to
   `completed`, then `git mv .scratch/<feature-slug>/ .scratch/archive/<feature-slug>/`.

Pipeline is a loop: stage-5 findings can bounce back to grilling/spec/tickets.
