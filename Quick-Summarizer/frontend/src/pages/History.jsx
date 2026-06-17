import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { HiSearch, HiPlay, HiDocument, HiLink, HiTrash, HiEye } from 'react-icons/hi'
import toast from 'react-hot-toast'
import { getHistory, deleteSummary } from '../services/summarizer'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'
import { getErrorMessage } from '../utils/errorMessage'
import styles from './History.module.css'

const SOURCE_META = {
  youtube: { label: 'YouTube', icon: <HiPlay />, variant: 'youtube' },
  pdf:     { label: 'PDF',     icon: <HiDocument />, variant: 'pdf' },
  url:     { label: 'Article', icon: <HiLink />, variant: 'url' },
}

const FILTERS = [
  { value: '',        label: 'All' },
  { value: 'youtube', label: 'YouTube' },
  { value: 'pdf',     label: 'PDF' },
  { value: 'url',     label: 'Articles' },
]

export default function History() {
  const [summaries, setSummaries] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [deleting, setDeleting] = useState(null)
  const [debouncedSearch, setDebouncedSearch] = useState('')

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 400)
    return () => clearTimeout(t)
  }, [search])

  // Reset to page 1 when search or filter changes
  useEffect(() => { setPage(1) }, [debouncedSearch, filter])

  // Load data
  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true)
      try {
        const res = await getHistory(page, debouncedSearch, filter)
        if (!cancelled) {
          setSummaries(res.data.summaries)
          setTotalPages(res.data.pages)
        }
      } catch (err) {
        if (!cancelled) toast.error(getErrorMessage(err, 'Failed to load history'))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [page, debouncedSearch, filter])

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this summary?')) return
    setDeleting(id)
    try {
      await deleteSummary(id)
      setSummaries(prev => prev.filter(s => s._id !== id))
      toast.success('Deleted')
    } catch (err) {
      toast.error(getErrorMessage(err, 'Delete failed'))
    } finally {
      setDeleting(null)
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <div className={styles.header}>
          <h1 className={styles.title}>Summary History</h1>
          <Link to="/" className={styles.ctaBtn}>+ New Summary</Link>
        </div>

        {/* Search + filter */}
        <div className={styles.toolbar}>
          <div className={styles.searchWrap}>
            <HiSearch className={styles.searchIcon} />
            <input
              className={styles.searchInput}
              type="text"
              placeholder="Search summaries…"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <div className={styles.filters}>
            {FILTERS.map(f => (
              <button
                key={f.value}
                className={`${styles.filterBtn} ${filter === f.value ? styles.activeFilter : ''}`}
                onClick={() => { setFilter(f.value); setPage(1) }}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* List */}
        {loading ? (
          <div className={styles.skList}>
            {[...Array(5)].map((_, i) => (
              <div key={i} className={`skeleton ${styles.skItem}`} />
            ))}
          </div>
        ) : summaries.length === 0 ? (
          <div className={styles.empty}>
            <p className={styles.emptyTitle}>No summaries found</p>
            <p className={styles.emptyText}>
              {search || filter ? 'Try a different search or filter.' : 'Create your first summary to see it here.'}
            </p>
            <Link to="/">Start summarizing →</Link>
          </div>
        ) : (
          <div className={styles.list}>
            {summaries.map(item => {
              const meta = SOURCE_META[item.source_type] || {}
              return (
                <div key={item._id} className={styles.item}>
                  <span className={styles.itemIcon}>{meta.icon}</span>
                  <div className={styles.itemInfo}>
                    <p className={styles.itemTitle}>{item.title}</p>
                    <p className={styles.itemMeta}>
                      {new Date(item.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}
                      {item.stats?.word_count && ` · ${item.stats.word_count} words`}
                      {item.stats?.reading_time_minutes && ` · ${item.stats.reading_time_minutes} min read`}
                    </p>
                  </div>
                  <div className={styles.itemRight}>
                    <Badge variant={meta.variant || 'default'} size="sm">{meta.label}</Badge>
                    <Link to={`/history/${item._id}`} className={styles.viewBtn}>
                      <HiEye />
                    </Link>
                    <button
                      className={styles.deleteBtn}
                      onClick={() => handleDelete(item._id)}
                      disabled={deleting === item._id}
                    >
                      <HiTrash />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className={styles.pagination}>
            <Button variant="secondary" size="sm" onClick={() => setPage(p => p - 1)} disabled={page === 1}>
              ← Previous
            </Button>
            <span className={styles.pageInfo}>Page {page} of {totalPages}</span>
            <Button variant="secondary" size="sm" onClick={() => setPage(p => p + 1)} disabled={page >= totalPages}>
              Next →
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
