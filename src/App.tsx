import { useEffect, useState, type FormEvent } from 'react'
import { Authenticator } from '@aws-amplify/ui-react'
import { generateClient } from 'aws-amplify/data'
import type { Schema } from '../amplify/data/resource'

const client = generateClient<Schema>()
type Message = Schema['Message']['type']
type Memory = Schema['Memory']['type']

// Amplify list calls are paginated; follow nextToken so nothing is silently left out.
async function listAll<T>(page: (nextToken?: string | null) => Promise<{ data: T[]; nextToken?: string | null }>) {
  const all: T[] = []
  let token: string | null | undefined
  do {
    const result = await page(token)
    all.push(...result.data)
    token = result.nextToken
  } while (token)
  return all
}

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
const todayLocal = () => new Date().toLocaleDateString('en-CA') // YYYY-MM-DD in the user's time zone
const formatDay = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { dateStyle: 'long' })

const byDate = (a: { createdAt: string }, b: { createdAt: string }) => a.createdAt.localeCompare(b.createdAt)

function errorText(errors?: { message: string }[] | null) {
  return errors?.length ? errors.map((e) => e.message).join('; ') : ''
}

function MemoryItem({ memory, onChange }: { memory: Memory; onChange: () => void }) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(memory.text)

  async function save(event: FormEvent) {
    event.preventDefault()
    await client.models.Memory.update({ id: memory.id, text })
    setEditing(false)
    onChange()
  }

  async function remove() {
    if (!window.confirm('Delete this memory?')) return
    await client.models.Memory.delete({ id: memory.id })
    onChange()
  }

  return (
    <li className="memory">
      {editing ? (
        <form onSubmit={save}>
          <label className="visually-hidden" htmlFor={`memory-${memory.id}`}>Memory</label>
          <textarea id={`memory-${memory.id}`} value={text} onChange={(e) => setText(e.target.value)} rows={2} required />
          <button type="submit">Save</button>
          <button type="button" onClick={() => { setText(memory.text); setEditing(false) }}>Cancel</button>
        </form>
      ) : (
        <p>{memory.text}</p>
      )}
      <blockquote>
        <a href={`#message-${memory.sourceMessageId}`}>“{memory.quote}”</a>
        <footer>You said this on {new Date(memory.createdAt).toLocaleDateString()}</footer>
      </blockquote>
      {!editing && (
        <div className="actions">
          <button type="button" onClick={() => setEditing(true)}>Edit</button>
          <button type="button" onClick={remove}>Delete</button>
        </div>
      )}
    </li>
  )
}

function Inner({ signOut }: { signOut?: () => void }) {
  const [conversationId, setConversationId] = useState<string>()
  const [messages, setMessages] = useState<Message[]>([])
  const [memories, setMemories] = useState<Memory[]>([])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [asOf, setAsOf] = useState(todayLocal)
  // Talking to a past date is a side conversation: it is never saved, so the past stays as it was.
  const [pastTurns, setPastTurns] = useState<{ role: 'user' | 'assistant'; content: string }[]>([])
  const isPast = asOf < todayLocal()

  async function loadMemories() {
    const data = await listAll((nextToken) => client.models.Memory.list({ nextToken }))
    setMemories([...data].sort(byDate).reverse())
  }

  useEffect(() => {
    ;(async () => {
      const conversations = await listAll((nextToken) => client.models.Conversation.list({ nextToken }))
      const latest = [...conversations].sort(byDate).at(-1)
      if (latest) {
        setConversationId(latest.id)
        const data = await listAll((nextToken) => client.models.Message.list({ filter: { conversationId: { eq: latest.id } }, nextToken }))
        setMessages([...data].sort(byDate))
      }
      await loadMemories()
    })()
  }, [])

  async function send(event: FormEvent) {
    event.preventDefault()
    const text = draft.trim()
    if (!text) return
    setBusy(true)
    setError('')
    try {
      if (isPast) {
        setPastTurns((list) => [...list, { role: 'user', content: text }])
        setDraft('')
        const { data, errors } = await client.mutations.chat({ message: text, asOf, timeZone })
        if (!data) throw new Error(errorText(errors) || 'No reply.')
        setPastTurns((list) => [...list, { role: 'assistant', content: data.reply }])
        return
      }
      let id = conversationId
      if (!id) {
        const created = await client.models.Conversation.create({ title: text.slice(0, 60) })
        if (!created.data) throw new Error(errorText(created.errors) || 'Could not start a conversation.')
        id = created.data.id
        setConversationId(id)
      }
      const history = messages.map(({ role, content }) => ({ role, content }))
      const userMessage = await client.models.Message.create({ conversationId: id, role: 'user', content: text })
      if (!userMessage.data) throw new Error(errorText(userMessage.errors) || 'Could not save your message.')
      setMessages((list) => [...list, userMessage.data!])
      setDraft('')

      const { data, errors } = await client.mutations.chat({ message: text, history: JSON.stringify(history), asOf, timeZone })
      if (!data) throw new Error(errorText(errors) || 'No reply.')
      const reply = await client.models.Message.create({ conversationId: id, role: 'assistant', content: data.reply })
      if (reply.data) setMessages((list) => [...list, reply.data!])
      await Promise.all(data.memories.map((m) => client.models.Memory.create({ ...m, sourceMessageId: userMessage.data!.id })))
      await loadMemories()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="inner">
      <header>
        <h1>Inner</h1>
        <button type="button" onClick={signOut}>Sign out</button>
      </header>
      <section className="conversation" aria-label="Conversation">
        <div className="as-of">
          <label htmlFor="as-of">Talk to you as of</label>
          <input
            id="as-of"
            type="date"
            value={asOf}
            max={todayLocal()}
            disabled={busy}
            onChange={(e) => { setAsOf(e.target.value || todayLocal()); setPastTurns([]) }}
          />
          {isPast && <button type="button" disabled={busy} onClick={() => { setAsOf(todayLocal()); setPastTurns([]) }}>Back to today</button>}
        </div>
        {isPast && (
          <p className="past-notice" role="status">
            Talking to you as of {formatDay(asOf)}. Your past self knows only what you had said by the end of that day. This exchange is not saved and adds no memories.
          </p>
        )}
        <ol>
          {isPast
            ? pastTurns.map((m, i) => <li key={i} className={`message ${m.role}`}>{m.content}</li>)
            : messages.map((m) => (
                <li key={m.id} id={`message-${m.id}`} className={`message ${m.role}`}>{m.content}</li>
              ))}
        </ol>
        <form onSubmit={send}>
          <label className="visually-hidden" htmlFor="message">Message</label>
          <textarea id="message" value={draft} onChange={(e) => setDraft(e.target.value)} rows={3} placeholder={isPast ? `Ask yourself on ${formatDay(asOf)}…` : 'Talk to yourself.'} required />
          <button type="submit" disabled={busy}>{busy ? 'Waiting…' : 'Send'}</button>
        </form>
        {error && <p role="alert" className="error">{error}</p>}
      </section>
      <aside className="memories" aria-label="What Inner remembers">
        <h2>What Inner remembers</h2>
        {memories.length ? (
          <ul>{memories.map((m) => <MemoryItem key={m.id} memory={m} onChange={loadMemories} />)}</ul>
        ) : (
          <p className="empty">Nothing yet. Memories appear here, each with the words they came from.</p>
        )}
      </aside>
    </div>
  )
}

export default function App() {
  return (
    <Authenticator hideSignUp>
      {({ signOut }) => <Inner signOut={signOut} />}
    </Authenticator>
  )
}
