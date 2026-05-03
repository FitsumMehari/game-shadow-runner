# Shadow Runner

Fast **3D stealth runner**: **light hurts**, **shadow is safe**. Rotate the lamp (**Q** / **E**), shove the **crate** into path of the beam to cast a moving shadow, or break the bulb (**F**) for full darkness. Reach the **teal goal ring**; keep **total damage under 4** for a **PERFECT SHADOW** medal.

**v0.1** — one short course, one lamp, one crate, shadow-mapped spotlight + ray test for “in beam + line of sight”.

**Repository:** [github.com/FitsumMehari/game-shadow-runner](https://github.com/FitsumMehari/game-shadow-runner)

**Live:** `https://fitsummehari.github.io/game-shadow-runner/` (after GitHub Actions + Pages: **Source → GitHub Actions**)

## Run locally

```bash
cd shadow-runner
npm install
npm run dev
```

## Build

```bash
npm run build
```

## Controls

| Key | Action |
| --- | --- |
| W A S D | Move |
| Mouse | Look (with pointer lock) |
| Q / E | Swing lamp left / right |
| F | Toggle broken bulb (light off) |
| R | After a clear — restart run |

## Roadmap

- Enemies that only track you in **lit** areas
- More props (extra crates, chain-hung shutters)
- Leaderboards / ghost lines for perfect routes
- Additional short levels

---

MIT-adjacent solo prototype.
