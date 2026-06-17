import styles from './SummaryControls.module.css'

const LENGTHS = [
  { value: 'short',   label: 'Short',    desc: '2-3 sentences' },
  { value: 'medium',  label: 'Medium',   desc: '1-2 paragraphs' },
  { value: 'detailed',label: 'Detailed', desc: 'Full breakdown' },
  { value: 'bullets', label: 'Bullets',  desc: 'Bullet points' },
]

const MODES = [
  { value: 'general',   label: 'General' },
  { value: 'executive', label: 'Executive' },
  { value: 'study',     label: 'Study Notes' },
  { value: 'blog',      label: 'Blog Post' },
  { value: 'meeting',   label: 'Meeting Notes' },
  { value: 'research',  label: 'Research Paper' },
]

const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Spanish' },
  { code: 'fr', label: 'French' },
  { code: 'de', label: 'German' },
  { code: 'hi', label: 'Hindi' },
  { code: 'pt', label: 'Portuguese' },
  { code: 'zh-cn', label: 'Chinese' },
  { code: 'ar', label: 'Arabic' },
  { code: 'ja', label: 'Japanese' },
]

export default function SummaryControls({ length, mode, language, onChange }) {
  return (
    <div className={styles.controls}>
      {/* Length */}
      <div className={styles.group}>
        <label className={styles.label}>Summary Length</label>
        <div className={styles.pills}>
          {LENGTHS.map(l => (
            <button
              key={l.value}
              className={`${styles.pill} ${length === l.value ? styles.active : ''}`}
              onClick={() => onChange('length', l.value)}
              type="button"
            >
              <span className={styles.pillLabel}>{l.label}</span>
              <span className={styles.pillDesc}>{l.desc}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Mode */}
      <div className={styles.group}>
        <label className={styles.label}>AI Mode</label>
        <div className={styles.modeGrid}>
          {MODES.map(m => (
            <button
              key={m.value}
              className={`${styles.modePill} ${mode === m.value ? styles.active : ''}`}
              onClick={() => onChange('mode', m.value)}
              type="button"
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Language */}
      <div className={styles.group}>
        <label className={styles.label}>Output Language</label>
        <select
          className={styles.select}
          value={language}
          onChange={e => onChange('language', e.target.value)}
        >
          {LANGUAGES.map(l => (
            <option key={l.code} value={l.code}>{l.label}</option>
          ))}
        </select>
      </div>
    </div>
  )
}
