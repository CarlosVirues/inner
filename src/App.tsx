import { useState, type FormEvent } from 'react'
import { Authenticator } from '@aws-amplify/ui-react'
import { generateClient } from 'aws-amplify/data'
import type { Schema } from '../amplify/data/resource'

const client = generateClient<Schema>()

// Week 1 test surface: one message in, Claude's reply out. The real conversation UI comes later.
function ChatTest() {
  const [message, setMessage] = useState('')
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState(false)

  async function send(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setReply('')
    const { data, errors } = await client.queries.chat({ message })
    setReply(errors?.length ? `Error: ${errors.map((e) => e.message).join('; ')}` : (data ?? ''))
    setBusy(false)
  }

  return (
    <form onSubmit={send} className="chat-test">
      <label htmlFor="message">Message</label>
      <textarea id="message" value={message} onChange={(e) => setMessage(e.target.value)} rows={4} required />
      <button type="submit" disabled={busy}>{busy ? 'Waiting…' : 'Send'}</button>
      <output aria-live="polite">{reply}</output>
    </form>
  )
}

export default function App() {
  return (
    <main>
      <h1>Inner</h1>
      <p>Talk to yourself.</p>
      <Authenticator hideSignUp>
        {({ signOut }) => (
          <>
            <ChatTest />
            <button type="button" onClick={signOut}>Sign out</button>
          </>
        )}
      </Authenticator>
    </main>
  )
}
