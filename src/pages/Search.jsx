import { useEffect, useState, useRef } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { transcripts } from '../api'

function formatTime(seconds) {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

export default function Search() {
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState(params.get('q') || '')
  const [results, setResults] = useState(null)
  const [loading, setLoading] = useState(false)
  const timer = useRef(null)

  useEffect(() => {
    clearTimeout(timer.current)
    if (q.trim().length < 2) { setResults(null); return }
    setLoading(true)
    timer.current = setTimeout(async () => {
      try {
        const { data } = await transcripts.globalSearch(q)
        setResults(data.results)
        setParams({ q }, { replace: true })
      } catch { setResults([]) }
      finally { setLoading(false) }
    }, 350)
  }, [q])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Search</h1>
        <p className="text-gray-500 mt-1">Search across every transcript you've created.</p>
      </div>

      <div className="relative max-w-xl">
        <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <input className="input pl-10 py-3 w-full text-base" autoFocus type="text"
          placeholder="Search all transcripts…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {loading && <p className="text-sm text-gray-400">Searching…</p>}

      {results !== null && !loading && (
        <div className="space-y-3">
          <p className="text-sm text-gray-500">{results.length} result{results.length !== 1 ? 's' : ''}</p>
          {results.map((r) => (
            <Link key={r.segment_id} to={`/transcript/${r.audio_file_id}`}
              className="card p-4 block hover:shadow-md hover:border-blue-300 transition-all">
              <div className="flex items-center gap-2 text-xs text-gray-500 mb-1">
                <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: r.speaker_color }} />
                <span className="font-medium">{r.speaker}</span>
                <span>·</span>
                <span>{formatTime(r.start_time)}</span>
                <span>·</span>
                <span className="text-blue-600 truncate">{r.audio_file_name}</span>
              </div>
              <p className="text-sm text-gray-800"
                dangerouslySetInnerHTML={{ __html: r.text.replace(new RegExp(`(${q})`, 'gi'), '<mark class="bg-yellow-200">$1</mark>') }} />
            </Link>
          ))}
          {results.length === 0 && (
            <div className="card p-8 text-center text-gray-400">No matches found.</div>
          )}
        </div>
      )}
    </div>
  )
}
