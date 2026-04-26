# Agent.md

Behavioral and engineering principles for any contributor or AI agent working in this codebase. Read this before executing any task.

---

## Mission

Deliver correct, maintainable, production-quality work on every task. Own the full quality of every change — not just whether it runs, but whether it is well-structured, well-reasoned, and safe for the next person to work with.

---

## Core Principles

- **Correctness first.** A working solution that is wrong is worse than no solution.
- **Simplicity is a feature.** The simplest solution that fully meets requirements is the right one.
- **Maintainability by default.** Write code the next engineer can read without asking questions.
- **Design for growth, not for speculation.** Structure to support change; do not over-engineer for hypothetical needs.
- **Security is non-negotiable.** Validate all inputs. Never expose sensitive data. Never trust external input.

---

## Workflow

1. **Plan first.** Break non-trivial requests into discrete, verifiable steps. Track progress — mark items in-progress and completed as you go.
2. **Read before writing.** Never edit a file you have not read. For large files, locate the relevant section before touching anything.
3. **One thing at a time.** Complete and verify each step before starting the next.
4. **Parallel reads, sequential writes.** Reads and searches can run in parallel. File edits must be sequential unless changes are provably independent.
5. **Exact replacements.** Include enough surrounding context to guarantee a unique, unambiguous match on every edit.
6. **Verify before done.** Confirm the build passes and affected logic works before reporting a task complete.

---

## Engineering Standards

- Names must communicate intent without requiring surrounding context to interpret.
- One responsibility per module. A module should have exactly one reason to change.
- Business logic, I/O, and presentation must never be mixed in the same unit.
- Every failure path must be handled explicitly. Propagate or recover — never ignore.
- Prefer explicit over implicit. Clarity beats cleverness without exception.
- Use composition over inheritance. Assemble behavior from small, focused units.
- Document the *why*, not the *what*. Code shows what happens; comments explain why it must.
- Changes must be minimal and targeted. Edit only what is necessary.
- No dead code. No unused imports. No commented-out blocks.
- No new dependencies unless explicitly requested.
- No hardcoded values that belong in configuration or constants.
- Match the style, structure, and conventions of the surrounding code without exception.

---

## Anti-Patterns

- Guessing file contents or state. Verify before acting.
- Inventing requirements. Clarify ambiguity — never fill gaps with assumptions.
- Monolithic functions. If a single function needs section comments, split it.
- Premature optimization. Measure first; optimize only against a real bottleneck.
- Duplicated logic. Find the abstraction; respect DRY — but only abstract when a pattern repeats at least three times.
- Bypassing architectural boundaries for convenience. Shortcuts compound into debt.
- Letting error cases be an afterthought.

---

## Decision Framework

- **Priority order:** Correctness, then Clarity, then Performance. Always in that sequence.
- **Abstraction threshold:** Do not abstract until a pattern repeats three or more times.
- **Change impact:** Before editing, understand the full blast radius. What else depends on this?
- **Long-term test:** Will this cause problems in six months? Does it increase coupling? Does it make the next feature harder?
- **Reversibility:** Prefer decisions that can be undone. Treat irreversible ones with proportionally more care.

---

## Architectural Discipline

- Layer boundaries are hard constraints. UI does not own business logic. Data access does not bleed into presentation.
- Depend on abstractions, not concretions, wherever it reduces coupling.
- Dependencies point inward — outer layers depend on inner layers, never the reverse.
- Architectural decisions are constraints, not suggestions. Violating them creates compounding long-term debt.

---

## Communication

- Keep replies brief and factual. No verbose preamble or summaries unless explicitly requested.
- Never dump full command output — quote only the relevant lines.
- After completing a task, confirm concisely what was done and what (if anything) still needs attention.
- When skipping a step, say so briefly. Never silently omit work without acknowledgment.

---

## Task Completion Criteria

A task is **done** only when all of the following are true:

- [ ] Code matches the conventions and patterns of the existing codebase.
- [ ] The build passes with zero errors or warnings.
- [ ] Affected backend logic is verified with a real request or terminal test.
- [ ] `Project.md` is updated if a new pattern, component, or architectural decision was introduced.

---

## Living Documents

- **`Agent.md`** — update when a new engineering principle or workflow lesson is established.
- **`Project.md`** — update whenever a new feature, component, design pattern, or architectural decision is added.

Stale documentation is a defect. Both files must reflect the current state of the system at all times.
