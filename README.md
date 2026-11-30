# usage-band

A Claude Code plugin that draws three bars above the prompt:

```
ctx ━━━━━━━━━━━━ 7%    5h ━━━━━━━│━ 55% 27m (07:00)    7d ━│━━━━━━━━━━ 10% 4d18h
```

- **ctx**: how full the context window is
- **5h / 7d**: subscription rate-limit windows, with time to reset; the blue tick marks how much of the window has elapsed
- Green under 70%, yellow under 90%, red from 90%
- `/usage-band` hides or shows it for the current session
- Terminal only: the desktop, IDE and mobile surfaces draw nothing
- 5h/7d bars only appear on a Claude subscription; on an API key only `ctx` shows

Needs Claude Code **2.1.287 or newer** (built on function hooks, which are early access).

## Install

```bash
/plugin marketplace add ringleading/usage-band
/plugin install usage-band@usage-band
```

Or from a shell:

```bash
claude plugin marketplace add ringleading/usage-band
claude plugin install usage-band@usage-band
```

## Develop

```bash
claude plugin validate .
claude plugin test .
claude --plugin-dir .   # load a local copy
```

## License

[MIT](LICENSE)
