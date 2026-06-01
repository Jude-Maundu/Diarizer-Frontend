import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/Layout'

import Dashboard from './pages/Dashboard'
import Projects from './pages/Projects'
import ProjectDetail from './pages/ProjectDetail'
import Upload from './pages/Upload'
import TranscriptViewer from './pages/TranscriptViewer'
import History from './pages/History'
import Search from './pages/Search'
import PublicTranscript from './pages/PublicTranscript'
import NotFound from './pages/NotFound'

export default function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />

        {/* Public, no layout/auth */}
        <Route path="/share/:token" element={<PublicTranscript />} />

        <Route path="/dashboard" element={<Layout><Dashboard /></Layout>} />
        <Route path="/projects" element={<Layout><Projects /></Layout>} />
        <Route path="/projects/:id" element={<Layout><ProjectDetail /></Layout>} />
        <Route path="/upload" element={<Layout><Upload /></Layout>} />
        <Route path="/transcript/:id" element={<Layout><TranscriptViewer /></Layout>} />
        <Route path="/history" element={<Layout><History /></Layout>} />
        <Route path="/search" element={<Layout><Search /></Layout>} />

        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  )
}
