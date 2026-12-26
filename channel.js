import { createHash, randomUUID } from 'node:crypto'
import { constants } from 'node:fs'
import { link, lstat, mkdir, open, readdir, readFile, realpath, rename, rm, unlink } from 'node:fs/promises'
import { dirname, isAbsolute, join, relative, sep } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

const idPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const sessionPattern = /^session-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i
const needsWrite = Symbol('channel-store-needs-write')
export const continuousRulesVersion = 3

export function validChannelId(value) {
  return typeof value === 'string' && idPattern.test(value)
}

export function identity(sessionId) {
  const match = sessionPattern.exec(sessionId)
  return match ? { sessionToken: match[1] } : undefined
}

export function anchorSessionId(id) {
  if (!validChannelId(id)) throw new Error('频道标识无效')
  return `session-${id}`
}

export function newSessionId() {
  return `session-${randomUUID()}`
}

export function text(value, label, max = 100000) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new Error(`${label}为空或超过 ${max} 个字符`)
  return value.trim()
}

export function mode(value) {
  if (value !== 'ask' && value !== 'auto') throw new Error('选择「询问」或「自动」')
  return value
}

export function instructions(value = '') {
  if (typeof value !== 'string' || value.length > 8000) throw new Error('频道说明不能超过 8000 个字符')
  return value.trim()
}

export function activeMembers(channel) {
  return channel.members.filter(member => !member.removedAt)
}

export function rosterName(channel, value, { memberId, forkId, useSuffix = false } = {}) {
  const name = text(value, '成员名', 256)
  const used = new Set([
    ...activeMembers(channel).filter(member => member.id !== memberId).map(member => member.name),
    ...channel.memberForks.filter(fork => fork.id !== forkId).map(fork => fork.cut?.name ?? fork.requestedName).filter(Boolean),
  ].map(name => name.toLocaleLowerCase()))
  if (!used.has(name.toLocaleLowerCase())) return name
  if (!useSuffix) throw new Error(`本频道已有「${name}」`)
  let suffix = 2
  while (used.has(`${name} (${suffix})`.toLocaleLowerCase())) suffix++
  return `${name} (${suffix})`
}

// Owned sessions remain reserved after removal. A direct link is only a lease:
// its historical member ID remains on tasks, but no longer reserves the session.
export function ownsMemberSession(member) {
  return !member.sessionDeletedAt && (member.linked !== true || !member.removedAt)
}

function draftMembers(members) {
  return members.filter(member => !member.fork && !member.linked).map(({ id, name, preset, provider, model, reasoningEffort, permissionPreset }) => ({
    id, name, preset, provider, model, reasoningEffort, permissionPreset,
  }))
}

// Persist caller-supplied source intent separately from the resolved title/model/cut:
// retrying a create must not recapture a newer history or re-lease a removed member.
export function sourceIntent(item) {
  if (item?.kind === undefined) return null
  if (item.kind !== 'link' && item.kind !== 'fork') throw new Error('未知的成员添加方式')
  if (item.timing !== undefined && !(item.kind === 'fork' && item.timing === 'now')) throw new Error('建组分叉只支持立即复制')
  if (['preset', 'provider', 'model', 'reasoningEffort', 'permissionPreset'].some(key => item[key] != null)) throw new Error('已有会话成员不能覆盖来源设置')
  return { kind: item.kind, sourceSessionId: text(item.sourceSessionId, '来源会话', 256),
    name: item.name == null || item.name === '' ? null : text(item.name, '成员名', 64) }
}

export function newMemberDraft(item, name, id = randomUUID()) {
  const member = { id, sessionId: newSessionId(), name, ready: false, executionOptionsState: { status: 'saved' } }
  if (item.preset) member.preset = text(item.preset, '角色', 256)
  if (member.preset === 'group-channel') throw new Error('请选择成员角色')
  if (item.model || item.provider) {
    member.provider = text(item.provider, '模型提供方', 256)
    member.model = text(item.model, '模型', 512)
  }
  if (item.reasoningEffort != null) member.reasoningEffort = text(item.reasoningEffort, '推理等级', 128)
  if (item.permissionPreset != null) member.permissionPreset = text(item.permissionPreset, '权限等级', 128)
  if (!member.preset && !member.model) throw new Error(`请选择「${name}」的角色或模型`)
  return member
}

export function makeChannel(id, draft, prepared = []) {
  if (!validChannelId(id)) throw new Error('频道标识无效')
  if (draft.sessionId !== anchorSessionId(id)) throw new Error('频道会话标识必须使用频道标识')
  if (typeof draft.cwd !== 'string' || !draft.cwd) throw new Error('频道工作区无效')
  const name = text(draft.name, '频道名', 80)
  if (!Array.isArray(draft.members) || !draft.members.length) throw new Error('至少选择一位成员')
  const intents = draft.members.map(sourceIntent)
  const names = new Set(), sources = new Set()
  const requestedNames = draft.members.map((item, i) => {
    const intent = intents[i]
    if (intent) {
      if (sources.has(intent.sourceSessionId)) throw new Error('建组时同一来源会话只能选择一次')
      sources.add(intent.sourceSessionId)
    }
    const name = intent ? intent.name : text(item.name, '成员名', 64)
    if (name !== null) {
      const key = name.toLocaleLowerCase()
      if (names.has(key)) throw new Error(`本频道已有「${name}」`)
      names.add(key)
    }
    return name
  })
  const members = draft.members.map((item, i) => {
    let name = requestedNames[i]
    if (intents[i]) {
      const source = prepared[i]
      if (!source) throw new Error('来源会话尚未验证')
      if (!name) {
        const base = text(source.title.slice(0, 240), '来源名称', 256)
        name = base
        for (let n = 2; names.has(name.toLocaleLowerCase()); n++) name = `${base} (${n})`
        names.add(name.toLocaleLowerCase())
      }
      return { ...source.member, name }
    }
    return newMemberDraft(item, name)
  })
  const leaderIndex = draft.leaderIndex ?? 0
  if (!Number.isSafeInteger(leaderIndex)) throw new Error('组长必须是频道成员')
  const leader = members[leaderIndex]
  if (!leader) throw new Error('组长必须是频道成员')
  const initialMode = mode(draft.mode ?? 'ask')
  const initialInstructions = instructions(draft.instructions)
  return {
    version: 2, rulesVersion: continuousRulesVersion, id, sessionId: draft.sessionId, anchorReady: false, cwd: draft.cwd, name,
    initialSettings: {
      leaderId: leader.id, mode: initialMode, instructions: initialInstructions,
      members: members.map((member, i) => intents[i] ? { id: member.id, ...intents[i] } : draftMembers([member])[0]),
    },
    leaderId: leader.id, mode: initialMode, instructions: initialInstructions, members, memberForks: [],
    messages: [], tasks: [], receipts: [], discussions: [], pendingDiscussionContexts: [], leaderNotices: [], rulesRevision: 1, rulesContextIds: {},
  }
}

export function matchesChannelDraft(channel, draft) {
  const requestedMode = mode(draft.mode ?? 'ask')
  const requestedName = text(draft.name, '频道名', 80)
  const initial = channel.initialSettings ?? channel
  if (channel.name !== requestedName || initial.mode !== requestedMode || (initial.instructions ?? '') !== instructions(draft.instructions)) return false
  const initialMembers = initial.members ?? channel.members.filter(member => !member.fork && !member.linked)
  if (!Array.isArray(draft.members) || initialMembers.length !== draft.members.length) return false
  const leaderIndex = draft.leaderIndex ?? 0
  if (!Number.isSafeInteger(leaderIndex) || initialMembers[leaderIndex]?.id !== initial.leaderId) return false
  return initialMembers.every((member, index) => {
    const requested = draft.members[index]
    const intent = sourceIntent(requested)
    if (member.kind || intent) return !!intent && member.kind === intent.kind && member.sourceSessionId === intent.sourceSessionId && member.name === intent.name
    return requested
      && member.name === text(requested.name, '成员名', 64)
      && (member.preset ?? null) === (requested.preset ? text(requested.preset, '角色', 256) : null)
       && (member.provider ?? null) === (requested.provider ? text(requested.provider, '模型提供方', 256) : null)
       && (member.model ?? null) === (requested.model ? text(requested.model, '模型', 512) : null)
       && (member.reasoningEffort ?? null) === (requested.reasoningEffort ? text(requested.reasoningEffort, '推理等级', 128) : null)
       && (member.permissionPreset ?? null) === (requested.permissionPreset ? text(requested.permissionPreset, '权限等级', 128) : null)
  })
}

