# BITI'S HUNTER × INNER TRACE OUTER PACE

Multi-page campaign site for the Biti's Hunter shoe-tongue customization campaign.

## File structure

```
bitis-hunter-website/
├── index.html              ← all pages (loader, home, board, about) in one file
├── css/
│   └── styles.css          ← all styling
├── js/
│   ├── loader.js           ← loading screen progress bar (~2s)
│   ├── auth.js             ← sign-in modal, user state
│   ├── board.js            ← story wall, posts, composer, dual storage
│   ├── scroll.js           ← parallax + reveal-on-scroll animations
│   └── main.js             ← page navigation (home/board/about)
└── assets/
    ├── h-logo.svg          ← Biti's Hunter H lightning logo
    ├── torn-strip.svg      ← rough torn paper edge
    ├── footprint.svg       ← boot tread stamp
    ├── brush-splatter.svg  ← grunge brush stroke
    └── halftone.svg        ← polka dot fade pattern
```

## How to run

**Best:** run a local server so storage works.

```
cd bitis-hunter-website
python3 -m http.server 8000
```

Then open http://localhost:8000

## Pages

- **/** — loader → landing (hero video, marquee, how it works, manifesto, footer)
- **Story board** — Padlet-style wall, sign in to post, posts persist via localStorage + platform storage
- **About campaign** — blank placeholder page, ready for your content
- **Collection** — external link to bitis.com.vn

## Edit hot spots

- **Loader speed:** `js/loader.js` line 13 (`totalMs`)
- **Loader slogan:** `index.html` inside `<div class="loader">`
- **Hero title and subtitle:** `index.html` inside `<section class="hero">`
- **Polka dot decoration density:** `.board-dots-1` through `.board-dots-5` in `styles.css`
- **Collection URL:** search for `bitis.com.vn` in `index.html` (two places: nav and footer)
- **About campaign content:** `index.html` inside `<div class="about-page" id="aboutPage">`
- **Color palette:** `:root` block at top of `styles.css`
