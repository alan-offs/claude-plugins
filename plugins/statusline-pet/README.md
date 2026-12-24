# statusline-pet

A statusline above the prompt, in the terminal and in the Code tab of the Claude
desktop app.

![The pet drinking coffee, dancing, reading, typing and asking for permission](../../docs/statusline-pet-demo.gif)

- An animated Claude pet that follows what Claude is doing (thinking, reading,
  editing, running, waiting for you, done, error, idle) and chats in a bubble.
- Little acts that change by themselves: sipping coffee, typing on a laptop,
  asking a rubber duck, chasing a bug, playing guitar, skateboarding, flying a
  jetpack, setting off fireworks and some fifty more, with a few just for December.
  They need a band at least 70 columns wide.
- Lines that go with the act, the hour and the day of the week.
- Click the pet and it answers; click too often and it gets grumpy.
- Model and effort, folder, git branch and changed lines.
- Context use, estimated session cost, prompt cache, session and weekly limits.
- The Offspring Digital name and logo, plus a Santa hat and lights in December,
  and falling snow on the desktop.

The pet's lines are fixed text, so it makes no model calls and uses no tokens. It
runs read-only `git` commands in the session's folder and sends nothing anywhere.

## Install

In a terminal session:

```
/plugin marketplace add alan-offs/claude-plugins
/plugin install statusline-pet@offspring-digital-plugins
```

Or in the desktop app: **+** next to the prompt box, **Plugins**, **Add
marketplace** with `alan-offs/claude-plugins`, then **Add plugin**.

Start a new session after installing.

## Options

`terminal` says how much a terminal session shows; the desktop app always shows
everything.

| Value | Shows |
| --- | --- |
| `full` (default) | The pet and every figure. |
| `pet` | The pet alone, for use beside a statusline of your own. |
| `off` | Nothing; desktop app only. |

Set it when installing, in the config menu, or in `~/.claude/settings.json`:

```json
{
  "pluginConfigs": {
    "statusline-pet@offspring-digital-plugins": { "options": { "terminal": "pet" } }
  }
}
```

## Development

The pet's lines are in `LINES` and `ACT_LINES`, its acts in `ACTS` and `stage`, all in `hooks/register.tsx`. Check a change with:

```
claude plugin validate plugins/statusline-pet
claude plugin test plugins/statusline-pet
```