export const human = Object.freeze({ kind: 'user', name: '你' })
export const authorOf = member => ({ kind: 'member', id: member.id, name: member.name })

export function originalRequest(channel, row) {
  return channel.messages.find(entry => entry.id === row.requestId && entry.kind === 'message' && entry.author.kind === 'user')
}

export function fileReferences(value) {
  if (value === undefined) return []
  if (!Array.isArray(value) || value.length > 24) throw new Error('最多引用 24 个工作区文件')
  return [...new Set(value.map(path => {
    if (typeof path !== 'string' || !path || path.length > 512 || /[\p{Cc}\p{Cf}:]/u.test(path)) throw new Error('文件引用路径无效')
    const normalized = path.replaceAll('\\', '/')
    const parts = normalized.split('/').filter(part => part && part !== '.')
    if (normalized.startsWith('/') || !parts.length || parts.some(part => /[. ]$/.test(part))) {
      throw new Error('文件引用必须使用工作区相对路径，且不能包含父路径')
    }
    return parts.join('/')
  }))]
}

export function resultFileReferences(value) {
  if (Array.isArray(value) && value.some(path => typeof path === 'string'
    && /^(?:sha256:|(?:dsh-|openbot-)?attachments?:|blob:)/iu.test(path.trimStart()))) {
    throw new Error('频道交付不接受会话附件 ID 作为文件路径。请将本轮生成的附件 ID 填到 attachment_ids。已保存的成果用 files 填写工作区相对路径，例如 成果/报告.pdf。')
  }
  return fileReferences(value)
}

function assertResultAttachmentScope(channelId, path) {
  const [root, directory, owner] = path.toLowerCase().split('/')
  if (root === '.dsh-group' && directory === 'attachments' && owner !== channelId.toLowerCase()) {
    throw new Error('此附件属于其他频道。请在当前频道重新添加文件，或引用本工作区内已保存的成果文件。')
  }
}

export async function validateResultFiles(channel, files) {
  if (!files?.length) return
  const root = await realpath(channel.cwd)
  for (const path of files) {
    assertResultAttachmentScope(channel.id, path)
    const resolved = await realpath(join(root, path)).catch(error => {
      if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') throw error
      throw new Error('本频道工作区没有找到成果文件「' + path + '」。请核对文件是否已保存，并提交相对路径。')
    })
    const destination = relative(root, resolved)
    if (!destination || isAbsolute(destination) || destination === '..' || destination.startsWith('..' + sep)) {
      throw new Error('成果文件必须在本频道工作区内。')
    }
    assertResultAttachmentScope(channel.id, destination.split(sep).join('/'))
    if (!(await lstat(resolved)).isFile()) throw new Error('成果路径「' + path + '」必须指向文件。')
  }
}

