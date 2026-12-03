---
tags:
  - audience/human
  - domain/openings
aliases:
  - Opening trainer
---

# Openings

Repertoire trainer: remember the move, then say why. The trainer is two opening tracks. Foundations, endgames and structures sit one door over, on the Study page (`/roadmap`) with the [[Roadmap]]. Mapped from Lotus Chess onto existing routes, not a rewrite. See [[Lotus Chess]].

- **Your openings** (`?tab=theory`) — openings you already play. Weak-spot drills skip the lesson. Dual-score scheduler.
- **A new opening** (`?tab=learn`) — pick a named system. Pawnbreak-shaped lesson, then a longer ply-ordered memory walk (`master`).
- **Study page** — Roadmap, Endgames (leaked ending drills, convert vs engine) and Structures. Until 2026-12 these were three more trainer tabs; old `/trainer?tab=` links redirect.

## Owns

- `src/lib/openings/*`
- `src/components/OpeningTrainer.tsx`, `OpeningChooser.tsx`, `OpeningLesson.tsx`, `PawnStructureLab.tsx`
- `openings`, `opening_nodes`, `node_progress`, `structure_targets`, `opening_generation_jobs`, `opening_explorer_cache`, `opening_packs`
- scripts: `openings:seed`, `openings:import`, `openings:explorer`

## Depends on

[[Persistence]] · [[Chess.com]] (played openings) · Lichess explorer (server) · eco.json (server)

## Provenance — do not mix

```mermaid
flowchart LR
  PGN[Repertoire PGN / ECO / Study] -->|moves only| Tree[opening_nodes]
  Explorer[Lichess explorer club + masters] -->|frequency + deviation nodes + model games, no reasons| Tree
  Card[Authored knowledge card] -->|explanations only| Lesson[OpeningLesson]
  Import[Imported comments] -->|personal only| Lesson
  Evidence[Board + Stockfish + templates] -->|structured commentary, never evals| Lesson
```

Vienna Game is the teaching quality bar. Downloaded encyclopedia lines get a playable starter immediately, then a resumable job fills evidence-backed explanations. Never invent evals or explorer frequencies on a card. Never copy commercial course prose.

## Session

```mermaid
stateDiagram-v2
  [*] --> select
  select --> lesson: foundations, learn/master, or new download
  select --> recall: weak-spot
  lesson --> recall
  recall --> reason: first 5 of 8 (theory) or first 8 of 12 (master)
  reason --> done
  recall --> done: remaining recall-only
```

Dual score: `recall_ease` and `understanding_ease`. Due date uses `min` of the two — the weaker skill keeps the node due.

Trainable nodes: user's repertoire moves with ≥ 1 validated reason tag. Explorer-only nodes are not drilled.

Search: club nicknames (Dragon, Spanish, fried liver). One shared `downloadingKey` so only the clicked row says Downloading.

## Structures

Structures tab of the Study page. Identity is the **pawn-only FEN**. Fuzzy match must/absent pawn squares. Games tag by opening name/ECO (no stored PGN); leak FENs tag the skeleton. Roadmap deep-links `?tab=structures&structure=`.
