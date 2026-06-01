import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { audioFiles, projects as projectsApi } from '../api'

const ACCEPTED = '.mp3,.mp4,.wav,.m4a,.ogg,.flac,.webm,.mkv,.avi,.mov'
const MAX = 500 * 1024 * 1024

function formatBytes(bytes) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export default function Upload() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const preselectedProject = searchParams.get('project')

  const [projects, setProjects] = useState([])
  const [projectId, setProjectId] = useState(preselectedProject || '')
  const [files, setFiles] = useState([])      // [{ file, status, progress, id, error }]
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const inputRef = useRef()

  useEffect(() => {
    projectsApi.list()
      .then(({ data }) => {
        const list = data.results ?? data
        setProjects(list)
        if (!projectId && list.length > 0) setProjectId(String(list[0].id))
      })
      .catch(console.error)
  }, [])

  const addFiles = (fileList) => {
    const incoming = Array.from(fileList)
    const valid = []
    for (const f of incoming) {
      if (f.size > MAX) { setError(`"${f.name}" exceeds 500 MB and was skipped.`); continue }
      valid.push({ file: f, status: 'queued', progress: 0, id: null, error: null })
    }
    if (valid.length) setError('')
    setFiles((prev) => [...prev, ...valid])
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setDragging(false)
    addFiles(e.dataTransfer.files)
  }

  const removeFile = (idx) => setFiles((prev) => prev.filter((_, i) => i !== idx))

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (files.length === 0) { setError('Please add at least one file.'); return }
    if (!projectId) { setError('Please select a project.'); return }

    setUploading(true)
    setError('')

    let lastId = null
    for (let i = 0; i < files.length; i++) {
      if (files[i].status === 'done') continue
      const formData = new FormData()
      formData.append('file', files[i].file)
      formData.append('project', projectId)

      setFiles((prev) => prev.map((f, idx) => idx === i ? { ...f, status: 'uploading' } : f))
      try {
        const { data } = await audioFiles.upload(formData, (p) => {
          setFiles((prev) => prev.map((f, idx) => idx === i ? { ...f, progress: p } : f))
        })
        lastId = data.id
        setFiles((prev) => prev.map((f, idx) => idx === i ? { ...f, status: 'done', progress: 100, id: data.id } : f))
      } catch (err) {
        const detail = err.response?.data
        const msg = typeof detail === 'string' ? detail : detail?.file?.[0] || 'Upload failed'
        setFiles((prev) => prev.map((f, idx) => idx === i ? { ...f, status: 'error', error: msg } : f))
      }
    }

    setUploading(false)
    // If a single file, jump straight to it; otherwise go to the project
    const doneCount = files.filter((f) => f.status !== 'error').length
    if (doneCount === 1 && lastId) navigate(`/transcript/${lastId}`)
    else if (projectId) navigate(`/projects/${projectId}`)
  }

  const statusIcon = (f) => {
    if (f.status === 'done') return <span className="text-green-500 text-xs">✓ done</span>
    if (f.status === 'error') return <span className="text-red-500 text-xs">{f.error}</span>
    if (f.status === 'uploading') return <span className="text-blue-500 text-xs tabular-nums">{f.progress}%</span>
    return <span className="text-gray-400 text-xs">queued</span>
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Upload Audio / Video</h1>
        <p className="text-gray-500 mt-1">
          Supported: MP3, MP4, WAV, M4A, OGG, FLAC, WEBM, MKV, AVI, MOV — max 500 MB each. You can add multiple files.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="card p-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">Project <span className="text-red-500">*</span></label>
          {projects.length === 0 ? (
            <p className="text-sm text-orange-600">
              You have no projects yet. <a href="/projects" className="underline">Create one first.</a>
            </p>
          ) : (
            <select className="input" value={projectId} onChange={(e) => setProjectId(e.target.value)} required>
              <option value="">Select a project…</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          )}
        </div>

        <div
          className={`relative border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-colors
            ${dragging ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-blue-400 hover:bg-blue-50/40'}`}
          onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
        >
          <input ref={inputRef} type="file" accept={ACCEPTED} multiple className="hidden"
            onChange={(e) => addFiles(e.target.files)} />
          <svg className="w-10 h-10 text-gray-400 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
          </svg>
          <p className="font-medium text-gray-700 mt-2">Drag & drop files here</p>
          <p className="text-sm text-gray-400">or click to browse (multiple allowed)</p>
        </div>

        {files.length > 0 && (
          <div className="card divide-y divide-gray-100">
            {files.map((f, idx) => (
              <div key={idx} className="p-3 flex items-center gap-3">
                <svg className="w-5 h-5 text-gray-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
                </svg>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">{f.file.name}</p>
                  <p className="text-xs text-gray-400">{formatBytes(f.file.size)}</p>
                  {f.status === 'uploading' && (
                    <div className="w-full bg-gray-200 rounded-full h-1.5 mt-1">
                      <div className="bg-blue-600 h-1.5 rounded-full" style={{ width: `${f.progress}%` }} />
                    </div>
                  )}
                </div>
                {statusIcon(f)}
                {!uploading && f.status !== 'done' && (
                  <button type="button" onClick={() => removeFile(idx)} className="text-gray-400 hover:text-red-500">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">{error}</div>
        )}

        <button type="submit" className="btn-primary w-full py-3 text-base" disabled={uploading || files.length === 0 || !projectId}>
          {uploading ? 'Uploading…' : `Upload & Transcribe ${files.length || ''} file${files.length === 1 ? '' : 's'}`}
        </button>
      </form>
    </div>
  )
}