export async function inferResultFile(channel, body) {
  if (typeof body !== 'string') return
  const line = body.trim()
  if (!line || line.length > 1024 || /[\r\n]/u.test(line)) return
  const pathText = line.replace(/^(?:成果文件|文件路径)[：:]\s*/u, '').trim()
  const quoted = /^([\x60"'])(.+)\1$/u.exec(pathText)
  const candidate = quoted?.[2] ?? pathText
  try {
    const relativePath = isAbsolute(candidate) ? relative(channel.cwd, candidate) : candidate
    const paths = resultFileReferences([relativePath])
    await validateResultFiles(channel, paths)
    return paths[0]
  } catch {
    // A prose result or an inaccessible path is still valid as plain text.
    return undefined
  }
}

export function channelUploads(channelId, attachments) {
  if (!attachments.length) return []
  if (!validChannelId(channelId)) throw new Error('频道标识无效')
  if (attachments.length > 12) throw new Error('每条频道消息最多上传 12 个附件')
  const uploads = new Map()
  let totalBytes = 0
  for (const block of attachments) {
    if (block.type !== 'file') throw new Error('频道仅接收文件回执，请将图片作为文件上传')
    const ref = block.attachment
    const digest = /^sha256:([a-f0-9]{64})$/u.exec(ref?.attachmentId)?.[1]
    const name = ref?.name
    if (!digest || typeof name !== 'string' || !name || Buffer.byteLength(name) > 255
      || /[\\/:<>|?*"\p{Cc}\p{Cf}]|[. ]$/u.test(name) || name !== name.trimStart()
      || /^(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³]|conin\$|conout\$) *(?:\.|$)/iu.test(name)) {
      throw new Error('频道附件的文件名或标识无效')
    }
    if (!Number.isSafeInteger(ref.bytes) || ref.bytes < 0 || ref.bytes > 20 * 1024 * 1024) {
      throw new Error('单个频道附件不能超过 20 MiB')
    }
    const key = createHash('sha256').update(digest).update('\0').update(name).digest('hex')
    const dirs = ['.dsh-group', 'attachments', channelId, key]
    const path = [...dirs, name].join('/')
    const previous = uploads.get(path)
    if (previous) {
      if (previous.ref.bytes !== ref.bytes) throw new Error('频道附件的文件大小不一致')
      continue
    }
    totalBytes += ref.bytes
    if (totalBytes > 50 * 1024 * 1024) throw new Error('每条频道消息的上传附件合计不能超过 50 MiB')
    uploads.set(path, { path, dirs, ref, digest })
  }
  return [...uploads.values()]
}

function uploadEntry(path) {
  return lstat(path).catch(error => { if (error.code !== 'ENOENT') throw error })
}

async function uploadDirectory(cwd, parts, create = false) {
  let directory = cwd
  let entry = await lstat(cwd)
  if (!entry.isDirectory() || relative(cwd, await realpath(cwd)) !== '') throw new Error('频道附件工作区必须是真实目录')
  for (const part of parts) {
    directory = join(directory, part)
    entry = await uploadEntry(directory)
    if (!entry && create) {
      await mkdir(directory).catch(error => { if (error.code !== 'EEXIST') throw error })
      entry = await lstat(directory)
    }
    if (!entry?.isDirectory() || relative(directory, await realpath(directory)) !== '') {
      throw new Error('频道附件目录无效或包含链接')
    }
  }
  return entry
}

const sameEntry = (a, b) => a?.dev === b?.dev && a?.ino === b?.ino

async function uploadFileInfo(path) {
  const entry = await uploadEntry(path)
  if (entry && !entry.isFile()) throw new Error('频道附件路径不是普通文件或包含链接')
  return entry
}

async function verifyUpload(path, entry, { ref, digest }, signal) {
  if (entry.nlink !== 1 || entry.size !== ref.bytes) throw new Error('频道附件目标存在链接或内容冲突')
  const handle = await open(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0))
  try {
    const opened = await handle.stat()
    if (!opened.isFile() || opened.nlink !== 1 || !sameEntry(entry, opened)) throw new Error('频道附件目标已改变')
    const hash = createHash('sha256')
    let bytes = 0
    for await (const chunk of handle.createReadStream({ autoClose: false, signal })) {
      bytes += chunk.byteLength
      if (bytes > ref.bytes) throw new Error('频道附件目标内容冲突')
      hash.update(chunk)
    }
    if (bytes !== ref.bytes || hash.digest('hex') !== digest) throw new Error('频道附件目标内容冲突')
  } finally { await handle.close() }
}

async function writeUpload(handle, { ref, digest }, read, signal) {
  const hash = createHash('sha256')
  let bytes = 0
  for await (const chunk of read(ref, signal)) {
    signal?.throwIfAborted()
    bytes += chunk.byteLength
    if (bytes > ref.bytes) throw new Error('频道附件超出回执声明的大小')
    hash.update(chunk)
    let offset = 0
    while (offset < chunk.byteLength) {
      const { bytesWritten } = await handle.write(chunk, offset, chunk.byteLength - offset)
      if (!bytesWritten) throw new Error('频道附件写入未完成')
      offset += bytesWritten
    }
  }
  signal?.throwIfAborted()
  if (bytes !== ref.bytes || hash.digest('hex') !== digest) throw new Error('频道附件校验失败')
  await handle.sync()
}

export function sameFiles(entry, files) {
  const existing = entry.files ?? []
  return existing.length === files.length && files.every(path => existing.includes(path))
}

function explicitDiscussionReply(channel, body) {
  const discussionAt = body.indexOf('讨论')
  if (discussionAt < 0) return null
  const directives = [...body.matchAll(/(?:然后|之后|最后|讨论后|讨论完(?:后)?|完成后|结束后|并|再|[，,；;。]\s*(?=请|由|让|叫))[，、,\s]*(?:请|只|由|让|叫|安排|\s)*/gu)]
  const candidates = activeMembers(channel).filter(member => member.ready !== false)
    .sort((a, b) => b.name.length - a.name.length)
  const matches = new Set()
  for (const directive of directives) {
    if (directive.index < discussionAt) continue
    const tail = body.slice(directive.index + directive[0].length).replace(/^@\s*/u, '')
    const member = candidates.find(item => tail.startsWith(item.name)
      && /^\s*(?:成员)?\s*(?:单独|直接|最终)?\s*(?:来\s*)?(?:回复|答复|回答|汇报|给我(?:回复|答复|回答))/u.test(tail.slice(item.name.length)))
    if (member) matches.add(member.id)
  }
  return matches.size === 1 ? matches.values().next().value : null
}

export function message(channel, author, body, kind, replyTo, id = randomUUID(), files = []) {
  const row = { id, author, text: files.length && body === '' ? '' : text(body, '消息'), kind, at: Date.now(), replyTo: replyTo ?? null }
  if (files.length) row.files = files
  channel.messages.push(row)
  return row
}

export function task(channel, owner, source, requestId = source.id, parentId = null) {
  const row = {
    id: randomUUID(), memberId: owner.id, assignedBy: source.author,
    instruction: source.text || '请查看随需求提供的工作区文件。',
    sourceId: source.id, requestId, parentId, status: 'queued', answers: [], receipts: [], noticeId: null,
  }
  if (channel.rulesVersion === continuousRulesVersion) {
    row.at = Date.now()
    row.goal = row.instruction
    row.attempts = []
    row.contextId = randomUUID()
    row.contextDeliveredTo = {}
  }
  channel.tasks.push(row)
  return row
}

export function structuralTask(row) {
  return row.treeRootId && (row.kind === 'request' || row.kind === 'submission' || row.kind === 'discussion' && !row.planningStage)
}

export function treeTask(channel, root, owner, parentId, kind, goal, fields = {}) {
  const row = task(channel, owner, { id: root.sourceId, text: goal, author: authorOf(owner) }, root.requestId, parentId)
  Object.assign(row, { kind, treeRootId: root.id, dependsOn: [], ...fields })
  if (structuralTask(row)) delete row.contextId
  return row
}

function leadingMembers(body, roster, allowUnknown = false) {
  const members = []
  const sorted = [...roster].sort((a, b) => b.name.length - a.name.length)
  const boundary = /^(?:$|[\s@,.:;!?，。；：！？、）)])/u
  let tail = body
  while (tail.startsWith('@')) {
    const address = tail.slice(1)
    const everyone = ['全体成员', '全员', '所有人'].find(name => address.startsWith(name) && boundary.test(address.slice(name.length)))
    const member = everyone ? null : sorted.find(item => address.slice(0, item.name.length).toLocaleLowerCase() === item.name.toLocaleLowerCase()
      && boundary.test(address.slice(item.name.length)))
    if (!everyone && !member) {
      if (allowUnknown) break
      throw new Error('未找到开头点名的成员，请从频道成员列表选择')
    }
    for (const item of everyone ? roster : [member]) {
      if (!members.some(existing => existing.id === item.id)) members.push(item)
    }
    tail = address.slice((everyone ?? member.name).length).replace(/^[\s,，、:：]+/u, '')
  }
  return { members, goal: tail }
}

function treeIntent(goal, roster) {
  const recipients = [], reporters = []
  const names = [...roster].sort((a, b) => b.name.length - a.name.length)
  const find = (tail, suffix) => names.find(member => tail.startsWith(member.name) && suffix.test(tail.slice(member.name.length)))
  for (const match of goal.matchAll(/(?:请|让|由|交给|提交给|转交给|发给|给)\s*@?\s*/gu)) {
    const tail = goal.slice(match.index + match[0].length)
    const reporter = find(tail, /^\s*(?:成员)?\s*(?:来\s*)?(?:汇报|回复|答复|报告)(?:给我|给用户|到频道|我)/u)
    const recipient = /给/u.test(match[0]) && find(tail, /^(?:$|[\s，,。；;、]|成员|汇总|总结|核对|复核|审阅|处理)/u)
    if (reporter && !reporters.includes(reporter.id)) reporters.push(reporter.id)
    if (recipient && !recipients.includes(recipient.id)) recipients.push(recipient.id)
  }
  const multipleDeliverables = reporters.length > 1
    || /(?:各自|分别)(?:独立(?:提交|交付|汇报)|(?:汇报|回复)给我)|[2-8２-８两二三四五六七八多]\s*(?:份|个|项)\s*(?:独立|单独)(?:的)?(?:交付|结论|结果|汇报)/u.test(goal)
  return { recipientIds: recipients, reporterIds: reporters, multipleDeliverables }
}

function startTaskTree(channel, source, participants, goal) {
  const [coordinator] = participants
  const root = task(channel, coordinator, source)
  Object.assign(root, { kind: 'request', treeRootId: root.id, dependsOn: [], goal, instruction: goal, status: 'paused',
    intent: treeIntent(goal, activeMembers(channel)) })
  delete root.contextId
  const discussion = treeTask(channel, root, coordinator, root.id, 'discussion', '规划分工与交付', {
    status: 'paused', participantIds: participants.map(member => member.id), turns: [],
  })
  for (const [position, member] of participants.entries()) {
    const previous = discussion.turns.at(-1)
    const turn = treeTask(channel, root, member, discussion.id, 'discussion', '提出分工与依赖建议', {
      planningStage: 'speech', planningTurn: position + 1, status: previous ? 'paused' : 'queued',
      dependsOn: previous ? [previous.taskId] : [],
    })
    discussion.turns.push({ number: position + 1, taskId: turn.id, memberId: member.id })
  }
  const confirmation = treeTask(channel, root, coordinator, discussion.id, 'discussion', '书面确认分工与交付', {
    planningStage: 'confirm', dependsOn: [discussion.turns.at(-1).taskId], status: 'paused',
  })
  discussion.planTaskId = confirmation.id
  return root
}

function sameIds(left, right) {
  return left.length === right.length && left.every((id, index) => id === right[index])
}

function planMember(channel, id) {
  const member = channel.members.find(item => item.id === id && !item.removedAt && item.ready !== false)
  if (!member) throw new Error('计划引用了未就绪或不在频道的成员')
  return member
}

