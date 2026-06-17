import api from './api'
import { withCache, invalidateCache } from './cache'

export const summarizeYouTube = (url, length, mode, language) =>
  api.post('/summarize/youtube', { url, length, mode, language })
    .finally(() => invalidateCache('dashboard'))

export const summarizePDF = (file, length, mode, language) => {
  const form = new FormData()
  form.append('pdf', file)
  form.append('length', length)
  form.append('mode', mode)
  form.append('language', language)
  return api.post('/summarize/pdf', form, { headers: { 'Content-Type': 'multipart/form-data' } })
    .finally(() => invalidateCache('dashboard'))
}

export const summarizeURL = (url, length, mode, language) =>
  api.post('/summarize/url', { url, length, mode, language })
    .finally(() => invalidateCache('dashboard'))

export const translateText = (text, lang) =>
  api.post('/summarize/translate', { text, lang })

export const getHistory = (page = 1, search = '', type = '') =>
  api.get('/history/', { params: { page, search, type } })

export const getSummary = (id) => api.get(`/history/${id}`)

export const deleteSummary = (id) => {
  invalidateCache('dashboard')
  return api.delete(`/history/${id}`)
}

export const getDashboard = () =>
  withCache('dashboard', () => api.get('/analytics/dashboard'), 30_000)

// PDF export — for an unsaved summary (e.g. from the Home page)
export const exportSummaryAsPdf = (payload) =>
  api.post('/summarize/export-pdf', payload, { responseType: 'blob' })

// PDF export — for a summary already saved to history
export const exportSavedSummaryAsPdf = (summaryId) =>
  api.get(`/history/${summaryId}/export`, { responseType: 'blob' })

// AI Chat with a saved summary
export const getChatHistory = (summaryId) =>
  api.get(`/chat/${summaryId}/messages`)

export const sendChatMessage = (summaryId, message) =>
  api.post(`/chat/${summaryId}/messages`, { message })

export const clearChatHistory = (summaryId) =>
  api.delete(`/chat/${summaryId}/messages`)
