'use client'

import { Download, Printer } from 'lucide-react'

interface EvidenceActionsProps {
  evidenceUrl: string | null
}

export function EvidenceActions({ evidenceUrl }: EvidenceActionsProps) {
  const handlePrint = () => {
    window.print()
  }

  const handleDownload = () => {
    if (!evidenceUrl) return
    const link = document.createElement('a')
    link.href = evidenceUrl
    link.download = evidenceUrl.split('/').pop() || 'evidence'
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  return (
    <div className="flex gap-2 mt-4 pt-4 border-t border-slate-200">
      <button
        onClick={handlePrint}
        className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 font-medium rounded-lg hover:bg-slate-200 transition-colors"
      >
        <Printer className="w-4 h-4" />
        Print
      </button>
      <button
        onClick={handleDownload}
        disabled={!evidenceUrl}
        className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-primary text-white font-medium rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <Download className="w-4 h-4" />
        Download
      </button>
    </div>
  )
}