# opencode-claude-usage

A small plugin for **OpenCode** that adds a `/claude-usage` command. It opens a popup with your **official Claude plan limits** (5-hour session and weekly) and the tokens used in those windows, without sending a prompt to any model.

It ships two variants of the same plugin:

| Variant | Files | For |
| --- | --- | --- |
| **OpenCode (Rune)** | `plugin.toml`, `init.js` | the native Rune desktop app |
| OpenCode Desktop (Electron) | `gui-experimental.cjs`, `index.ts`, `package.json` | the Electron desktop app |

Each limit has a thick bar for the current usage and a thinner bar below it with a linear projection of where you will land at the next reset (red when it exceeds 100%). Illustrative text sketch (the real popup uses graphical bars and different numbers):

```
Session (5 h)
[####------------]  20% used
~125% projected at reset (limit in ~3h 13min)
Resets: Wed 09/12, 12:20 (in 4h 12min)
Tokens: 37.3k in/out
```

## How it works

- Percentages and reset times come from the real Claude Code CLI: the plugin runs `claude -p "/usage"` and reformats the output. It does not read your OAuth token and does not call any undocumented Anthropic endpoint.
- The projection extrapolates the usage so far linearly to the end of the window. It ignores pauses and bursts, so it is rough, especially early in a window ("too early" in the first 5%).
- Token lines are summed from Claude Code's local session logs (`~/.claude/projects`, or `$CLAUDE_CONFIG_DIR/projects`) for the matching window. In the Rune variant this uses a short `node -e` helper; without Node on PATH the token lines are left out.

## Requirements

- The Claude Code CLI (`claude`) installed and signed in. The Electron variant finds it via `OPENCODE_CLAUDE_PATH`, then `~/.local/bin/claude`, then `PATH`. The Rune variant tries `claude` on `PATH`, then `%USERPROFILE%\.local\bin\claude.exe`.
- The GUI plugin APIs of both apps are young and may change.

## Install: OpenCode (Rune)

Rune reads plugin folders (a folder containing `plugin.toml`) from `<data>/plugins`, not from `~/.config/opencode/plugins`. On Windows:

```powershell
git clone https://github.com/janbrodda/opencode-claude-usage "$env:APPDATA\rune-opencode\plugins\claude-usage"
```

Then restart Rune, open **Settings > Extensions > Plugins**, enable **Claude Usage** and confirm the trust dialog. After a `git pull` that changes files, Rune asks for approval again (it keys trust on the files' SHA-256) and needs a restart.

## Install: OpenCode Desktop (Electron)

```
git clone https://github.com/janbrodda/opencode-claude-usage ~/.config/opencode/plugins/claude-usage
```

Then `/reload` and run `/claude-usage`. Rune ignores this folder.

## Limitations

- **Token numbers are local only.** They cover sessions on the machine where the plugin runs, not claude.ai in the browser, other devices, or bots using your subscription elsewhere. The percentages come from Anthropic and cover your whole account.
- Tokens are an approximation. The log format is undocumented and may change.
- The plugin parses the English text output of `/usage` (it tolerates extra fields such as "day 6 of 7"). If Claude Code changes the format, the popup falls back to the raw output.
- Tested only on Windows 11 ARM64 with Claude Code 2.1.x. macOS and Linux are untested.

## Disclaimer

Unofficial community plugin, not affiliated with Anthropic or OpenCode.

## License

MIT
