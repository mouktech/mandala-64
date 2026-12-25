# Mandala 64 — Turn 1 Goal Into 64 Habits

A local-first, responsive **Mandala Chart** web app inspired by the Japanese Harada Method. Break one ambitious goal into 8 pillars and 64 concrete daily habits—100% client-side with zero backend, zero sign-up, and zero API keys.

## Features

- **Adaptive Layouts:**
  - **Desktop (`>= 1024px`):** Full 9×9 grid fitted to a single screen (`min(80vh, 80vw)`) with inline editing (`Enter`/`Escape`/`Tab`) and hover block zoom.
  - **Mobile & Tablet (`< 1024px`):** Distraction-free Focus 3×3 block editor with an interactive bottom-docked 3×3 Mini-Map and a Bird's-Eye `Full 9×9` toggle.
- **Mini 3×3 → Full 9×9 Promotion:** Start small with 1 goal + 8 habits, then expand seamlessly to 64 habits without losing text.
- **Live Pillar Sync:** Changes to a pillar title in the center block mirror instantaneously to its matching outer 3×3 block center (and vice versa).
- **3 Curated Themes:** **Obsidian** (default), **Warm Paper**, and **Minimal Mono** — persisted locally and selectable in Export Studio.
- **Focus Highlight & Dim Mode:** Star your highest-leverage habits with glowing accents, live focus counter, and a **Dim Others** toggle (fades non-focus habits to 30%).
- **Frictionless Filling:**
  - 5 starter blueprints (*2027 Life OS*, *90-Day Fitness Sprint*, *Career & Promotion*, *Ship a Side Project*, *Start Blank*).
  - Contextual one-tap habit suggestion chips mapped to pillar keywords.
  - **Fill with AI** bridge: copy a pre-filled prompt into Gemini, ChatGPT, or Claude and paste the JSON response back to populate all 64 tiles.
- **Multi-Grid Local Persistence:** Auto-saves every keystroke to `localStorage`, with rename, duplicate, delete, and JSON backup/import.
- **Export Studio:** Dedicated off-screen high-resolution renderers for:
  - **Phone Lock Screen (`1170 × 2532` PNG)** with generous top safe-area padding for the lock-screen clock.
  - **Desktop Wallpaper (`2560 × 1440` PNG)**.
  - **Printable A4 PDF** via vector-sharp `@media print` styles.

## Tech Stack

- React 19, TypeScript, Vite 8
- Tailwind CSS 3, Framer Motion, Lucide Icons
- `html-to-image` (Blob PNG exports with inline-embedded fonts)
- Local fonts: Manrope Variable & Instrument Serif (`@fontsource`)

## Local Development

```bash
npm install
npm run dev
```

## Production Build & Checks

```bash
npm run lint
npm run build
npm run preview
```

## Deployment

- **Vercel:** Includes `vercel.json` SPA rewrite rules. Deploy with `npx vercel --prod`.
- **Netlify:** Includes `public/_redirects` SPA fallback. Build command: `npm run build`, publish directory: `dist`.
