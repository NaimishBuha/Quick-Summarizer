import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import { HiClipboard, HiCheck, HiDownload, HiLightBulb, HiTag, HiChartBar, HiDocumentDownload, HiChatAlt2 } from 'react-icons/hi'
import toast from 'react-hot-toast'
import Badge from '../ui/Badge'
import Button from '../ui/Button'
import { exportSummaryAsPdf } from '../../services/summarizer'
import styles from './SummaryResult.module.css'

export default function SummaryResult({ result, onTranslate, onOpenChat }) {
  const [copied, setCopied] = useState(false)
  const [translating, setTranslating] = useState(false)
  const [exportingPdf, setExportingPdf] = useState(false)
  const [activeTab, setActiveTab] = useState('summary')

  const LANGS = [
    { code: 'es', label: 'Spanish' }, { code: 'fr', label: 'French' },
    { code: 'de', label: 'German' }, { code: 'hi', label: 'Hindi' },
    { code: 'pt', label: 'Portuguese' }, { code: 'zh-cn', label: 'Chinese' },
    { code: 'ar', label: 'Arabic' }, { code: 'ja', label: 'Japanese' },
  ]

  const copy = async () => {
    await navigator.clipboard.writeText(result.summary)
    setCopied(true)
    toast.success('Copied to clipboard')
    setTimeout(() => setCopied(false), 2000)
  }

  const downloadTxt = () => {
    const blob = new Blob([result.summary], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'summary.txt'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const downloadPdf = async () => {
    setExportingPdf(true)
    try {
      const res = await exportSummaryAsPdf({
        title: result.title || 'Quick Summarizer Export',
        summary: result.summary,
        keywords: result.keywords,
        insights: result.insights,
        stats: result.stats,
        source_type: result.source_type,
        source_ref: result.source_ref,
        mode: result.mode,
      })
      const url = URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }))
      const a = document.createElement('a')
      a.href = url
      a.download = 'summary.pdf'
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      toast.success('PDF downloaded')
    } catch (err) {
      // err.response.data is a Blob (since responseType: 'blob'), so the
      // JSON error message needs to be read out of it manually.
      let message = 'Failed to export PDF'
      if (err.response?.data instanceof Blob) {
        try {
          const text = await err.response.data.text()
          const parsed = JSON.parse(text)
          message = parsed.error || message
        } catch {
          // blob wasn't JSON — keep the generic message
        }
      }
      toast.error(message)
    } finally {
      setExportingPdf(false)
    }
  }

  const handleTranslate = async (lang) => {
    setTranslating(true)
    try { await onTranslate(lang) }
    finally { setTranslating(false) }
  }

  const { stats, keywords = [], insights = [] } = result

  const TABS = [
    { id: 'summary',  label: 'Summary',  icon: <HiChartBar /> },
    { id: 'insights', label: 'Insights', icon: <HiLightBulb /> },
    { id: 'keywords', label: 'Keywords', icon: <HiTag /> },
  ]

  return (
    <div className={`${styles.card} fade-in`}>
      {/* Stats bar */}
      {stats && (
        <div className={styles.statsBar}>
          <span className={styles.stat}><strong>{stats.word_count}</strong> words</span>
          <span className={styles.statDivider} />
          <span className={styles.stat}><strong>{stats.reading_time_minutes}</strong> min read</span>
          <span className={styles.statDivider} />
          <span className={styles.stat}><strong>{stats.compression_percent}%</strong> compressed</span>
        </div>
      )}

      {/* Tabs */}
      <div className={styles.tabs}>
        {TABS.map(tab => (
          <button
            key={tab.id}
            className={`${styles.tab} ${activeTab === tab.id ? styles.activeTab : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.icon} {tab.label}
            {tab.id === 'insights' && insights.length > 0 && (
              <Badge variant="accent" size="sm">{insights.length}</Badge>
            )}
            {tab.id === 'keywords' && keywords.length > 0 && (
              <Badge variant="accent" size="sm">{keywords.length}</Badge>
            )}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className={styles.content}>
        {activeTab === 'summary' && (
          <div className={styles.summaryText}>
            <ReactMarkdown>{result.summary}</ReactMarkdown>
          </div>
        )}

        {activeTab === 'insights' && (
          <div className={styles.insights}>
            {insights.length === 0 ? (
              <p className={styles.empty}>No insights extracted.</p>
            ) : insights.map((ins, i) => (
              <div key={i} className={styles.insightItem}>
                <span className={styles.insightNum}>{String(i + 1).padStart(2, '0')}</span>
                <p>{ins}</p>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'keywords' && (
          <div className={styles.keywords}>
            {keywords.length === 0 ? (
              <p className={styles.empty}>No keywords extracted.</p>
            ) : keywords.map((kw, i) => (
              <Badge key={i} variant="default" size="md">{kw}</Badge>
            ))}
          </div>
        )}
      </div>

      {/* Actions */}
      <div className={styles.actions}>
        <div className={styles.actionLeft}>
          <Button variant="secondary" size="sm" icon={copied ? <HiCheck /> : <HiClipboard />} onClick={copy}>
            {copied ? 'Copied!' : 'Copy'}
          </Button>
          <Button variant="secondary" size="sm" icon={<HiDownload />} onClick={downloadTxt}>
            .txt
          </Button>
          <Button
            variant="secondary" size="sm"
            icon={<HiDocumentDownload />}
            loading={exportingPdf}
            onClick={downloadPdf}
          >
            PDF
          </Button>
          {onOpenChat && (
            <Button variant="primary" size="sm" icon={<HiChatAlt2 />} onClick={onOpenChat}>
              Ask AI
            </Button>
          )}
        </div>
        <div className={styles.translate}>
          <span className={styles.translateLabel}>Translate:</span>
          <div className={styles.langGrid}>
            {LANGS.map(lang => (
              <button
                key={lang.code}
                className={styles.langBtn}
                onClick={() => handleTranslate(lang.code)}
                disabled={translating}
              >
                {lang.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