function rolesFor(channel, root, drafts) {
  const { recipientIds, reporterIds } = root.intent
  const matchedRecipients = new Set(), matchedReporters = new Set()
  const roles = drafts.map(draft => {
    const reporterId = draft.reporter_id ?? (reporterIds.length === 1 ? reporterIds[0] : undefined)
    const recipientId = draft.recipient_id ?? (recipientIds.length === 1 ? recipientIds[0] : reporterId ?? root.memberId)
    if (recipientIds.length && !recipientIds.includes(recipientId)) throw new Error('接收人必须符合用户的原始需求')
    if (reporterIds.length && !reporterIds.includes(reporterId)) throw new Error('公开汇报人必须符合用户的原始需求')
    if (recipientIds.length && !reporterIds.length && reporterId) throw new Error('用户只指定内部接收人，不能安排公开汇报')
    const recipient = planMember(channel, recipientId)
    const reporter = reporterId || !recipientIds.length && !draft.recipient_id
      ? planMember(channel, reporterId ?? root.memberId) : null
    matchedRecipients.add(recipient.id)
    if (reporter) matchedReporters.add(reporter.id)
    return { recipient, reporter }
  })
  if (recipientIds.some(id => !matchedRecipients.has(id)) || reporterIds.some(id => !matchedReporters.has(id))) {
    throw new Error('计划须覆盖用户指定的各个接收人和汇报人')
  }
  return roles
}

export function registerTreePlan(channel, row, drafts) {
  const root = channel.tasks.find(task => task.id === row.treeRootId)
  const discussion = channel.tasks.find(task => task.id === row.parentId)
  if (row.planningStage !== 'confirm' || discussion.planTaskId !== row.id || discussion.plan) throw new Error('只有协调人的书面确认任务可以登记计划')
  if (drafts.length > 1 && !root.intent.multipleDeliverables) throw new Error('原需求未明确要求多份独立交付，请登记一份或向用户澄清')
  const coordinator = planMember(channel, root.memberId)
  const roles = rolesFor(channel, root, drafts)
  const usedMembers = new Set()
  const groups = drafts.map((draft, index) => {
    const { recipient, reporter } = roles[index]
    const keys = new Map(draft.executions.map(item => [item.key, item]))
    if (keys.size !== draft.executions.length || new Set(draft.executions.map(item => item.member_id)).size !== keys.size) {
      throw new Error('同一交付中的执行人和执行键必须唯一，更多工作可由执行人继续拆分')
    }
    const ordered = []
    const remaining = new Map(keys)
    while (remaining.size) {
      const ready = [...remaining.values()].filter(item => item.depends_on.every(key => keys.has(key) && !remaining.has(key)))
      if (!ready.length) throw new Error('执行依赖不存在或形成循环')
      for (const item of ready) {
        ordered.push(item)
        remaining.delete(item.key)
      }
    }
    const submission = treeTask(channel, root, coordinator, root.id, 'submission', draft.goal, {
      status: 'paused', recipientId: recipient.id, reporterId: reporter?.id ?? null, collected: [],
    })
    const executions = new Map()
    for (const item of ordered) {
      if (!discussion.participantIds.includes(item.member_id)) throw new Error('计划的直接执行人须为开头点名的成员')
      const owner = planMember(channel, item.member_id)
      usedMembers.add(owner.id)
      executions.set(item.key, treeTask(channel, root, owner, submission.id, 'execution', item.goal, {
        assignedBy: authorOf(coordinator), status: item.depends_on.length ? 'paused' : 'queued',
        dependsOn: item.depends_on.map(key => executions.get(key).id),
      }))
    }
    if (reporter) {
      const report = treeTask(channel, root, reporter, root.id, 'report', draft.goal, {
        assignedBy: authorOf(coordinator), status: 'paused', dependsOn: [submission.id], submissionId: submission.id,
      })
      submission.reportTaskId = report.id
    }
    return { submissionId: submission.id, reportTaskId: submission.reportTaskId ?? null, executionIds: [...executions.values()].map(item => item.id) }
  })
  if (discussion.participantIds.some(id => !usedMembers.has(id))) throw new Error('计划须分配全部被点名成员的工作')
  discussion.plan = groups
  discussion.blockedBy = []
  row.status = discussion.status = 'done'
  return groups
}

function taskBlocker(row) {
  return { taskId: row.id, memberId: row.memberId, status: row.status, reason: row.error ?? null }
}

export function advanceTaskTrees(channel) {
  const trees = channel.tasks.filter(row => row.treeRootId)
  if (!trees.length) return false
  const previous = new Map(trees.map(task => [task.id, JSON.stringify([
    task.status, task.blockedBy, task.collected, task.handoff, task.waitingForChildren, task.error,
  ])]))
  const byId = new Map(trees.map(row => [row.id, row]))
  const active = new Set(activeMembers(channel).map(member => member.id))
  const children = new Map()
  for (const row of trees) {
    if (row.parentId) {
      const list = children.get(row.parentId) ?? []
      list.push(row)
      children.set(row.parentId, list)
    }
  }
  // 按反向创建顺序先折算较深的执行节点，再汇集直接子任务。
  for (const row of [...trees].reverse()) {
    if (row.status === 'cancelled' || row.kind === 'request') continue
    const direct = children.get(row.id) ?? []
    if (row.kind === 'submission' && row.status !== 'done') {
      row.collected = direct.filter(child => child.status === 'done' && child.internalResult)
        .map(child => ({ taskId: child.id, resultId: child.internalResult.id }))
      row.blockedBy = direct.filter(child => child.status !== 'done' || !child.internalResult).map(taskBlocker)
      if (direct.length && !row.blockedBy.length && !row.handoff) {
        row.handoff = { id: `group-handoff-${row.id}`, recipientId: row.recipientId, status: 'pending', inputs: row.collected }
      }
      if (row.handoff?.status === 'pending' && !active.has(row.recipientId)) {
        row.handoff.status = 'failed'
        row.error = '接收人已移除，无法交接'
      }
    } else if (row.kind === 'discussion' && !row.planningStage && row.status !== 'done') {
      row.blockedBy = direct.filter(child => child.status !== 'done').map(taskBlocker)
    } else if (row.status === 'paused' && row.waitingForChildren) {
      row.blockedBy = direct.filter(child => child.status !== 'done' || !child.internalResult).map(taskBlocker)
      if (!row.blockedBy.length && !row.pendingQuestionId) {
        delete row.waitingForChildren
        if (!row.manualPause) {
          row.status = 'queued'
          delete row.error
        }
      }
    }
  }
  for (const row of trees) {
    if (row.status !== 'paused' || row.error || structuralTask(row) || !row.dependsOn.length) continue
    const pending = row.dependsOn.map(id => byId.get(id)).filter(dependency => dependency.status !== 'done')
    row.blockedBy = pending.map(taskBlocker)
    if (!pending.length && !row.manualPause) row.status = 'queued'
  }
  for (const root of trees.filter(row => row.kind === 'request' && row.status !== 'cancelled')) {
    const direct = children.get(root.id) ?? []
    root.blockedBy = direct.filter(child => child.status !== 'done').map(taskBlocker)
    if (direct.length && !root.blockedBy.length) root.status = 'done'
  }
  return trees.some(row => previous.get(row.id) !== JSON.stringify([
    row.status, row.blockedBy, row.collected, row.handoff, row.waitingForChildren, row.error,
  ]))
}

export function hasLiveChildren(channel, row, children) {
  const direct = id => children ? children.get(id) ?? [] : channel.tasks.filter(child => child.parentId === id)
  const pending = [...direct(row.id)]
  const visited = new Set()
  while (pending.length) {
    const child = pending.pop()
    if (visited.has(child.id)) continue
    visited.add(child.id)
    if (child.status === 'done' || child.status === 'cancelled') continue
    if (child.status !== 'delegated') return true
    pending.push(...direct(child.id))
  }
  return false
}

