import { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import toast from 'react-hot-toast'
import { HiPlay, HiDocument, HiLink, HiUpload } from 'react-icons/hi'
import Button from '../components/ui/Button'
import SummaryControls from '../components/features/SummaryControls'
import SummaryResult from '../components/features/SummaryResult'
import { summarizeYouTube, summarizePDF, summarizeURL, translateText } from '../services/summarizer'
import { getErrorMessage } from '../utils/errorMessage'
import styles from './Home.module.css'

const TABS = [
  { id: 'youtube', label: 'YouTube', icon: <HiPlay /> },
  { id: 'pdf',     label: 'PDF',     icon: <HiDocument /> },
  { id: 'url',     label: 'Article', icon: <HiLink /> },
]

export default function Home() {
  const [tab, setTab] = useState('youtube')
  const [url, setUrl] = useState('')
  const [file, setFile] = useState(null)
  const [controls, setControls] = useState({ length: 'medium', mode: 'general', language: 'en' })
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)

  const onDrop = useCallback(accepted => {
    if (accepted[0]) setFile(accepted[0])
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop, accept: { 'application/pdf': ['.pdf'] }, multiple: false,
  })

  const handleControl = (key, val) => setControls(prev => ({ ...prev, [key]: val }))

  const handleSubmit = async () => {
    setResult(null)
    setLoading(true)
    try {
      let res
      const { length, mode, language } = controls
      if (tab === 'youtube') {
        if (!url.trim()) { toast.error('Enter a YouTube URL'); return }
        res = await summarizeYouTube(url, length, mode, language)
      } else if (tab === 'pdf') {
        if (!file) { toast.error('Upload a PDF file'); return }
        res = await summarizePDF(file, length, mode, language)
      } else {
        if (!url.trim()) { toast.error('Enter an article URL'); return }
        res = await summarizeURL(url, length, mode, language)
      }
      setResult(res.data)
      toast.success('Summary generated!')
    } catch (err) {
      toast.error(getErrorMessage(err, 'Something went wrong'))
    } finally {
      setLoading(false)
    }
  }

  const handleTranslate = async (lang) => {
    if (!result) return
    try {
      const res = await translateText(result.summary, lang)
      setResult(prev => ({ ...prev, summary: res.data.translated_text }))
      toast.success('Translated!')
    } catch {
      toast.error('Translation failed')
    }
  }

  return (
    <div className={styles.page}>
      {/* Hero */}
      <div className={styles.hero}>
        <div className={styles.heroBadge}>AI-Powered Summarization</div>
        <h1 className={styles.heroTitle}>
          Summarize anything<br />
          <span className={styles.heroAccent}>in seconds</span>
        </h1>
        <p className={styles.heroSub}>
          YouTube videos, PDFs, and web articles — distilled into clear, actionable summaries.
        </p>
      </div>

      <div className={styles.container}>
        {/* Source Tabs */}
        <div className={styles.tabRow}>
          {TABS.map(t => (
            <button
              key={t.id}
              className={`${styles.tabBtn} ${tab === t.id ? styles.activeTab : ''}`}
              onClick={() => { setTab(t.id); setUrl(''); setFile(null); setResult(null) }}
            >
              <span className={styles.tabIcon}>{t.icon}</span>
              {t.label}
            </button>
          ))}
        </div>

        <div className={styles.grid}>
          {/* Left: Input */}
          <div className={styles.inputCol}>
            <div className={styles.inputCard}>
              {tab === 'youtube' && (
                <>
                  <label className={styles.inputLabel}>YouTube URL</label>
                  <input
                    className={styles.input}
                    type="url"
                    placeholder="https://www.youtube.com/watch?v=..."
                    value={url}
                    onChange={e => setUrl(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleSubmit()}
                  />
                </>
              )}

              {tab === 'url' && (
                <>
                  <label className={styles.inputLabel}>Article / Website URL</label>
                  <input
                    className={styles.input}
                    type="url"
                    placeholder="https://example.com/article"
                    value={url}
                    onChange={e => setUrl(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleSubmit()}
                  />
                </>
              )}

              {tab === 'pdf' && (
                <>
                  <label className={styles.inputLabel}>Upload PDF</label>
                  <div
                    {...getRootProps()}
                    className={`${styles.dropzone} ${isDragActive ? styles.dragActive : ''} ${file ? styles.hasFile : ''}`}
                  >
                    <input {...getInputProps()} />
                    {file ? (
                      <div className={styles.fileInfo}>
                        <HiDocument className={styles.fileIcon} />
                        <div>
                          <p className={styles.fileName}>{file.name}</p>
                          <p className={styles.fileSize}>{(file.size / 1024).toFixed(1)} KB</p>
                        </div>
                        <button className={styles.removeFile} onClick={e => { e.stopPropagation(); setFile(null) }}>✕</button>
                      </div>
                    ) : (
                      <div className={styles.dropContent}>
                        <HiUpload className={styles.dropIcon} />
                        <p className={styles.dropText}>
                          {isDragActive ? 'Drop it here!' : 'Drag & drop a PDF, or click to browse'}
                        </p>
                        <p className={styles.dropHint}>Supports PDF up to 16MB</p>
                      </div>
                    )}
                  </div>
                </>
              )}

              <SummaryControls
                length={controls.length}
                mode={controls.mode}
                language={controls.language}
                onChange={handleControl}
              />

              <Button
                variant="primary"
                size="lg"
                fullWidth
                loading={loading}
                onClick={handleSubmit}
              >
                {loading ? 'Generating summary…' : 'Generate Summary'}
              </Button>
            </div>
          </div>

          {/* Right: Result */}
          <div className={styles.resultCol}>
            {loading && <LoadingSkeleton />}
            {!loading && !result && <EmptyState />}
            {!loading && result && (
              <SummaryResult result={result} onTranslate={handleTranslate} />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function LoadingSkeleton() {
  return (
    <div className={styles.skeletonCard}>
      <div className={styles.skeletonBar} />
      <div className={`skeleton ${styles.skLine}`} style={{ width: '100%', height: 14 }} />
      <div className={`skeleton ${styles.skLine}`} style={{ width: '90%', height: 14 }} />
      <div className={`skeleton ${styles.skLine}`} style={{ width: '95%', height: 14 }} />
      <div className={`skeleton ${styles.skLine}`} style={{ width: '80%', height: 14 }} />
      <div className={`skeleton ${styles.skLine}`} style={{ width: '88%', height: 14 }} />
    </div>
  )
}

function EmptyState() {
  return (
    <div className={styles.empty}>
      <div className={styles.emptyIcon}>✨</div>
      <h3 className={styles.emptyTitle}>Your summary will appear here</h3>
      <p className={styles.emptyText}>Paste a YouTube link, upload a PDF, or enter an article URL to get started.</p>
    </div>
  )
}
