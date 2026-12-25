# VW Launcher — visual system

An instrument panel, not a card deck. One near-black surface, white data, one ice accent reserved for the action and the live marks.

## Shape

- The app draws its own frame: 6px radius, 1px `white/10` edge, no OS title bar.
- Title bar 48px. Left: mark + wordmark. Centre: two page tabs. Right: TH | EN, minimise, close as plain glyphs.
- **No cards.** The surface is divided by 1px hairlines into bands and columns. A region is a band, not a box.
- Corners are square: 2px on controls, 0 on bars, badges and rows. No shadow, no gradient, no glow.
- New buttons and cards use rounded corners: cards `rounded-2xl`, buttons `rounded-lg` or rounder. Older square controls stay as they are until touched.
- One edge rule: a hairline, never a hairline plus a shadow.

## Colour

| Token | Value | Role |
| --- | --- | --- |
| `--background` | `#0b090c` | the whole surface |
| `--card` | `#0e0b0f` | overlays and empty plates only |
| `--foreground` | `#ffffff` | data, names, figures |
| `--border` | `#221d23` | every dividing rule |
| `--muted-foreground` | `#9a929f` | quiet text |
| `--primary` | `#88ccf1` | the primary action, the active tab, live marks |
| `--signal` | `#e6dccd` | warnings; warm white, a second hue never appears |
| `--destructive` | `#ff7a7a` | errors only |

Accent budget: about 10%. The ice colour appears as the JOIN block, the active tab's 1px underline, the capacity fill, the status dot, and the eyebrow-free field marks. White carries every heading and figure.

## Type

- Latin: Barlow Condensed 500/600/700; Thai: Noto Sans Thai variable, falling in per glyph.
- Server name 80px / 0.80 / 700, uppercase. Page title 30px.
- Live figures 54px / 0.78 with tabular figures.
- One label style: `.label` — 10px, 500, uppercase, 0.2em. Thai labels drop to 0.04em.
- Body and values: 12.5px. Quiet meta: 10–11px at white/30–45%.

## Layout

- Window 1180×760, minimum 1000×660.
- Home is one full-width column of bands: status line (40px) → name + wordmark → three figures → six-row ledger spread evenly → capacity meter and JOIN → hint.
- System: title and text tabs share a 1px rule; the active tab's underline sits on that rule. Each tab is two columns: work on the left, facts on the right, split by a hairline.
- Page padding 28px. Band padding 20px vertical. Column gap 40px in the ledger.

## Motion

Colour and the capacity fill only, 150–300ms. No entrance animation, no hover lift, no glow.

## Assets

- `logo-mark.png` — the V, white; window icon source and the 16px title-bar mark.
- `logo-server.png` — the VINE WOOD wordmark, 36px tall beside the server name.
- `icon-source.png` — 1024px plate for `tauri icon`.

## Copy rules

- Controls name the action: "ตรวจไฟล์", "ย้ายไฟล์ไปสำรอง", "อ่านใหม่".
- Errors name the problem and the next step.
- Thai and English carry the same facts; Thai is the default.