export function ancestorProblem(channel, row, byId) {
  const seen = new Set()
  while (row.parentId) {
    if (seen.has(row.parentId)) return '任务层级异常，无法继续'
    seen.add(row.parentId)
    const child = row
    row = byId ? byId.get(child.parentId) : channel.tasks.find(task => task.id === child.parentId)
    if (!row) return '找不到上级任务'
    if (row.status === 'cancelled') return '请先恢复已取消的上级任务'
    // In v2, channel_assign closes the sender as delegated while its child
    // still owns the work. In v3, delegated means a superseded branch.
    if (channel.rulesVersion === 2 && row.status === 'delegated' && row.requestId && row.requestId === child.requestId
      && row.childTaskId === child.id && row.assignmentId && row.assignmentId === child.sourceId) continue
    if (['done', 'completed', 'delegated'].includes(row.status)) return '上级任务已结案或移交，请另建任务'
  }
}

export function replyOrganizer(channel, row) {
  const plan = channel.replyPlans?.[row.requestId]
  // Older versions only recorded parentTaskId when the first speaker started.
  if (!plan) return false
  if (plan.parentTaskId) return plan.parentTaskId === row.id
  if (row.parentId || row.sourceId !== row.requestId) return false
  const roots = channel.tasks.filter(t => !t.parentId && t.sourceId === row.requestId)
  return roots.length === 1 || row.memberId === channel.leaderId
}

export const latestChange = row => row.revisions?.findLast(item => ['replace','append'].includes(item.action))

// A published reply and a closed organizing task are independently durable.
// Never treat an absent result version as v1 for an edited request. Older
// records can still prove that the confirmed change preceded the discussion.
export function publishedReplyStatus(channel, row) {
  const plan = channel.replyPlans?.[row.requestId]
  if (!plan?.resultId || !replyOrganizer(channel, row)) return
  const reply = channel.tasks.find(t => t.id === plan.taskId)
  const discussion = channel.discussions.find(d => d.id === plan.discussionId)
  const result = channel.messages.find(m => m.id === plan.resultId)
  if (!reply || !discussion || !result || reply.status !== 'done' || reply.parentId !== row.id
    || reply.memberId !== plan.memberId || reply.requestId !== row.requestId || reply.resultId !== result.id
    || reply.replyDiscussionId !== discussion.id || discussion.taskId !== row.id || discussion.status !== 'completed'
    || discussion.replyMemberId !== plan.memberId || discussion.replyTaskId !== reply.id || discussion.replyResultId !== result.id
    || result.kind !== 'result' || result.taskId !== reply.id || result.replyTo !== row.requestId
    || result.author?.kind !== 'member' || result.author.id !== plan.memberId) return 'invalid'
  const change = latestChange(row)
  if (!change) return (plan.resultRequirementVersion ?? 1) === 1 ? 'verified' : 'review'
  if (plan.resultRequirementVersion != null) {
    if (plan.resultRequirementVersion !== change.version) return 'review'
    const revision = latestChange(reply)
    // In rc.17 an independent edit could have acknowledged a partial preview.
    return reply.parentRequirementVersion === change.version && revision?.confirmedParentVersion === change.version
      && revision.receivedParentVersion === change.version && revision.confirmedAt && change.confirmedAt ? 'verified' : 'review'
  }
  const receipt = row.receipts?.find(r => r.receiptId === change.confirmedReceipt)
  const kickoff = receipt?.actions?.find(a => a.tool === 'channel_discuss' && a.discussionId === discussion.id
    && a.replyMemberId === plan.memberId)
  return change.confirmedReceipt && receipt?.readVersion >= change.version && kickoff
    && [change.at, change.confirmedAt, kickoff.at, reply.at, result.at].every(Number.isSafeInteger)
    && change.at <= change.confirmedAt && change.confirmedAt <= kickoff.at && kickoff.at <= reply.at
    && reply.at <= result.at && reply.goal === row.instruction ? 'verified' : 'review'
}

export function transferProblem(channel, row, byId) {
  if (!['queued', 'delivering', 'paused', 'waiting'].includes(row.status)
    || row.status === 'waiting' && !(row.pendingQuestionId ?? row.questionId)) return '当前任务状态不能移交'
  if (row.treeRootId) return '任务树保留规划确认的负责人，请局部重试'
  if (row.discussionId) return '双人讨论棒次不能单独移交'
  if (row.replyDiscussionId) return '指定回复任务只能由用户指定的成员完成'
  if (replyOrganizer(channel, row)) return '指定回复流程的组织任务不能移交'
  return ancestorProblem(channel, row, byId)
}

export function restoreProblem(channel, row, byId, children) {
  if (row?.status !== 'cancelled' || row.cancellation?.by?.kind !== 'user'
    || row.cancellation.resumedAt) return '只有已由用户取消的任务可以显式恢复'
  const ancestor = ancestorProblem(channel, row, byId)
  if (ancestor) return ancestor
  const members = activeMembers(channel)
  if (!members.some(item => item.id === row.memberId)) return '原执行成员已移除，不能恢复原任务'
  const plan = channel.replyPlans?.[row.requestId]
  if (replyOrganizer(channel, row)) {
    if (plan.resultId) return '指定回复已公开交付，不能再次恢复'
    if (!plan.discussionId && row.memberId !== channel.leaderId) return '请先将原组织人设为组长，再恢复指定回复任务'
    if (!members.some(item => item.id === plan.memberId)) return '指定回复成员已离开，请重新安排任务'
    const discussion = plan.discussionId && channel.discussions.find(item => item.id === plan.discussionId)
    const stepId = plan.taskId ?? (discussion?.status === 'cancelled' && discussion.turns.at(-1)?.taskId)
    if (stepId) {
      const step = byId ? byId.get(stepId) : channel.tasks.find(item => item.id === stepId)
      if (!step || step.parentId !== row.id || step.status !== 'cancelled'
        || step.cancellation?.by?.kind !== 'user' || step.cancellation.resumedAt) {
        return '指定回复步骤已无法继续，请另建任务'
      }
    }
    if (discussion?.status === 'cancelled' && discussion.participants.some(person => !members.some(m => m.id === person.id))) {
      return '讨论成员已离开，请重新安排讨论'
    }
  }
  if (row.replyDiscussionId && (plan?.taskId !== row.id || plan.memberId !== row.memberId
    || plan.parentTaskId !== row.parentId || plan.discussionId !== row.replyDiscussionId || plan.resultId
    || !channel.discussions.some(item => item.id === row.replyDiscussionId && item.status === 'completed'))) {
    return '指定回复任务已变更或结束，请重新安排任务'
  }
  if (hasLiveChildren(channel, row, children)) return '仍有子任务执行中，无法恢复已取消的父任务'
  if (row.discussionId) return discussionRestoreProblem(channel, row)
}

export function discussionRestoreProblem(channel, row) {
  const discussion = channel.discussions.find(item => item.id === row.discussionId)
  const turn = discussion?.turns.at(-1)
  const plan = channel.replyPlans?.[row.requestId]
  if (discussion?.status !== 'cancelled' || discussion.taskId !== row.parentId
    || turn?.status !== 'cancelled' || turn.taskId !== row.id || turn.memberId !== row.memberId || turn.number !== row.discussionTurn
    || discussion.replyMemberId && (plan?.discussionId !== discussion.id || plan.taskId || plan.resultId)
    || channel.discussions.some(item => item.taskId === row.parentId && item.status === 'running')) {
    return '讨论进度已变化，不能单独恢复旧棒次'
  }
  const members = activeMembers(channel)
  if ([...discussion.participants.map(person => person.id), discussion.replyMemberId]
    .some(id => id && !members.some(member => member.id === id))) return '讨论成员已离开，请重新安排讨论'
}

