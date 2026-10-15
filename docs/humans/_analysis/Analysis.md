---
tags:
  - audience/human
  - domain/analysis
aliases:
  - Engine
  - Stockfish
---

# Analysis

Stockfish scores a game. Persist **aggregates + leak flags**. Keep brilliant/great/book and the full ply tape in memory.

## Owns

- `src/lib/analysis/*`, `src/lib/analyzeClient.ts`
- `ANALYSIS_VERSION` in `types.ts` (currently `1`)

## Depends on

[[Platform]] (engine assets) · [[Chess.com]] (PGN, endTime)

```mermaid
flowchart TB
  PGN[PGN] --> Meta[headers / endTime]
  PGN --> Engine[Stockfish]
  Engine -->|persisted| Nodes[12000 nodes MultiPV 4]
  Engine -->|interactive| Depth[user depth default 30]
  Engine -->|drill score| DrillD[depth 16 cache]
  Nodes --> Win[win% drop per move]
  Win --> Acc[move accuracy]
  Acc --> RMS[RMS game accuracy]
  Win --> EP[expected points lost]
  EP --> Class[inaccuracy / mistake / blunder]
  Class --> Flags[FlaggedPosition leak tier]
  Engine --> Cosmetic[brilliant great book]
  Cosmetic -.->|never persisted| UI[Review / display tape]
  PGN --> ECO[board FEN vs ECO through move 10]
  Engine --> Phase[opening to ply 10 / endgame N-pawn leq 13]
```

## Scoring

Move accuracy comes from **winning-chance drop**, not raw ACPL. Game / strategy / endgame aggregates use **RMS**. Arithmetic mean reads about 5–15 points high versus Chess.com.

Move labels come from **expected points lost** (`moveClassifier.ts`), not from fixed centipawn cutoffs. A missed-tactic tag still requires at least 50 centipawns of loss. That gate does not assign inaccuracy, mistake, or blunder.

## How the numbers are calculated

A **centipawn** is one hundredth of a pawn. `+100` means White is ahead by about one pawn. Scores in `EngineEval.cp` are white-relative. The player who just moved sees the opposite sign when that player is Black (`cpForMover`).

The win% curve caps its input at **±1000** centipawns (`WIN_CAP_CP` in `accuracy.ts`). Expected points cap a non-mate score at **±10000** centipawns. A mate skips the curve: the mover’s expected points are **1** if the mate favors that mover, and **0** otherwise. Mate scores are also stored near ±100000 centipawns (`MATE_CP`) so other centipawn arithmetic still has a number.

### Win percent

For a white-relative centipawn value `cp` (already capped at ±1000):

```text
win% = 100 / (1 + e^(-0.00368208 × cp))
```

`winningChances` builds the same curve in two steps. It returns a number from −1 to 1, then `winPercentForMover` shifts it onto 0–100:

```text
winningChances = 2 / (1 + e^(-0.00368208 × cp)) − 1
win% = 50 + 50 × winningChances
```

Zero centipawns is 50%. One pawn ahead for White (`+100`) is about 59%. The curve flattens near a decisive edge: `+1000` is about 97.5%, and the cap keeps a mate from reading as a thousand pawns.

The line below is that formula every 200 centipawns from −1000 to 1000, rounded to one decimal.

```mermaid
xychart-beta
    title "Win percent from centipawns"
    x-axis "centipawns" -1000 --> 1000
    y-axis "win %" 0 --> 100
    line [2.5, 5.0, 9.9, 18.7, 32.4, 50, 67.6, 81.3, 90.1, 95.0, 97.5]
```

### Expected points and labels

Expected points are that same win chance written from 0 to 1. On this path the centipawn cap is ±10000, and a mate is 0 or 1 before the curve runs.

```text
expected points = win% / 100
points lost = max(0, points before − points after)
```

`points lost` is from the mover’s side, so a move that improves the position contributes 0. `classifyExpectedPoints` then applies this ladder (`EP_EPSILON` is 0.000001):

| Points lost | Label |
| --- | --- |
| ≤ 0.000001 | best |
| ≤ 0.02 | excellent |
| ≤ 0.05 | good |
| ≤ 0.10 | inaccuracy |
| ≤ 0.20 | mistake |
| above 0.20 | blunder |

`leakClassification` keeps inaccuracy, mistake, and blunder. Best, excellent, and good become the persisted tier `fine`.

### Move accuracy

Accuracy uses the win% drop on the ±1000 path, and only the drop. A move that gains win% scores as a drop of 0.

```text
drop = max(0, win% before − win% after)
accuracy = 103.1668 × e^(-0.04354 × drop) − 3.1669
```

The result is clamped to 0–100 and rounded to one decimal (`moveAccuracy`). A drop of 0 is 100. The raw value crosses 0 near a drop of 80 and stays 0 after that.

The line below is that formula every 10 points of drop, after the same clamp and rounding.

```mermaid
xychart-beta
    title "Move accuracy from win-percent drop"
    x-axis "win% drop" 0 --> 100
    y-axis "accuracy" 0 --> 100
    line [100, 63.6, 40, 24.8, 14.9, 8.5, 4.4, 1.7, 0, 0, 0]
```

### Game accuracy

Game, strategy, and endgame accuracy are the root-mean-square of per-move error, then rounded to one decimal (`averageAccuracy`):

```text
game accuracy = 100 − sqrt(mean((100 − move accuracy)²))
```

## Engine fallbacks

WASM worker → remember WASM failure → ASM. Worker unavailable → main thread.

Interactive analysis (Review arrows, puzzle/drill play-on) uses a **depth tuner** (default 30) with live `Stockfish 18 Lite · depth n/max` text and suggestion arrows. That search is not written to Postgres and does not change `ANALYSIS_VERSION`. Drill **scoring** stays a separate depth-16 cache.

## Downstream

[[Persistence]] stores the aggregates. [[Practice]] reads leak flags. [[Insights]] charts drop mate-inflated outliers. [[Review]] sets `includePlies` and never writes.
