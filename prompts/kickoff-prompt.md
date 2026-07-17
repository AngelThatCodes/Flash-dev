# Kickoff Prompt for Claude Code

Open Claude Code inside this `flash/` folder, then paste:

---

Read CLAUDE.md, docs/ROADMAP.md, docs/ARCHITECTURE.md, and prototype/flash.jsx.

Execute Phase 0 of the roadmap: scaffold a Next.js 14 App Router project (TypeScript)
in this folder and port the prototype into the component structure listed in Phase 0.
Preserve the terminal aesthetic exactly — colors, IBM Plex Mono, blinking cursor,
panel borders. The app should run with `npm run dev` and behave identically to the
prototype (agent-estimated data is fine for now; real data comes in Phase 1).

When Phase 0 works, check off its items in docs/ROADMAP.md and the relevant boxes
in docs/IDEAS.md, commit with a clear message, and stop for my review before
starting Phase 1.

---

## Follow-up prompts (one phase at a time)

**Phase 1:** "Start Phase 1: wire up Polygon.io using POLYGON_API_KEY from
.env.local. Compute real volatility and volume per docs/ARCHITECTURE.md, feed the
3D matrix and volume study from real data, and check off the roadmap items."

**Phase 2:** "Start Phase 2: move data gathering out of the agent prompt — send it
the computed facts and let it focus on valuation and signals. Add streaming."

**Phase 3:** "Start Phase 3: watchlist + saved analysis history with a
P&L-since-call column."

## Tips
- Get a free API key at polygon.io before Phase 1.
- Keep the habit: one phase per session, review, commit, then continue.
- New ideas mid-build? Add them to docs/IDEAS.md INBOX instead of derailing the phase.
