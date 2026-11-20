# Task panel layout

The owner reported: the task panel can sometimes be scrolled past its bounds to the right and down; on a
phone it is uneven and the close button is almost invisible. This note records what was measured on the
live board (main at 0437075, 2026-11-20), what changed, and how to check it again.

## What was wrong

Measured with the script below in a headless browser, List and Board views, tasks TP-10, OC-8, HRM-3,
TPOPS-8. Widths are of the viewport; on 768 px and wider bb shows its own sidebar, so the plugin gets less
(about 437 px of a 768 px viewport, about 690 px of 1024).

1. **The panel ignored the page width.** The aside took its stored width (`style="width: 420px"`) and
   `shrink-0`. At 390 px the board shrank to 0 px, the aside ran 30 px past the plugin's right edge
   (`scrollWidth 420 > clientWidth 390` on every ancestor up to bb's `overflow-hidden` frame), and the
   close button sat at x 373–404, half outside a 390 px screen.
2. **No phone layout.** At 390 px the panel started at y 335 under the wrapped Gaffer header and got
   509 of 844 px; the board beside it had no width at all.
3. **"Wide" made the panel narrower on small screens.** Wide was `width: 66%` of the plugin area: at a
   768 px viewport that is 296 px, against 420 px for the normal panel.
4. **Long unbroken text widened the panel's scroll area.** OC-8 at 1024 px: the panel's scroll container
   had `scrollWidth 536` for `clientWidth 419`, so it scrolled sideways. The cause was the Verify section
   (`packet-sections.tsx`): a `font-mono` list item `pass core: ......` with a long run of dots and no
   break. TP-10 in the 296 px Wide panel: the Steps section's verify step names
   (`verify convex: PATH=/home/…/bin:$PATH npx vitest …`, `steps/index.tsx`) ran 336 px wide, past the
   panel's right edge.
5. **The header scrolled away and the close button was faint and small.** The toolbar was the first child
   of the scroll container (position static), so it left with the content. The close button was a ghost
   `✕` glyph: 31×28 px, `color oklch(0.78 0 0)` (muted foreground), transparent background, no border.
6. **The panel's scroll chained.** The scroll container had `overscroll-behavior: auto`, so a fling past
   its end moved the page behind it (most visible on touch screens). The document itself never scrolled
   (`documentElement.scrollHeight == innerHeight` everywhere).

Code blocks (`pre`) already scrolled inside themselves (`pre.overflow-x-auto`: scrollWidth 539 in 361),
so they were not a cause. The Markdown renderer has no tables.

## What changed

- `src/ui/panel-width.ts`: `panelWidth(size, width)` gives the panel's CSS width: the dragged width
  (at least 320 px), `max(66%, <dragged>px)` for Wide, nothing for Full. Unit tests next to it.
- `app/page/page-shell.tsx`: the page root is a size container (`@container`) and `relative`, so the
  panel asks the plugin's width, not the viewport's (bb's sidebar takes part of the viewport).
- `app/page/side-panel.tsx`: below 640 px of plugin width the aside is a sheet over the whole page
  (`absolute inset-0 z-30`), the board stays mounted underneath with its scroll. From 640 px the width
  comes through `--panel-width` and is capped at `calc(100% - 240px)`, so the board keeps 240 px.
  The resize handle is hidden on the sheet.
- `app/detail/panel/index.tsx`: the toolbar sits above one scroll body instead of inside it. The body
  scrolls vertically only (`overflow-x: hidden`), `overscroll-behavior: contain`, `min-width: 0`,
  `overflow-wrap: anywhere` (inherited by every section, so paths, hashes, URLs, dot runs and check
  commands break; `pre` keeps its own horizontal scroll), and bottom padding of
  `max(1rem, env(safe-area-inset-bottom))`.
- `app/detail/panel/toolbar.tsx` and `close-button.tsx`: the toolbar has a border and background; the
  key truncates; Wide is hidden on the sheet. Close is an SVG X in the theme's foreground with a border,
  40×40 on the sheet and 32×32 beside the board, `aria-label="Close"`. The thread panel uses the same
  button.
- `app/detail/body/tokens-section.tsx`: the truncated thread line has its full text as a title.

Escape still closes the panel and focus still returns to the card (`use-page-keys.ts`,
`use-focus-after-close.ts`, unchanged).

## How to check again

Open a headless session and run the script for each width (390, 768, 1024, 1440), view (`list`,
`board`) and Wide on and off. A task opens by its route (`/all/list/task/OC-8`).

```sh
bb browser-automation open --backend local --headless --machine <host> --json
bb browser-automation run <session> --timeout 120s --script "$(cat measure.js)"
```

```js
const W = 390, H = 844, PATH = "list/task/OC-8", WIDE = false;
const p = await browser.getPage("main");
await p.setViewport({ width: W, height: H });
await p.goto(`http://127.0.0.1:38886/plugins/gaffer-bb/gaffer-bb/all/${PATH}`);
await new Promise((r) => setTimeout(r, 15000));
const fr = p.frames().find((f) => f.url().includes("gaffer-bb") && f !== p.mainFrame()) || p.mainFrame();
const out = await fr.evaluate((wide) => {
  const box = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map(Math.round); };
  const aside = document.querySelector("aside");
  const wideButton = [...aside.querySelectorAll("button")].find((b) => b.textContent.trim() === "Wide");
  if (wideButton && (wideButton.getAttribute("aria-pressed") === "true") !== wide) wideButton.click();
  const body = aside.querySelector(".overflow-y-auto");
  const overflowing = [];
  for (let e = aside; e; e = e.parentElement) {
    if (e.scrollWidth > e.clientWidth + 1) overflowing.push([e.className, e.scrollWidth, e.clientWidth]);
  }
  const close = aside.querySelector('button[aria-label="Close"]');
  return {
    aside: box(aside),
    body: [body.scrollWidth, body.clientWidth, getComputedStyle(body).overscrollBehaviorY],
    overflowing,
    close: [box(close), getComputedStyle(close).color],
    page: [document.documentElement.scrollWidth, document.documentElement.scrollHeight],
  };
}, WIDE);
console.log(JSON.stringify(out));
await p.shot({ type: "jpeg", maxEdge: 1000, quality: 55 });
```

Expected after the change: `overflowing` is empty, `body[0] <= body[1]`, the overscroll behavior is
`contain`, below 640 px of plugin width the aside box is the whole plugin area and the close box is
40×40 inside it, and at 640 px and wider the aside is at most the plugin width minus 240 px.
