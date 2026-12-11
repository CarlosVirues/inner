import { useEffect, useState, type FormEvent } from 'react'
import { flushSync } from 'react-dom'
import { Authenticator } from '@aws-amplify/ui-react'
import { signOut as signOutLocally } from 'aws-amplify/auth'
import { generateClient } from 'aws-amplify/data'
import type { Schema } from '../amplify/data/resource'
import { friendlyError } from './errors'

const client = generateClient<Schema>()
type Message = Schema['Message']['type']
type Memory = Schema['Memory']['type']
type Receipt = Schema['DeleteReceipt']['type']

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
// The app is in English, so dates are too, whatever the browser's language.
const formatDay = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString('en-US', { dateStyle: 'long' })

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

  const [error, setError] = useState('')

  async function remove() {
    if (!window.confirm('Delete this memory?')) return
    try {
      const { errors } = await client.models.Memory.delete({ id: memory.id })
      if (errors?.length) throw new Error(errorText(errors))
      // Read it back: a deleted memory must be gone from the database, not just hidden here.
      const { data } = await client.models.Memory.get({ id: memory.id })
      if (data) throw new Error('This memory was not deleted. Try again.')
      onChange()
    } catch (e) {
      setError(friendlyError(e))
    }
  }

  return (
    <li className="memory">
      {editing ? (
        <form onSubmit={save}>
          <label className="visually-hidden" htmlFor={`memory-${memory.id}`}>Memory</label>
          <textarea id={`memory-${memory.id}`} value={text} onChange={(e) => setText(e.target.value)} rows={2} required />
          <div className="actions">
          <button type="submit">Save</button>
          <button type="button" className="quiet" onClick={() => { setText(memory.text); setEditing(false) }}>Cancel</button>
          </div>
        </form>
      ) : (
        <p>{memory.text}</p>
      )}
      <blockquote>
        <a href={`#message-${memory.sourceMessageId}`}>“{memory.quote}”</a>
        <footer>You said this on <time dateTime={memory.createdAt}>{new Date(memory.createdAt).toLocaleDateString('en-US', { dateStyle: 'long' })}</time></footer>
      </blockquote>
      {!editing && (
        <div className="actions">
          <button type="button" className="quiet" onClick={() => setEditing(true)}>Edit</button>
          <button type="button" className="quiet" onClick={remove}>Delete</button>
        </div>
      )}
      {error && <p role="alert" className="error">{error}</p>}
    </li>
  )
}

async function exportMyData() {
  const { data, errors } = await client.queries.exportMyData()
  if (data == null) throw new Error(errorText(errors) || 'Could not export your data.')
  const json = typeof data === 'string' ? data : JSON.stringify(data)
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([JSON.stringify(JSON.parse(json), null, 2)], { type: 'application/json' }))
  link.download = `inner-export-${new Date().toISOString().slice(0, 10)}.json`
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000) // revoking right away can cancel the download in some browsers
}

function YourData({ onDeleted }: { onDeleted: (receipt: Receipt) => void }) {
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (e) {
      setError(friendlyError(e))
    } finally {
      setBusy(false)
    }
  }

  // The server deletes the data, checks nothing is left, then deletes the account. It is safe to repeat after a failure.
  const deleteEverything = () => run(async () => {
    const { data, errors } = await client.mutations.deleteMyData()
    if (!data) throw new Error(`${errorText(errors) || 'Could not delete your data.'} Press Delete everything again to finish.`)
    await signOutLocally().catch(() => {}) // the account no longer exists; just clear the tokens in this browser
    onDeleted(data)
  })

  return (
    <section className="your-data" aria-label="Your data">
      <h2>Your data</h2>
      <p>Take a copy of everything Inner keeps about you, or erase it.</p>
      <button type="button" className="secondary" disabled={busy} onClick={() => run(exportMyData)}>Export my data</button>
      <form onSubmit={(e) => { e.preventDefault(); if (confirm === 'DELETE') deleteEverything() }}>
        <label htmlFor="confirm-delete">Delete your conversations, messages, memories and account for good. Type DELETE to confirm.</label>
        <input id="confirm-delete" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
        <button type="submit" className="danger" disabled={busy || confirm !== 'DELETE'}>{busy ? 'Working…' : 'Delete everything'}</button>
      </form>
      {error && <p role="alert" className="error">{error}</p>}
    </section>
  )
}

