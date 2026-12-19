# RaketAcademy

Academy-first padel app for Indonesia. Scope and requirement IDs are in [PRD.md](PRD.md); rules for coding agents are in [AGENTS.md](AGENTS.md).

| Folder | What it is |
| --- | --- |
| [web/](web/) | Clickable web prototype for players, coaches, academy admins and venue owners, on sample data. See [web/README.md](web/README.md). |
| `.claude/skills`, `.agents/skills` | The antislop skills the agents load for UI, copy and comments. |

The web prototype is published to GitHub Pages by [.github/workflows/pages.yml](.github/workflows/pages.yml) on every push to `main` that touches `web/`.

The backend (`backend/`, Rust) and Android app (`android/`, Flutter) are not started yet.
