import { useRef, useState } from 'react'
import { Check, Download, HardDrive, TriangleAlert, Upload } from 'lucide-react'
import { parseBackupFile, type MandalaStore, type ParsedBackup } from '../hooks/useMandalaStore'
import { ModalShell } from './ModalShell'

interface Props {
  open: boolean
  onClose: () => void
  store: MandalaStore
  onToast: (msg: string) => void
}

export function BackupModal({ open, onClose, store, onToast }: Props) {
  const [prevOpen, setPrevOpen] = useState(open)
  const [pending, setPending] = useState<ParsedBackup | null>(null)
  const [fileName, setFileName] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [exported, setExported] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  if (prevOpen !== open) {
    setPrevOpen(open)
    if (open) {
      setPending(null)
      setFileName(null)
      setError(null)
      setExported(false)
    }
  }

  const handleExport = () => {
    store.exportBackup()
    setExported(true)
    onToast('Backup JSON downloaded')
    setTimeout(() => setExported(false), 2400)
  }

  const handleFileChange = async (file?: File) => {
    setError(null)
    setPending(null)
    setFileName(null)
    if (!file) return
    try {
      const text = await file.text()
      const res = parseBackupFile(text)
      if (!res.ok) {
        setError(res.error)
      } else {
        setPending(res.data)
        setFileName(file.name)
      }
    } catch {
      setError('Could not read the selected file. Please try again.')
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const confirmRestore = () => {
    if (!pending) return
    store.restoreBackup(pending.grids, pending.activeId)
    onToast(`Restored ${pending.grids.length} chart${pending.grids.length === 1 ? '' : 's'} from backup`)
    setPending(null)
    setFileName(null)
    onClose()
  }

  const activePreview = pending?.grids.find((g) => g.id === pending.activeId) ?? pending?.grids[0]

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      id="backup-modal"
      icon={<HardDrive className="h-4 w-4" />}
      title="Backup & Restore"
      subtitle="100% local-first: back up your charts to a JSON file or restore them anytime."
      maxWidth="max-w-md"
    >
      <div className="space-y-4">
        {/* Export section */}
        <section className="rounded-xl border border-line bg-cell p-4">
          <p className="label-xs">Export Backup (.json)</p>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
            Saves all {store.grids.length} chart{store.grids.length === 1 ? '' : 's'}, pillars, habits, starred focus states, and your theme preference.
          </p>
          <button
            type="button"
            id="backup-export-btn"
            onClick={handleExport}
            className={`btn mt-3 w-full ${exported ? 'btn-on border' : 'btn-outline'}`}
          >
            {exported ? <Check className="h-4 w-4" /> : <Download className="h-4 w-4" />}
            {exported ? 'Backup Downloaded!' : 'Download Backup (.json)'}
          </button>
        </section>

        {/* Import / Restore section */}
        <section className="rounded-xl border border-line bg-cell p-4">
          <p className="label-xs">Import Backup (.json)</p>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
            Upload a previously saved Mandala 64 backup file. Validated safely before replacing your current chart.
          </p>

          <input
            ref={fileRef}
            id="backup-file-input"
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => handleFileChange(e.target.files?.[0])}
          />

          {!pending && (
            <button
              type="button"
              id="backup-import-btn"
              onClick={() => fileRef.current?.click()}
              className="btn btn-outline mt-3 w-full"
            >
              <Upload className="h-4 w-4" />
              Choose Backup File (.json)
            </button>
          )}

          {error && (
            <div
              id="backup-error"
              role="alert"
              className="mt-3 flex items-start gap-2 rounded-lg border border-accent/40 bg-accent/10 px-3 py-2.5 text-[12.5px] leading-snug text-accent"
            >
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {pending && activePreview && (
            <div
              id="backup-confirm-box"
              className="mt-3 space-y-3 rounded-xl border border-accent/40 bg-accent/[0.06] p-3.5"
            >
              <div className="text-[12.5px] leading-snug">
                <p className="font-bold text-ink">Ready to restore{fileName ? `: ${fileName}` : ''}</p>
                <p className="mt-1 text-muted">
                  {pending.grids.length} chart{pending.grids.length === 1 ? '' : 's'} · Active:{' '}
                  <strong className="text-ink">{activePreview.title}</strong> ({activePreview.activePillarCount}×
                  {activePreview.habitsPerPillar})
                </p>
                <p className="mt-1.5 font-semibold text-accent">
                  This will replace your current chart. Continue?
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  id="backup-cancel-restore"
                  onClick={() => {
                    setPending(null)
                    setFileName(null)
                  }}
                  className="btn btn-outline h-9 w-full"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  id="backup-confirm-restore"
                  onClick={confirmRestore}
                  className="btn btn-accent h-9 w-full"
                >
                  Restore Backup
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </ModalShell>
  )
}
