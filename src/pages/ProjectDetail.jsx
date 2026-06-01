import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { projects as projectsApi, audioFiles } from '../api'
import StatusBadge from '../components/StatusBadge'
import ProcessingStatus from '../components/ProcessingStatus'

export default function ProjectDetail() {
  const { id } = useParams()
  const [project, setProject] = useState(null)
  const [files, setFiles] = useState([])
  const [loading, setLoading] = useState(true)

  const load = () => {
    Promise.all([
      projectsApi.get(id),
      audioFiles.list({ project: id }),
    ])
      .then(([{ data: proj }, { data: filesData }]) => {
        setProject(proj)
        setFiles(filesData.results ?? filesData)
      })
      .catch(console.error)
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [id])

  const handleDelete = async (fileId) => {
    if (!confirm('Delete this file?')) return
    await audioFiles.delete(fileId)
    setFiles((prev) => prev.filter((f) => f.id !== fileId))
  }

  if (loading) return (
    <div className="space-y-4">
      <div className="h-8 w-48 bg-gray-200 rounded animate-pulse" />
      <div className="h-64 bg-gray-100 rounded-xl animate-pulse" />
    </div>
  )

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-sm text-gray-500">
        <Link to="/projects" className="hover:text-blue-600">Projects</Link>
        <span>/</span>
        <span className="text-gray-900 font-medium">{project?.name}</span>
      </div>

      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{project?.name}</h1>
          {project?.description && <p className="text-gray-500 mt-1">{project.description}</p>}
        </div>
        <Link to={`/upload?project=${id}`} className="btn-primary">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
          </svg>
          Upload File
        </Link>
      </div>

      <div className="card">
        {files.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-gray-400">No files in this project yet.</p>
            <Link to={`/upload?project=${id}`} className="mt-3 inline-block btn-primary">Upload a file</Link>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50 text-left text-xs uppercase tracking-wider text-gray-500">
                <th className="px-6 py-3">File</th>
                <th className="px-6 py-3">Duration</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Uploaded</th>
                <th className="px-6 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {files.map((f) => (
                <tr key={f.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 font-medium text-gray-900 max-w-xs">
                    <Link to={`/transcript/${f.id}`} className="truncate block hover:text-blue-600 transition-colors">
                      {f.original_filename}
                    </Link>
                    <p className="text-xs text-gray-400">{(f.file_size / 1024 / 1024).toFixed(1)} MB</p>
                  </td>
                  <td className="px-6 py-4 text-gray-600">{f.duration_formatted}</td>
                  <td className="px-6 py-4">
                    {(f.status === 'processing' || f.status === 'pending') ? (
                      <ProcessingStatus fileId={f.id} initialStatus={f.job_status || 'queued'} initialProgress={f.job_progress} onComplete={load} />
                    ) : (
                      <StatusBadge status={f.status} />
                    )}
                  </td>
                  <td className="px-6 py-4 text-gray-500 text-xs">{new Date(f.uploaded_at).toLocaleString()}</td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3 justify-end">
                      {f.status !== 'failed' && (
                        <Link to={`/transcript/${f.id}`} className="text-blue-600 hover:underline text-xs font-medium">
                          {f.status === 'completed' ? 'Transcript' : 'View'}
                        </Link>
                      )}
                      <button onClick={() => handleDelete(f.id)} className="text-gray-400 hover:text-red-500 transition-colors">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
