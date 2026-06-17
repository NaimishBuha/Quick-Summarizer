import { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { HiArrowLeft, HiTrash } from 'react-icons/hi'
import { getSummary, deleteSummary, translateText } from '../services/summarizer'
import SummaryResult from '../components/features/SummaryResult'
import ChatPanel from '../components/features/ChatPanel'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'
import { getErrorMessage } from '../utils/errorMessage'
import styles from './SummaryDetail.module.css'

export default function SummaryDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [chatOpen, setChatOpen] = useState(false)
  const [loadError, setLoadError] = useState(null)

  useEffect(() => {
    getSummary(id)
      .then(res => setSummary(res.data))
      .catch(err => {
        if (err.response?.status === 404) {
          toast.error('Summary not found')
          navigate('/history')
        } else {
          // Network/server error — keep the user here so they can retry,
          // rather than bouncing them back to history and losing context.
          setLoadError(getErrorMessage(err, 'Failed to load this summary'))
        }
      })
      .finally(() => setLoading(false))
  }, [id, navigate])

  const handleDelete = async () => {
    if (!window.confirm('Delete this summary?')) return
    try {
      await deleteSummary(id)
      toast.success('Deleted')
      navigate('/history')
    } catch (err) {
      toast.error(getErrorMessage(err, 'Delete failed'))
    }
  }

  const handleTranslate = async (lang) => {
    if (!summary) return
    try {
      const res = await translateText(summary.summary, lang)
      setSummary(prev => ({ ...prev, summary: res.data.translated_text }))
      toast.success('Translated!')
    } catch (err) {
      toast.error(getErrorMessage(err, 'Translation failed'))
    }
  }

  if (loading) {
    return (
      <div className={styles.page}>
        <div className={styles.container}>
          <div className={`skeleton ${styles.skHeader}`} />
          <div className={`skeleton ${styles.skBody}`} />
        </div>
      </div>
    )
  }

  if (loadError) {
    return (
      <div className={styles.page}>
        <div className={styles.container}>
          <div className={styles.empty}>
            <p className={styles.emptyTitle}>Couldn't load this summary</p>
            <p className={styles.emptyText}>{loadError}</p>
            <Button variant="secondary" size="sm" onClick={() => window.location.reload()}>
              Try again
            </Button>
          </div>
        </div>
      </div>
    )
  }

  if (!summary) return null

  const SOURCE_LABELS = { youtube: 'YouTube', pdf: 'PDF', url: 'Article' }
  const SOURCE_VARIANTS = { youtube: 'youtube', pdf: 'pdf', url: 'url' }

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <div className={styles.topBar}>
          <Link to="/history" className={styles.back}>
            <HiArrowLeft /> Back to History
          </Link>
          <Button variant="danger" size="sm" icon={<HiTrash />} onClick={handleDelete}>
            Delete
          </Button>
        </div>

        <div className={styles.meta}>
          <h1 className={styles.title}>{summary.title}</h1>
          <div className={styles.metaRow}>
            <Badge variant={SOURCE_VARIANTS[summary.source_type]}>{SOURCE_LABELS[summary.source_type]}</Badge>
            <span className={styles.date}>
              {new Date(summary.created_at).toLocaleDateString('en-US', {
                year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
              })}
            </span>
            {summary.mode && summary.mode !== 'general' && (
              <Badge variant="accent">{summary.mode}</Badge>
            )}
          </div>
          {summary.source_ref && (
            <p className={styles.sourceRef}>
              Source: {summary.source_type === 'pdf' ? summary.source_ref : (
                <a href={summary.source_ref} target="_blank" rel="noopener noreferrer">
                  {summary.source_ref}
                </a>
              )}
            </p>
          )}
        </div>

        <SummaryResult result={summary} onTranslate={handleTranslate} onOpenChat={() => setChatOpen(true)} />
      </div>

      {chatOpen && (
        <ChatPanel summaryId={id} onClose={() => setChatOpen(false)} />
      )}
    </div>
  )
}
