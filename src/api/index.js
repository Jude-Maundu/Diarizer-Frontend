import api from './axios'

export const projects = {
  list: () => api.get('/projects/'),
  create: (data) => api.post('/projects/', data),
  get: (id) => api.get(`/projects/${id}/`),
  update: (id, data) => api.patch(`/projects/${id}/`, data),
  delete: (id) => api.delete(`/projects/${id}/`),
}

export const audioFiles = {
  list: (params) => api.get('/audio-files/', { params }),
  upload: (formData, onProgress) => api.post('/audio-files/upload/', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (e) => {
      if (onProgress && e.total) {
        onProgress(Math.round((e.loaded * 100) / e.total))
      }
    },
  }),
  get: (id) => api.get(`/audio-files/${id}/`),
  delete: (id) => api.delete(`/audio-files/${id}/`),
  share: (id) => api.post(`/audio-files/${id}/share/`),
  unshare: (id) => api.delete(`/audio-files/${id}/share/`),
  public: (token) => api.get(`/audio-files/public/${token}/`),
}

export const jobs = {
  get: (id) => api.get(`/jobs/${id}/`),
  cancel: (id) => api.post(`/jobs/${id}/cancel/`),
}

export const transcripts = {
  get: (audioFileId) => api.get(`/transcripts/${audioFileId}/`),
  search: (audioFileId, q) => api.get(`/transcripts/${audioFileId}/search/`, { params: { q } }),
  globalSearch: (q) => api.get('/transcripts/search/', { params: { q } }),
  updateSegment: (segmentId, data) => api.patch(`/transcripts/segment/${segmentId}/`, data),
  chat: (audioFileId, question) => api.post(`/transcripts/${audioFileId}/chat/`, { question }),
}

export const summaries = {
  get: (audioFileId) => api.get(`/summaries/${audioFileId}/`),
}

export const exports_ = {
  list: (params) => api.get('/exports/', { params }),
  create: (data) => api.post('/exports/create/', data),
  download: (id) => api.get(`/exports/${id}/download/`, { responseType: 'blob' }),
}

export const notifications = {
  list: () => api.get('/notifications/'),
  markRead: (id) => api.post(`/notifications/${id}/read/`),
  markAllRead: () => api.post('/notifications/mark-all-read/'),
}

export const analytics = {
  dashboard: () => api.get('/analytics/dashboard/'),
}

export const speakers = {
  list: (audioFileId) => api.get(`/speakers/audio-file/${audioFileId}/`),
  update: (id, data) => api.patch(`/speakers/${id}/`, data),
}
