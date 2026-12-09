# opencode-claude-usage

A small **OpenCode Desktop** plugin that adds a `/claude-usage` command. It opens a popup with your **official Claude plan limits** (5-hour session and weekly) and the tokens used in those windows, without sending a prompt to any model.

```
Session (5 h)
[████░░░░░░░░░░░░]  20% used
[▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬]  ~125% projected at reset (limit in ~3h 13min)
Resets: Wed, 09/12, 12:20 (in 4h 12min)
Tokens: 37.3k in/out (78 / 37.2k)
Cache: 696.9k written, 5.5M read
```

Each limit has a thick bar for the current usage and a thinner bar below it with a linear projection of where you will land at the next reset (red when it exceeds 100%). The bars are drawn graphically; the example above is only an approximation in text.

## How it works

- The percentages and reset times come from the real Claude Code CLI: the plugin runs `claude -p "/usage"` and reformats the output. It does not read your OAuth token and does not call any undocumented Anthropic endpoint.
- The projection extrapolates the usage so far linearly to the end of the window. It ignores pauses and bursts, so it is rough, especially early in a window (it shows "too early" in the first 5%).
- The token lines are summed by the plugin from Claude Code's local session logs (`~/.claude/projects`, or `$CLAUDE_CONFIG_DIR/projects`) for the matching time window.

## Requirements

- OpenCode Desktop with GUI plugin support (the GUI plugin API is experimental).
- The Claude Code CLI (`claude`) installed and signed in. It is found via `OPENCODE_CLAUDE_PATH`, then `~/.local/bin/claude` (`claude.exe` on Windows), then `claude` on your `PATH`.

## Install

Clone the repository into your global OpenCode plugin directory:

```
git clone https://github.com/janxb/opencode-claude-usage ~/.config/opencode/plugins/claude-usage
```

OpenCode discovers plugins in `<global-config>/plugins/<name>/`. Then reload OpenCode (`/reload`) and run `/claude-usage` or pick **Show Claude usage** in the command palette.

## Limitations

- **Token numbers are local only.** They cover sessions on the machine where the plugin runs (Claude Code, Claude Desktop code sessions, OpenCode's Claude Agent provider). They do not include claude.ai in the browser, other devices, or bots using your subscription elsewhere. The percentages come from Anthropic and cover your whole account.
- Tokens are an approximation. Anthropic does not rate-limit by tokens, so the percentage has no fixed relationship to the token counts. The log format is undocumented and may change.
- The plugin parses the English text output of `/usage`. If Claude Code changes that format, the popup falls back to showing the raw output.
- OpenCode Desktop only. TUI plugins are a different API and are not included.
- Tested only on Windows 11 ARM64 with OpenCode Desktop 2.4.x and Claude Code 2.1.x. macOS and Linux are untested.

## Disclaimer

This is an unofficial community plugin and is not affiliated with Anthropic or OpenCode.

## License

MIT