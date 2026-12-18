# Portfolio 4

The portfolio of Andres Arizmendi (AI developer), live at [arizmendi.io](https://arizmendi.io/). Built with React, TypeScript, Vite and Tailwind CSS v4.

## What's on the page

The site is **projects-first**: a compact intro, then the work, then personal details at the bottom.

- **Work** — five featured projects as spotlight cards (one lead + a 2×2 grid) followed by an index of every other project, newest first. Filter by category, by technology stack (several = AND) or by free-text search.
- **Project details** — a modal with the full write-up, facts (release date, status, license, access), languages and technologies, plus prev/next navigation (buttons or ←/→). Every project has a shareable link: `/?project=<slug>`. Filters are in the URL too (`?category=…&stack=…`).
- **Playground** — five experiments load on demand. Each has a link at `/?experiment=<id>#playground`.
  - **Perceptron on MNIST** (`perceptron`) — train a linear classifier on handwritten digits, draw your own and inspect its weights and errors. Stress test pauses training to compare the original 2,000 test digits against shifted, noisy or partially hidden copies.
  - **PCNN lab** (`pcnn`) — explore a pulse-coupled neural network using Ginkgo, Delta, Skylight or a local PNG, JPEG or WebP up to 12 MB. Run up to 10,000 steps, inspect a neuron and compare the same image with coupling switched off.
  - **Game of Life** (`game-of-life`) — Conway's automaton and other life-like rules on a wrap-around grid, with a pattern library.
  - **Neural Nexus** (`neural-nexus`) — a physics toy and scoring game on a neural-network graph.
  - **Matrix RPG** (`matrix-rpg`) — a CRT terminal mystery with an LLM-driven NPC.
- **About** — bio, focus areas that jump to the matching projects, a contact card (with copy-to-clipboard email) and a toolbox built from the project data.
- **Portfolio Assistant** — a streaming chat that answers from the site's own data. Project names, filters and sections in its answers are links that open the project, apply the filter or scroll to the section right on the page. It floats in the corner on desktop and becomes a full-screen sheet on phones; conversations are kept in memory only. See [docs/chatbot.md](docs/chatbot.md).

All project content lives in `src/data/projects.json`; the intro stats, category counts, featured cards, toolbox and chatbot prompt are all derived from it. See [docs/data.md](docs/data.md) to add a project.

[`public/llms.txt`](public/llms.txt) ([llmstxt.org](https://llmstxt.org/) format, served at `https://arizmendi.io/llms.txt`) describes Andres and every project for AI tools, and is written to be the assistant agent's system prompt. It is hand-written; `src/data/llmsTxt.test.ts` fails when it drifts from the data.

## Exploring the PCNN

Open `/?experiment=pcnn#playground`. The preview pauses at step 6. Choose **Compare** and **Binary pulses** to isolate the effect of coupling. Set β to zero and the two outputs should match. Select a pixel in either image, then use the arrow keys to move one pixel or Shift plus an arrow to move ten. **How it works** explains the equations.

**Steps** offers 48, 300, 1,000 (default), 3,000 or 10,000 steps. Choose **3/s**, **30/s**, **300/s** or **Max**, just like the MNIST trainer. The network computes every step. Faster runs sample up to five previews per second to limit flashing. Pause for the exact current state. Drag the long slider to seek anywhere, then use the bars to inspect nearby steps. The neuron trace spans up to 48 steps and its pulse total covers the entire run up to the selected step.

The simulation reuses recent maps and saves a checkpoint every 400 steps. Long jumps and playback share a time budget with the browser so you can pause, change an image or seek again during a calculation.

The lab maps brightness to one neuron per pixel on a grid of up to 192 pixels per side. It preserves the aspect ratio and composites transparency over black. Files stay in the browser. All cells read the previous binary output simultaneously. The feed retains 20% of its previous value, with spatial feedback confined to the linking channel (`V_F = 0`, `V_L = 1`). The implementation follows the [PCNN equations in section 2.1](https://www.mdpi.com/2079-9292/11/20/3264). Trail colours are a display effect only.

## Getting Started

```bash
# Install dependencies
pnpm install

# Start development server
pnpm run dev

# Build for production
pnpm run build
```

## Environment Variables

Create a local `.env.local` file with the Vite public variables used by the browser client:

```bash
VITE_CHAT_API_URL=https://llm.arz.ai/v1/chat/completions
VITE_CHAT_PORTFOLIO_AGENT_ID=agt-your-portfolio-assistant-agent-id
VITE_CHAT_MATRIX_RPG_AGENT_ID=agt-your-matrix-rpg-agent-id
VITE_CHAT_API_KEY=
VITE_PROJECT_IMAGES=legacy
VITE_PROJECT_IMAGE_VARIANT=7
```

The chat API is called anonymously by default. `VITE_CHAT_API_KEY` is optional, client-visible, and only intended for public/sentinel tokens; real secrets do not belong in Vite variables. Without `VITE_CHAT_PORTFOLIO_AGENT_ID` the assistant simply does not render (one console warning names the variable). `.env` and `.env.*` are gitignored; `.env.example` is the committed template.

Set `VITE_PROJECT_IMAGES=generated` to use the local illustrated artwork, or `legacy` to keep the original image URLs. Unset or unrecognized mode values keep the legacy artwork. `VITE_PROJECT_IMAGE_VARIANT=1` through `9` selects a set across all projects (default: `7`). Sets 7–9 contain no characters: each project has its own subject, palette, scale, and composition, connected by a painted animation-background treatment and restrained color. Each set supplies a different scene for every project. Earlier sets 1–6 remain available through explicit selection. Invalid or unavailable variants fall back to set 7. Restart Vite or rebuild after changing either variable. Selection happens in the catalog and applies to featured cards, project cards, detail modals, and assistant cards; there is no visitor-facing toggle or label.

Each project has nine WebP covers in `public/images/projects/<slug>/`, registered in `src/data/projectArtwork.json`. Original URLs remain in `src/data/projects.json`, and projects without generated artwork fall back to those URLs. Exact generation prompts are saved in `output/project-artwork/prompts.json` (sets 1–3), `output/project-artwork/prompts-4-6.json` (sets 4–6), and `output/project-artwork/prompts-7-9.json` (sets 7–9), alongside a contact sheet for each set.

## Tech Stack

- **React 18** with TypeScript
- **Vite** for fast development and building
- **CSS Variables** for consistent theming
- **React Markdown** for rich text rendering
- **AI Chat Integration** with streaming responses

## Development

The project uses modern development practices:
- ESLint for code quality
- TypeScript for type safety
- CSS custom properties for theming
- Component-based architecture
- Performance monitoring and optimization
