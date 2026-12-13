# super-engine

**Live site: https://chaoticemperor.github.io/super-engine/**

- **Game:** https://chaoticemperor.github.io/super-engine/game/
- **Assets:** https://chaoticemperor.github.io/super-engine/assets/ (raw files at `https://chaoticemperor.github.io/super-engine/files/<category>/<file>`)

Quick links
- [Assets and GLB viewer](https://chaoticemperor.github.io/super-engine/assets/) (with front/back/top quad view)
- [Animations](https://chaoticemperor.github.io/super-engine/animations/)
- [Experiments](https://chaoticemperor.github.io/super-engine/experiments/)
- [Progress: milestones and tasks](https://chaoticemperor.github.io/super-engine/progress/)
- [Game bible and plan](https://chaoticemperor.github.io/super-engine/docs/)
- [Play the game](https://chaoticemperor.github.io/super-engine/game/)
- [Branch previews](https://chaoticemperor.github.io/super-engine/preview/)

## Where things live
| What | Where |
| --- | --- |
| Game assets (GLB etc.) | `assets/<category>/` (see `assets/README.md`) |
| Experiment pages | `site/experiments/<name>/` |
| Game bible, plan | `docs/game-bible.md`, `docs/plan.md` |
| Milestones and tasks | `docs/progress.json` |
| Godot project | `game/` |

The version is in the `VERSION` file as `<channel>-<feature>-<major>-<minor>` (for example `expt-0-1-3`). Every page shows `build-<branch>/<version>` in the bottom-right corner; tap it for the commit and build time.

Pushing to `main` deploys the site. Branch previews (`/preview/<branch>/`) are built on request: add `[preview]` to a commit message on the branch and push, or run the "Deploy site to GitHub Pages" workflow by hand from the Actions tab.
Build locally with `tools/build_site.sh` (output in `build/site`).
