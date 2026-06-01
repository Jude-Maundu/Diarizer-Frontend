import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { audioFiles } from '../api'
import StatusBadge from '../components/StatusBadge'

const STATUS_FILTERS = ['all', 'completed', 'processing', 'pending', 'failed']

function formatBytes(bytes) {
  if (!bytes) return '—'
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

function formatDate(iso) {
  const d = new Date(iso)
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) +
    ' · ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
}

export default function History() {
  const [files, setFiles]         = useState([])
  const [loading, setLoading]     = useState(true)
  const [statusFilter, setFilter] = useState('all')
  const [search, setSearch]       = useState('')

  useEffect(() => {
    audioFiles.list()
      .then(({ data }) => setFiles(data.results ?? data))
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  const filtered = files.filter((f) => {
    const matchStatus = statusFilter === 'all' || f.status === statusFilter
    const matchSearch = !search || f.original_filename.toLowerCase().includes(search.toLowerCase()) ||
      f.project_name?.toLowerCase().includes(search.toLowerCase())
    return matchStatus && matchSearch
  })

  const counts = files.reduce((acc, f) => {
    acc[f.status] = (acc[f.status] || 0) + 1
    return acc
  }, {})

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">History</h1>
        <p className="text-gray-500 mt-1">All uploaded files across every project.</p>
      </div>

      {/* summary stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total',      value: files.length,            color: 'bg-gray-100 text-gray-700' },
          { label: 'Completed',  value: counts.completed  || 0,  color: 'bg-green-100 text-green-700' },
          { label: 'Processing', value: (counts.processing || 0) + (counts.pending || 0), color: 'bg-blue-100 text-blue-700' },
          { label: 'Failed',     value: counts.failed     || 0,  color: 'bg-red-100 text-red-700' },
        ].map(({ label, value, color }) => (
          <div key={label} className="card p-4 flex items-center gap-3">
            <span className={`text-2xl font-bold ${color.split(' ')[1]}`}>{value}</span>
            <span className="text-sm text-gray-500">{label}</span>
          </div>
        ))}
      </div>

      {/* filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            className="input pl-9 w-full"
            type="text"
            placeholder="Search by filename or project…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex gap-1 flex-wrap">
          {STATUS_FILTERS.map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium capitalize transition-colors
                ${statusFilter === s ? 'bg-blue-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* table */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="divide-y divide-gray-100">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-14 px-6 py-3 flex items-center gap-4 animate-pulse">
                <div className="h-4 bg-gray-100 rounded w-1/3" />
                <div className="h-4 bg-gray-100 rounded w-1/5 ml-auto" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-gray-400">
            <svg className="w-10 h-10 mx-auto mb-3 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
            </svg>
            <p className="text-sm">{search || statusFilter !== 'all' ? 'No files match your filter.' : 'No files uploaded yet.'}</p>
            {!search && statusFilter === 'all' && (
              <Link to="/upload" className="mt-3 inline-block btn-primary text-sm">Upload your first file</Link>
            )}
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50 text-left text-xs uppercase tracking-wider text-gray-500">
                <th className="px-6 py-3">File</th>
                <th className="px-6 py-3 hidden md:table-cell">Project</th>
                <th className="px-6 py-3 hidden sm:table-cell">Duration</th>
                <th className="px-6 py-3 hidden sm:table-cell">Size</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3 hidden lg:table-cell">Uploaded</th>
                <th className="px-6 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map((f) => (
                <tr key={f.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4 max-w-xs">
                    <Link to={`/transcript/${f.id}`} className="font-medium text-gray-900 hover:text-blue-600 truncate block">
                      {f.original_filename}
                    </Link>
                  </td>
                  <td className="px-6 py-4 text-gray-500 hidden md:table-cell">
                    <Link to={`/projects/${f.project}`} className="hover:text-blue-600">{f.project_name}</Link>
                  </td>
                  <td className="px-6 py-4 text-gray-500 hidden sm:table-cell">{f.duration_formatted}</td>
                  <td className="px-6 py-4 text-gray-500 hidden sm:table-cell">{formatBytes(f.file_size)}</td>
                  <td className="px-6 py-4"><StatusBadge status={f.status} /></td>
                  <td className="px-6 py-4 text-gray-400 text-xs hidden lg:table-cell">{formatDate(f.uploaded_at)}</td>
                  <td className="px-6 py-4 text-right">
                    {f.status !== 'failed' && (
                      <Link to={`/transcript/${f.id}`} className="text-xs text-blue-600 hover:underline font-medium">
                        {f.status === 'completed' ? 'View' : 'Track'}
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {filtered.length > 0 && (
        <p className="text-xs text-gray-400 text-right">
          Showing {filtered.length} of {files.length} file{files.length !== 1 ? 's' : ''}
        </p>
      )}
    </div>
  )
}
