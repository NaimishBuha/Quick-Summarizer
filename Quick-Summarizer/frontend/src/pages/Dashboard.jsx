import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { HiPlay, HiDocument, HiLink, HiChartBar, HiClock, HiSparkles } from 'react-icons/hi'
import { useAuth } from '../context/AuthContext'
import { getDashboard } from '../services/summarizer'
import Badge from '../components/ui/Badge'
import styles from './Dashboard.module.css'

const SOURCE_META = {
  youtube: { label: 'YouTube', icon: <HiPlay />, variant: 'youtube' },
  pdf:     { label: 'PDF',     icon: <HiDocument />, variant: 'pdf' },
  url:     { label: 'Article', icon: <HiLink />, variant: 'url' },
}

export default function Dashboard() {
  const { user } = useAuth()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getDashboard()
      .then(res => setData(res.data))
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  const stats = data?.stats || {}
  const recent = data?.recent_activity || []

  const STAT_CARDS = [
    { label: 'Total Summaries', value: stats.total_summaries ?? 0, icon: <HiSparkles />, color: 'accent' },
    { label: 'YouTube',         value: stats.youtube_count ?? 0,    icon: <HiPlay />,     color: 'youtube' },
    { label: 'PDFs',            value: stats.pdf_count ?? 0,         icon: <HiDocument />, color: 'pdf' },
    { label: 'Articles',        value: stats.url_count ?? 0,         icon: <HiLink />,     color: 'url' },
  ]

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        {/* Header */}
        <div className={styles.header}>
          <div>
            <h1 className={styles.title}>Dashboard</h1>
            <p className={styles.sub}>Welcome back, <strong>{user?.username}</strong></p>
          </div>
          <Link to="/" className={styles.ctaBtn}>
            <HiSparkles /> New Summary
          </Link>
        </div>

        {/* Stat cards */}
        <div className={styles.statGrid}>
          {STAT_CARDS.map(card => (
            <div key={card.label} className={`${styles.statCard} ${styles[`stat_${card.color}`]}`}>
              <div className={styles.statIcon}>{card.icon}</div>
              <div className={styles.statValue}>
                {loading ? <span className={`skeleton ${styles.skNum}`} /> : card.value}
              </div>
              <div className={styles.statLabel}>{card.label}</div>
            </div>
          ))}
        </div>

        <div className={styles.grid}>
          {/* Recent activity */}
          <div className={styles.panel}>
            <div className={styles.panelHeader}>
              <HiClock /> Recent Activity
              <Link to="/history" className={styles.viewAll}>View all</Link>
            </div>
            {loading ? (
              <div className={styles.skList}>
                {[...Array(4)].map((_, i) => (
                  <div key={i} className={`skeleton ${styles.skItem}`} />
                ))}
              </div>
            ) : recent.length === 0 ? (
              <div className={styles.empty}>
                <p>No summaries yet.</p>
                <Link to="/">Create your first summary →</Link>
              </div>
            ) : (
              <div className={styles.activityList}>
                {recent.map(item => {
                  const meta = SOURCE_META[item.source_type] || {}
                  return (
                    <Link to={`/history/${item._id}`} key={item._id} className={styles.activityItem}>
                      <span className={styles.activityIcon}>{meta.icon}</span>
                      <div className={styles.activityInfo}>
                        <p className={styles.activityTitle}>{item.title}</p>
                        <p className={styles.activityDate}>
                          {new Date(item.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                          {item.stats?.word_count && ` · ${item.stats.word_count} words`}
                        </p>
                      </div>
                      <Badge variant={meta.variant || 'default'} size="sm">{meta.label}</Badge>
                    </Link>
                  )
                })}
              </div>
            )}
          </div>

          {/* Most used feature */}
          <div className={styles.panel}>
            <div className={styles.panelHeader}>
              <HiChartBar /> Usage Breakdown
            </div>
            <div className={styles.usageList}>
              {[
                { key: 'youtube', label: 'YouTube', count: stats.youtube_count ?? 0 },
                { key: 'pdf',     label: 'PDF',     count: stats.pdf_count ?? 0 },
                { key: 'url',     label: 'Article', count: stats.url_count ?? 0 },
              ].map(item => {
                const total = (stats.total_summaries || 1)
                const pct = Math.round((item.count / total) * 100) || 0
                return (
                  <div key={item.key} className={styles.usageRow}>
                    <div className={styles.usageMeta}>
                      <span className={styles.usageLabel}>{item.label}</span>
                      <span className={styles.usageCount}>{item.count}</span>
                    </div>
                    <div className={styles.progressTrack}>
                      <div
                        className={`${styles.progressBar} ${styles[`bar_${item.key}`]}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>

            {data?.most_used_feature && (
              <div className={styles.topFeature}>
                <span className={styles.topFeatureLabel}>Most used</span>
                <Badge variant={SOURCE_META[data.most_used_feature]?.variant || 'default'} size="md">
                  {SOURCE_META[data.most_used_feature]?.label || data.most_used_feature}
                </Badge>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
