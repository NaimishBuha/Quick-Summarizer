import { useState, useEffect, useRef } from 'react'
import { HiX, HiPaperAirplane, HiTrash, HiChatAlt2 } from 'react-icons/hi'
import toast from 'react-hot-toast'
import { getChatHistory, sendChatMessage, clearChatHistory } from '../../services/summarizer'
import Button from '../ui/Button'
import { getErrorMessage } from '../../utils/errorMessage'
import styles from './ChatPanel.module.css'

const SUGGESTED_QUESTIONS = [
  'What are the main takeaways?',
  'Can you explain this more simply?',
  'What should I do with this information?',
]

export default function ChatPanel({ summaryId, onClose }) {
  const [messages, setMessages] = useState([])
  const [loadingHistory, setLoadingHistory] = useState(true)
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [clearing, setClearing] = useState(false)
  const scrollRef = useRef(null)

  useEffect(() => {
    let cancelled = false
    getChatHistory(summaryId)
      .then(res => { if (!cancelled) setMessages(res.data.messages || []) })
      .catch(() => { if (!cancelled) toast.error('Could not load chat history') })
      .finally(() => { if (!cancelled) setLoadingHistory(false) })
    return () => { cancelled = true }
  }, [summaryId])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, sending])

  const handleSend = async (text) => {
    const question = (text ?? input).trim()
    if (!question || sending) return

    setInput('')
    setMessages(prev => [...prev, { role: 'user', content: question, created_at: new Date().toISOString() }])
    setSending(true)
    try {
      const res = await sendChatMessage(summaryId, question)
      setMessages(prev => [...prev, res.data.message])
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to get a response'))
      // Roll back the optimistic user message so the conversation doesn't
      // show an unanswered question sitting there permanently.
      setMessages(prev => prev.slice(0, -1))
    } finally {
      setSending(false)
    }
  }

  const handleClear = async () => {
    if (!window.confirm('Clear this conversation? This cannot be undone.')) return
    setClearing(true)
    try {
      await clearChatHistory(summaryId)
      setMessages([])
      toast.success('Conversation cleared')
    } catch {
      toast.error('Failed to clear conversation')
    } finally {
      setClearing(false)
    }
  }

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.panel} onClick={e => e.stopPropagation()}>
        <div className={styles.header}>
          <div className={styles.headerTitle}>
            <HiChatAlt2 /> Ask AI about this summary
          </div>
          <div className={styles.headerActions}>
            {messages.length > 0 && (
              <button className={styles.iconBtn} onClick={handleClear} disabled={clearing} title="Clear conversation">
                <HiTrash />
              </button>
            )}
            <button className={styles.iconBtn} onClick={onClose} title="Close">
              <HiX />
            </button>
          </div>
        </div>

        <div className={styles.messages} ref={scrollRef}>
          {loadingHistory ? (
            <div className={styles.loadingState}>
              <div className={`skeleton ${styles.skLine}`} style={{ width: '70%' }} />
              <div className={`skeleton ${styles.skLine}`} style={{ width: '85%' }} />
              <div className={`skeleton ${styles.skLine}`} style={{ width: '60%' }} />
            </div>
          ) : messages.length === 0 ? (
            <div className={styles.emptyState}>
              <HiChatAlt2 className={styles.emptyIcon} />
              <p className={styles.emptyTitle}>Ask anything about this summary</p>
              <p className={styles.emptyText}>The AI will answer using only the content of this summary.</p>
              <div className={styles.suggestions}>
                {SUGGESTED_QUESTIONS.map(q => (
                  <button key={q} className={styles.suggestionChip} onClick={() => handleSend(q)}>
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, i) => (
              <div key={i} className={`${styles.message} ${msg.role === 'user' ? styles.userMessage : styles.assistantMessage}`}>
                <div className={styles.bubble}>{msg.content}</div>
              </div>
            ))
          )}

          {sending && (
            <div className={`${styles.message} ${styles.assistantMessage}`}>
              <div className={`${styles.bubble} ${styles.typingBubble}`}>
                <span className={styles.dot} />
                <span className={styles.dot} />
                <span className={styles.dot} />
              </div>
            </div>
          )}
        </div>

        <div className={styles.inputBar}>
          <input
            className={styles.input}
            type="text"
            placeholder="Ask a question about this summary…"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleSend()}
            disabled={sending}
            maxLength={1000}
          />
          <Button
            variant="primary" size="md"
            icon={<HiPaperAirplane />}
            onClick={() => handleSend()}
            disabled={!input.trim()}
            loading={sending}
          >
            Send
          </Button>
        </div>
      </div>
    </div>
  )
}
