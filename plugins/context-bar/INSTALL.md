# context-bar

A Claude Code mod that puts a context-usage bar above the prompt: a stacked bar
of what fills the context window, the percent used, the auto-compact point, and
your plan's 5-hour and 7-day usage boxes. On the desktop app (and other
surfaces that draw SVG) a pixel-art strip plays above it: Raichu wandering and
chased by Charizard, between fifteen Pokémon scenes: a Muay Thai bout, a
sunset romance, a rollout duel, a race, Mew vs Mewtwo, the fire-starter fight,
a haunting ended by Hydreigon, the grass-starter fight, a sea brawl where
Magikarp becomes Gyarados, an electric brawl at a power plant, grass and
flying Pokémon lifting a sleeping Snorlax off the road, a tag-team match of
Suicune's team against Entei's, Salamence against the ancient Pokémon and then Druddigon, Arceus
using Judgment to calm a fight on the ice, and Lugia calming the three legendary birds. The terminal shows the
bar without the strip.

`/show-context` toggles it.

## Install

### From the marketplace

```
/plugin marketplace add alan-offs/claude-plugins
/plugin install context-bar@offspring-digital-plugins
```

Then start a new Claude Code session.

### Manually

Unzip so that this folder is named `context-bar`, then pick one:

- **For every session:** put the folder at `~/.claude/mods/context-bar` and
  start a new Claude Code session.
- **For one session:** start Claude Code with the folder as a plugin directory:

  ```bash
  claude --plugin-dir /path/to/context-bar
  ```

- **Via the environment:** add the folder to `CLAUDE_CODE_PLUGIN_DIRS`
  (several folders are separated as your platform separates paths).

Then check it loads:

```bash
claude plugin validate /path/to/context-bar
```

It warns only that there is no icon.

## What's inside

| Path | What it is |
| --- | --- |
| `.claude-plugin/plugin.json` | The manifest. |
| `hooks/hooks.json` | Names the hooks module, `register.tsx`. |
| `hooks/register.tsx` | The bar: reads context usage and plan usage, draws the band. |
| `hooks/stage.ts` | Bakes the show into SVG, chunked to fit the element's size cap. |
| `hooks/actor.ts` | Actors and their timelines; sprite helpers. |
| `hooks/kit.ts` | The Stage scenes build on, and shared props. |
| `hooks/fx.ts` | Effects and scenery: fire, beams, explosions, skies, hills, flowers. |
| `hooks/scenes.ts` | Boxing, love, rollout, race and haunting scenes, and the scene list. |
| `hooks/fire.ts`, `hooks/psychic.ts` | The fire fight and Mew vs Mewtwo. |
| `hooks/grass.ts`, `hooks/water.ts` | The grass fight and the sea scene. |
| `hooks/electric.ts`, `hooks/lift.ts` | The electric brawl and the Snorlax lift. |
| `hooks/beasts.ts`, `hooks/ancient.ts` | The legendary beasts' tag-team match and Salamence against the ancient Pokémon, with Druddigon as the final boss (a random draw of its moves each fight, always ending in Giga Impact or Hyper Beam). |
| `hooks/arceus.ts`, `hooks/lugia.ts` | Arceus calming the ice fight, and Lugia with the legendary birds. |
| `hooks/sprites.ts`, `hooks/sprites-*.ts` | Generated sprite data, split into parts because Claude Code reads a module only up to 1 MiB. Do not edit by hand. |
| `types/index.d.ts` | The mod's state contract. |
| `assets/<pokemon>/` | Source sprite sheets from PMD SpriteCollab, with each sheet's `credits.txt`. |
| `tools/build-sprites.mjs` | Rebuilds `hooks/sprites.ts` from the sheets. |
| `.claude/types/claude-code.d.ts` | The Claude Code mod API types, so it type-checks on its own. |

## Changing it

- After editing the animations list in `tools/build-sprites.mjs` (or adding
  sheets under `assets/`), rebuild the sprite data:

  ```bash
  node tools/build-sprites.mjs
  ```

- Type-check:

  ```bash
  tsc -p .
  ```

  Once Claude Code has loaded the mod it also writes fresh API types for
  the running build under `.claude-plugin/types/`.

- Keep every module under 1 MiB: Claude Code skips larger ones. The sprite
  builder splits its output for this.
- The strip is 48px tall (`STAGE_H` in `hooks/actor.ts`), and each SVG chunk
  must stay under 131,072 characters (`SVG_LIMIT` in `hooks/stage.ts`); the
  baker splits longer stretches automatically.

## Credits

Pokémon sprites are from the PMD SpriteCollab project; each
`assets/<pokemon>/credits.txt` lists the artists. Pokémon is © Nintendo,
Creatures Inc. and GAME FREAK inc.; this is a personal, non-commercial mod.