// Changing the lead after kickoff does not transfer the organization task.
// Keep its original owner until delivery, even if that person is no longer
// the lead. Speakers are only needed until the last turn has been saved.
export function requiredReplyRoles(channel) {
  const required = new Set()
  let keepLeader = false
  if (channel.replyPlans) {
    const discussions = new Map((channel.discussions ?? []).map(item => [item.id, item]))
    for (const row of channel.tasks) {
      if (['done', 'completed', 'delegated', 'cancelled'].includes(row.status) || !replyOrganizer(channel, row)) continue
      const plan = channel.replyPlans[row.requestId]
      if (plan.resultId) continue
      required.add(row.memberId)
      required.add(plan.memberId)
      if (!plan.discussionId && row.memberId === channel.leaderId) keepLeader = true
      const discussion = discussions.get(plan.discussionId)
      if (discussion && discussion.status !== 'completed') {
        for (const participant of discussion.participants) required.add(participant.id)
      }
    }
  }
  return { requiredMembers: [...required], keepLeader }
}

// The web client reads the channel file directly. Publish the same allowances
// it will be checked against in the serialized command, never trust the snapshot on write.
export function refreshTaskActions(channel) {
  if (channel.rulesVersion !== continuousRulesVersion) return false
  const byId = new Map(channel.tasks.map(row => [row.id, row]))
  const children = new Map()
  for (const row of channel.tasks) {
    if (!row.parentId) continue
    if (!children.has(row.parentId)) children.set(row.parentId, [])
    children.get(row.parentId).push(row)
  }
  const transfer = [], restore = [], published = {}
  for (const row of channel.tasks) {
    if (row.status === 'paused' && channel.replyPlans?.[row.requestId]?.resultId && !hasLiveChildren(channel, row, children)) {
      const state = publishedReplyStatus(channel, row)
      if (state) published[row.id] = state
    }
    if (!transferProblem(channel, row, byId)) transfer.push(row.id)
    if (!restoreProblem(channel, row, byId, children)) restore.push(row.id)
  }
  const actions = { transfer, restore, ...requiredReplyRoles(channel) }
  if (Object.keys(published).length) actions.published = published
  if (JSON.stringify(channel.taskActions) === JSON.stringify(actions)) return false
  channel.taskActions = actions
  return true
}

// Accept an id, never a client-supplied excerpt. Mirror the public timeline's
// generated assignment rows; do not read private chats or discussion turns.
export function publicQuote(channel, id, taskId) {
  if (id === undefined) return undefined
  if (typeof id !== 'string' || !id || id.length > 128) throw new Error('引用标识无效')
  let source = channel.messages.find(m => m.id === id && ['message', 'assignment', 'result', 'question', 'answer', 'thread'].includes(m.kind))
  let planned
  if (!source && id.startsWith('planned-')) {
    planned = channel.tasks.find(t => t.id === id.slice(8) && t.parentId &&
      (t.kind === 'execution' || t.kind === 'report' || t.replyDiscussionId))
    if (planned && channel.messages.find(m => m.id === planned.sourceId)?.kind !== 'assignment') {
      source = { author: planned.assignedBy, text: planned.instruction || planned.goal }
    }
  }
  if (!source) throw new Error('当前频道中找不到引用的消息，请重新选择。')
  if (taskId) {
    const task = channel.tasks.find(t => t.id === taskId)
    const matches = planned ? planned.id === taskId : source.kind === 'assignment'
      ? task?.sourceId === id : source.taskId ? source.taskId === taskId
        : task && [task.requestId, task.sourceId, task.resultId, task.questionId].includes(id)
    if (!matches) throw new Error('引用消息不属于所选任务。')
  }
  const body = typeof source.text === 'string' ? source.text : ''
  const author = source.author?.name
  return { id, author: typeof author === 'string' ? author.slice(0, 256) : '成员',
    text: body.slice(0, 1200), truncated: body.length > 1200, hasFiles: Boolean(source.files?.length) }
}

export function post(channel, args) {
  if (!validChannelId(args.id)) throw new Error('消息标识无效')
  const existing = channel.messages.find(m => m.id === args.id)
  if (existing && existing.quote?.id !== args.quoteId) throw new Error('消息标识已用于其他引用')
  if (args.answerTo && args.quoteId !== undefined) throw new Error('请在原任务卡上单独答复问题')
  const quote = existing ? existing.quote : publicQuote(channel, args.quoteId)
  const files = fileReferences(args.files)
  const body = files.length && (args.text === undefined || typeof args.text === 'string' && !args.text.trim())
    ? '' : text(args.text, '消息')
  if (args.allMembers !== undefined && typeof args.allMembers !== 'boolean') throw new Error('全员投递选项无效')
  const continuous = channel.rulesVersion === continuousRulesVersion
  const mentionPattern = /(?:^|[\s，。；、(（])@/gu
  const mentionEnd = /^(?:$|[\s,.:;!?，。；：！？、）)])/u
  const mentions = [...body.matchAll(mentionPattern)].map(match => body.slice(match.index + match[0].length))
  const everyone = tail => ['全员', '所有人'].some(name => tail.startsWith(name) && mentionEnd.test(tail.slice(name.length)))
  const broadcastMentions = /@全体成员(?=$|[\s@,.:;!?，。；：！？、）)])/gu
  const broadcastBoundary = /[\s@,.:;!?，。；：！？、（(）)\p{Script=Han}]/u
  const allMembers = args.allMembers === true || (continuous && !args.answerTo
    && [...body.matchAll(broadcastMentions)].some(({ index }) => {
      if (!index || broadcastBoundary.test(body[index - 1])) return true
      const prefix = body.slice(0, index).toLocaleLowerCase()
      return activeMembers(channel).some(member => prefix.endsWith('@' + member.name.toLocaleLowerCase()))
    }))
  if (allMembers && channel.rulesVersion !== continuousRulesVersion) throw new Error('当前频道规则不支持全员投递')
  if (args.answerTo) {
    if (allMembers) throw new Error('答复任务时不能同时选择全员投递')
    if (existing) {
      const answered = channel.tasks.find(t => t.id === args.answerTo)
      if (existing.kind !== 'answer' || existing.taskId !== args.answerTo || !answered?.answers.includes(existing.id)
        || existing.text !== body || existing.author.kind !== 'user' || !sameFiles(existing, files)
        || (args.questionId !== undefined && existing.replyTo !== args.questionId)) {
        throw new Error('消息标识已用于其他内容')
      }
      return { duplicate: true, message: existing }
    }
    if (args.questionId && channel.messages.some(item => item.id === args.questionId && item.closedByTransfer)) {
      throw new Error('这个问题已因任务移交关闭')
    }
    const waiting = channel.tasks.find(t => t.id === args.answerTo && t.status === 'waiting')
    if (!waiting) throw new Error('这个问题已答复或已取消')
    if (channel.rulesVersion === continuousRulesVersion && ancestorProblem(channel, waiting)) throw new Error('上级任务已结束，无法继续答复')
    const questionId = waiting.pendingQuestionId ?? waiting.questionId
    if (args.questionId !== undefined && args.questionId !== questionId) throw new Error('这个问题已更新，请刷新后再答复')
    const row = message(channel, human, body, 'answer', questionId, args.id, files)
    row.taskId = waiting.id
    waiting.answers.push(row.id)
    waiting.pendingQuestionId = null
    waiting.answeredQuestionId = questionId
    if (waiting.planningStage === 'confirm') {
      const root = channel.tasks.find(task => task.id === waiting.treeRootId)
      const clarified = treeIntent(body, activeMembers(channel))
      if (clarified.recipientIds.length || clarified.reporterIds.length) {
        root.intent.recipientIds = clarified.recipientIds
        root.intent.reporterIds = clarified.reporterIds
      }
      root.intent.multipleDeliverables ||= clarified.multipleDeliverables
    }
    if (channel.rulesVersion === continuousRulesVersion && hasLiveChildren(channel, waiting)) {
      waiting.status = 'paused'
      waiting.waitingForChildren = true
      waiting.error = '已收到答复，等待子任务完成'
    } else {
      waiting.status = 'queued'
      waiting.noticeId = null
      delete waiting.waitingForChildren
      delete waiting.error
    }
    return { duplicate: false, message: row }
  }
  if (args.targets != null && !Array.isArray(args.targets)) throw new Error('点名列表无效')
  if (args.targets?.some(id => typeof id !== 'string' || !id)) throw new Error('成员标识无效')
  const explicitTargets = [...new Set(args.targets ?? [])].sort()
  if (existing?.explicitTargets) {
    if (existing.kind !== 'message' || existing.text !== body || existing.author.kind !== 'user' || !sameFiles(existing, files)
      || (existing.mentionIds !== undefined ? Boolean(existing.allMembers) !== allMembers : Boolean(existing.allMembers) !== (allMembers || mentions.some(everyone)))
      || !sameIds(existing.explicitTargets, explicitTargets)) {
      throw new Error('消息标识已用于其他内容')
    }
    return { duplicate: true, message: existing }
  }
  const members = activeMembers(channel)
  const leading = continuous ? leadingMembers(body, members, allMembers) : { members: [], goal: body }
  const replyMemberId = continuous && !allMembers && !leading.members.length ? explicitDiscussionReply(channel, body) : null
  const chosen = new Set([...leading.members.map(member => member.id), ...explicitTargets])
  // A typed mention is useful without a picker. Match complete roster names,
  // including spaces and punctuation, and keep names out of regular expressions.
  for (const tail of continuous ? [] : mentions) {
    const matched = members.filter(m => {
      const suffix = tail.slice(m.name.length)
      return tail.toLocaleLowerCase().startsWith(m.name.toLocaleLowerCase()) && mentionEnd.test(suffix)
    }).sort((a, b) => b.name.length - a.name.length)[0]
    if (!matched) throw new Error('未找到被点名的成员，请从频道成员列表选择')
    chosen.add(matched.id)
  }
  if (allMembers) for (const member of members) chosen.add(member.id)
  // Keep the addressed members as submitted, before applying the leader default.
  // A retry can arrive after the leader or the task status has changed.
  const targets = [...chosen].sort()
  if (existing) {
    const original = existing.targets ?? channel.tasks.filter(t => t.sourceId === args.id && !t.parentId).map(t => t.memberId).sort()
    const legacyDefault = existing.targets === undefined && !targets.length && original.length === 1 && !allMembers
    if (existing.kind !== 'message' || existing.text !== body || existing.author.kind !== 'user' || !sameFiles(existing, files)
      || Boolean(existing.allMembers) !== allMembers
      || (!legacyDefault && (original.length !== targets.length || original.some((id, index) => id !== targets[index])))) {
      throw new Error('消息标识已用于其他内容')
    }
    return { duplicate: true, message: existing }
  }
  if (!chosen.size && !channel.leaderId) throw new Error('组长空缺，请先指定组长或替换补位。')
  if (!chosen.size) chosen.add(channel.leaderId)
  const owners = [...chosen].map(id => {
    const found = members.find(m => m.id === id)
    if (!found) throw new Error('被点名的成员不在此频道')
    return found
  })
  const row = message(channel, human, body, 'message', null, args.id, files)
  if (quote) row.quote = quote
  row.targets = targets
  if (continuous) {
    row.explicitTargets = explicitTargets
    row.mentionIds = leading.members.map(member => member.id)
  }
  if (allMembers) row.allMembers = true
  if (!allMembers && leading.members.length > 1) {
    const root = startTaskTree(channel, row, leading.members, leading.goal || '请按频道需求协同完成交付。')
    return { duplicate: false, message: row, tasks: [root] }
  }
  const tasks = owners.map(owner => task(channel, owner, row))
  if (replyMemberId && owners.some(owner => owner.id === channel.leaderId)) {
    const organizer = tasks.find(task => task.memberId === channel.leaderId)
    channel.replyPlans ??= {}
    channel.replyPlans[row.id] = { memberId: replyMemberId, parentTaskId: organizer.id }
  }
  return { duplicate: false, message: row, tasks }
}

