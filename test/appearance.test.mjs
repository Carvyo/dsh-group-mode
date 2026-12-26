import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

// DSH loads client.js as one browser module. Exercise the shipped helpers here
// without requiring a DOM or instantiating a DSH application.
const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
function portion(from, to) {
  const start = client.indexOf('    ' + from)
  const end = client.indexOf('    ' + to, start + 4)
  assert.ok(start >= 0 && end > start, from)
  return client.slice(start, end)
}
function helpers(accessChannelBackground) {
  return Function('accessChannelBackground', [
    '"use strict"',
    portion('const SCENE_KEY', 'function readScenePreferences'),
    portion('const scenePortraits', 'const sceneCat'),
    portion('const sceneImageTypes', 'function SceneImage'),
    portion('function sceneOffsets', 'function ScenePictures'),
    portion('function sceneMatches', 'function SceneMatches'),
    portion('function messageOf', 'function timelineOf'),
    portion('function taskGoal', 'const taskKindLabels'),
    portion('const searchableKinds', 'function ChannelSearch'),
    'return { scenePreferences, sceneImageConfig, readSceneFile, sceneLibrary, sceneOffsets, sceneMatches, sceneCharacterLabels, scenePortraits, sceneMemberCharacter, sceneCharacterPicture, sceneDefaultPortrait }',
  ].join('\n'))(accessChannelBackground)
}

const { scenePreferences, sceneImageConfig, readSceneFile, sceneOffsets, sceneMatches,
  sceneCharacterLabels, scenePortraits, sceneMemberCharacter, sceneCharacterPicture, sceneDefaultPortrait } = helpers()
const photo = { demo: true, w: 320, h: 160 }
const pictures = () => new Map([['side.day', photo]])
const flush = () => new Promise(resolve => setImmediate(resolve))

test('damaged or obsolete appearance preferences restore known defaults', () => {
  const defaults = { theme: 'system', large: false, compact: false, art: true, portraits: true }
  assert.deepEqual(scenePreferences(null), defaults)
  assert.deepEqual(scenePreferences({ theme: 'sunrise', large: 1, compact: 'true', art: 0, debug: true }), defaults)
  for (const theme of ['day', 'night', 'system', 'classic']) {
    const value = { theme, large: true, compact: true, art: false, portraits: false }
    assert.deepEqual(scenePreferences(value), value)
  }
})

test('portrait cropping and preview opacity are bounded per slot', () => {
  const face = sceneImageConfig('face.a', { ...photo, x: -20, y: 200, zoom: 1903, opacity: 40, fit: true })
  assert.deepEqual([face.x, face.y, face.zoom, face.opacity, face.fit], [0, 100, 350, 100, false])
  const chat = sceneImageConfig('chat.day', { ...photo, opacity: 99, zoom: NaN, x: Infinity, fit: true })
  assert.deepEqual([chat.opacity, chat.zoom, chat.x, chat.fit], [24, 100, 50, true])
  assert.equal(sceneImageConfig('chat.night', photo).opacity, 10)
  assert.equal(sceneImageConfig('side.night', photo).opacity, 100)
  for (const invalid of [{ demo: 'true' }, { w: 0 }, { h: 0 }, { w: 1.5 }, { w: 50000000 }]) {
    assert.equal(sceneImageConfig('face.b', { ...photo, ...invalid }), null)
  }
})

test('cover, contain and zoom use the displayed rectangle when dragging', () => {
  const frame = { getBoundingClientRect: () => ({ width: 150, height: 150 }) }
  for (const [fit, zoom, dx, dy] of [[false,100,-150,0], [true,100,0,75], [true,200,-150,0], [false,300,-750,-300]]) {
    assert.deepEqual(sceneOffsets(frame, { ...photo, fit, zoom }), { dx, dy })
  }
})

test('reject empty, oversized, unsupported and mislabeled local files before creating object URLs', async () => {
  await assert.rejects(readSceneFile(new Blob([], { type: 'image/png' })), /size/)
  await assert.rejects(readSceneFile({ type: 'image/webp', size: 20 * 1024 * 1024 + 1 }), /size/)
  await assert.rejects(readSceneFile(new Blob(['<svg/>'], { type: 'image/svg+xml' })), /type/)
  await assert.rejects(readSceneFile(new Blob(['<svg/>'], { type: 'image/png' })), /decode/)
})

