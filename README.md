# ⚡ FLASH

AI-powered stock analysis terminal. Type a ticker, get a full research read:
live stats, volume study, 3D volatility matrix, reverse-DCF valuation,
LONG/SHORT/HOLD trade plan, and 5/10-year scenario projections.

**Status:** Next.js 14 port complete (Phase 0) — agent-estimated data, real market data coming in Phase 1.

## Run it

```bash
npm install
cp .env.example .env.local   # then paste in your real ANTHROPIC_API_KEY
npm run dev                  # http://localhost:3000
```

## Folder guide

| Path | What it is |
|---|---|
| `CLAUDE.md` | Project context Claude Code reads automatically |
| `prototype/flash.jsx` | The working prototype — reference implementation |
| `docs/ROADMAP.md` | Phased build plan (checkboxes = progress) |
| `docs/IDEAS.md` | Idea backlog — every idea tracked Designed → Coded → Integrated |
| `docs/ARCHITECTURE.md` | Target stack, data flow, volatility math |
| `prompts/kickoff-prompt.md` | Paste-ready prompt to start the Claude Code build |

## Getting started

1. Install Claude Code and open it in this folder
2. Paste the prompt from `prompts/kickoff-prompt.md`
3. Review each phase before moving to the next
4. Capture new ideas in `docs/IDEAS.md` → 💡 INBOX

## Disclaimer

FLASH is an educational research tool. Its output is AI-generated analysis,
not investment advice.
