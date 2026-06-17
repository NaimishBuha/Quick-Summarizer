import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { HiSparkles, HiMail, HiLockClosed, HiUser } from 'react-icons/hi'
import { useAuth } from '../context/AuthContext'
import Button from '../components/ui/Button'
import { getErrorMessage } from '../utils/errorMessage'
import styles from './Auth.module.css'

export default function Register() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', username: '', password: '' })
  const [loading, setLoading] = useState(false)

  const set = (k, v) => setForm(p => ({ ...p, [k]: v }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.email || !form.username || !form.password) { toast.error('Fill in all fields'); return }
    if (form.password.length < 8) { toast.error('Password must be at least 8 characters'); return }
    if (!/[A-Za-z]/.test(form.password) || !/[0-9]/.test(form.password)) {
      toast.error('Password must contain at least one letter and one number')
      return
    }
    setLoading(true)
    try {
      await register(form.email, form.username, form.password)
      toast.success('Account created!')
      navigate('/dashboard')
    } catch (err) {
      toast.error(getErrorMessage(err, 'Registration failed'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <div className={styles.logo}>
          <HiSparkles className={styles.logoIcon} />
          <span>Quick<strong>Summarizer</strong></span>
        </div>
        <h1 className={styles.title}>Create your account</h1>
        <p className={styles.sub}>Start summarizing for free — no credit card needed</p>

        <form className={styles.form} onSubmit={handleSubmit}>
          <div className={styles.field}>
            <label className={styles.label}>Username</label>
            <div className={styles.inputWrap}>
              <HiUser className={styles.inputIcon} />
              <input
                className={styles.input}
                type="text"
                placeholder="yourname"
                value={form.username}
                onChange={e => set('username', e.target.value)}
                autoComplete="username"
              />
            </div>
          </div>

          <div className={styles.field}>
            <label className={styles.label}>Email</label>
            <div className={styles.inputWrap}>
              <HiMail className={styles.inputIcon} />
              <input
                className={styles.input}
                type="email"
                placeholder="you@example.com"
                value={form.email}
                onChange={e => set('email', e.target.value)}
                autoComplete="email"
              />
            </div>
          </div>

          <div className={styles.field}>
            <label className={styles.label}>Password</label>
            <div className={styles.inputWrap}>
              <HiLockClosed className={styles.inputIcon} />
              <input
                className={styles.input}
                type="password"
                placeholder="Min. 8 characters, letter + number"
                value={form.password}
                onChange={e => set('password', e.target.value)}
                autoComplete="new-password"
              />
            </div>
          </div>

          <Button type="submit" variant="primary" size="lg" fullWidth loading={loading}>
            Create account
          </Button>
        </form>

        <p className={styles.footer}>
          Already have an account?{' '}
          <Link to="/login" className={styles.footerLink}>Sign in</Link>
        </p>
      </div>
    </div>
  )
}