test('shared local store drops malformed entries and detects stale and concurrent editors', async () => {
  let original, revision, calls = 0
  const gate = Promise.withResolvers()
  const { sceneLibrary } = helpers(async (key, data, expected) => {
    assert.deepEqual(key, ['appearance-v1', 'channel-a'])
    if (data === undefined) return {
      revision: 'v1', entries: [null, 12, ['unknown', photo], ['side.day', photo], ['chat.day', {}]],
    }
    calls++
    assert.equal(expected, 'v1')
    revision = data.revision
    return gate.promise
  })
  const store = sceneLibrary('channel-a')
  const unsubscribe = store.subscribe(() => {})
  assert.equal(sceneLibrary('channel-a'), store)
  assert.notEqual(sceneLibrary('channel-b'), store)
  await flush()
  original = store.getSnapshot().photos
  assert.deepEqual([...original.keys()], ['side.day'])
  const saved = pictures(), write = store.save(saved, original, false)
  assert.equal(store.getSnapshot().pending, true)
  await assert.rejects(store.save(pictures(), original, true), /changed/)
  assert.equal(store.getSnapshot().photos, original)
  gate.resolve()
  await write
  assert.equal(store.getSnapshot().photos, saved)
  assert.equal(store.getSnapshot().pending, false)
  await assert.rejects(store.save(pictures(), original, false), /changed/)
  assert.equal(calls, 1)
  assert.ok(revision && revision !== 'v1')
  unsubscribe()
  assert.notEqual(sceneLibrary('channel-a'), store)
})

test('a write conflict refreshes from storage and never installs the stale draft', async () => {
  const { sceneLibrary } = helpers(async (_key, data) => data === undefined ? undefined
    : { changed: true, value: { revision: 'new', entries: [['face.a', photo]] } })
  const store = sceneLibrary('test')
  const off = store.subscribe(() => {})
  await flush()
  const old = store.getSnapshot().photos
  await assert.rejects(store.save(pictures(), old, false), /changed/)
  assert.deepEqual([...store.getSnapshot().photos.keys()], ['face.a'])
  await assert.rejects(store.save(pictures(), old, true), /changed/)
  off()
})

test('blocked storage is explicit and an in-memory choice survives a channel switch', async () => {
  const { sceneLibrary } = helpers(async () => { throw Error('blocked') })
  const store = sceneLibrary('test')
  const off = store.subscribe(() => {})
  await flush()
  const original = store.getSnapshot().photos
  assert.equal(store.getSnapshot().unavailable, true)
  await assert.rejects(store.save(pictures(), original, false), /storage/)
  assert.equal(store.getSnapshot().photos, original)
  const temporary = pictures()
  await store.save(temporary, original, true)
  off()
  assert.equal(sceneLibrary('test').getSnapshot().photos, temporary)
  store.drop()
  assert.notEqual(sceneLibrary('test'), store)
  await assert.rejects(store.save(new Map(), temporary, false), /changed/)
})

test('a delayed database result cannot reattach a disbanded group', async () => {
  const gate = Promise.withResolvers()
  const { sceneLibrary } = helpers(async () => gate.promise)
  const first = sceneLibrary('removed'), off = first.subscribe(() => {})
  first.drop()
  gate.resolve({ revision: 'old', entries: [...pictures()] })
  await flush()
  assert.equal(first.getSnapshot().photos.size, 0)
  assert.notEqual(sceneLibrary('removed'), first)
  off()
})


test('quick find only reads visible text and active titles within the selected mode', () => {
  const hidden = () => { throw Error('private source was read') }
  const channel = {
    get tasks() { return hidden() },
    get messages() { return hidden() },
    lounges: {
      seminar: { messages: [{ id: 's', text: '研讨 [测试]' }] },
      chat: { messages: [{ id: 'c', text: '闲聊 [测试]' }] },
    },
  }
  const tree = { activeRoots: [{ id: 'a', kind: 'request', goal: '标题 [测试]' }], get archivedRoots() { return hidden() } }
  const timeline = [
    { id: 'u', kind: 'message', text: '你好 [测试]', get files() { return hidden() } },
    { id: 'skip', kind: 'hidden', text: '[测试]' },
    { id: 'r', kind: 'result', text: '公开结果 [测试]' },
  ]
  const ids = mode => sceneMatches('[测试]', channel, mode, tree, timeline).flatMap(group => group.hits.map(hit => hit.row.id))
  assert.deepEqual(ids('work'), ['a','r','u'])
  assert.deepEqual(ids('seminar'), ['s'])
  assert.deepEqual(ids('chat'), ['c'])
  assert.deepEqual(sceneMatches('私密', channel, 'work', tree, timeline), [])
})

test('quick find returns a bounded newest-first list, with a count of all matches', () => {
  const rows = Array.from({ length: 12 }, (_, i) => ({ id: String(i), text: 'go.' + i, kind: 'message' }))
  const [found] = sceneMatches('GO.', {}, 'work', { activeRoots: [] }, rows)
  assert.equal(found.total, 12)
  assert.equal(found.hits.length, 8)
  assert.equal(found.hits[0].row.id, '11')
  assert.equal(found.hits[0].match, 'go.')
})

