# Advent calendar: art to generate

Status: in progress (December 2026). Code: `docs/advent*.js`, `docs/advent.css`; pictures live in `docs/avatar/advent/`.
Worklog: [2026-12-01 entry](../operations/WORKLOG.md).

Caro generates the pictures; Claude cuts them out, places them around each person's face and animates them.
Everything here replaces a drawing that is currently done in code (which doesn't match the painted style).

## How to make each picture

- Same style as the Santa hat and the stocking: thick dark-brown outline, soft textured painted colour, warm and cosy.
- Transparent background (a plain white background also works: it gets cut out, but white parts touching the edge
  are lost, so keep a gap between white fur/snow and the edge).
- One object per picture, unless it says "background". Nothing cropped at the edges.
- Objects: about 1000 px on the longest side. Backgrounds: landscape, about 1600 x 1100, with nothing important in
  the spot marked for the person's face.
- **Face spots:** wherever a person appears, leave an empty round space (or nothing at all there). The app puts the
  person's own photo in that spot, so the picture must not have a face of its own.
- File names below are suggestions; send them in any order and say which is which.

## Already done (thank you)

All twelve looks (Santa hat, elf hat, beanie, earmuffs, antlers, star crown, scarf, cape, holly wreath, gingerbread
frame, frosty window, party hat), present, cocoa mug, stocking, and the kits: cocoa (7 mugs, 20 toppings), snowman
(balls, hats, scarves, arms, 7 finished snowmen), jumpers (13 sweaters, mittens), cards (4 fronts, greetings,
stickers), tree (bare tree, star, ornaments, garlands, lights) and snowballs (balls, piles, block, mound, crosshair).
They are cut into separate pictures in `docs/avatar/advent/kit/` and used by the wall (an advent garland), the
"Your presents" shelf, the cocoa builder, jumper picker, card maker, team tree, the snowman scene and all games.

All scenes now use Caro's art (`docs/avatar/advent/scene/`): bauble, peekaboo present, fireplace, sleigh, snow
globe, sledding (hill and sled), the snowman (snowman kit) and the two finales (tree kit, party hat). Nothing in the
calendar is drawn in code any more apart from snowflakes, sparkle glows and the fire's glow.

## The wall of presents

| File | What to paint | Used for |
|---|---|---|
| `present-open.webp` | The same present with the lid off, empty inside, seen from the same angle | Opened doors on the wall, and the unwrapping animation |
| `present-lid.webp` | Just the lid with the bow, same angle | Pops off when a door opens |
| `present-2.webp` ... `present-4.webp` | The same present in other wrapping papers (e.g. red paper with a gold ribbon, navy with silver, cream with red) | Today the wall recolours the one painting, which keeps the ribbons bright but turns the box greyish |

## Scenes (animated, with the person's face)

| Scene | Pictures needed | Animation |
|---|---|---|
| You, the snowman | `snowman-bg` (snowy garden, background); `snowman-body` (two stacked snowballs with stick arms and a scarf, **no head**); `snowman-hat` (top hat) | Face is the head; it bobs, the hat tips, snow falls |
| Sledding downhill | `sled-bg` (snowy hill sloping down left to right, background); `sled` (wooden sled from the side, empty) | Sled slides down the hill with the person on it |
| You in a snow globe | `globe-glass` (empty glass dome on a wooden base, see-through glass); `globe-inside` (tiny snowy ground with two little trees) | Face inside the globe; "Shake it" swirls the snow |
| You, the bauble | `bauble-window` (a bauble with a round empty window in the middle, plus its gold cap); `branch-bg` (fir branches across the top, background) | Face in the window; it swings on the branch |
| Peekaboo present | uses `present-open` and `present-lid` above | Lid pops, face rises out of the box |
| Cocoa by the fire | `fireplace-bg` (cosy room with a fireplace, no fire, empty armchair); `fire-1`, `fire-2`, `fire-3` (the same flames in three slightly different shapes) | Flames flicker; face in the armchair with the mug |
| A sleigh ride | `sleigh-bg` (night sky, big moon, snowy rooftops, background); `sleigh` (sleigh pulled by reindeer, empty seat) | Sleigh flies across the moon |
| 25 Dec: Christmas morning | `christmas-bg` (living room, decorated tree with presents under it, **no star on top**); `star-frame` (a gold star with a round empty middle) | Face in the star on top of the tree; lights twinkle |
| 31 Dec: New Year | `newyear-bg` (night city skyline, background); `firework-1`, `firework-2`, `firework-3` (three bursts in different colours) | Fireworks burst around the face in the party hat |

Also useful for every scene: `snowflake` (one single snowflake), for falling snow.

## Games

| Game | Pictures needed |
|---|---|
| Catch the presents | `catch-bg` (snowy night field, background); `santa-sack` (an open sack, seen from the front) the person carries; presents reuse `present` |
| Snowball fight with Caro | `house-front` (cosy house front with 6 windows, windows empty or see-through); `snowball`; `snow-splat` |
| Decorate the tree | `tree-bare` (a green fir tree with no decorations); six baubles: `ornament-red`, `-gold`, `-blue`, `-silver`, `-pink`, `-purple`; uses `star-frame` |
| Find yourself in the snow | `snow-bg` (soft snowy background); `snowman-head-1`, `-2`, `-3` (snowman heads, different hats/scarves) used as the crowd |
| Team memory match | `card-back` (back of a playing card, Christmas pattern, portrait) |
| Your festive puzzle | nothing new: it uses the looks |

## Make and share

| Door | Pictures needed |
|---|---|
| Design your Christmas jumper | the cape in other colours and patterns, e.g. `jumper-green`, `jumper-blue`, `jumper-cream`, `jumper-stripes`: people pick one instead of the drawn designer |
| Build a hot cocoa | optional toppings as separate pieces: `topping-cream`, `topping-marshmallows`, `topping-candycane`, `topping-cinnamon`, and the same mug with **nothing on top** (`cocoa-plain`) |
| The team tree | uses `tree-bare` and `bauble-window` (each teammate's face in a bauble) |
| The team's stockings | done (uses the stocking) |
| The team photo wall | uses the frames (wreath, gingerbread, window) |

## Order that helps most

1. `present-open`, `present-lid` (every door uses them).
2. Today's and the next few days' doors: snowman pieces, `tree-bare` + ornaments, `snowflake`.
3. The rest of the scenes, then the games.