// Older transfers moved the unanswered question onto the successor. Reopen
// only that inherited wait, preserving answers already saved by older versions.
function closeInheritedQuestions(channel) {
  if (channel.rulesVersion !== continuousRulesVersion) return false
  let changed = false
  const tasks = new Map(channel.tasks.map(row => [row.id, row]))
  const answered = new Set(channel.messages.filter(item => item.kind === 'answer').map(item => item.replyTo))
  for (const question of channel.messages) {
    if (question.kind !== 'question' || question.closedByTransfer || answered.has(question.id)) continue
    const holder = tasks.get(question.taskId)
    if (!holder?.handoffs?.length) continue
    const original = holder.handoffs.map(handoff => tasks.get(handoff.fromTaskId)).find(row =>
      row?.status === 'delegated' && row.sourceId === question.replyTo && row.questionId === question.id)
    if (!original) continue

    const pending = (holder.pendingQuestionId ?? (holder.status === 'waiting' ? holder.questionId : null)) === question.id
    question.closedByTransfer = true
    question.taskId = original.id
    if (holder.questionId === question.id) holder.questionId = holder.answeredQuestionId ?? null
    if (holder.cancellation?.pendingQuestionId === question.id) holder.cancellation.pendingQuestionId = null
    if (pending) {
      holder.pendingQuestionId = null
      if (holder.status === 'waiting') {
        holder.waitingForChildren = hasLiveChildren(channel, holder)
        holder.status = holder.waitingForChildren ? 'paused' : 'queued'
        if (holder.waitingForChildren) holder.error = '接手任务并等待现有子任务'
        else delete holder.error
      }
      holder.handoffs.at(-1).closedQuestionId = question.id
    }
    if (Array.isArray(channel.pendingMemberMessages)) {
      channel.pendingMemberMessages = channel.pendingMemberMessages.filter(item =>
        item.messageId !== question.id || item.taskId === original.id)
    }
    changed = true
  }
  return changed
}

export class ChannelStore {
  constructor() { this.writes = new Map() }

  path(cwd, id) {
    if (!validChannelId(id)) throw new Error('频道标识无效')
    return join(cwd, '.dsh-group', 'channels', `${id}.json`)
  }

