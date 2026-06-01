import { useEffect, useRef, useState } from 'react'
import { audioFiles, jobs } from '../api'

const STEPS = [
  { key: 'queued',             label: 'Queued',                detail: 'Waiting to start...' },
  { key: 'extracting_audio',   label: 'Preparing file',        detail: 'Reading file...' },
  { key: 'uploading',          label: 'Uploading to AssemblyAI', detail: 'Sending audio to AssemblyAI servers — larger files take longer...' },
  { key: 'transcribing',       label: 'Transcribing',          detail: 'AssemblyAI is transcribing speech & detecting speakers...' },
  { key: 'generating_summary', label: 'Generating summary',    detail: 'Gemini is summarising the transcript...' },
  { key: 'completed',          label: 'Done',                  detail: '' },
]

const STEP_INDEX = Object.fromEntries(STEPS.map((s, i) => [s.key, i]))

function StepDot({ done, active }) {
  if (done)   return <div className="w-2.5 h-2.5 rounded-full bg-blue-600" />
  if (active) return <div className="w-2.5 h-2.5 rounded-full bg-blue-400 animate-pulse" />
  return <div className="w-2.5 h-2.5 rounded-full bg-gray-200" />
}

export default function ProcessingStatus({ fileId, initialStatus, initialProgress, onComplete }) {
  const [status, setStatus]     = useState(initialStatus || 'queued')
  const [progress, setProgress] = useState(initialProgress || 0)
  const [error, setError]       = useState('')
  const [jobId, setJobId]       = useState(null)
  const [cancelling, setCancelling] = useState(false)
  const intervalRef             = useRef(null)

  useEffect(() => {
    if (status === 'completed' || status === 'failed') return

    const poll = async () => {
      try {
        const { data: file } = await audioFiles.get(fileId)
        if (file.job_status)           setStatus(file.job_status)
        if (file.job_progress != null) setProgress(file.job_progress)
        if (file.job_id)               setJobId(file.job_id)

        if (file.status === 'completed') {
          clearInterval(intervalRef.current)
          onComplete?.()
        } else if (file.status === 'failed') {
          clearInterval(intervalRef.current)
          setError('Processing failed. Check Django logs for details.')
        }
      } catch {
        clearInterval(intervalRef.current)
      }
    }

    poll() // immediate first check
    intervalRef.current = setInterval(poll, 5000)
    return () => clearInterval(intervalRef.current)
  }, [fileId])

  const handleCancel = async () => {
    if (!jobId) return
    if (!confirm('Cancel processing this file?')) return
    setCancelling(true)
    try {
      await jobs.cancel(jobId)
      setStatus('cancelled')
      clearInterval(intervalRef.current)
      onComplete?.()
    } catch {
      setCancelling(false)
    }
  }

  if (status === 'failed') {
    return (
      <div className="rounded-lg bg-red-50 border border-red-200 p-3">
        <p className="text-sm font-medium text-red-700">Processing failed</p>
        <p className="text-xs text-red-500 mt-1">{error}</p>
      </div>
    )
  }

  if (status === 'cancelled') {
    return (
      <div className="rounded-lg bg-gray-50 border border-gray-200 p-3">
        <p className="text-sm text-gray-500">Processing was cancelled.</p>
      </div>
    )
  }

  const currentIndex = STEP_INDEX[status] ?? 0
  const currentStep  = STEPS[currentIndex]
  const visibleSteps = STEPS.filter(s => s.key !== 'completed')

  return (
    <div className="space-y-4">
      {/* progress bar */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-sm">
          <div className="flex items-center gap-2">
            <svg className="w-4 h-4 text-blue-500 animate-spin flex-shrink-0" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            <span className="font-medium text-gray-800">{currentStep?.label ?? status}</span>
          </div>
          <span className="text-gray-500 tabular-nums">{progress}%</span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div
            className="bg-blue-600 h-2 rounded-full transition-all duration-700"
            style={{ width: `${Math.max(progress, 3)}%` }}
          />
        </div>
        {currentStep?.detail && (
          <p className="text-xs text-gray-400 italic">{currentStep.detail}</p>
        )}
      </div>

      {/* cancel button */}
      <div className="flex justify-end">
        <button
          onClick={handleCancel}
          disabled={cancelling}
          className="text-xs text-red-500 hover:text-red-700 hover:underline disabled:opacity-50 transition-colors"
        >
          {cancelling ? 'Cancelling…' : 'Abort processing'}
        </button>
      </div>

      {/* step timeline */}
      <ol className="flex flex-col gap-1.5">
        {visibleSteps.map((step, i) => {
          const done   = i < currentIndex
          const active = i === currentIndex
          return (
            <li key={step.key} className="flex items-center gap-2.5">
              <StepDot done={done} active={active} />
              <span className={`text-xs ${active ? 'text-blue-700 font-semibold' : done ? 'text-gray-400 line-through' : 'text-gray-400'}`}>
                {step.label}
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
