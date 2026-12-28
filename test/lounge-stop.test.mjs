import assert from 'node:assert/strict'
import test from 'node:test'
import { Lounge } from '../lounge.js'

function setup(used = 1) {
  const round = { status: 'running', runId: 'first', speakerId: 'speaker', limit: 3, used }
  const channel = { sessionId: 'anchor', lounges: { seminar: { round } } }
  const writes = []
  const lounge = new Lounge({
    runDetached: fn => writes.push(fn),
    store: { update: async (cwd, channelId, change) => {
      assert.equal(cwd, '/work')
      assert.equal(channelId, 'channel')
      return change(channel)
    } },
  })
  const controller = new AbortController()
  lounge.live.set('anchor', { mode: 'seminar', runId: 'first', controller, cwd: '/work', channelId: 'channel', participants: ['speaker', 'lead'] })
  return { lounge, round, writes, signal: controller.signal }
}

test('stopping a participant aborts the round once and does not consume another request', async () => {
  const { lounge, round, writes, signal } = setup()
  lounge.stopSessions(new Set(['unrelated']))
  assert.equal(signal.aborted, false)
  assert.equal(writes.length, 0)
  lounge.stopSessions(new Set(['other', 'speaker', 'lead']))
  lounge.stopSessions(new Set(['anchor']))
  assert.equal(signal.aborted, true)
  assert.equal(lounge.live.size, 0)
  assert.equal(writes.length, 1)
  await writes[0]()
  assert.equal(round.status, 'paused')
  assert.equal(round.used, 1)
  assert.equal(round.runId, undefined)
  assert.equal(round.speakerId, undefined)
})

test('a delayed stop cannot overwrite a later generation or resume an exhausted round', async () => {
  const { lounge, round, writes } = setup()
  lounge.stopSessions(new Set(['anchor']))
  round.runId = 'replacement'
  await writes[0]()
  assert.equal(round.status, 'running')
  assert.equal(round.runId, 'replacement')
  const exhausted = setup(3)
  exhausted.lounge.stopSessions(new Set(['anchor']))
  await exhausted.writes[0]()
  assert.equal(exhausted.round.status, 'done')
  assert.equal(exhausted.round.used, 3)
})
