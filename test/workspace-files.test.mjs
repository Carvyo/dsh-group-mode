import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

// Exercise the actual browser helpers without loading the DSH shell or a DOM.
const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8').replaceAll('\r\n', '\n')
function portion(from, to = '\n\n') {
  const start = client.indexOf('    ' + from)
  const end = client.indexOf(to, start + 4)
  assert.ok(start >= 0 && end > start, from)
  return client.slice(start, end)
}
const helpers = Function('React', 'useAppState', 'document', 'setTimeout', [
  '"use strict"',
  portion('const CHANNEL_DIRECTORY'),
  portion('function errorText'),
  portion('function remoteError'),
  portion('function channelAnchorIds'),
  portion('function channelLocation', '    function confirmSessionOnly'),
  portion('function normalizeReferencePath', '    function referenceAddress'),
  'return { channelLocation, useChannels }',
].join('\n'))

test('workspace RPCs use an absolute local location, never a host or path from a channel record', () => {
  const { channelLocation } = helpers()
  assert.deepEqual(channelLocation('D:\\小组\\', './a/b.txt'), { path: 'D:\\小组\\a\\b.txt' })
  assert.deepEqual(channelLocation('\\\\server\\share', 'file'), { path: '\\\\server\\share\\file' })
  assert.deepEqual(channelLocation('/', 'dir\\file'), { path: '/dir/file' })
  assert.deepEqual(channelLocation('/work', '.'), { path: '/work' })
  for (const root of [undefined, '', '.', 'C:relative']) assert.throws(() => channelLocation(root, 'file'))
  for (const path of ['../other', 'a/.. /b', 'a\\..\\b', '/abs', '\\\\host\\path', 'C:/file', 'file:stream', 'a\0b']) {
    assert.throws(() => channelLocation('/work', path), /相对路径无效/)
  }
})

// Keep hook state across workspace changes. Run the first poll, not its timer.
function channelView(workspaceFiles) {
  const refs = []
  let index, state, dispose
  const React = {
    useState(initial) {
      state ??= initial
      return [state, next => { state = typeof next === 'function' ? next(state) : next }]
    },
    useRef(value) { return refs[index++] ??= { current: value } },
    useEffect(effect) { dispose?.(); dispose = effect() },
  }
  const { useChannels } = helpers(React, () => ({}), { visibilityState: 'hidden' }, () => {})
  return async workspace => {
    index = 0
    const initial = useChannels({ remote: { workspaceFiles } }, { ids: workspace.sessionIds }, { items: [workspace] })
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(state.loading, false)
    return { initial, state }
  }
}

test('retry authorization in the same workspace; never reuse a moved directory with the same file version', async () => {
  const id = '12345678-1234-1234-1234-123456789abc'
  const anchor = `session-${id}`
  const workspace = { workspaceId: 'w', path: '/one', sessionIds: [anchor, 'local'] }
  const calls = []
  const denied = { ok: false, error: { code: 'workspace-file/host-not-authorized' } }
  const view = channelView({
    async list(session, location) {
      calls.push(['list', session, location])
      if (session === anchor) return denied
      return { ok: true, value: { entries: [{ type: 'file', name: `${id}.json` }] } }
    },
    async stat(session, location) {
      calls.push(['stat', session, location])
      return session === anchor ? denied : { ok: true, value: { version: 'same' } }
    },
    async read(session, location) {
      calls.push(['read', session, location])
      const text = JSON.stringify({ id, version: 2, sessionId: anchor, members: [], messages: [], tasks: [],
        name: location.path, cwd: '/ignored', hostId: 'ignored' })
      return { ok: true, value: { text, offset: 1, lines: 1, version: 'same', eof: true } }
    },
  })
  const first = await view(workspace)
  const directory = { path: '/one/.dsh-group/channels' }
  const file = { path: `${directory.path}/${id}.json` }
  assert.deepEqual(calls, [
    ['list', anchor, directory], ['list', 'local', directory],
    ['stat', anchor, file], ['stat', 'local', file], ['read', 'local', file],
  ])
  assert.equal(first.state.rows[0].channel.name, file.path)
  assert.equal((await view(workspace)).state.rows[0].channel.name, file.path)
  assert.equal(calls.filter(([op]) => op === 'read').length, 1)
  const moved = await view({ ...workspace, path: '/two' })
  assert.deepEqual(moved.initial.rows, [])
  assert.equal(moved.state.rows[0].channel.name, `/two/.dsh-group/channels/${id}.json`)
  assert.deepEqual((await view({ ...workspace, path: '/two', sessionIds: ['local'] })).state.rows, [])
})
