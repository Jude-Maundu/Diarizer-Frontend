import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { audioFiles } from '../api'

function formatTime(seconds) {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

export default function PublicTranscript() {
  const { token } = useParams()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)

  useEffect(() => {
    audioFiles.public(token)
      .then(({ data }) => setData(data))
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false))
  }, [token])

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="animate-pulse text-gray-400">Loading…</div>
    </div>
  )

  if (notFound || !data) return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-gray-900">Link not found</h1>
        <p className="text-gray-500 mt-2">This shared transcript may have been unshared or removed.</p>
      </div>
    </div>
  )

  const { audio_file: file, transcript, summary } = data

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center">
            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
            </svg>
          </div>
          <span className="font-bold text-gray-900">Diarizer</span>
          <span className="text-xs text-gray-400 ml-2">shared transcript</span>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 break-all">{file.original_filename}</h1>
          <p className="text-sm text-gray-500">{file.duration_formatted} · {file.format?.toUpperCase()}</p>
        </div>

        {summary?.content && (
          <div className="card p-6">
            <h2 className="font-semibold text-gray-900 mb-3">Summary</h2>
            <p className="text-gray-700 leading-relaxed whitespace-pre-line">{summary.content}</p>
          </div>
        )}

        {summary?.is_song && summary?.song_structure?.length ? (
          <div className="space-y-3">
            <h2 className="font-semibold text-gray-900">Lyrics</h2>
            {summary.song_structure.map((s, i) => (
              <div key={i} className={`card p-5 ${s.type === 'chorus' ? 'bg-blue-50 border-blue-200' : ''}`}>
                <span className="badge bg-gray-100 text-gray-700 mb-2">{s.label}</span>
                <div className={`whitespace-pre-line leading-relaxed ${s.type === 'chorus' ? 'font-medium text-blue-900' : 'text-gray-800'}`}>
                  {(s.lines || []).join('\n')}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="card divide-y divide-gray-100">
            {(transcript?.segments || []).map((seg) => (
              <div key={seg.id} className="flex gap-4 p-4">
                <span className="text-xs text-gray-400 font-mono w-10 flex-shrink-0 pt-0.5">{formatTime(seg.start_time)}</span>
                <div className="flex gap-2 flex-1">
                  <span className="inline-block w-3 h-3 rounded-full flex-shrink-0 mt-1" style={{ background: seg.speaker_color || '#94a3b8' }} />
                  <div>
                    <p className="text-xs font-medium text-gray-500">{seg.speaker_name || 'Unknown'}</p>
                    <p className="text-sm text-gray-800 mt-0.5 leading-relaxed">{seg.text}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
