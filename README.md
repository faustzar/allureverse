# The Allureverse

A collection of luxury, sensual adult mobile card & party games built in the **Velvet & Gold** aesthetic.

## Repository Structure

```text
allureverse/
├── shared/                   # Shared Velvet & Gold design tokens, spice tiers, and prompt helpers
│   ├── tokens.css
│   └── tiers.js
└── games/
    └── velvet-and-horn/      # Mobile-first sensual strategy card game of Muses, Desires, and interrupts
        ├── index.html
        ├── styles.css
        ├── deck.js
        ├── engine.js
        ├── app.js
        └── manifest.json
```

## Running Locally

Serve the repository root with any static HTTP server (so `games/velvet-and-horn` can import `../../shared/`):

```bash
npx serve .
# or
python3 -m http.server 8080
```

Then open `http://localhost:8080/games/velvet-and-horn/` on mobile or desktop.
