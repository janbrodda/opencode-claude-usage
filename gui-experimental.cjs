"use strict"
// OpenCode Desktop GUI plugin: /claude-usage shows your official Claude plan limits in a popup.
// Data source: `claude -p "/usage"` (the real Claude Code CLI) plus token sums from Claude Code's local logs.
const { Plugin, Command, Ipc } = require("@opencode/plugin/gui")
const { Schema } = require("effect")

const spec = (id) =>
  Ipc.define({
    id: `${id}.usage`,
    methods: { run: { output: Schema.String } },
  })

module.exports = Plugin.define({
  setup(ctx) {
    const usage = ctx.main(spec(ctx.id))
    ctx.add(Command, () => ({
      id: "claude-usage",
      title: "Show Claude usage",
      keywords: "claude usage quota limit subscription plan",
      slash: { name: "claude-usage" },
      run: async () => {
        const loading = ctx.toast.show({ variant: "loading", title: "Loading Claude usage …", persistent: true })
        let text
        try {
          text = await usage.run()
        } catch (e) {
          text = "Error: " + (e && e.message ? e.message : String(e))
        }
        loading.dismiss()
        const ui = ctx.ui
        ctx.dialogs.open((dialog) => {
          const body = document.createElement("div")
          for (const l of text.split("\n")) {
            const row = document.createElement("div")
            const m = l.match(/^\[\[(bar|flat):(\d+)\]\](.*)$/)
            if (m) {
              const v = Number(m[2])
              const thick = m[1] === "bar"
              row.style.display = "flex"
              row.style.alignItems = "center"
              row.style.gap = "8px"
              row.style.margin = "3px 0"
              const track = document.createElement("div")
              track.style.cssText = `width:160px;flex:none;border-radius:99px;overflow:hidden;background:rgba(128,128,128,.3);height:${thick ? 10 : 5}px`
              const fill = document.createElement("div")
              fill.style.height = "100%"
              fill.style.width = Math.min(100, v) + "%"
              fill.style.background = !thick && v > 100 ? "#e5534b" : "currentColor"
              fill.style.opacity = thick ? "1" : "0.65"
              track.append(fill)
              const label = document.createElement("span")
              label.textContent = m[3].trim()
              row.append(track, label)
            } else {
              row.textContent = l || " "
            }
            body.append(row)
          }
          body.style.fontSize = "13px"
          body.style.lineHeight = "1.5"
          body.style.maxHeight = "60vh"
          body.style.overflow = "auto"
          return ui.Dialog({
            title: "Claude usage",
            size: "fit",
            children: body,
            footer: ui.Button({ variant: "contrast", onClick: dialog.close, children: "OK" }),
          })
        })
      },
    }))
  },
  main(ctx) {
    const { execFile } = require("node:child_process")
    const fs = require("node:fs")
    const os = require("node:os")
    const path = require("node:path")

    // Claude binary: OPENCODE_CLAUDE_PATH, else the native installer location, else `claude` from PATH.
    const native = path.join(os.homedir(), ".local", "bin", process.platform === "win32" ? "claude.exe" : "claude")
    const claude = process.env.OPENCODE_CLAUDE_PATH || (fs.existsSync(native) ? native : "claude")
    const root = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), ".claude"), "projects")

    const walk = (dir, since, out) => {
      let entries
      try {
        entries = fs.readdirSync(dir, { withFileTypes: true })
      } catch {
        return out
      }
      for (const e of entries) {
        const p = path.join(dir, e.name)
        if (e.isDirectory()) walk(p, since, out)
        else if (e.name.endsWith(".jsonl")) {
          try {
            if (fs.statSync(p).mtimeMs >= since) out.push(p)
          } catch {}
        }
      }
      return out
    }

    // Sums tokens from Claude Code's local session logs since a point in time (deduplicated per message).
    const tokens = (sinceMs) => {
      const t = { input: 0, output: 0, cacheWrite: 0, cacheRead: 0 }
      const seen = new Set()
      for (const file of walk(root, sinceMs, [])) {
        let data
        try {
          data = fs.readFileSync(file, "utf8")
        } catch {
          continue
        }
        for (const line of data.split("\n")) {
          if (!line.includes('"usage"')) continue
          let o
          try {
            o = JSON.parse(line)
          } catch {
            continue
          }
          const u = o && o.message && o.message.usage
          const ts = o && Date.parse(o.timestamp)
          if (!u || !(ts >= sinceMs)) continue
          const key = (o.message.id || "") + ":" + (o.requestId || "")
          if (key !== ":") {
            if (seen.has(key)) continue
            seen.add(key)
          }
          t.input += u.input_tokens || 0
          t.output += u.output_tokens || 0
          t.cacheWrite += u.cache_creation_input_tokens || 0
          t.cacheRead += u.cache_read_input_tokens || 0
        }
      }
      return t
    }

    const n = (x) => (x >= 1e6 ? (x / 1e6).toFixed(1) + "M" : x >= 1e3 ? (x / 1e3).toFixed(1) + "k" : String(x))
    const left = (ms) => {
      const m = Math.max(0, Math.round(ms / 60000))
      const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60)
      return (d ? d + "d " : "") + (h ? h + "h " : "") + (m % 60) + "min"
    }
    const parseReset = (s) => {
      const m = s.match(/([A-Za-z]{3})\w* (\d+)(?:, )?(\d+)(?::(\d+))?\s*(am|pm)/i)
      if (!m) return null
      let h = Number(m[3]) % 12
      if (/pm/i.test(m[5])) h += 12
      const now = new Date()
      let d = new Date(`${m[1]} ${m[2]}, ${now.getFullYear()} ${h}:${m[4] || "00"}:00`)
      if (d.getTime() < now.getTime() - 30 * 86400000) d.setFullYear(d.getFullYear() + 1)
      return isNaN(d.getTime()) ? null : d
    }

    // Lines starting with [[bar:N]] / [[flat:N]] are rendered as graphical bars by the window side.
    const format = (raw) => {
      const re = /^Current (.+?): (\d+)% used\s*·\s*resets (.+?) \(/gm
      const rows = []
      let m
      while ((m = re.exec(raw))) {
        const name = m[1]
        const pct = Number(m[2])
        const reset = parseReset(m[3])
        const isSession = /^session/i.test(name)
        const label = isSession ? "Session (5 h)" : /all models/i.test(name) ? "Week (all models)" : name.replace(/^week/i, "Week")
        let line = `${label}\n[[bar:${pct}]]${pct}% used`
        if (reset) {
          const win = isSession ? 5 * 3600e3 : 7 * 86400e3
          const remain = reset.getTime() - Date.now()
          const elapsed = win - remain
          if (elapsed < win * 0.05 || remain <= 0) {
            line += `\n[[flat:0]]projection: too early`
          } else {
            const rate = pct / elapsed
            const proj = Math.round(rate * win)
            line += `\n[[flat:${proj}]]~${proj}% projected at reset`
            if (proj > 100 && pct < 100) line += ` (limit in ~${left((100 - pct) / rate)})`
            else if (pct >= 100) line += ` (limit reached)`
          }
          const when = reset.toLocaleString("en-GB", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
          line += `\nResets: ${when} (in ${left(reset.getTime() - Date.now())})`
          const start = reset.getTime() - win
          const t = tokens(start)
          line += `\nTokens: ${n(t.input + t.output)} in/out (${n(t.input)} / ${n(t.output)})\nCache: ${n(t.cacheWrite)} written, ${n(t.cacheRead)} read`
        }
        rows.push(line)
      }
      if (!rows.length) return raw
      return rows.join("\n\n")
    }

    ctx.provide(spec(ctx.id), {
      run: () =>
        new Promise((resolve) => {
          execFile(claude, ["-p", "/usage"], { timeout: 60000, windowsHide: true }, (err, stdout, stderr) => {
            const out = String(stdout || "").trim()
            if (!out) return resolve("Error: " + ((err && err.message) || stderr || "no output from claude"))
            try {
              resolve(format(out))
            } catch (e) {
              resolve(out)
            }
          })
        }),
    })
  },
})