function DeletedReceipt({ receipt }: { receipt: Receipt }) {
  return (
    <main className="receipt">
      <p className="wordmark" aria-hidden="true">Inner</p>
      <h1>Everything is deleted</h1>
      <p>Deleted at <time dateTime={receipt.deletedAt}>{new Date(receipt.deletedAt).toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'medium' })}</time>:</p>
      <ul>
        <li>{receipt.conversations} conversations</li>
        <li>{receipt.messages} messages</li>
        <li>{receipt.memories} memories</li>
        <li>{receipt.usageCounters} daily usage counters</li>
        <li>Your account</li>
      </ul>
      <p>We read your data again after deleting it and found nothing left.</p>
    </main>
  )
}

function Inner({ signOut, onDeleted }: { signOut?: () => void; onDeleted: (receipt: Receipt) => void }) {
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
  // On narrow screens the conversation and the memories are two tabs; on wide screens both show.
  const [tab, setTab] = useState<'talk' | 'remembers'>('talk')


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
        const { data, errors } = await client.mutations.chat({ message: text, asOf, timeZone })
        if (!data) throw new Error(errorText(errors) || 'No reply.')
        setPastTurns((list) => [...list, { role: 'user', content: text }, { role: 'assistant', content: data.reply }])
        setDraft('')
        return
      }
      // Ask Claude first: if it fails (offline, limit, down, refusal) nothing is saved and the text stays in the box.
      const history = messages.map(({ role, content }) => ({ role, content }))
      const { data, errors } = await client.mutations.chat({ message: text, history: JSON.stringify(history), asOf, timeZone })
      if (!data) throw new Error(errorText(errors) || 'No reply.')

      let id = conversationId
      if (!id) {
        const created = await client.models.Conversation.create({ title: text.slice(0, 60) })
        if (!created.data) throw new Error(errorText(created.errors) || 'Could not start a conversation.')
        id = created.data.id
        setConversationId(id)
      }
      const userMessage = await client.models.Message.create({ conversationId: id, role: 'user', content: text })
      if (!userMessage.data) throw new Error(errorText(userMessage.errors) || 'Could not save your message.')
      setMessages((list) => [...list, userMessage.data!])
      setDraft('')
      const reply = await client.models.Message.create({ conversationId: id, role: 'assistant', content: data.reply })
      if (reply.data) setMessages((list) => [...list, reply.data!])
      await Promise.all(data.memories.map((m) => client.models.Memory.create({ ...m, sourceMessageId: userMessage.data!.id })))
      await loadMemories()
    } catch (e) {
      setError(friendlyError(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={`inner${isPast ? ' past' : ''}`} data-tab={tab}>
      <header>
        <h1 className="wordmark">Inner</h1>
        <a href="mailto:carlos@epifania.ai?subject=Inner%20feedback">Send feedback</a>
        <button type="button" className="quiet" onClick={signOut}>Sign out</button>
      </header>
      {/* Plain toggle buttons, not ARIA tabs: on wide screens both sections show and these are hidden. */}
      <nav className="tabs" aria-label="Show">
        <button type="button" aria-controls="panel-talk" aria-pressed={tab === 'talk'} onClick={() => setTab('talk')}>Talk</button>
        <button type="button" aria-controls="panel-remembers" aria-pressed={tab === 'remembers'} onClick={() => setTab('remembers')}>
          Remembers <span className="count">{memories.length}</span>
        </button>
      </nav>
      <section className="conversation" id="panel-talk" aria-label="Conversation">
        <div className="as-of">
          <label htmlFor="as-of">Talk to you as of</label>
          {/* The native picker shows dates in the browser's language; the English date is drawn over it. Keyboard focus shows the native segments, so you can see which part you are editing. */}
          <span className="date-field">
            <input
              id="as-of"
              type="date"
              value={asOf}
              max={todayLocal()}
              disabled={busy}
              onPointerDown={(e) => { e.currentTarget.dataset.pointer = '' }}
              onBlur={(e) => { delete e.currentTarget.dataset.pointer }}
              onKeyDown={(e) => { delete e.currentTarget.dataset.pointer }}
              onClick={(e) => { try { e.currentTarget.showPicker() } catch { /* older browsers open it themselves */ } }}
              onChange={(e) => { setAsOf(e.target.value || todayLocal()); setPastTurns([]) }}
            />
            <span className="date-text" aria-hidden="true">{formatDay(asOf)}</span>
          </span>
          {isPast && <button type="button" disabled={busy} onClick={() => { setAsOf(todayLocal()); setPastTurns([]) }}>Back to today</button>}
        </div>
        {isPast && (
          <p className="past-notice" role="status">
            Talking to you as of {formatDay(asOf)}. Your past self knows only what you had said by the end of that day. This exchange is not saved and adds no memories.
          </p>
        )}
        <ol className="messages">
          {isPast
            ? pastTurns.map((m, i) => (
                <li key={i} className={`message ${m.role}`}>
                  {m.role === 'assistant' && <span className="from-past">You, on {formatDay(asOf)}</span>}
                  {m.content}
                </li>
              ))
            : messages.map((m) => (
                <li key={m.id} id={`message-${m.id}`} className={`message ${m.role}`}>{m.content}</li>
              ))}
        </ol>
        <form className="composer" onSubmit={send}>
          <label className="visually-hidden" htmlFor="message">Message</label>
          <textarea id="message" value={draft} onChange={(e) => setDraft(e.target.value)} rows={3} placeholder={isPast ? `Ask yourself on ${formatDay(asOf)}…` : 'Talk to yourself.'} required />
          <button type="submit" disabled={busy}>{busy ? 'Waiting…' : 'Send'}</button>
        </form>
        {error && <p role="alert" className="error">{error}</p>}
      </section>
      <aside
        className="memories"
        id="panel-remembers"
        aria-label="What Inner remembers"
        // A quote links to its message: show the conversation before the browser follows the link, so it can scroll there.
        onClickCapture={(e) => { if ((e.target as HTMLElement).closest('a[href^="#message-"]')) flushSync(() => setTab('talk')) }}
      >
        <h2>What Inner remembers</h2>
        {memories.length ? (
          <ul>{memories.map((m) => <MemoryItem key={m.id} memory={m} onChange={loadMemories} />)}</ul>
        ) : (
          <p className="empty">Nothing yet. Memories appear here, each with the words they came from.</p>
        )}
        <YourData onDeleted={onDeleted} />
      </aside>
    </div>
  )
}

function SignInHeader() {
  return (
    <div className="sign-in-header">
      <p className="wordmark">Inner</p>
      <div className="sheets" aria-hidden="true" />
      <p>Talk to yourself. Inner listens, remembers what you said in your own words, and lets you ask who you were on any day.</p>
    </div>
  )
}

export default function App() {
  // Lives above the Authenticator: after the account is deleted the user is signed out, and the receipt must still show.
  const [receipt, setReceipt] = useState<Receipt>()
  if (receipt) return <DeletedReceipt receipt={receipt} />
  return (
    <Authenticator hideSignUp components={{ Header: SignInHeader }}>
      {({ signOut }) => <Inner signOut={signOut} onDeleted={setReceipt} />}
    </Authenticator>
  )
}
