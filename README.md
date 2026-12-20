# The Allureverse

A collection of luxury, sensual adult mobile card & party games built in the **Velvet & Gold** aesthetic.

## Repository Structure

```text
allureverse/
├── shared/                   # Shared Velvet & Gold design tokens, spice tiers, and prompt helpers
│   ├── tokens.css
│   └── tiers.js
└── games/
    ├── velvet-boudoir/      # Mobile-first sensual strategy card game of Muses, Desires, and interrupts
    ├── velvet-gold/         # Velvet & Gold — Intimate card & dice game
    └── skaam-play/          # skaam. play. — Intimate card & dice game
```

## Running Locally

Serve the repository root with any static HTTP server (so `games/velvet-boudoir` can import `../../shared/`):

```bash
npx serve .
# or
python3 -m http.server 8080
```

Then open `http://localhost:8080/games/velvet-boudoir/` on mobile or desktop.
