import { toBlob } from 'html-to-image'
import manropeLatinUrl from '@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2?inline'
import instrumentSerifLatinUrl from '@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2?inline'
import type { ExportFormat } from '../types/grid'

const EXPORT_FONT_CSS = `
@font-face {
  font-family: 'Manrope Variable';
  font-style: normal;
  font-weight: 200 800;
  font-display: swap;
  src: url(${manropeLatinUrl}) format('woff2');
}
@font-face {
  font-family: 'Instrument Serif';
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  src: url(${instrumentSerifLatinUrl}) format('woff2');
}
`

export const EXPORT_SPECS: Record<ExportFormat, { width: number; height: number; label: string; detail: string }> = {
  phone: { width: 1170, height: 2532, label: 'Phone Lock Screen', detail: '1170 × 2532 PNG · 9:19.5' },
  desktop: { width: 2560, height: 1440, label: 'Desktop Wallpaper', detail: '2560 × 1440 PNG · 16:9' },
  // A4 at 96 CSS px per inch (210 × 297 mm). Printed as vectors via window.print().
  pdf: { width: 794, height: 1123, label: 'Printable A4 PDF', detail: 'A4 · 210 × 297 mm · vector' },
}

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_-]+/g, '-')
    .slice(0, 48) || 'mandala'

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}

/** Renders the dedicated off-screen frame to a pixel-exact PNG blob and downloads it. */
async function renderPngBlob(node: HTMLElement, format: 'phone' | 'desktop'): Promise<Blob> {
  const { width, height } = EXPORT_SPECS[format]
  await document.fonts?.ready
  const blob = await toBlob(node, {
    width,
    height,
    canvasWidth: width,
    canvasHeight: height,
    pixelRatio: 1,
    fontEmbedCSS: EXPORT_FONT_CSS,
    style: { transform: 'none', left: '0', top: '0' },
  })
  if (!blob) throw new Error('Could not encode PNG blob')
  return blob
}

export async function exportPhoneWallpaper(node: HTMLElement, title: string, suffix?: string) {
  const blob = await renderPngBlob(node, 'phone')
  const tag = suffix ? `-${slugify(suffix)}` : ''
  downloadBlob(blob, `${slugify(title)}-phone${tag}-1170x2532.png`)
}

export async function exportDesktopWallpaper(node: HTMLElement, title: string) {
  const blob = await renderPngBlob(node, 'desktop')
  downloadBlob(blob, `${slugify(title)}-desktop-2560x1440.png`)
}

/** Triggers the browser print dialog; the @media print stylesheet shows only the A4 frame. */
export function printA4Pdf(title: string) {
  const prev = document.title
  document.title = `${title} — Mandala Chart` // becomes the default PDF filename
  document.body.classList.add('is-printing')
  const restore = () => {
    document.title = prev
    document.body.classList.remove('is-printing')
    window.removeEventListener('afterprint', restore)
  }
  window.addEventListener('afterprint', restore)
  // Let React paint the print frame before opening the dialog.
  requestAnimationFrame(() => requestAnimationFrame(() => window.print()))
}
