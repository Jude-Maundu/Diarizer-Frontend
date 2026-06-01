import { useEffect, useState, useRef } from 'react'
import { useParams, Link } from 'react-router-dom'
import { transcripts, summaries, audioFiles, exports_, speakers as speakersApi } from '../api'
import StatusBadge from '../components/StatusBadge'
import ProcessingStatus from '../components/ProcessingStatus'

const VIDEO_FORMATS = ['mp4', 'webm', 'mkv', 'avi', 'mov', 'ogv']

function formatTime(seconds) {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

function SpeakerDot({ color }) {
  return <span className="inline-block w-3 h-3 rounded-full flex-shrink-0" style={{ background: color }} />
}

function CopyButton({ getText, label = 'Copy' }) {
  const [copied, setCopied] = useState(false)
  const handle = async () => {
    try {
      await navigator.clipboard.writeText(getText())
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch { /* ignore */ }
  }
  return (
    <button onClick={handle} className="btn-secondary py-1.5 text-xs">
      {copied ? '✓ Copied' : label}
    </button>
  )
}

function ExportButton({ audioFileId }) {
  const [loading, setLoading] = useState(false)
  const [fmt, setFmt] = useState('pdf')

  const handleExport = async () => {
    setLoading(true)
    try {
      const { data } = await exports_.create({ audio_file_id: audioFileId, format: fmt })
      const { data: blob } = await exports_.download(data.id)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `transcript.${fmt}`
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      alert('Export failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex items-center gap-2">
      <select className="input py-1.5 text-sm w-28" value={fmt} onChange={(e) => setFmt(e.target.value)}>
        <option value="pdf">PDF</option>
        <option value="docx">DOCX</option>
        <option value="txt">TXT</option>
        <option value="json">JSON</option>
        <option value="srt">SRT (subs)</option>
        <option value="vtt">VTT (subs)</option>
      </select>
      <button className="btn-secondary py-1.5" onClick={handleExport} disabled={loading}>
        {loading ? 'Exporting…' : 'Export'}
      </button>
    </div>
  )
}

function ShareButton({ audioFileId, initialToken }) {
  const [token, setToken] = useState(initialToken || '')
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)

  const shareUrl = token ? `${window.location.origin}/share/${token}` : ''

  const toggle = async () => {
    setBusy(true)
    try {
      if (token) {
        await audioFiles.unshare(audioFileId)
        setToken('')
      } else {
        const { data } = await audioFiles.share(audioFileId)
        setToken(data.share_token)
      }
    } finally { setBusy(false) }
  }

  const copy = async () => {
    await navigator.clipboard.writeText(shareUrl)
    setCopied(true); setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div className="flex items-center gap-2">
      {token && (
        <button onClick={copy} className="btn-secondary py-1.5 text-xs" title={shareUrl}>
          {copied ? '✓ Link copied' : 'Copy link'}
        </button>
      )}
      <button onClick={toggle} disabled={busy}
        className={`py-1.5 text-xs ${token ? 'btn-secondary' : 'btn-primary'}`}>
        {busy ? '…' : token ? 'Unshare' : 'Share'}
      </button>
    </div>
  )
}

function ChatPanel({ audioFileId }) {
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const endRef = useRef(null)

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages])

  const ask = async (e) => {
    e.preventDefault()
    const q = input.trim()
    if (!q || busy) return
    setMessages((m) => [...m, { role: 'user', text: q }])
    setInput('')
    setBusy(true)
    try {
      const { data } = await transcripts.chat(audioFileId, q)
      setMessages((m) => [...m, { role: 'ai', text: data.answer }])
    } catch {
      setMessages((m) => [...m, { role: 'ai', text: 'Sorry, I could not answer that right now.' }])
    } finally { setBusy(false) }
  }

  const suggestions = ['Give me the key takeaways', 'What decisions were made?', 'List any questions raised']

  return (
    <div className="card flex flex-col h-[28rem]">
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 ? (
          <div className="text-center text-gray-400 mt-8">
            <p className="text-sm mb-3">Ask anything about this transcript.</p>
            <div className="flex flex-wrap gap-2 justify-center">
              {suggestions.map((s) => (
                <button key={s} onClick={() => setInput(s)}
                  className="text-xs px-3 py-1.5 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600">
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm whitespace-pre-line ${
              m.role === 'user' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-800'
            }`}>
              {m.text}
            </div>
          </div>
        ))}
        {busy && <div className="text-xs text-gray-400">Thinking…</div>}
        <div ref={endRef} />
      </div>
      <form onSubmit={ask} className="border-t border-gray-100 p-3 flex gap-2">
        <input className="input flex-1" placeholder="Ask a question…"
          value={input} onChange={(e) => setInput(e.target.value)} />
        <button type="submit" className="btn-primary" disabled={busy || !input.trim()}>Send</button>
      </form>
    </div>
  )
}

function SpeakerRow({ speaker, onRenamed }) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(speaker.display_name || '')
  const [busy, setBusy] = useState(false)

  const save = async () => {
    setBusy(true)
    try {
      await speakersApi.update(speaker.id, { display_name: name })
      onRenamed()
      setEditing(false)
    } finally { setBusy(false) }
  }

  return (
    <div className="flex items-center gap-4 p-4">
      <div className="w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-bold flex-shrink-0"
        style={{ background: speaker.color }}>
        {speaker.name.charAt(0).toUpperCase()}
      </div>
      <div className="flex-1 min-w-0">
        {editing ? (
          <div className="flex gap-2">
            <input className="input py-1 text-sm" value={name} autoFocus
              placeholder={speaker.label}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && save()} />
            <button onClick={save} className="btn-primary py-1 text-xs" disabled={busy}>Save</button>
            <button onClick={() => setEditing(false)} className="btn-secondary py-1 text-xs">Cancel</button>
          </div>
        ) : (
          <>
            <p className="font-medium text-gray-900">{speaker.name}</p>
            <p className="text-xs text-gray-500">
              {speaker.total_speaking_time ? `${Math.round(speaker.total_speaking_time)}s speaking` : speaker.label}
            </p>
          </>
        )}
      </div>
      {!editing && (
        <button onClick={() => { setName(speaker.display_name || ''); setEditing(true) }}
          className="text-xs text-blue-600 hover:underline">Rename</button>
      )}
    </div>
  )
}

function AnalyticsTab({ transcript }) {
  const sp = transcript?.speakers || []
  const total = sp.reduce((sum, s) => sum + (s.total_speaking_time || 0), 0) || 1
  const segCount = transcript?.segments?.length || 0
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="card p-4"><p className="text-2xl font-bold text-gray-900">{sp.length}</p><p className="text-xs text-gray-500">Speakers</p></div>
        <div className="card p-4"><p className="text-2xl font-bold text-gray-900">{segCount}</p><p className="text-xs text-gray-500">Segments</p></div>
        <div className="card p-4"><p className="text-2xl font-bold text-gray-900">{transcript?.word_count || 0}</p><p className="text-xs text-gray-500">Words</p></div>
        <div className="card p-4"><p className="text-2xl font-bold text-gray-900">{formatTime(total)}</p><p className="text-xs text-gray-500">Talk time</p></div>
      </div>
      <div className="card p-6">
        <h3 className="font-semibold text-gray-900 mb-4">Talk time per speaker</h3>
        <div className="space-y-3">
          {sp.map((s) => {
            const pct = Math.round(((s.total_speaking_time || 0) / total) * 100)
            return (
              <div key={s.id}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="flex items-center gap-2"><SpeakerDot color={s.color} />{s.name}</span>
                  <span className="text-gray-500">{pct}% · {Math.round(s.total_speaking_time || 0)}s</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-2.5">
                  <div className="h-2.5 rounded-full" style={{ width: `${pct}%`, background: s.color }} />
                </div>
              </div>
            )
          })}
          {sp.length === 0 && <p className="text-gray-400 text-sm">No speaker data.</p>}
        </div>
      </div>
    </div>
  )
}

export default function TranscriptViewer() {
  const { id } = useParams()
  const [fileInfo, setFileInfo] = useState(null)
  const [transcript, setTranscript] = useState(null)
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [searchQ, setSearchQ] = useState('')
  const [searchResults, setSearchResults] = useState(null)
  const [activeTab, setActiveTab] = useState('transcript')
  const [currentTime, setCurrentTime] = useState(0)
  const [editingSeg, setEditingSeg] = useState(null)
  const [editText, setEditText] = useState('')
  const searchTimeout = useRef(null)
  const mediaRef = useRef(null)

  const loadTranscript = () =>
    transcripts.get(id).then(({ data: t }) => setTranscript(t)).catch(() => {})

  const load = () => {
    setLoading(true)
    audioFiles.get(id)
      .then(({ data }) => {
        setFileInfo(data)
        if (data.status === 'completed') {
          return Promise.all([
            loadTranscript(),
            summaries.get(id).then(({ data: s }) => {
              setSummary(s)
              if (s.is_song) setActiveTab('lyrics')
            }).catch(() => {}),
          ])
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [id])

  useEffect(() => {
    clearTimeout(searchTimeout.current)
    if (!searchQ.trim()) { setSearchResults(null); return }
    searchTimeout.current = setTimeout(async () => {
      try {
        const { data } = await transcripts.search(id, searchQ)
        setSearchResults(data.results)
      } catch { setSearchResults([]) }
    }, 350)
  }, [searchQ, id])

  const seekTo = (seconds) => {
    if (mediaRef.current) {
      mediaRef.current.currentTime = seconds
      mediaRef.current.play().catch(() => {})
    }
  }

  const saveSegment = async (segId) => {
    try {
      await transcripts.updateSegment(segId, { text: editText })
      setTranscript((t) => ({
        ...t,
        segments: t.segments.map((s) => s.id === segId ? { ...s, text: editText } : s),
      }))
    } catch { alert('Could not save edit.') }
    setEditingSeg(null)
  }

  if (loading) return (
    <div className="space-y-4 animate-pulse">
      <div className="h-8 w-64 bg-gray-200 rounded" />
      <div className="h-96 bg-gray-100 rounded-xl" />
    </div>
  )

  if (!fileInfo) return <div className="text-red-500">File not found.</div>

  const isVideo = VIDEO_FORMATS.includes((fileInfo.format || '').toLowerCase())
  const mediaUrl = fileInfo.file

  const tabs = summary?.is_song
    ? ['lyrics', 'transcript', 'summary', 'speakers', 'analytics', 'chat']
    : ['transcript', 'summary', 'speakers', 'analytics', 'chat']

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 text-sm text-gray-500">
        <Link to="/projects" className="hover:text-blue-600">Projects</Link>
        <span>/</span>
        <Link to={`/projects/${fileInfo.project}`} className="hover:text-blue-600">{fileInfo.project_name}</Link>
        <span>/</span>
        <span className="text-gray-900 font-medium truncate max-w-xs">{fileInfo.original_filename}</span>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-gray-900 break-all">{fileInfo.original_filename}</h1>
          <p className="text-sm text-gray-500">{fileInfo.duration_formatted} · {fileInfo.format?.toUpperCase()}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={fileInfo.status} />
          {fileInfo.status === 'completed' && (
            <>
              <ShareButton audioFileId={id} initialToken={fileInfo.share_token} />
              <ExportButton audioFileId={id} />
            </>
          )}
        </div>
      </div>

      {(fileInfo.status === 'processing' || fileInfo.status === 'pending') && (
        <div className="card p-6">
          <ProcessingStatus fileId={id} initialStatus={fileInfo.job_status} initialProgress={fileInfo.job_progress} onComplete={load} />
        </div>
      )}

      {fileInfo.status === 'failed' && (
        <div className="card p-6 bg-red-50 border-red-200">
          <p className="text-red-700 font-medium">Processing failed.</p>
          <p className="text-sm text-red-600 mt-1">Please try uploading the file again.</p>
        </div>
      )}

      {fileInfo.status === 'completed' && (
        <>
          {/* Media player */}
          {mediaUrl && (
            <div className="card p-3 sticky top-20 z-10">
              {isVideo ? (
                <video ref={mediaRef} src={mediaUrl} controls className="w-full max-h-72 rounded-lg bg-black"
                  onTimeUpdate={(e) => setCurrentTime(e.target.currentTime)} />
              ) : (
                <audio ref={mediaRef} src={mediaUrl} controls className="w-full"
                  onTimeUpdate={(e) => setCurrentTime(e.target.currentTime)} />
              )}
            </div>
          )}

          <div className="flex gap-1 border-b border-gray-200 overflow-x-auto">
            {tabs.map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-2 text-sm font-medium capitalize border-b-2 -mb-px transition-colors whitespace-nowrap
                  ${activeTab === tab ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
              >
                {tab}
              </button>
            ))}
          </div>

          {activeTab === 'lyrics' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <div className={`rounded-lg px-4 py-2 text-xs flex-1 ${summary?.lyrics_corrected ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-amber-50 text-amber-700 border border-amber-200'}`}>
                  {summary?.lyrics_corrected
                    ? '✓ Recognised song — lyrics corrected to the official version.'
                    : '⚠ Lyrics transcribed from audio — sung words may be inaccurate.'}
                </div>
                <div className="ml-3">
                  <CopyButton label="Copy lyrics" getText={() =>
                    (summary?.song_structure || []).map((s) => `[${s.label}]\n${(s.lines || []).join('\n')}`).join('\n\n')
                  } />
                </div>
              </div>
              {summary?.song_structure?.length ? (
                summary.song_structure.map((section, i) => {
                  const isChorus = section.type === 'chorus'
                  return (
                    <div key={i} className={`card p-5 ${isChorus ? 'bg-blue-50 border-blue-200' : ''}`}>
                      <div className="flex items-center gap-2 mb-2">
                        <span className={`badge ${
                          isChorus ? 'bg-blue-600 text-white' :
                          section.type === 'bridge' ? 'bg-purple-100 text-purple-700' :
                          section.type === 'intro' || section.type === 'outro' ? 'bg-gray-200 text-gray-600' :
                          'bg-gray-100 text-gray-700'
                        }`}>
                          {section.label || section.type}
                        </span>
                      </div>
                      <div className={`whitespace-pre-line leading-relaxed ${isChorus ? 'font-medium text-blue-900' : 'text-gray-800'}`}>
                        {(section.lines || []).join('\n')}
                      </div>
                    </div>
                  )
                })
              ) : (
                <div className="card p-8 text-center text-gray-400">No structured lyrics available.</div>
              )}
            </div>
          )}

          {activeTab === 'transcript' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="relative flex-1 max-w-md">
                  <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <input className="input pl-9 w-full" type="text" placeholder="Search transcript…"
                    value={searchQ} onChange={(e) => setSearchQ(e.target.value)} />
                </div>
                <CopyButton label="Copy transcript" getText={() =>
                  (transcript?.segments || []).map((s) => `${s.speaker_name || 'Unknown'}: ${s.text}`).join('\n')
                } />
              </div>

              {searchResults !== null ? (
                <div className="card p-4 space-y-3">
                  <p className="text-sm text-gray-500">{searchResults.length} result(s) for "{searchQ}"</p>
                  {searchResults.map((r) => (
                    <button key={r.id} onClick={() => seekTo(r.start_time)}
                      className="w-full text-left flex gap-3 p-3 rounded-lg bg-yellow-50 border border-yellow-200 hover:bg-yellow-100">
                      <SpeakerDot color={r.speaker__color || '#94a3b8'} />
                      <div>
                        <p className="text-xs text-gray-500">[{formatTime(r.start_time)}] {r.speaker__label}</p>
                        <p className="text-sm text-gray-800 mt-0.5"
                          dangerouslySetInnerHTML={{ __html: r.text.replace(new RegExp(searchQ, 'gi'), (m) => `<mark class="bg-yellow-200">${m}</mark>`) }} />
                      </div>
                    </button>
                  ))}
                </div>
              ) : transcript?.segments?.length ? (
                <div className="card divide-y divide-gray-100">
                  {transcript.segments.map((seg) => {
                    const active = currentTime >= seg.start_time && currentTime < seg.end_time
                    return (
                      <div key={seg.id} className={`flex gap-4 p-4 transition-colors ${active ? 'bg-blue-50' : 'hover:bg-gray-50'}`}>
                        <button onClick={() => seekTo(seg.start_time)}
                          className="text-xs text-blue-600 hover:underline font-mono w-10 flex-shrink-0 pt-0.5 self-start">
                          {formatTime(seg.start_time)}
                        </button>
                        <div className="flex gap-2 flex-1 min-w-0">
                          <SpeakerDot color={seg.speaker_color || '#94a3b8'} />
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-medium text-gray-500">{seg.speaker_name || 'Unknown'}</p>
                            {editingSeg === seg.id ? (
                              <div className="mt-1 flex flex-col gap-2">
                                <textarea className="input text-sm" rows={2} value={editText}
                                  onChange={(e) => setEditText(e.target.value)} autoFocus />
                                <div className="flex gap-2">
                                  <button onClick={() => saveSegment(seg.id)} className="btn-primary py-1 text-xs">Save</button>
                                  <button onClick={() => setEditingSeg(null)} className="btn-secondary py-1 text-xs">Cancel</button>
                                </div>
                              </div>
                            ) : (
                              <p className="text-sm text-gray-800 mt-0.5 leading-relaxed group cursor-text"
                                onDoubleClick={() => { setEditingSeg(seg.id); setEditText(seg.text) }}
                                title="Double-click to edit">
                                {seg.text}
                                <button onClick={() => { setEditingSeg(seg.id); setEditText(seg.text) }}
                                  className="ml-2 text-xs text-gray-300 hover:text-blue-600">✎</button>
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="card p-8 text-center text-gray-400">No transcript segments found.</div>
              )}
            </div>
          )}

          {activeTab === 'summary' && (
            <div className="space-y-4">
              {summary ? (
                <>
                  <div className="card p-6">
                    <div className="flex justify-between items-start mb-3">
                      <h3 className="font-semibold text-gray-900">Summary</h3>
                      <CopyButton getText={() => summary.content} />
                    </div>
                    <p className="text-gray-700 leading-relaxed whitespace-pre-line">{summary.content}</p>
                  </div>
                  {summary.action_items?.length > 0 && (
                    <div className="card p-6">
                      <h3 className="font-semibold text-gray-900 mb-3">Action Items</h3>
                      <ul className="space-y-2">
                        {summary.action_items.map((item, i) => (
                          <li key={i} className="flex gap-2 text-sm text-gray-700"><span className="text-blue-500 mt-0.5">✓</span>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {summary.key_topics?.length > 0 && (
                    <div className="card p-6">
                      <h3 className="font-semibold text-gray-900 mb-3">Key Topics</h3>
                      <div className="flex flex-wrap gap-2">
                        {summary.key_topics.map((topic, i) => (
                          <span key={i} className="badge bg-blue-100 text-blue-700">{topic}</span>
                        ))}
                      </div>
                    </div>
                  )}
                  {summary.sentiment && (
                    <div className="card p-4 flex items-center gap-2">
                      <span className="text-sm text-gray-500">Sentiment:</span>
                      <span className={`badge ${
                        summary.sentiment === 'positive' ? 'bg-green-100 text-green-700' :
                        summary.sentiment === 'negative' ? 'bg-red-100 text-red-700' :
                        'bg-gray-100 text-gray-700'
                      }`}>{summary.sentiment}</span>
                    </div>
                  )}
                </>
              ) : (
                <div className="card p-8 text-center text-gray-400">No summary generated yet.</div>
              )}
            </div>
          )}

          {activeTab === 'speakers' && (
            <div className="card divide-y divide-gray-100">
              {transcript?.speakers?.length ? transcript.speakers.map((spk) => (
                <SpeakerRow key={spk.id} speaker={spk} onRenamed={loadTranscript} />
              )) : (
                <div className="p-8 text-center text-gray-400">No speaker data available.</div>
              )}
            </div>
          )}

          {activeTab === 'analytics' && <AnalyticsTab transcript={transcript} />}

          {activeTab === 'chat' && <ChatPanel audioFileId={id} />}
        </>
      )}
    </div>
  )
}
