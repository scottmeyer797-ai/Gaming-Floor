# Game visual bible

Scrollable review page: https://claude.ai/artifact/NZ8BDBvWAcZ6hSBizV8RGV
Scott approves or sends back each item there; the choices are stored in the page's database, collection `verdicts`
(document id = item id, such as `ren-strike` or `look-B`; fields `verdict` = approve | redo, `note`, `at`).

Everything is rendered from the 3D arena's own models and fight rules (`duel-arena-3d/`), so it costs nothing and the
characters stay the same from picture to picture. Redraw it, with every sheet and clip in another look:

    cd duel-arena-3d && npm ci && node tools/bible.mjs B     # A, B or C; needs ffmpeg and Playwright

The three looks are the `STYLES` table in `duel-arena-3d/tools/bible-page.js`. `index.html` is the review page; its
text says the items are drawn in look A, so change that line after redrawing. Names and designs are placeholders.

## Anime art
`art/` holds still art from Animagine XL 4.0 (CreativeML Open RAIL++-M), made on CPU by `gen/generate.py`
(diffusers, bfloat16, 26 steps, about 3 minutes an image on 4 cores; expects the checkpoint in `model/`).