  // Only existing, frozen forks may still need a removed channel's public history.
  async read(cwd, id, { history = false } = {}) {
    const file = this.path(cwd, id)
    const raw = await readFile(file, 'utf8').catch(async error => {
      if (error.code !== 'ENOENT' || !await uploadEntry(`${file}.removed`)) throw error
      if (!history) throw new Error('频道已移除')
      return readFile(`${file}.removed`, 'utf8')
    })
    const state = JSON.parse(raw)
    // A stored v2 mapping is authoritative, including anchors minted separately
    // from the channel UUID. The host verifies these IDs against the workspace.
    if (![1, 2].includes(state.version) || state.id !== id || typeof state.sessionId !== 'string' || !state.sessionId
      || typeof state.cwd !== 'string' || !state.cwd || relative(cwd, state.cwd) !== '' || !Array.isArray(state.members)
      || !Array.isArray(state.messages) || !Array.isArray(state.tasks)) {
      throw new Error('频道数据版本或标识不匹配')
    }
    let upgraded = state.version !== 2
    if (state.rulesVersion === undefined) {
      state.rulesVersion = 2
      upgraded = true
    }
    if (![2, continuousRulesVersion].includes(state.rulesVersion)) throw new Error('频道规则版本不受支持')
    const sessions = new Set([state.sessionId]), members = new Set()
    for (const member of state.members) {
      if (!member.id || typeof member.sessionId !== 'string' || !member.sessionId || members.has(member.id)
        || member.sessionId === state.sessionId || (ownsMemberSession(member) && sessions.has(member.sessionId))) {
        throw new Error('频道成员与会话映射冲突')
      }
      members.add(member.id)
      if (ownsMemberSession(member)) sessions.add(member.sessionId)
    }
    if (!state.initialSettings) {
      state.initialSettings = { leaderId: state.leaderId, mode: state.mode }
      upgraded = true
    }
    if (!Array.isArray(state.initialSettings.members)) {
      state.initialSettings.members = draftMembers(state.members)
      upgraded = true
    }
    if (!Array.isArray(state.memberForks)) {
      state.memberForks = []
      upgraded = true
    }
    if (!Array.isArray(state.receipts)) {
      state.receipts = []
      upgraded = true
    }
    if (!Array.isArray(state.leaderNotices)) {
      state.leaderNotices = []
      upgraded = true
    }
    if (!state.rulesContextIds || typeof state.rulesContextIds !== 'object' || Array.isArray(state.rulesContextIds)) {
      state.rulesContextIds = {}
      upgraded = true
    }
    if (!Number.isSafeInteger(state.rulesRevision) || state.rulesRevision < 1) {
      state.rulesRevision = 1
      upgraded = true
    }
    if (state.rulesVersion === continuousRulesVersion) {
      for (const field of ['discussions', 'pendingDiscussionContexts']) {
        if (!Array.isArray(state[field])) {
          state[field] = []
          upgraded = true
        }
      }
    }
    state.version = 2
    for (const row of state.tasks) {
      if (!Array.isArray(row.answers)) {
        row.answers = []
        upgraded = true
      }
      if (!Array.isArray(row.receipts)) {
        row.receipts = []
        upgraded = true
      }
      if (state.rulesVersion === continuousRulesVersion && !Array.isArray(row.attempts)) {
        row.attempts = []
        upgraded = true
      }
      if (state.rulesVersion === continuousRulesVersion && !row.contextId && !structuralTask(row)) {
        row.contextId = randomUUID()
        upgraded = true
      }
      if (state.rulesVersion === continuousRulesVersion && !row.contextDeliveredTo) {
        row.contextDeliveredTo = {}
        upgraded = true
      }
      if (row.noticeId === undefined) {
        row.noticeId = null
        upgraded = true
      }
    }
    if (closeInheritedQuestions(state)) upgraded = true
    if (upgraded) Object.defineProperty(state, needsWrite, { value: true, configurable: true })
    return state
  }

  discussionTurnPath(cwd, channelId, contentId) {
    if (!validChannelId(channelId) || !validChannelId(contentId)) throw new Error('讨论发言标识无效')
    return join(cwd, '.dsh-group', 'discussion-turns', channelId, `${contentId}.txt`)
  }

  readDiscussionTurn(cwd, channelId, contentId) {
    return readFile(this.discussionTurnPath(cwd, channelId, contentId), 'utf8')
  }

  writeDiscussionTurn(cwd, channelId, contentId, body) {
    return this.publish(this.discussionTurnPath(cwd, channelId, contentId), body)
  }

  // Verify each existing parent, including the workspace itself. A broken link,
  // an unreadable directory or an offline workspace is not evidence of deletion.
  async missingChannelRecord(cwd, id) {
    const file = this.path(cwd, id)
    let parent = cwd
    await uploadDirectory(cwd, [])
    for (const part of ['.dsh-group', 'channels']) {
      const child = join(parent, part)
      if (!await uploadEntry(child)) return !(await readdir(parent)).some(name => name.toLowerCase() === part)
      await uploadDirectory(parent, [part])
      parent = child
    }
    return !await uploadEntry(file) && !await uploadEntry(`${file}.removed`)
  }

  async assertUploadChannel(cwd, id) {
    await uploadDirectory(cwd, ['.dsh-group', 'channels'])
    const state = await uploadFileInfo(this.path(cwd, id))
    if (state?.nlink !== 1) throw new Error('频道数据必须是普通文件且不能是链接')
  }

  async persistUploads(cwd, uploads, read, signal) {
    const staged = []
    try {
      for (const upload of uploads) {
        signal?.throwIfAborted()
        const directory = await uploadDirectory(cwd, upload.dirs, true)
        const path = join(cwd, upload.path)
        const pendingName = upload.ref.name.toLowerCase() === '.upload.tmp' ? '.upload.part' : '.upload.tmp'
        const temporary = join(cwd, ...upload.dirs, pendingName)
        const checkDirectory = async () => {
          if (!sameEntry(directory, await uploadDirectory(cwd, upload.dirs))) throw new Error('频道附件目录已改变')
        }
        let existing = await uploadFileInfo(path)
        const pending = await uploadFileInfo(temporary)
        if (pending) {
          // 进程可能在发布前停止，也可能在创建目标后、移除暂存名之前停止。
          const published = existing?.nlink === 2 && pending.nlink === 2 && sameEntry(existing, pending)
          if (pending.nlink !== 1 && !published) throw new Error('频道附件暂存路径包含链接')
          await checkDirectory()
          await unlink(temporary)
          if (published) existing = await uploadFileInfo(path)
        }
        if (existing) {
          await verifyUpload(path, existing, upload, signal)
          continue
        }
        await checkDirectory()
        const handle = await open(temporary, 'wx')
        const item = { checkDirectory, temporary, path }
        staged.push(item)
        try {
          item.entry = await handle.stat()
          await writeUpload(handle, upload, read, signal)
        } finally { await handle.close() }
      }
      // 全部字节验证成功后再发布。独占发布避免覆盖任何现有路径。
      for (const item of staged) {
        signal?.throwIfAborted()
        await item.checkDirectory()
        const pending = await uploadFileInfo(item.temporary)
        if (pending?.nlink !== 1 || !sameEntry(item.entry, pending)) throw new Error('频道附件暂存文件已改变')
        await link(item.temporary, item.path)
      }
    } finally {
      for (const item of staged) {
        await item.checkDirectory()
        const pending = await uploadFileInfo(item.temporary)
        if (pending && sameEntry(item.entry, pending)) await unlink(item.temporary)
      }
    }
  }

  async publish(file, body, beforePublish) {
    await beforePublish?.()
    await mkdir(dirname(file), { recursive: true })
    const temporary = `${file}.${randomUUID()}.tmp`
    try {
      const handle = await open(temporary, 'wx')
      try { await handle.writeFile(body); await handle.sync() } finally { await handle.close() }
      // Windows 上的短暂读锁可能阻止替换。重试前重新校验调用者。
      for (let attempt = 0; ; attempt++) {
        await beforePublish?.()
        try { await rename(temporary, file); break } catch (error) {
          if (process.platform !== 'win32' || !['EPERM', 'EBUSY', 'EACCES'].includes(error.code) || attempt >= 6) throw error
          await delay(10 * 2 ** attempt)
        }
      }
    } finally { await rm(temporary, { force: true }) }
  }

  // One DSH host owns the workspace sessions. Serialize each channel's changes
  // and publish a whole generation with a same-directory rename.
  serialize(file, work) {
    const operation = (this.writes.get(file) ?? Promise.resolve()).then(work)
    const settled = operation.catch(() => {})
    this.writes.set(file, settled)
    return operation.finally(() => { if (this.writes.get(file) === settled) this.writes.delete(file) })
  }

  remove(cwd, id, prepare, check) {
    const file = this.path(cwd, id)
    return this.serialize(file, async () => {
      await this.assertUploadChannel(cwd, id)
      const state = await this.read(cwd, id)
      if (await uploadEntry(`${file}.removed`)) throw new Error('已有同名频道备份，未覆盖')
      await prepare(state)
      check(state)
      await rename(file, `${file}.removed`)
    })
  }

  update(cwd, id, change, create = false, beforePublish) {
    const file = this.path(cwd, id)
    return this.serialize(file, async () => {
      let state
      try { state = await this.read(cwd, id) } catch (error) { if (!create || error.code !== 'ENOENT') throw error }
      if (state === undefined) state = await change()
      else {
        const changed = await change(state)
        if (changed === false && !state[needsWrite]) return state
        advanceTaskTrees(state)
      }
      refreshTaskActions(state)
      if (state[needsWrite]) delete state[needsWrite]
      await this.publish(file, JSON.stringify(state, null, 2), beforePublish)
      return state
    })
  }
}
