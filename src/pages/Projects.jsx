import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { projects as projectsApi } from '../api'

function ProjectCard({ project, onEdit, onDelete }) {
  const navigate = useNavigate()
  return (
    <div
      onClick={() => navigate(`/projects/${project.id}`)}
      className="card p-6 hover:shadow-md hover:border-blue-300 transition-all cursor-pointer group"
    >
      <div className="flex items-start justify-between">
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-semibold text-gray-900 group-hover:text-blue-600 truncate">
            {project.name}
          </h3>
          {project.description && (
            <p className="text-sm text-gray-500 mt-1 line-clamp-2">{project.description}</p>
          )}
          <p className="text-xs text-gray-400 mt-2">
            {project.file_count} file{project.file_count !== 1 ? 's' : ''} ·
            Created {new Date(project.created_at).toLocaleDateString()}
          </p>
        </div>
        <div className="ml-4 flex items-center gap-1 flex-shrink-0">
          <button
            onClick={(e) => { e.stopPropagation(); onEdit(project) }}
            className="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
            title="Edit project"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onDelete(project) }}
            className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors"
            title="Delete project"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  )
}

function ProjectForm({ initial, onSubmit, onCancel, busy }) {
  const [form, setForm] = useState({
    name: initial?.name || '',
    description: initial?.description || '',
  })
  const editing = Boolean(initial)

  return (
    <div className="card p-6">
      <h2 className="font-semibold text-gray-900 mb-4">
        {editing ? 'Edit Project' : 'Create New Project'}
      </h2>
      <form
        onSubmit={(e) => { e.preventDefault(); onSubmit(form) }}
        className="space-y-4"
      >
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Name <span className="text-red-500">*</span>
          </label>
          <input className="input" type="text" placeholder="My Project" value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })} required autoFocus />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
          <textarea className="input" rows={2} placeholder="Optional description…" value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>
        <div className="flex gap-3">
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? 'Saving…' : editing ? 'Save Changes' : 'Create Project'}
          </button>
          <button type="button" className="btn-secondary" onClick={onCancel}>Cancel</button>
        </div>
      </form>
    </div>
  )
}

export default function Projects() {
  const [projectList, setProjectList] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)   // project being edited, or null for create
  const [busy, setBusy] = useState(false)

  const load = () => {
    setLoading(true)
    projectsApi.list()
      .then(({ data }) => setProjectList(data.results ?? data))
      .catch(console.error)
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  const openCreate = () => { setEditing(null); setShowForm(true) }
  const openEdit = (project) => { setEditing(project); setShowForm(true) }

  const handleSubmit = async (form) => {
    setBusy(true)
    try {
      if (editing) {
        await projectsApi.update(editing.id, form)
      } else {
        await projectsApi.create(form)
      }
      setShowForm(false)
      setEditing(null)
      load()
    } catch (err) {
      console.error(err)
      alert('Could not save the project. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const handleDelete = async (project) => {
    if (!confirm(`Delete "${project.name}" and all its files? This cannot be undone.`)) return
    try {
      await projectsApi.delete(project.id)
      load()
    } catch (err) {
      console.error(err)
      alert('Could not delete the project.')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Projects</h1>
          <p className="text-gray-500 mt-1">Organise your audio files into projects.</p>
        </div>
        {!showForm && (
          <button className="btn-primary" onClick={openCreate}>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            New Project
          </button>
        )}
      </div>

      {showForm && (
        <ProjectForm
          initial={editing}
          onSubmit={handleSubmit}
          onCancel={() => { setShowForm(false); setEditing(null) }}
          busy={busy}
        />
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="card p-6 h-32 animate-pulse bg-gray-100" />
          ))}
        </div>
      ) : projectList.length === 0 ? (
        <div className="card p-12 text-center">
          <svg className="w-12 h-12 text-gray-300 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
          </svg>
          <p className="text-gray-500 mb-4">No projects yet. Create your first one!</p>
          <button className="btn-primary" onClick={openCreate}>Create Project</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {projectList.map((p) => (
            <ProjectCard key={p.id} project={p} onEdit={openEdit} onDelete={handleDelete} />
          ))}
        </div>
      )}
    </div>
  )
}