test('the 20 gallery entries are distinct, embedded WebPs and include no index sprites', async () => {
  assert.equal(Object.keys(sceneCharacterLabels).length, 20)
  assert.deepEqual(Object.keys(scenePortraits), Object.keys(sceneCharacterLabels))
  assert.equal(new Set(Object.values(scenePortraits)).size, 20)
  assert.doesNotMatch(client, /data-portrait="[0-3]"|index\s*<\s*4\s*&&\s*!picture/)
  for (const id of Object.keys(sceneCharacterLabels)) {
    const src = scenePortraits[id]
    assert.match(src, /^data:image\/webp;base64,[A-Za-z0-9+/]+=*$/)
    const portrait = sceneCharacterPicture(id)
    assert.equal(portrait.character, id)
    const bytes = Buffer.from(await portrait.blob.arrayBuffer())
    assert.equal(bytes.subarray(0, 4).toString(), 'RIFF')
    assert.equal(bytes.subarray(8, 12).toString(), 'WEBP')
    assert.equal(bytes.readUInt32LE(4) + 8, bytes.length)
    assert.equal(bytes.toString('base64'), src.split(',')[1])
  }
  for (const bad of ['__proto__', 'constructor', 'unknown', 'toString']) assert.equal(sceneCharacterPicture(bad), null)
})

test('identify model families, aliases, distillations and quantized local names', () => {
  const cases = {
    'gpt-6.3-astra': 'gpt', 'openai/gpt-5.3-Codex': 'codex', 'codex-mini-latest': 'codex',
    'deepseek-v4.1-flash-gsq-rco-iq1_s': 'deepseek', 'DeepSeek-R1-Distill-Qwen-32B': 'deepseek',
    'claude-opus-4-7': 'claude', 'google/gemini-3-flash': 'gemini', 'Qwen4-35B-A3B-UD-Q4_K_XL': 'qwen',
    '通义千问3': 'qwen', 'grok-4': 'grok', 'moonshot/kimi-k2.5': 'kimi', 'chatglm3': 'glm',
    '豆包-pro': 'doubao', 'MiniMax-M2': 'minimax', 'Meta-Llama-3.1-70B': 'llama', 'mistral-large': 'mistral',
    'Bytedance/Doubao-Seed-1.8': 'seed', 'perplexity/sonar-pro': 'perplexity', 'ERNIE-4.5': 'wenxin',
    '腾讯/Hunyuan-T1': 'hunyuan', 'RWKV7-GOOSE': 'rwkv', 'jev': 'jev', 'gpt-image-2': 'image2',
  }
  assert.deepEqual(new Set(Object.values(cases)), new Set(Object.keys(sceneCharacterLabels)))
  for (const [model, id] of Object.entries(cases)) assert.equal(sceneMemberCharacter({ model }), id, model)
})

test('avatars follow the applied model instead of unsaved names, failed options or compatible endpoints', () => {
  const options = { model: 'deepseek-chat', provider: 'deepseek' }
  const member = { model: 'claude-4', provider: 'anthropic', name: 'Gemini', executionOptions: options }
  assert.equal(sceneMemberCharacter(member), 'claude')
  assert.equal(sceneMemberCharacter({ inheritedExecutionOptions: options, executionOptions: { model: 'gpt-4' } }), 'deepseek')
  assert.equal(sceneMemberCharacter({ provider: 'deepseek-account', model: 'default' }), 'deepseek')
  for (const m of [null, {}, { name: 'GPT' }, { executionOptions: options }, { provider: 'openai' },
    { provider: 'constructor' }, { provider: 'deepseek', model: 'other' }, { model: 'Qwen/not-qwentastic' },
    { model: 'gptish' }, { model: 'seedling' }, { model: 'local-frog' }, { model: 'mygemini' }, { model: '__proto__' }]) {
    assert.equal(sceneMemberCharacter(m), undefined)
  }
})

test('previous custom colors, glyphs and images take priority, including zero hue', () => {
  const scene = { enabled: true, prefs: { portraits: true }, characters: new Map([['a','codex'],['b','claude']]) }
  assert.equal(sceneDefaultPortrait(scene, 'a'), 'codex')
  assert.equal(sceneDefaultPortrait(scene, 'c'), undefined)
  for (const saved of [{ glyph: '芥' }, { image: 'photo' }, { hue: 0 }]) assert.equal(sceneDefaultPortrait(scene, 'a', saved), undefined)
  scene.prefs.portraits = false
  assert.equal(sceneDefaultPortrait(scene, 'b'), undefined)
  scene.prefs.portraits = true
  scene.enabled = false
  assert.equal(sceneDefaultPortrait(scene, 'b'), undefined)
})

