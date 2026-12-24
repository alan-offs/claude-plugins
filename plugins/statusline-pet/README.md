# statusline-pet

A statusline for the Code tab of the Claude desktop app, drawn above the prompt.

- An animated Claude pet that follows what Claude is doing (thinking, reading,
  editing, running, waiting for you, done, error, idle) and chats in a bubble.
- Model and effort, folder, git branch and changed lines.
- Context use, estimated session cost, prompt cache, session and weekly limits.
- The Offspring Digital logo, plus a Santa hat, lights and snow in December.

It draws in the desktop app only; a terminal session is left as it is. The
pet's lines are fixed text, so it makes no model calls and uses no tokens. It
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

## Development

The pet's lines are in `LINES` in `hooks/register.tsx`. Check a change with:

```
claude plugin validate plugins/statusline-pet
claude plugin test plugins/statusline-pet
```
