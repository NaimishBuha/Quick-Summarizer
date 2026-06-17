import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 60000,
})

api.interceptors.request.use(config => {
  const token = localStorage.getItem('qs_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  res => res,
  err => {
    const isAuthEndpoint = err.config?.url?.includes('/auth/login') || err.config?.url?.includes('/auth/register')
    const onAuthPage = window.location.pathname === '/login' || window.location.pathname === '/register'

    if (err.response?.status === 401 && !isAuthEndpoint && !onAuthPage) {
      localStorage.removeItem('qs_token')
      localStorage.removeItem('qs_user')
      window.location.href = '/login'
    }

    // No response at all means the request never reached the server —
    // no internet, the backend is down, or it's blocked by CORS. This is a
    // meaningfully different situation from a server-returned error, so
    // give it a clearer message rather than letting every call site fall
    // through to a generic "Something went wrong".
    if (!err.response) {
      err.friendlyMessage = navigator.onLine
        ? 'Could not reach the server. It may be temporarily unavailable — please try again shortly.'
        : 'You appear to be offline. Check your connection and try again.'
    }

    return Promise.reject(err)
  }
)

export default api
