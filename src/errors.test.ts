import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CLAUDE_DOWN, REFUSED } from '../amplify/functions/chat/chat'
import { friendlyError, OFFLINE } from './errors'

test('error states the UI shows', () => {
  assert.equal(friendlyError(new Error('anything'), false), OFFLINE, 'browser offline')
  assert.equal(friendlyError(new TypeError('Failed to fetch')), OFFLINE, 'request never reached the server')
  assert.equal(friendlyError(new Error('Network error')), OFFLINE)
  const limit = 'Daily limit of 50 messages reached. Try again tomorrow.'
  for (const server of [limit, CLAUDE_DOWN, REFUSED]) assert.equal(friendlyError(new Error(server)), server)
  assert.equal(friendlyError(new Error('')), 'Something went wrong. Try again.')
})