test('pinned characters use the bundled art while personal files keep their bytes and framing', () => {
  const old = new Blob(['previous portrait'], { type: 'image/webp' })
  const saved = { w: 256, h: 256, character: 'deepseek', blob: old, x: 17, y: 73, zoom: 125 }
  const current = sceneImageConfig('face.one', saved)
  assert.equal(current.character, saved.character)
  assert.equal(current.blob, sceneCharacterPicture('deepseek').blob)
  assert.notEqual(current.blob, old)
  assert.deepEqual([current.x, current.y, current.zoom], [17, 73, 125])
  assert.equal(sceneImageConfig('face.one', { ...current, x: 21 }).blob, current.blob)
  assert.equal(saved.blob, old)
  for (const [key, overrides] of [
    ['face.one', { character: undefined }], ['face.one', { character: 'unknown' }],
    ['face.one', { character: ['deepseek'] }], ['face.one', { w: 2048 }],
    ['face.one', { h: 192 }], ['side.day', {}], ['chat.night', {}],
  ]) {
    const custom = sceneImageConfig(key, { ...saved, ...overrides })
    assert.equal(custom.blob, old)
    assert.equal(custom.character, undefined)
  }
})

test('a pinned AI portrait survives a photo round trip without changing background or legacy slots', () => {
  const pic = { ...sceneCharacterPicture('grok'), zoom: 148, x: 44 }
  const stored = sceneImageConfig('face.test', pic)
  const read = sceneImageConfig('face.test', structuredClone(stored))
  assert.equal(read.character, 'grok')
  assert.equal(read.zoom, 148)
  assert.equal(read.x, 44)
  assert.equal(read.blob.type, 'image/webp')
  assert.equal(read.blob.size, pic.blob.size)
  assert.equal(sceneImageConfig('chat.day', pic).character, undefined)
  assert.equal(sceneImageConfig('face.b', { ...pic, character: 'constructor' }).character, undefined)
  assert.equal(sceneImageConfig('face.b', { ...pic, demo: true }).character, undefined)
  assert.equal(sceneImageConfig('face.b', { ...pic, demo: true }).demo, true)
  assert.equal(sceneImageConfig('face.b', { ...pic, blob: new Blob(['a'], { type: 'image/png' }) }).character, undefined)
})

const { gcUsageRing, gcUsageText } = Function('h', 'textFor', [
  '"use strict"',
  portion('function gcUsageText', 'function normalizeReferencePath'),
  'return { gcUsageRing, gcUsageText }',
].join('\n'))(
  (tag, props, ...children) => ({ tag, props, children: children.filter(Boolean) }),
  (_, key, params) => params?.pct ?? key,
)

test('context arcs use the rendered outline as 100 units and follow the percentage label', () => {
  for (const [used, label] of [[1, '0.0'], [2500, '25.0'], [5000, '50.0'], [7500, '75.0'], [9900, '99.0'], [9994, '99.9']]) {
    const usage = { pressureTokens: used, contextWindow: 10000 }
    const [track, arc] = gcUsageRing(usage).children
    assert.equal(track.props.className, 'gc-ring-track')
    assert.equal(arc.props.className, 'gc-ring-arc')
    assert.equal(arc.props.pathLength, 100)
    assert.equal(arc.props.strokeDasharray, used / 100 + ' 100')
    assert.equal(arc.props.strokeLinecap, used >= 9700 ? 'butt' : 'round')
    assert.equal(gcUsageText(null, usage), label)
  }
})

test('empty, missing and full context do not share the same ring', () => {
  for (const usage of [null, {}, { pressureTokens: 0, contextWindow: 0 }, { pressureTokens: NaN, contextWindow: 1000 }]) {
    assert.deepEqual(gcUsageRing(usage).children.map(c => c.props.className), ['gc-ring-unknown'])
    assert.equal(gcUsageText(null, usage), 'avatar.usageUnknown')
  }
  const zero = { pressureTokens: 0, contextWindow: 10000 }
  assert.deepEqual(gcUsageRing(zero).children.map(c => c.props.className), ['gc-ring-track'])
  assert.equal(gcUsageText(null, zero), '0.0')
  for (const pressureTokens of [9995, 10000, 12000]) {
    const usage = { ...zero, pressureTokens }
    const arc = gcUsageRing(usage).children[1]
    assert.equal(arc.props.className, 'gc-ring-arc gc-ring-full')
    assert.equal(arc.props.strokeDasharray, undefined)
    assert.equal(gcUsageText(null, usage), '100')
  }
})
