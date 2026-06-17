import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useTheme } from '../../context/ThemeContext'
import { HiSparkles, HiSun, HiMoon, HiUser, HiLogout, HiViewGrid, HiClock } from 'react-icons/hi'
import styles from './Navbar.module.css'

export default function Navbar() {
  const { user, logout } = useAuth()
  const { isDark, toggle } = useTheme()
  const location = useLocation()

  const isActive = (path) => location.pathname === path

  return (
    <nav className={styles.nav}>
      <div className={styles.inner}>
        <Link to="/" className={styles.logo}>
          <HiSparkles className={styles.logoIcon} />
          <span>Quick<strong>Summarizer</strong></span>
        </Link>

        <div className={styles.links}>
          <Link to="/" className={`${styles.link} ${isActive('/') ? styles.active : ''}`}>Summarize</Link>
          {user && (
            <>
              <Link to="/dashboard" className={`${styles.link} ${isActive('/dashboard') ? styles.active : ''}`}>
                <HiViewGrid /> Dashboard
              </Link>
              <Link to="/history" className={`${styles.link} ${isActive('/history') ? styles.active : ''}`}>
                <HiClock /> History
              </Link>
            </>
          )}
        </div>

        <div className={styles.right}>
          <button onClick={toggle} className={styles.iconBtn} aria-label="Toggle theme">
            {isDark ? <HiSun /> : <HiMoon />}
          </button>

          {user ? (
            <div className={styles.userMenu}>
              <span className={styles.username}>
                <HiUser /> {user.username}
              </span>
              <button onClick={logout} className={styles.iconBtn} title="Logout">
                <HiLogout />
              </button>
            </div>
          ) : (
            <div className={styles.authLinks}>
              <Link to="/login" className={styles.loginLink}>Log in</Link>
              <Link to="/register" className={styles.registerBtn}>Get started</Link>
            </div>
          )}
        </div>
      </div>
    </nav>
  )
}
