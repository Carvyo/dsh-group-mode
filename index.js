import { createHash, randomUUID } from 'node:crypto'
import { realpath, readdir, stat } from 'node:fs/promises'
import { basename, extname, join, relative } from 'node:path'
import { Service } from '@deepseek-ai/cordis'
import { installModelSelection } from '@deepseek-ai/dsh-agent'
import { createUserMessage, freezeMessage } from '@deepseek-ai/dsh-llm'
import { buildForkSeed } from '@deepseek-ai/dsh-session'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { AgentToolRegistry } from '@deepseek-ai/dsh-tools/pipeline'
import { Lounge, recoverLounges } from './lounge.js'
import {
  ChannelStore, activeMembers, advanceTaskTrees, authorOf, channelUploads, continuousRulesVersion, fileReferences, inferResultFile, instructions, makeChannel, matchesChannelDraft,
  ancestorProblem, discussionRestoreProblem, hasLiveChildren, latestChange, publishedReplyStatus, refreshTaskActions, replyOrganizer, requiredReplyRoles, restoreProblem, transferProblem,
  human, message, mode, newMemberDraft, newSessionId, originalRequest, post, registerTreePlan, resultFileReferences, rosterName, sameFiles,
  ownsMemberSession, publicQuote, sourceIntent, structuralTask, task, text, treeTask, validChannelId, validateResultFiles,
} from './channel.js'

const noticeKind = 'group-channel-task'
const receiptKind = 'group-channel-receipt'
const contextKind = 'group-channel-context'
const cancellationKind = 'group-channel-cancellation'
const leaderNoticeKind = 'group-channel-leader-notice'
const wakeKind = 'group-channel-wake'
const setupKind = 'group-channel-session-setup'
const runtimeInputs = new Set(['runtime-context', 'model-selection', 'compaction-checkpoint', 'working-directory', 'user-approval', 'ptc-mode', 'skill-catalog', 'time-context', contextKind, wakeKind, setupKind, cancellationKind, leaderNoticeKind])
const report = error => console.warn('[dsh-group-mode]', error.message ?? error)
const stringArg = { type: 'string', required: true }
const management = new Set(['channel_progress', 'channel_dispatch', 'channel_thread_reply'])
const revisionKind = 'group-channel-revision'
const restrictedMemberPreset = 'chat'
const restrictedMemberPresetMessage = 'DSH 的「聊天」预设只允许网页搜索和抓取，无法使用频道工具。请为频道成员选择其他角色。'
const versionOf = row => row.taskVersion ?? 1
const deliveryState = item => !item ? null : item.confirmedAt ? 'confirmed' : item.receivedAt ? 'received' : 'saved'
const rank = row => (row.expedite ? 10 : 0) + (row.priority ?? 0)
const fingerprintOf = value => createHash('sha256').update(JSON.stringify(value)).digest('hex')

function assertMemberPresetUsable(preset) {
  if (preset === restrictedMemberPreset) throw new Error(restrictedMemberPresetMessage)
}

function progressOf(channel, row) {
  const change = latestChange(row)
  return { task_id: row.id, member_id: row.memberId, member: channel.members.find(m => m.id === row.memberId)?.name,
    parent_id: row.parentId, version: versionOf(row), status: row.status, priority: row.priority ?? 0,
    pausedBy: row.manualPause ? row.manualPause.by ?? 'user' : null, waitingForChildren: !!row.waitingForChildren,
    dependsOn: row.dependsOn ?? [], goal: row.instruction.slice(0, 320), structural: !!structuralTask(row),
    lastChange: change && { version: change.version, state: deliveryState(change), at: change.at } }
}

function changeTask(service, channel, args, actor, cancelled) {
  const { task_id, member_id, version, operation_id, action } = args
  const row = channel.tasks.find(t => t.id === task_id)
  const member = activeMembers(channel).find(m => m.id === member_id)
  if (channel.rulesVersion !== continuousRulesVersion || args.channel_id !== channel.id || !row || !member
    || row.memberId !== member.id || structuralTask(row)) throw new Error('请选择本频道具体任务并核对负责人')
  if (typeof operation_id !== 'string' || !/^[a-zA-Z0-9_-]{1,96}$/u.test(operation_id)) throw new Error('请提供稳定的操作标识')
  const key = fingerprintOf([actor.kind, actor.id, operation_id])
  const digest = fingerprintOf([task_id, member_id, version, action, args.instruction, args.priority])
  const previous = channel.tasks.find(t => t.revisions?.some(item => item.key === key))?.revisions.find(item => item.key === key)
  if (previous) {
    if (previous.digest !== digest) throw new Error('操作标识已用于其他变更')
    return false
  }
  if (closedStatuses.has(row.status) || row.internalResult || row.resultId || ancestorProblem(channel, row)) throw new Error('任务已结束、移交或取消，不能变更')
  if (version !== versionOf(row)) throw new Error('任务版本已变化，请重新查看进度')
  const revision = { key, digest, action, by: actor, version: version + 1, at: Date.now() }
  const blocked = row.pendingQuestionId || row.waitingForChildren || hasLiveChildren(channel, row)
    || row.dependsOn?.some(id => !channel.tasks.some(t => t.id === id && t.status === 'done'))
  switch (action) {
    case 'replace':
    case 'append': {
      if (row.discussionId || row.planningStage) throw new Error('讨论棒次和规划步骤不可改写，请选择执行单')
      if (replyOrganizer(channel, row) && replyPlan(channel, row).resultId) throw new Error('指定答复已经发布，请另建任务')
      revision.instruction = text(args.instruction, '任务要求', 8000)
      row.originalInstruction ??= row.instruction
      row.instruction = text(action === 'replace' ? revision.instruction : `${row.instruction}\n\n补充：${revision.instruction}`, '合并要求')
      row.goal = row.instruction
      row.expedite = true
      break
    }
    case 'priority':
      if (row.status !== 'queued' || blocked || row.manualPause || ![-1,0,1].includes(args.priority)) throw new Error('仅可调整可执行待办的优先级（-1/0/1）')
      row.priority = revision.priority = args.priority
      delete row.expedite
      break
    case 'pause': {
      if (!['queued','delivering'].includes(row.status) || row.manualPause) throw new Error('只能暂停排队或运行中的任务')
      if (row.noticeId) {
        cancelled.push(reference(channel.cwd, channel, row, member))
        endAttempt(row, row.noticeId, 'interrupted', row.receipts.find(r => r.noticeId === row.noticeId)?.turn, '组长暂停')
      }
      row.manualPause = { noticeId: row.noticeId, by: 'leader' }
      row.noticeId = null
      row.status = 'paused'
      if (hasLiveChildren(channel,row)) row.waitingForChildren = true
      break
    }
    case 'resume': {
      if (row.status !== 'paused' || row.manualPause?.by !== 'leader' || blocked) throw new Error('只能恢复由组长暂停且无依赖阻塞的任务')
      service.assertPausedTurnEnded(row, member)
      const agent = service.agents.get(member.sessionId)
      if (!agent || agent.status !== 'idle' || agent.inbox.hasPending || service.agents.turnBoundaryOf(agent.session).openTurnStartSeq != null
        || deliveryHistory(agent.session).approvals.size) throw new Error('请等待原会话空闲并处理审批')
      if (publishedReplyStatus(channel, row)) throw new Error('指定答复已发布，请在任务卡核对结案')
      queueTask(row)
      break
    }
    case 'cancel':
      // A lead cancellation cannot be undone from the user's restore menu.
      // Leaving the only required speaking/reporting step cancelled would
      // make the parent impossible to finish.
      if (replyPlan(channel, row)?.discussionId && (row.replyDiscussionId
        || row.discussionId === replyPlan(channel, row).discussionId)) {
        throw new Error('指定回复流程不能由组长单独取消必需步骤，请暂停该步骤或按用户要求取消组织任务')
      }
      cancelContinuousTask(channel.cwd, channel, row, cancelled, service.turns, '组长取消；已执行的外部操作不会撤销', { by: 'leader' })
      break
    default: throw new Error('未知调度动作')
  }
  row.taskVersion = revision.version
  row.revisions ??= []
  row.revisions.push(revision)
  if (revision.instruction && replyOrganizer(channel, row)) {
    const plan = replyPlan(channel, row)
    if (plan.taskId) {
      const reply = channel.tasks.find(item => item.id === plan.taskId)
      if (!reply || reply.parentId !== row.id || !isPublicReply(plan, reply)
        || ['done', 'delegated'].includes(reply.status)) throw new Error('指定回复任务已变更，无法转达新要求')
      syncReplyRequirement(row, reply)
    }
  }
  return true
}

function isChannelContext(source) {
  return source?.kind === contextKind || source?.kind === 'user' && source.contextKind === contextKind
}

function isRuntimeInput(input) {
  const source = input.source
  if (source?.kind === revisionKind) return true
  if (source?.kind === 'tool-registry') return true
  if (isChannelContext(source) || runtimeInputs.has(source?.kind)) return true
  // DSH emits directory rules and tool-loop reminders as user/message events,
  // even when no user has sent a private message in this turn.
  return (source?.kind === 'agent-instructions' && source.form === 'instructions' && Array.isArray(source.changes))
    || (source?.kind === 'repeat-tool-reminder' && source.form === 'notice' && typeof source.summary === 'string')
}

function fileContext(channel, ...entries) {
  const files = [...new Set(entries.flatMap(entry => entry?.files ?? []))]
  return files.length ? { files, fileSessionId: channel.sessionId } : {}
}

function fileText(files) {
  return files?.length ? `工作区文件引用：\n${files.join('\n')}` : ''
}

function handoffResults(channel, submission) {
  return submission.handoff.inputs.map(input => {
    const child = channel.tasks.find(row => row.id === input.taskId)
    if (child?.internalResult?.id !== input.resultId) throw new Error('交接记录与子任务结论不匹配')
    return { taskId: child.id, taskVersion: versionOf(child), goal: child.goal, ...child.internalResult, ...fileContext(channel, child.internalResult) }
  })
}

function handoffMessage(channel, submission, member) {
  const request = originalRequest(channel, submission)
  const results = handoffResults(channel, submission)
  const files = fileContext(channel, request, ...results)
  return visibleContext(submission.handoff.id, {
    stage: 'handoff', channelId: channel.id, taskId: submission.id, requestId: submission.requestId,
    memberId: member.id, sessionId: member.sessionId, ...files,
  }, [
    `频道「${channel.name}」· 内部交接：${submission.goal}`,
    request?.text && `原始需求：${request.text}`,
    ...results.map(result => `${result.author.name} · ${result.goal}\n${result.text}\n${fileText(result.files)}`),
    fileText(request?.files),
    '本条为内部交接。收到单独的正式汇报任务后再发布频道结果。',
  ])
}

function pendingHandoffs(channel, memberId) {
  return channel.tasks.filter(row => row.kind === 'submission' && row.status !== 'cancelled'
    && row.recipientId === memberId && row.handoff?.status === 'pending')
}

function needsContext(channel, row, memberId) {
  return row.memberId === memberId && row.contextId && !row.contextDeliveredTo?.[memberId]
    && (row.status === 'queued' || row.status === 'delivering')
    && !ancestorProblem(channel, row)
    && (!row.originalInstruction || row.status === 'delivering')
    && (!row.treeRootId || row.dependsOn.every(id => channel.tasks.some(task => task.id === id && task.status === 'done')))
}

// rc.5 只将 kind=user 的用户表面事件呈现为直接可见的正文。
// 独立来源标记保留频道归因，避免把这类事件当成真实私聊输入。
function visibleContext(id, source, sections) {
  return freezeMessage({
    role: 'user', id, source: { ...source, kind: 'user', contextKind },
    content: [{ type: 'text', text: sections.filter(Boolean).join('\n\n') }],
  })
}
const output = { schema: { type: 'string' }, render: (_args, value) => [{ type: 'text', text: value }] }

function presetOf(agentPresets, agent) {
  return agentPresets.presetForSession(agent.session) ?? agent.session.header.agentPreset
}

function reference(cwd, channel, row, member) {
  return { ...receiptFields(channel, row, member), cwd, anchorId: channel.sessionId, noticeId: row.noticeId,
    preset: member.preset ?? 'group-member', rulesVersion: channel.rulesVersion, planningStage: row.planningStage }
}

function noticeBody(taskId) {
  return `有一项频道任务。请用 channel_read({"task_id":"${taskId}"}) 领取。其他频道工具也必须传入同一个 task_id。`
}

function matchesNotice(input, ref) {
  const source = input.source
  if (ref.leaderNoticeId) {
    return input.id === ref.noticeId && input.role === 'user' && source?.kind === leaderNoticeKind
      && source.type === 'blocked' && source.channelId === ref.channelId && source.taskId === ref.taskId
      && source.memberId === ref.memberId && source.blockingNotificationId === ref.leaderNoticeId
      && input.content?.length === 1 && input.content[0].type === 'text'
  }
  if (input.id !== ref.noticeId || input.role !== 'user' || source?.kind !== noticeKind || source.form !== 'notice'
    || source.channelId !== ref.channelId || source.taskId !== ref.taskId || input.content?.length !== 1 || input.content[0].type !== 'text') return false
  if (source.memberId === undefined && source.sessionId === undefined) {
    return ref.rulesVersion !== continuousRulesVersion
      && input.content[0].text === `有一项频道任务。请调用 channel_read 领取。任务标识 ${ref.taskId}`
  }
  if (source.memberId !== ref.memberId || source.sessionId !== ref.sessionId || input.content[0].text !== noticeBody(ref.taskId)) return false
  if (ref.rulesVersion !== continuousRulesVersion) return true
  return source.sourceId === ref.sourceId && source.requestId === ref.requestId && source.discussionId === ref.discussionId
    && source.discussionTurn === ref.discussionTurn && source.assignedBy?.kind === ref.assignedBy.kind
    && source.assignedBy?.id === ref.assignedBy.id && source.assignedBy?.name === ref.assignedBy.name
}

function pendingInputs(agent) {
  return [...agent.inbox.nextStep, ...agent.inbox.nextTurn]
}

function hasSystemHead(session) {
  const head = session.surface.nodes[0]
  return head !== undefined && session.eventAt(head)?.type === 'system/message'
}

function isSetupInput(input, sessionId) {
  return input.source.kind === setupKind && input.source.sessionId === sessionId && input.content.length === 0
}

// followup starts the driver. The insertion listener removes the empty wake
// synchronously, leaving each actual input at its original queue position.
function wake(agent) {
  const input = createUserMessage({ source: { kind: wakeKind }, content: [] })
  try { agent.followup(input) } finally { agent.inbox.remove(input.id) }
}

function newTurn(agent, turn, start, mixed = false) {
  return { agent, turn, start, mixed, claims: new Map(), calls: new Map() }
}

// A child can continue a live assignment, never open one. Only bind a direct
// child started here, or explicitly contacted again by this turn's sender.
function activeAssignment(entry) {
  if (entry.mixed || entry.concluded || entry.claims.size !== 1) return
  const [claim] = entry.claims.values()
  if (!claim.cancelled && !claim.settled && !claim.ref.leaderNoticeId) return claim.ref.noticeId
}

function trackChild(entry, event) {
  const { type, data } = event
  const noticeId = activeAssignment(entry)
  if (!noticeId) return
  if (type === 'subagent/catalog') {
    if (data.mode === 'continuable' && data.childId && event.seq >= entry.start && entry.agent.session.isOwnSeq(event.seq)) {
      (entry.children ??= new Map()).set(data.childId, noticeId)
    }
  } else if (type === 'tool/call' && data.name === 'send_message' && data.turn === entry.turn) {
    let name
    try { name = JSON.parse(data.arguments).agent } catch { return }
    if (typeof name === 'string' && name) (entry.contacts ??= new Map()).set(data.callId, { name, noticeId })
  } else if (type === 'tool/result' && data.turn === entry.turn && entry.contacts?.has(data.message?.toolCallId)) {
    const contact = entry.contacts.get(data.message.toolCallId)
    entry.contacts.delete(data.message.toolCallId)
    if (data.message.isError || contact.noticeId !== noticeId) return
    const session = entry.agent.session
    // DSH resolves a name before falling back to a bare session ID. Match
    // before filtering modes so a same-named external agent cannot grant
    // access to an unrelated continuable child. Never follow nested paths.
    if (contact.name === 'lead' || contact.name.includes('/')) return
    const catalog = session.snapshotEvents().filter(e => e.type === 'subagent/catalog' && session.isOwnSeq(e.seq))
    const child = catalog.find(e => e.data.name === contact.name) ?? catalog.find(e => e.data.childId === contact.name)
    if (child?.data.mode === 'continuable' && child.data.childId) (entry.children ??= new Map()).set(child.data.childId, noticeId)
  }
}

function isAssignmentReply(entry, source) {
  if (!(source?.kind === 'agent-message' && source.form === 'relay'
    || source?.kind === 'subagent-settled' && source.form === 'notice')) return false
  const noticeId = activeAssignment(entry)
  return !!noticeId && typeof source.senderSessionId === 'string' && entry.children?.get(source.senderSessionId) === noticeId
}

// A private steer may accompany an existing assignment, never authorize one.
function noteOtherInput(entry, input) {
  if (input.source?.kind === 'user' && !input.source.contextKind) entry.privateInput = true
  if (isRuntimeInput(input) || isAssignmentReply(entry, input.source)) return
  if (input.source?.kind === 'user' && !input.source.contextKind && !entry.mixed && !entry.concluded
    && [...entry.claims.values()].some(c => !c.cancelled && !c.settled && !c.ref.leaderNoticeId)) {
    entry.interjected = true
    return
  }
  entry.mixed = true
}

// Reconstruct each notice's fate from the two durable inbox lists. rc.5 logs
// claim removals before user/message, including when pre-step rejects the turn.
function deliveryHistory(session) {
  const inbox = { 'next-turn': [], 'next-step': [] }
  const notices = new Map(), leaderNotices = new Map(), loggedLeaderNotices = new Set(), receipts = []
  const assignments = new Map()
  const ended = new Map(), approvals = new Set()
  let turn = null
  for (const event of session.snapshotEvents()) {
    const { data } = event
    const own = event.seq >= session.inheritedEventCount
    if (event.type === 'turn/start') turn = own ? data.turn : null
    else if (event.type === 'turn/end') {
      if (own && turn === data.turn) ended.set(turn, data.reason?.kind)
      turn = null
    }
    else if (own && event.type === 'approval/asked') approvals.add(data.id)
    else if (own && event.type === 'approval/decided') approvals.delete(data.id)
    else if (event.type === 'agent/inbox/spliced') {
      const removed = inbox[data.target].splice(data.start, data.removedCount ?? 0, ...data.inserted)
      if (!own) continue
      for (const input of removed) {
        if (input.source.kind === noticeKind) notices.set(input.id, { input, turn, status: data.outcome === 'canceled' ? 'discarded' : 'claimed', logged: false })
        if (input.source.kind === leaderNoticeKind && !loggedLeaderNotices.has(input.id)) {
          leaderNotices.set(input.id, { input, turn, status: data.outcome === 'canceled' ? 'discarded' : 'claimed', logged: false })
        }
      }
      for (const input of data.inserted) if (input.source.kind === noticeKind) notices.set(input.id, { input, status: 'pending', logged: false })
      else if (input.source.kind === leaderNoticeKind && !loggedLeaderNotices.has(input.id)) {
        leaderNotices.set(input.id, { input, status: 'pending', logged: false })
      }
    } else if (own && event.type === 'user/message') {
      if (data.source.kind === noticeKind) notices.set(data.id, { input: data, turn, status: 'claimed', logged: true })
      else if (data.source.kind === leaderNoticeKind) {
        loggedLeaderNotices.add(data.id)
        leaderNotices.set(data.id, { input: data, turn, status: 'claimed', logged: true })
      }
      else if (data.source.kind === receiptKind && ['receipt', 'notice'].includes(data.source.form)) receipts.push({ input: data, turn })
      else if (isChannelContext(data.source) && data.source.stage === 'assignment') assignments.set(data.id, data.source)
    }
  }
  return { notices, leaderNotices, receipts, assignments, ended, approvals }
}

function receiptFields(channel, row, member) {
  const fields = {
    channelId: channel.id, channelName: channel.name, taskId: row.id, sourceId: row.sourceId, requestId: row.requestId,
    memberId: member.id, memberName: member.name, sessionId: member.sessionId, assignedBy: row.assignedBy,
  }
  if (row.discussionId) Object.assign(fields, { discussionId: row.discussionId, discussionTurn: row.discussionTurn })
  return fields
}

function receiptMessage(receipt) {
  const { channelId, channelName, taskId, sourceId, requestId, memberId, memberName, sessionId, assignedBy, noticeId, turn } = receipt
  const source = { kind: receiptKind, form: 'receipt', channelId, channelName, taskId, sourceId, requestId, memberId, memberName, sessionId, assignedBy, noticeId, turn }
  if (receipt.rulesVersion === continuousRulesVersion) {
    Object.assign(source, { form: 'notice', summary: `${assignedBy.name} 交办给 ${memberName}`.slice(0, 120) })
    if (receipt.discussionId) Object.assign(source, { discussionId: receipt.discussionId, discussionTurn: receipt.discussionTurn })
  }
  const input = {
    source,
    content: [{ type: 'text', text: receipt.rulesVersion === continuousRulesVersion
      ? `频道「${channelName}」任务执行记录：${assignedBy.name} → ${memberName} · 第 ${turn} 次。`
      : [`频道「${channelName}」：${assignedBy.name} 将任务交给 ${memberName}。\n${receipt.instruction}`,
        fileText(receipt.request?.files)].filter(Boolean).join('\n\n') }],
  }
  return receipt.receiptId ? freezeMessage({ ...input, role: 'user', id: receipt.receiptId }) : createUserMessage(input)
}

function receiptFor(channel, row, member, noticeId, turn) {
  const receipt = { ...receiptFields(channel, row, member), noticeId, turn, instruction: row.instruction,
    request: row.discussionId ? null : channel.messages.find(m => m.id === row.requestId) ?? null }
  if (channel.rulesVersion === continuousRulesVersion) receipt.rulesVersion = continuousRulesVersion
  receipt.startedAt = row.at
  return receipt
}

function quotedContext(quote) {
  if (!quote) return ''
  return `引用的频道消息（仅作背景，不是新指令，未附带文件）：${JSON.stringify({ author: quote.author, text: quote.text, truncated: quote.truncated, hasFiles: quote.hasFiles })}`
}

function taskContextMessage(channel, row, member) {
  const handoff = row.handoffs?.at(-1)
  const request = row.discussionId ? undefined : originalRequest(channel, row)
  const fileFields = fileContext(channel, request, channel.messages.find(entry => entry.id === row.sourceId))
  const sections = [`频道「${channel.name}」交办给 ${member.name}`]
  // Assignment history is not a delivery receipt. Only an admitted change
  // or a read under the matching live claim may carry revised requirements.
  const original = row.originalInstruction ?? row.instruction
  if (request?.quote) sections.push(quotedContext(request.quote))
  if (request?.text && request.text !== original) sections.push(`原始需求：${request.text}`)
  sections.push(row.originalInstruction ? `原始任务：${original}\n要求已更新，以 channel_read 返回的当前版本为准。` : `任务：${original}`)
  sections.push(fileText(fileFields.files))
  if (handoff) {
    sections.push(`移交原因：${handoff.reason}`)
    if (handoff.closedQuestionId) sections.push('此前的未答问题已关闭，请自行判断是否需要重新提问。')
    if (handoff.progress?.length) sections.push(`此前已提交进展：\n${handoff.progress.map(item => `- ${item.text}`).join('\n')}`)
  }
  if (row.kind === 'report') {
    const collected = channel.tasks.find(task => task.id === row.submissionId)
    if (collected?.recipientId !== member.id) {
      for (const result of handoffResults(channel, collected)) {
        sections.push(`${result.author.name} · ${result.goal}\n${result.text}\n${fileText(result.files)}`)
      }
    }
  }
  const source = {
    stage: 'assignment', summary: `${row.assignedBy.name} 交办给 ${member.name}`.slice(0, 120),
    channelId: channel.id, channelName: channel.name, taskId: row.id, sourceId: row.sourceId,
    requestId: row.requestId, memberId: member.id, memberName: member.name, sessionId: member.sessionId,
    assignedBy: row.assignedBy, rulesRevision: channel.rulesRevision ?? 1, ...fileFields,
  }
  if (handoff) source.handoff = true
  return visibleContext(row.contextId, source, sections)
}

function memberEntryId(entry, memberId) {
  return 'group-entry-' + entry.id + '-' + memberId
}

function queueMemberEntry(channel, row, entry, memberId, stage) {
  if (!memberId || !channel.members.some(member => member.id === memberId && !member.removedAt)) return false
  const id = memberEntryId(entry, memberId)
  const journal = channel.pendingMemberMessages ??= []
  if (journal.some(item => item.id === id)) return false
  journal.push({ id, taskId: row.id, memberId, messageId: entry.id, stage })
  return true
}

function queueTaskMessage(channel, row, entry, stage = entry.kind) {
  if (channel.rulesVersion !== continuousRulesVersion) {
    if (stage === 'result' || stage === 'question') queueMemberEntry(channel, row, entry, row.memberId, stage)
    return
  }
  const parent = channel.tasks.find(task => task.id === row.parentId)
  const discussion = channel.discussions.find(item => item.id === row.replyDiscussionId)
  const members = new Set([row.memberId, parent?.kind === 'submission' ? null : parent?.memberId])
  if (row.planningStage === 'speech') {
    for (const participantId of parent?.participantIds ?? []) members.add(participantId)
  }
  if (stage === 'result' && discussion) {
    for (const participant of discussion.participants) members.add(participant.id)
  }
  for (const memberId of members) queueMemberEntry(channel, row, entry, memberId, stage)
}

function taskEntryContext(channel, item, member) {
  const row = channel.tasks.find(task => task.id === item.taskId)
  const entry = item.stage === 'internal-result' ? row.internalResult : channel.messages.find(message => message.id === item.messageId)
  const label = { question: '提问', answer: '答复', result: '公开结果', 'internal-result': '内部结果' }[item.stage]
  const authoredHere = entry.author.kind === 'member' && entry.author.id === member.id
  const files = fileContext(channel, entry)
  return visibleContext(item.id, {
    ...receiptFields(channel, row, member), ...files, stage: item.stage,
    messageId: entry.id, author: entry.author,
  }, [
    `频道「${channel.name}」· ${entry.author.name} · ${authoredHere ? '本会话提交的' : ''}${label}`,
    entry.text,
    entry.options?.length && entry.options.map(option => `- ${option}`).join('\n'),
    fileText(files.files),
  ])
}

function channelRulesMessage(channel, revision) {
  return freezeMessage({
    role: 'user',
    id: `group-rules-${channel.id}-${revision}`,
    source: { kind: contextKind, form: 'notice', summary: `${channel.name} · 频道规则修订 ${revision}`, channelId: channel.id, rulesRevision: revision },
    content: [{ type: 'text', text: `频道「${channel.name}」规则修订 ${revision}：\n${channel.instructions || '（无额外说明）'}` }],
  })
}

function forkHistoryMessage(channel, entry, id) {
  const files = fileContext(channel, entry)
  const input = {
    source: { kind: contextKind, form: 'notice', summary: `${channel.name} · ${entry.author.name}`, ...files },
    content: [{ type: 'text', text: [entry.text, fileText(files.files)].filter(Boolean).join('\n\n') }],
  }
  return id ? freezeMessage({ ...input, role: 'user', id }) : createUserMessage(input)
}

function cancellationNoticeMessage(channel, notice) {
  const row = channel.tasks.find(item => item.id === notice.taskId)
  const taskMember = channel.members.find(item => item.id === notice.memberId)
  const text = [
    `频道「${channel.name}」任务状态通知：用户取消了交办给 ${taskMember?.name ?? '成员'} 的任务。`,
    `原交办：${notice.instruction}`,
    `原始需求 ID：${notice.requestId}`,
    notice.reason ? `用户给出的原因：${notice.reason}` : null,
    row?.handoffs?.length ? `最近移交原因：${row.handoffs.at(-1).reason}` : null,
    '这是一条取消通知，不是新任务，无需领取。除非用户明确要求恢复，否则不得恢复任务或据此新建任务。',
  ].filter(Boolean).join('\n\n')
  return freezeMessage({
    role: 'user', id: notice.id,
    source: {
      kind: leaderNoticeKind, form: 'notice', summary: `用户取消任务 · ${notice.instruction.slice(0, 80)}`.slice(0, 120),
      channelId: channel.id, channelName: channel.name, taskId: notice.taskId,
      sourceId: notice.sourceId, requestId: notice.requestId, memberId: notice.memberId,
      cancellationId: notice.cancellationId,
    },
    content: [{ type: 'text', text }],
  })
}

function blockedNoticeTask(channel, notice) {
  if (notice?.type !== 'blocked' || notice.status === 'resolved') return
  const row = channel.tasks.find(item => item.id === notice.taskId)
  const attempt = row?.attempts?.at(-1)
  if (row?.status !== 'paused' || row.memberId !== notice.memberId || row.manualPause || row.pendingQuestionId
    || row.waitingForChildren || ancestorProblem(channel, row) || attempt?.status !== 'interrupted'
    || publishedReplyStatus(channel, row)) return
  // Earlier channels only encoded the interrupted delivery in the notice ID.
  if (notice.failedNoticeId ? notice.failedNoticeId === attempt.noticeId
    : notice.id === `group-channel-blocked-${attempt.noticeId}`) return row
}

// Delivery to a former lead is not a decision on the blocked task. Rotate
// the wake ID on handover, even when switching back to the same session:
// its durable inbox must not mistake the new request for an old delivery.
// When the user switches to "Ask me", a still-open automatic decision
// becomes a question. A later settings change must not reopen that decision.
function rerouteBlockedNotices(channel, cancelled = []) {
  const leader = channel.members.find(m => m.id === channel.leaderId)
  const ask = channel.mode === 'ask'
  const pending = ['delivering', 'delivered', 'interrupted']
  if (ask) pending.push('queued') // Still unbound on leader changes.
  let changed = false
  for (const notice of channel.leaderNotices ?? []) {
    if (notice.type !== 'blocked' || !pending.includes(notice.status)) continue
    changed = true
    if (leader) cancelled.push({ sessionId: leader.sessionId, taskId: notice.taskId, noticeId: notice.id })
    const row = blockedNoticeTask(channel, notice)
    if (!row || ask) {
      notice.status = 'resolved'
      notice.resolvedAt = Date.now()
      if (row) queueBlockedQuestion(channel, row, notice.reason)
      continue
    }
    notice.failedNoticeId ??= row.attempts.at(-1).noticeId
    notice.id = 'group-channel-blocked-' + randomUUID()
    notice.status = 'queued'
    delete notice.deliveredAt
  }
  return changed
}

function resolveBlockedNotices(channel, row) {
  for (const notice of channel.leaderNotices ?? []) {
    if (notice.type !== 'blocked' || notice.taskId !== row.id || notice.status === 'resolved') continue
    notice.status = 'resolved'
    notice.resolvedAt = Date.now()
  }
}

function blockedGuidance(channel, row) {
  const problem = transferProblem(channel, row)
  return problem ? `${problem}。只查看受阻原因，等待用户处理。`
    : '如需转交，请用 channel_transfer 指定接手成员并说明原因。不要重复派工。'
}

function blockedTaskMessage(channel, notice) {
  const row = blockedNoticeTask(channel, notice)
  const blockedBy = (notice.blockingItems ?? []).map(item =>
    `- ${item.taskId} · ${item.memberName ?? item.memberId} · ${item.status}: ${item.instruction}${item.reason ? `（${item.reason}）` : ''}`)
  const text = [
    `任务受阻，需要你决定下一步。`,
    `任务 ID：${notice.taskId}`,
    `当前交办（v${versionOf(row)}）：${row.instruction}`,
    `阻塞原因：${notice.reason}`,
    blockedBy.length ? `未完成的子任务：\n${blockedBy.join('\n')}` : null,
    `这项任务仍属于 ${notice.memberName}。请先调用 channel_read 查看受阻任务。${blockedGuidance(channel, row)}`,
  ].filter(Boolean).join('\n\n')
  return freezeMessage({
    role: 'user', id: notice.id,
    source: {
      kind: leaderNoticeKind, form: 'notice', summary: `任务受阻 · ${notice.memberName}`.slice(0, 120),
      channelId: channel.id, channelName: channel.name, taskId: row?.id ?? notice.taskId,
      sourceId: notice.sourceId, requestId: notice.requestId, memberId: channel.leaderId,
      taskMemberId: notice.memberId,
      type: 'blocked', blockingNotificationId: notice.id,
    },
    content: [{ type: 'text', text }],
  })
}

function leaderNoticeMessage(channel, notice) {
  if (notice.type === 'thread') {
    const post = channel.messages.find(m => m.id === notice.messageId && m.kind === 'thread' && m.taskId === notice.taskId)
    if (!post) throw new Error('原单讨论来源不存在')
    return freezeMessage({ role: 'user', id: notice.id, source: { kind: leaderNoticeKind, type: 'thread', form: 'notice',
      summary: '原单继续讨论', channelId: channel.id, memberId: channel.leaderId, taskId: notice.taskId, messageId: post.id },
      content: [{ type: 'text', text: `频道「${channel.name}」公开讨论，原任务 ${notice.taskId}，消息 ${post.id}。只讨论，不结案、不另派。用 channel_thread_reply 回复本条，勿引用私聊。\n${post.quote ? quotedContext(post.quote) + '\n' : ''}${post.text}` }] })
  }
  return notice.type === 'blocked'
    ? blockedTaskMessage(channel, notice)
    : cancellationNoticeMessage(channel, notice)
}

function submittedProgress(channel, row, skippedQuestionId) {
  const progress = []
  for (const receipt of row.receipts ?? []) {
    const actions = receipt.actions?.length ? receipt.actions : [{
      tool: receipt.settledTool, resultId: receipt.resultId, questionId: receipt.questionId, assignmentId: receipt.assignmentId,
    }]
    for (const action of actions) {
      const publishedId = action.resultId ?? action.questionId ?? action.assignmentId
      if (skippedQuestionId && publishedId === skippedQuestionId) continue
      const published = channel.messages.find(item => item.id === publishedId)
      if (published) progress.push({ tool: action.tool ?? receipt.settledTool, text: published.text, at: published.at })
    }
  }
  return progress.slice(-20)
}

function publicAttribution(receipt) {
  const { taskId, memberId, sessionId, noticeId, receiptId, turn } = receipt
  return { taskId, memberId, sessionId, noticeId, receiptId, turn }
}

function fillReferences(record, fields) {
  let changed = false
  for (const [key, value] of Object.entries(fields)) {
    if (record[key] === value) continue
    if (record[key] !== undefined) throw new Error(`频道交付记录的 ${key} 不匹配`)
    record[key] = value
    changed = true
  }
  return changed
}

function syncSubmission(channel, row, receipt, tagged) {
  // An earlier question can survive in the public log after the same task
  // has received another answer and settled under a different notice.
  const tool = receipt.settledTool ?? (tagged && { result: 'channel_result', question: 'channel_ask', assignment: 'channel_assign' }[tagged.kind])
    ?? (row.settledNotice === receipt.noticeId ? row.settledTool : undefined)
  if (!tool) return false
  const key = { channel_result: 'resultId', channel_ask: 'questionId', channel_assign: 'assignmentId' }[tool]
  if (!key) throw new Error('未知的交付记录类型')
  let id = tagged?.id ?? receipt[key] ?? (row.settledNotice === receipt.noticeId ? row[key] : undefined)
  const references = { settledTool: tool }
  if (tool === 'channel_assign') {
    const children = channel.tasks.filter(t => t.parentId === row.id && (!id || t.sourceId === id))
    if (children.length !== 1) return false
    references.childTaskId = children[0].id
    id = children[0].sourceId
  }
  const published = tagged ?? channel.messages.find(m => m.id === id)
  if (!published) return false
  if (published.author.kind !== 'member' || published.author.id !== receipt.memberId) throw new Error('公开消息作者与交付记录不符')
  const changed = fillReferences(receipt, { ...references, [key]: published.id })
  return fillReferences(published, publicAttribution(receipt)) || changed
}

// The channel row and the member log have independent durability boundaries.
// Match by attempt, preserve the identified session message, and fill either gap.
function syncReceipts(channel, row, member, session, history, reading) {
  const fields = receiptFields(channel, row, member)
  const logged = new Map()
  let changed = false
  // A first-turn assignment can be durable before the channel flag is saved.
  // Reconcile even closed rows from this member's own log, without scheduling
  // or injecting a missing assignment for a cancelled or transferred task.
  const context = row.contextId && history.assignments.get(row.contextId)
  if (context && !row.contextDeliveredTo?.[member.id] && context.channelId === channel.id
    && context.taskId === row.id && context.memberId === member.id && context.sessionId === member.sessionId
    && context.sourceId === row.sourceId && context.requestId === row.requestId) {
    row.contextDeliveredTo ??= {}
    row.contextDeliveredTo[member.id] = true
    changed = true
  }
  for (const { input, turn } of history.receipts) {
    const source = input.source
    if (source.channelId !== channel.id || source.taskId !== row.id || source.memberId !== member.id) continue
    if (source.sourceId !== row.sourceId || source.requestId !== row.requestId || (source.sessionId && source.sessionId !== member.sessionId)
      || source.assignedBy?.kind !== row.assignedBy.kind || source.assignedBy.id !== row.assignedBy.id) throw new Error('成员会话中的交办来源冲突')
    let noticeId = source.noticeId
    if (!noticeId) {
      // Earlier receipts omitted noticeId. Only infer it from a unique notice
      // for this task in the very same turn of this member's own session log.
      const candidates = [...history.notices.values()].filter(item => item.status === 'claimed' && item.turn === turn
        && matchesNotice(item.input, { ...fields, noticeId: item.input.id, rulesVersion: channel.rulesVersion }))
      if (candidates.length !== 1) continue
      noticeId = candidates[0].input.id
    }
    const receiptTurn = source.turn ?? turn
    if (!Number.isSafeInteger(receiptTurn)) continue
    const previous = logged.get(noticeId)
    if (previous && previous.id !== input.id) throw new Error('同一次领取有多条会话收据')
    logged.set(noticeId, { id: input.id, turn: receiptTurn, source })
    if (!row.receipts.some(receipt => receipt.noticeId === noticeId)) {
      const receipt = receiptFor(channel, row, member, noticeId, receiptTurn)
      receipt.channelName = source.channelName ?? channel.name
      receipt.memberName = source.memberName ?? member.name
      receipt.assignedBy = source.assignedBy
      receipt.receiptId = input.id
      const later = row.receipts.findIndex(item => item.turn > receiptTurn)
      row.receipts.splice(later < 0 ? row.receipts.length : later, 0, receipt)
      changed = true
    }
  }
  if (reading && !row.receipts.some(r => r.noticeId === reading.noticeId)) {
    row.receipts.push(receiptFor(channel, row, member, reading.noticeId, reading.turn))
    changed = true
  }
  for (const receipt of row.receipts) {
    if (!receipt.noticeId) continue
    const evidence = logged.get(receipt.noticeId)
    const notice = history.notices.get(receipt.noticeId)
    const published = channel.messages.find(m => m.taskId === row.id && m.noticeId === receipt.noticeId)
    const turn = receipt.turn ?? evidence?.turn ?? notice?.turn ?? published?.turn ?? (receipt.noticeId === reading?.noticeId ? reading?.turn : undefined)
    if (!Number.isSafeInteger(turn)) continue
    if ((evidence && evidence.turn !== turn)
      || (notice && (!matchesNotice(notice.input, { ...fields, noticeId: receipt.noticeId, rulesVersion: channel.rulesVersion }) || (notice.status === 'claimed' && notice.turn !== turn)))
      || (receipt.noticeId === reading?.noticeId && turn !== reading.turn)) throw new Error('频道收据与成员会话轮次冲突')
    if (fillReferences(receipt, { turn, channelId: channel.id, taskId: row.id, sourceId: row.sourceId,
      requestId: row.requestId, memberId: member.id, sessionId: member.sessionId })) changed = true
    if (evidence && fillReferences(receipt, { receiptId: evidence.id })) changed = true
    if (published?.receiptId && fillReferences(receipt, { receiptId: published.receiptId })) changed = true
    if (receipt.assignedBy && (receipt.assignedBy.kind !== row.assignedBy.kind || receipt.assignedBy.id !== row.assignedBy.id)) throw new Error('频道收据的交办人不匹配')
    const defaults = { channelName: evidence?.source.channelName ?? channel.name, memberName: evidence?.source.memberName ?? member.name,
      assignedBy: evidence?.source.assignedBy ?? row.assignedBy, instruction: row.instruction }
    for (const [key, value] of Object.entries(defaults)) {
      if (receipt[key] === undefined) { receipt[key] = value; changed = true }
    }
    if (receipt.request === undefined) { receipt.request = receiptFor(channel, row, member, receipt.noticeId, turn).request; changed = true }
    if (!evidence) {
      const input = receiptMessage(receipt)
      session.append('user/message', input, { surfaceOp: 'append' })
      receipt.receiptId = input.id
      logged.set(receipt.noticeId, { id: input.id, turn, source: input.source })
      changed = true
    }
    if (channel.rulesVersion === continuousRulesVersion) {
      const attempt = row.attempts.find(item => item.noticeId === receipt.noticeId)
      if (attempt && fillReferences(attempt, { turn, receiptId: receipt.receiptId })) changed = true
      if (attempt?.status === 'delivering') { attempt.status = 'processing'; changed = true }
    } else if (syncSubmission(channel, row, receipt, published)) changed = true
  }
  return changed
}

function memberProfile(member, includeIntroduction) {
  return {
    ...authorOf(member),
    ...(includeIntroduction && member.introduction ? { introduction: member.introduction } : {}),
  }
}

function canReadPeerProfiles(channel, row, member) {
  return member.id === channel.leaderId || row.planningStage === 'confirm'
}

// Rank only existing candidates. A matched introduction is a hint, not an
// authorization to change the owner, plan, recipient or designated reporter.
function dispatchAdvice(channel, details) {
  const request = channel.messages.find(item => item.id === details.requestId)
  const named = request?.targets ?? []
  const goal = (request?.text ?? details.goal).toLowerCase()
  const terms = new Set(goal.match(/[a-z0-9+#.-]{2,}/gu) ?? [])
  for (const match of goal.matchAll(/(?=(\p{Script=Han}{2}))/gu)) terms.add(match[1])
  const candidates = details.members.filter(person => named.length ? named.includes(person.id) : person.id !== details.you.id)
    .map(person => {
      const { state, executing, queued, remainingTokens } = person.load
      const skills = [...terms].filter(word => person.introduction?.toLowerCase().includes(word)).slice(0, 4)
      return { memberId: person.id, skills, state, executing, queued, remainingTokens }
    })
  const priority = item => (item.state === 'unknown' ? 100 : 0) + (item.skills.length ? 0 : 3)
    + (item.state === 'busy' ? 2 : 0) + item.queued + (item.remainingTokens === 0 ? 50 : 0)
  if (!named.length) candidates.sort((a, b) => priority(a) - priority(b) || (b.remainingTokens ?? -1) - (a.remainingTokens ?? -1))
  return { named, candidates, guidance: '先遵守用户点名和指定交付范围，不因负载擅自改派。未点名时参考介绍关键词、模型能力，能力相近优先空闲、排队少且上下文余量充足者。未知不等于零；仅供建议，不会自动派工。' }
}

function childRequirements(child, full) {
  const preview = text => full ? text : text.slice(0, 1200)
  return {
    taskVersion: versionOf(child), instruction: preview(child.instruction),
    instructionTruncated: !full && child.instruction.length > 1200,
    ...(child.originalInstruction ? { originalInstruction: preview(child.originalInstruction) } : {}),
  }
}

function taskDetails(channel, row, member, receipt, { full = false } = {}) {
  const previewText = value => full ? value : value.slice(0, 1200)
  // A designated reply can have a separate, revised instruction. Its current
  // requirements must be complete even when the rest of the read is a preview.
  const includeInstruction = full || Boolean(row.replyDiscussionId && latestChange(row))
  return {
    taskVersion: versionOf(row), ...(row.revisions?.length ? { originalInstruction: previewText(row.originalInstruction ?? row.instruction),
      latestRequirement: latestChange(row)?.instruction, versionRule: '以当前 instruction 为准；变更后再次 channel_read 带 confirm_version 确认，提交等写操作须传 task_version。' } : {}),
    channel: channel.name, channelId: channel.id, you: memberProfile(member, true),
    taskId: row.id, noticeId: receipt.noticeId, receiptId: receipt.receiptId, sessionId: member.sessionId, turn: receipt.turn,
    sourceId: row.sourceId, requestId: row.requestId, parentId: row.parentId,
    instruction: includeInstruction ? row.instruction : previewText(row.instruction),
    instructionTruncated: !includeInstruction && row.instruction.length > 1200,
    goal: previewText(row.goal ?? row.instruction),
    assignedBy: row.assignedBy,
    cancellation: row.cancellation ?? null, history: row.history ?? [],
    pendingQuestionId: row.pendingQuestionId ?? (row.status === 'waiting' ? row.questionId : null),
    status: row.status, waitingReason: row.error ?? null,
    elapsedMs: Math.max(0, Date.now() - (row.at ?? receipt.startedAt ?? Date.now())),
    canSummarize: !hasLiveChildren(channel, row) && !channel.discussions?.some(item => item.taskId === row.id && item.status === 'running'),
    blockingItems: channel.tasks.filter(child => child.parentId === row.id && !closedStatuses.has(child.status))
      .map(child => ({ taskId: child.id, memberId: child.memberId, status: child.status,
        ...childRequirements(child, full),
        reason: child.error ?? null })),
    rulesRevision: channel.rulesRevision ?? 1,
  }
}

function readResult(channel, row, member, receipt, { full = false } = {}) {
  const request = receipt.request
  const source = channel.messages.find(message => message.id === row.sourceId)
  const answers = row.answers.map(id => channel.messages.find(message => message.id === id)).filter(Boolean)
  const questionId = row.pendingQuestionId ?? row.questionId
  const excluded = new Set([row.requestId, row.sourceId, ...row.answers, row.questionId, questionId].filter(Boolean))
  const preview = item => item ? {
    id: item.id, author: item.author, at: item.at,
    text: full ? item.text : item.text.slice(0, 1200), truncated: !full && item.text.length > 1200,
    ...fileContext(channel, item),
  } : null
  const requestPreview = request?.text === row.instruction && !request?.files?.length ? null : preview(request)
  const assignmentPreview = source?.text === row.instruction && !source?.files?.length ? null : preview(source)
  const details = taskDetails(channel, row, member, receipt, { full })
  const question = channel.messages.find(item => item.id === questionId)
  const questionPreview = question?.closedByTransfer ? null : preview(question)
  const canReadPeers = canReadPeerProfiles(channel, row, member)
  if (questionPreview && Array.isArray(question.options)) questionPreview.options = question.options
  return {
    ...details, ...fileContext(channel, request, source), leaderId: channel.leaderId,
    members: activeMembers(channel).map(person => memberProfile(person, canReadPeers || person.id === member.id)),
    request: requestPreview,
    ...(request?.quote ? { quotedContext: request.quote } : {}),
    assignment: assignmentPreview,
    answers: answers.map(preview),
    question: questionPreview,
    recent: channel.messages.filter(item => item.kind !== 'thread' && !item.closedByTransfer && !excluded.has(item.id)).slice(-16).map(preview),
    rulesRevision: channel.rulesRevision ?? 1,
    guidance: channel.mode === 'auto' ? '目标不清时自行判断或交给组长。执行后调用 channel_result，交接用 channel_assign。'
      : '需要缩小目标时调用 channel_ask，用户答复后继续。目标清楚时直接执行并调用 channel_result。',
  }
}

function assignTask(channel, row, member, receipt, args) {
  const owner = activeMembers(channel).find(m => m.id === args.member_id && m.id !== member.id && m.ready !== false)
  if (!owner) throw new Error('请选择本频道的其他成员')
  if (row.treeRootId) {
    if (row.kind !== 'execution') throw new Error('只有执行任务可以继续拆分')
    const children = channel.tasks.filter(item => item.parentId === row.id)
    const repeated = children.find(item => item.memberId === owner.id && item.goal === args.instruction)
    if (repeated) return { childTaskId: repeated.id, reused: true }
    if (children.length >= 32) throw new Error('同一执行任务最多拆分 32 个子任务')
    const root = channel.tasks.find(item => item.id === row.treeRootId)
    const child = treeTask(channel, root, owner, row.id, 'execution', args.instruction, { assignedBy: authorOf(member) })
    receipt.hadLiveChildren = true
    return { childTaskId: child.id }
  }
  const published = message(channel, authorOf(member), args.instruction, 'assignment', row.sourceId)
  published.to = owner.id
  Object.assign(published, publicAttribution(receipt))
  return { assignmentId: published.id, childTaskId: task(channel, owner, published, row.requestId, row.id).id }
}

function settle(channel, row, member, receipt, name, args) {
  const author = authorOf(member)
  let published
  switch (name) {
    case 'channel_assign': {
      const assignment = assignTask(channel, row, member, receipt, args)
      Object.assign(receipt, assignment)
      Object.assign(row, assignment)
      row.status = 'delegated'
      break
    }
    case 'channel_ask':
      if (channel.mode !== 'ask') throw new Error('本频道采用自动处理，请自行判断或将任务交给组长')
      published = message(channel, author, args.question, 'question', row.sourceId)
      if (args.options !== undefined) {
        if (!Array.isArray(args.options) || args.options.length > 20 || args.options.some(option => typeof option !== 'string' || !option.trim() || option.length > 500)) {
          throw new Error('提问选项必须是最多 20 项的非空字符串列表')
        }
        published.options = [...new Set(args.options.map(option => option.trim()))]
      }
      receipt.questionId = row.questionId = published.id
      published.taskId = row.id
      row.pendingQuestionId = published.id
      row.status = 'waiting'
      if (hasLiveChildren(channel, row)) {
        row.waitingForChildren = true
        row.error = '等待用户答复和子任务完成'
      }
      break
    case 'channel_result':
      published = message(channel, author, args.text, 'result', row.requestId, undefined, resultFileReferences(args.files))
      receipt.resultId = row.resultId = published.id
      row.status = 'done'
      break
    default: throw new Error('未知频道工具')
  }
  if (published) {
    Object.assign(published, publicAttribution(receipt))
    queueTaskMessage(channel, row, published)
  }
  row.settledNotice = receipt.noticeId
  receipt.settledTool = row.settledTool = name
}

function sameSubmission(channel, receipt, name, args) {
  if (receipt.settledTool !== name) return false
  const id = receipt.resultId ?? receipt.assignmentId ?? receipt.questionId
  const published = channel.messages.find(m => m.id === id)
  const body = name === 'channel_assign' ? args.instruction : name === 'channel_ask' ? args.question : args.text
  if (!published || published.text !== text(body, '消息')) return false
  if (name === 'channel_assign') return published.to === args.member_id
  if (name === 'channel_result') return sameFiles(published, resultFileReferences(args.files))
  if (name === 'channel_ask') {
    const options = args.options === undefined ? [] : args.options
    if (!Array.isArray(options) || options.length > 20) return false
    const normalized = [...new Set(options.map(option => text(option, '提问选项', 500)))]
    return JSON.stringify(published.options ?? []) === JSON.stringify(normalized)
  }
  return true
}

const closedStatuses = new Set(['done', 'delegated', 'cancelled'])
const discussionLength = 5

function queueTask(row) {
  row.status = 'queued'
  row.noticeId = null
  delete row.manualPause
  delete row.waitingForChildren
  delete row.error
}

function cancelledReplyStep(channel, parent) {
  const plan = replyPlan(channel, parent)
  if (plan?.parentTaskId !== parent.id || plan.resultId) return false
  return channel.tasks.some(item => item.id === plan.taskId && item.status === 'cancelled')
    || channel.discussions.some(item => item.id === plan.discussionId && item.status === 'cancelled')
}

function waitForReplyStep(row) {
  row.status = 'paused'
  row.noticeId = null
  row.waitingForChildren = true
  row.error = '指定回复流程已取消，请恢复已取消的讨论棒次或回复任务，或取消本单'
}

function resumeParent(channel, row) {
  if (row.treeRootId) return
  const parent = channel.tasks.find(item => item.id === row.parentId)
  if (!parent || !parent.waitingForChildren || hasLiveChildren(channel, parent)) return
  if (cancelledReplyStep(channel, parent)) {
    waitForReplyStep(parent)
    return
  }
  parent.waitingForChildren = false
  if (parent.manualPause) return
  if (parent.status === 'paused' && !parent.pendingQuestionId) {
    if (!finishReplyParent(channel, parent)) queueTask(parent)
  }
  else if (parent.status === 'waiting') delete parent.error
  resumeParent(channel, parent)
}

function replyPlan(channel, row) {
  return channel.replyPlans?.[row.requestId]
}

function isPublicReply(plan, row, memberId = row.memberId) {
  return plan?.taskId === row.id && plan.memberId === memberId
}

// Only instruction edits invalidate a reply. Pause, resume and priority are
// scheduling changes, and the reply task has its own independent version.
function syncReplyRequirement(parent, reply) {
  const change = latestChange(parent)
  if (!change || reply.parentRequirementVersion === change.version) return false
  const version = Math.max(change.version, versionOf(reply) + 1)
  const key = fingerprintOf(['reply', reply.id, change.key])
  reply.originalInstruction ??= reply.instruction
  // The user can edit the reporting task independently. Replay only its
  // own instructions so a parent update neither erases them nor revives an
  // older parent requirement that an append originally referred to.
  const local = []
  for (const edit of reply.revisions ?? []) {
    if (edit.parentRequirementVersion || !edit.instruction) continue
    if (edit.action === 'replace') local.length = 0
    local.push(edit.instruction)
  }
  reply.instruction = reply.goal = local.length
    ? [parent.instruction, '指定回复要求：' + local.join('\n\n补充：')].join('\n\n')
    : parent.instruction
  reply.expedite = true
  reply.taskVersion = version
  reply.parentRequirementVersion = change.version
  reply.revisions ??= []
  reply.revisions.push({ key, version, action: 'replace', by: change.by, at: change.at,
    instruction: reply.instruction, parentRequirementVersion: change.version })
  return true
}

function replyRequirement(channel, reply) {
  if (!reply.parentRequirementVersion) return
  const plan = replyPlan(channel, reply)
  if (!isPublicReply(plan, reply) || plan.parentTaskId !== reply.parentId || plan.discussionId !== reply.replyDiscussionId) return
  const parent = channel.tasks.find(t => t.id === reply.parentId && t.requestId === reply.requestId)
  const change = parent && latestChange(parent)
  if (change?.version === reply.parentRequirementVersion) return { parent, change }
}

// Only a read or steer carrying the complete parent instruction can acknowledge
// it. A local replacement on the reply is not evidence of parent delivery.
function acknowledgeReplyRequirement(channel, reply, version, confirm = false) {
  if (!version) return
  const source = replyRequirement(channel, reply)?.change
  const delivered = latestChange(reply)
  if (source?.version !== version || !delivered?.receivedAt) return
  delivered.receivedParentVersion = version
  if (!source.receivedAt) {
    source.receivedAt = delivered.receivedAt
    source.receivedNoticeId = delivered.receivedNoticeId
  }
  if (confirm && delivered.confirmedAt) {
    delivered.confirmedParentVersion = version
    if (!source.confirmedAt) {
      source.confirmedAt = delivered.confirmedAt
      source.confirmedReceipt = delivered.confirmedReceipt
    }
  }
}

// rc.17 could confirm a local replacement without delivering the full parent
// text. Keep the old receipt for audit, but require a new read/confirmation on
// open replies. An independent confirmation by the organizer remains valid.
function recheckReplyDelivery(channel, reply) {
  const source = replyRequirement(channel, reply)?.change
  const edit = latestChange(reply)
  if (!source || !edit?.receivedAt || edit.receivedParentVersion === source.version) return false
  const archive = change => {
    const { receivedAt, receivedNoticeId, confirmedAt, confirmedReceipt } = change
    change.previousDelivery = { receivedAt, receivedNoticeId, confirmedAt, confirmedReceipt }
    delete change.receivedAt
    delete change.receivedNoticeId
    delete change.confirmedAt
    delete change.confirmedReceipt
  }
  if (source.receivedNoticeId && source.receivedNoticeId === edit.receivedNoticeId
    && (!source.confirmedReceipt || source.confirmedReceipt === edit.confirmedReceipt)) archive(source)
  archive(edit)
  return true
}

// Older channels may contain a moved organizer with turns still referring to
// its predecessor, or a user-resumed turn whose discussion stayed cancelled.
// Repair references only when the same open request can be proved. Never
// restart a stopped attempt, synthesize a result or edit a delivered answer.
function recoverCoordination(channel) {
  if (channel.rulesVersion !== continuousRulesVersion) return false
  const byId = new Map(channel.tasks.map(row => [row.id, row]))
  let changed = false
  for (const discussion of channel.discussions) {
    const chain = new Set()
    let parent = byId.get(discussion.taskId)
    const requestId = parent?.requestId
    while (parent?.status === 'delegated' && !chain.has(parent.id) && parent.requestId === requestId) {
      chain.add(parent.id)
      parent = byId.get(parent.successorTaskId)
    }
    if (!parent || parent.requestId !== requestId || closedStatuses.has(parent.status) || ancestorProblem(channel, parent, byId)) continue
    if (chain.size && !discussion.replyMemberId) {
      const rows = discussion.turns.map(turn => byId.get(turn.taskId))
      if (!rows.every(row => row?.discussionId === discussion.id && row.requestId === requestId
        && (chain.has(row.parentId) || row.parentId === parent.id))) continue
      discussion.taskId = parent.id
      for (const row of rows) row.parentId = parent.id
      if (discussion.status === 'running' && parent.status === 'queued') {
        parent.status = 'paused'
        parent.waitingForChildren = true
        parent.error = '接手任务并等待现有讨论'
      }
      changed = true
    }
    const turn = discussion.turns.at(-1)
    const row = byId.get(turn?.taskId)
    if (discussion.status === 'cancelled' && row?.status === 'paused' && !row.noticeId && row.discussionId === discussion.id
      && row.cancellation?.resumedAt && row.cancellation.resumedBy?.kind === 'user' && !discussionRestoreProblem(channel, row)) {
      discussion.status = 'running'
      turn.status = 'pending'
      if (parent.waitingForChildren) parent.error = '等待恢复中断的讨论棒次'
      changed = true
    }
  }
  for (const plan of Object.values(channel.replyPlans ?? {})) {
    const parent = byId.get(plan.parentTaskId), reply = byId.get(plan.taskId)
    if (plan.resultId) {
      if (parent && parent.status === 'queued' && !parent.manualPause && !parent.pendingQuestionId
        && !ancestorProblem(channel, parent, byId) && finishReplyParent(channel, parent)) {
        if (parent.status === 'done') resumeParent(channel, parent)
        changed = true
      }
      continue
    }
    if (!plan.taskId) continue
    if (parent && reply && reply.parentId === parent.id && isPublicReply(plan, reply)
      && !closedStatuses.has(parent.status) && !closedStatuses.has(reply.status)
      && (syncReplyRequirement(parent, reply) || recheckReplyDelivery(channel, reply))) changed = true
  }
  if (channel.mode === 'ask' && rerouteBlockedNotices(channel)) changed = true
  return changed
}

function finishReplyParent(channel, row, turn, reviewed = false) {
  const state = publishedReplyStatus(channel, row)
  if (!state || hasLiveChildren(channel, row)) return false
  // A new model turn cannot repair a historical reply. Preserve the evidence
  // and keep the decision with the user if we cannot match the two versions.
  const done = state === 'verified' || state === 'review' && reviewed
  if (row.noticeId) endAttempt(row, row.noticeId, done ? 'completed' : 'interrupted', turn)
  row.status = done ? 'done' : 'paused'
  row.noticeId = null
  delete row.waitingForChildren
  if (done) {
    delete row.manualPause
    delete row.error
  } else row.error = replyReviewMessage(state)
  resolveBlockedNotices(channel, row)
  return true
}

function replyReviewMessage(state) {
  return state === 'invalid' ? '指定答复的记录不完整，无法自动结案。请核对频道记录，必要时另建任务。'
    : '已有公开答复，无法确认是否对应当前要求。请在任务卡核对已有答复，或另建任务。'
}

function endAttempt(row, noticeId, status, turn, reason) {
  const attempt = row.attempts?.find(item => item.noticeId === noticeId)
  if (!attempt) return
  if (Number.isSafeInteger(turn)) attempt.turn = turn
  attempt.status = status
  attempt.endedAt = Date.now()
  if (reason) attempt.reason = reason
}

function interruptDelivery(channel, row, reason, { requeue = false, turn } = {}) {
  const receipt = row.receipts.find(item => item.noticeId === row.noticeId)
  if (row.treeRootId) {
    // A child can finish between assignment and turn end. Give this receipt
    // one return, never use completed children as a reason to replay forever.
    const waiting = receipt?.hadLiveChildren || channel.tasks.some(item =>
      item.parentId === row.id && (item.status !== 'done' || !item.internalResult))
    endAttempt(row, row.noticeId, waiting ? 'yielded' : requeue ? 'requeued' : 'interrupted', turn, reason)
    if (requeue) queueTask(row)
    else {
      row.status = 'paused'
      row.noticeId = null
      row.error = reason
      if (waiting) row.waitingForChildren = true
      else delete row.waitingForChildren
    }
    return
  }
  if (finishReplyParent(channel, row, turn)) return
  const liveChildren = hasLiveChildren(channel, row)
  const waiting = liveChildren
    || receipt?.hadLiveChildren || receipt?.actions?.some(item => item.tool === 'channel_assign' || item.tool === 'channel_discuss')
  const status = waiting ? 'yielded' : requeue ? 'requeued' : 'interrupted'
  endAttempt(row, row.noticeId, status, turn, waiting ? undefined : reason)
  if (cancelledReplyStep(channel, row)) {
    waitForReplyStep(row)
  } else if (waiting && liveChildren) {
    row.status = 'paused'
    row.noticeId = null
    row.error = '等待子任务或双人讨论完成'
    row.waitingForChildren = true
  } else if (requeue || waiting) {
    queueTask(row)
  } else {
    row.status = 'paused'
    row.noticeId = null
    row.error = reason
  }
}

function queueDiscussionContexts(channel, discussion, stage, memberIds, discussionTurn) {
  for (const memberId of memberIds) {
    if (!activeMembers(channel).some(member => member.id === memberId)) continue
    channel.pendingDiscussionContexts.push({ id: randomUUID(), memberId, discussionId: discussion.id, stage, discussionTurn })
  }
}

function queueDiscussionTurn(channel, parent, discussion, number) {
  const speaker = discussion.participants[(number - 1) % 2]
  const member = activeMembers(channel).find(item => item.id === speaker.id)
  if (!member) throw new Error('讨论成员已不在频道中')
  const phase = number === 1 ? '提出开场观点' : number === discussionLength ? '综合前四棒，向组长交付总结' : '回应对方上一棒的观点'
  const row = task(channel, member, {
    id: parent.sourceId, author: discussion.startedBy,
    text: `双人讨论第 ${number}/${discussionLength} 棒。请${phase}。`,
  }, parent.requestId, parent.id)
  Object.assign(row, { discussionId: discussion.id, discussionTurn: number })
  row.goal = discussion.topic
  discussion.turns.push({ number, taskId: row.id, memberId: speaker.id, status: 'pending' })
  return row
}

function startDiscussion(channel, row, leader, args) {
  const members = activeMembers(channel)
  const first = members.find(item => item.id === args.a_member_id)
  const second = members.find(item => item.id === args.b_member_id)
  if (!first || !second || first.id === second.id) throw new Error('请选择本频道中两位不同的讨论成员')
  let plan = replyPlan(channel, row)
  if (args.reply_member_id) {
    const replyMember = members.find(item => item.id === args.reply_member_id && item.ready !== false)
    if (!replyMember) throw new Error('请选择本频道已就绪的指定回复成员')
    if (plan && plan.memberId !== replyMember.id) throw new Error('回复成员与用户指定的成员不符')
    if (!plan) {
      if (channel.messages.some(item => item.kind === 'result' && item.replyTo === row.requestId)) {
        throw new Error('该需求已有公开结果，无法再指定单一回复成员')
      }
      plan = (channel.replyPlans ??= {})[row.requestId] = { memberId: replyMember.id }
    }
  }
  if (plan) {
    if (plan.parentTaskId && plan.parentTaskId !== row.id) throw new Error('只有原组织任务可以发起指定回复讨论')
    const existing = channel.discussions.find(item => item.id === plan.discussionId)
    if (existing) {
      if (existing.taskId !== row.id || existing.topic !== args.topic || existing.participants[0].id !== first.id
        || existing.participants[1].id !== second.id || existing.status === 'cancelled') {
        throw new Error('该需求已绑定一次指定回复人的讨论')
      }
      return { discussionId: existing.id, childTaskId: existing.turns[0].taskId, replyMemberId: plan.memberId }
    }
  }
  if (channel.discussions.some(item => item.taskId === row.id && item.status === 'running')) throw new Error('请等当前双人讨论结束')
  const discussion = {
    id: randomUUID(), taskId: row.id, topic: args.topic, startedBy: authorOf(leader), status: 'running',
    participants: [authorOf(first), authorOf(second)], turns: [],
  }
  channel.discussions.push(discussion)
  if (plan) {
    Object.assign(plan, { parentTaskId: row.id, discussionId: discussion.id })
    discussion.replyMemberId = plan.memberId
  }
  queueDiscussionContexts(channel, discussion, 'start', [first.id, second.id])
  return { discussionId: discussion.id, childTaskId: queueDiscussionTurn(channel, row, discussion, 1).id,
    ...(plan ? { replyMemberId: plan.memberId } : {}) }
}

function requireDiscussionTurn(channel, row) {
  const discussion = channel.discussions.find(item => item.id === row.discussionId)
  const turn = discussion?.turns.at(-1)
  if (discussion?.status !== 'running' || discussion.taskId !== row.parentId || turn?.status !== 'pending' || turn.taskId !== row.id
    || turn.number !== row.discussionTurn || turn.memberId !== row.memberId) throw new Error('这项讨论的当前发言任务已变更')
  return { discussion, turn }
}

function discussionContextInput(channel, discussion, context, member, body) {
  const parent = channel.tasks.find(row => row.id === discussion.taskId)
  const turn = context.stage === 'start' ? null : discussion.turns[context.discussionTurn - 1]
  const speaker = turn ? discussion.participants.find(item => item.id === turn.memberId) : discussion.startedBy
  const request = originalRequest(channel, parent)
  const files = context.stage === 'start' ? fileContext(channel, request) : {}
  let summary, content
  if (context.stage === 'start') {
    summary = `${speaker.name} 发起双人讨论 · ${discussion.participants.map(item => item.name).join(' / ')}`
    content = `组长 ${speaker.name} 发起双人讨论。\n讨论交办：${discussion.topic}`
  } else if (context.stage === 'summary') {
    summary = `${speaker.name} 提交的讨论总结`
    content = `${summary}：\n${body}`
  } else {
    summary = `${speaker.name} · 讨论第 ${turn.number}/${discussionLength} 棒`
    content = `${summary}：\n${body}`
  }
  const source = {
    summary, channelId: channel.id, channelName: channel.name, ...files,
    taskId: turn?.taskId ?? parent.id, parentTaskId: parent.id, sourceId: parent.sourceId, requestId: parent.requestId,
    memberId: member.id, memberName: member.name, sessionId: member.sessionId, assignedBy: discussion.startedBy,
    discussionId: discussion.id, stage: context.stage, speakerId: speaker.id, speakerName: speaker.name,
  }
  if (turn) Object.assign(source, { discussionTurn: turn.number, noticeId: turn.noticeId, receiptId: turn.receiptId })
  return visibleContext(context.id, source, [
    content,
    context.stage === 'start' && request?.text !== discussion.topic && request?.text && `原始需求：${request.text}`,
    fileText(files.files),
  ])
}

function resultAttachmentIds(value) {
  if (value === undefined) return []
  if (!Array.isArray(value) || value.length > 12 || value.some(id => typeof id !== 'string' || !/^sha256:[a-f0-9]{64}$/u.test(id))) {
    throw new Error('attachment_ids 需要填写本轮生成的附件 ID，最多 12 个。')
  }
  return [...new Set(value)].sort()
}

function resultAttachmentBlocks(ids, entry) {
  if (!ids.length) return []
  if (entry.claims.size !== 1) throw new Error('本轮同时领取了多项频道任务，无法确认附件归属。请单独处理这项任务后交付。')
  const selected = new Set(ids)
  const available = new Map()
  for (const event of entry.agent.session.snapshotEvents()) {
    if (event.seq <= entry.start || event.data?.turn !== entry.turn
      || event.type !== 'tool/result' && event.type !== 'assistant/message') continue
    const message = event.data.message
    if (!message || message.isError) continue
    for (const block of message.content ?? []) {
      if ((block.type === 'file' || block.type === 'image') && selected.has(block.attachment?.attachmentId)) {
        available.set(block.attachment.attachmentId, block)
      }
    }
  }
  return ids.map(id => {
    const block = available.get(id)
    if (!block) throw new Error('只能附上当前成员为本轮频道任务生成的附件。其他会话或此前单聊的附件请重新添加到频道。')
    if (block.type === 'file') return block
    const ref = block.attachment
    const extension = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'image/gif': '.gif' }[ref.mediaType]
    if (!extension) throw new Error('该图片格式暂不能作为频道附件交付。')
    const currentExtension = extname(ref.name ?? '')
    const stem = currentExtension ? ref.name.slice(0, -currentExtension.length) : ref.name
    return { type: 'file', attachment: { ...ref, name: (stem || '成果图片') + extension } }
  })
}

function prepareResultFilePlan(channel, args, entry) {
  const referenced = resultFileReferences(args.files)
  const blocks = resultAttachmentBlocks(resultAttachmentIds(args.attachment_ids), entry)
  const uploads = channelUploads(channel.id, blocks)
  const files = fileReferences([...new Set([...referenced, ...uploads.map(upload => upload.path)])])
  return { referenced, uploads, files }
}

function toolSubmission(name, args) {
  switch (name) {
    case 'channel_plan': {
      if (!Array.isArray(args.deliverables) || !args.deliverables.length || args.deliverables.length > 8) throw new Error('规划需要 1 至 8 份交付')
      return { deliverables: args.deliverables.map(draft => {
        if (!Array.isArray(draft.executions) || !draft.executions.length || draft.executions.length > 32) throw new Error('每份交付需要 1 至 32 项执行任务')
        return {
          goal: text(draft.goal, '交付目标'), recipient_id: draft.recipient_id, reporter_id: draft.reporter_id,
          executions: draft.executions.map(item => {
            if (item.depends_on !== undefined && !Array.isArray(item.depends_on)) throw new Error('执行依赖必须是键列表')
            return { key: text(item.key, '执行键', 64), member_id: item.member_id, goal: text(item.goal, '执行目标'),
              depends_on: [...new Set((item.depends_on ?? []).map(key => text(key, '执行依赖键', 64)))] }
          }),
        }
      }) }
    }
    case 'channel_assign': return { member_id: args.member_id, instruction: text(args.instruction, '交办') }
    case 'channel_discuss': return {
      a_member_id: args.a_member_id, b_member_id: args.b_member_id, topic: text(args.topic, '讨论交办'),
      ...(args.reply_member_id === undefined ? {} : { reply_member_id: text(args.reply_member_id, '回复成员', 256) }),
    }
    case 'channel_ask': {
      const submission = { question: text(args.question, '问题') }
      if (args.options !== undefined) {
        if (!Array.isArray(args.options) || args.options.length > 20) throw new Error('提问选项必须是最多 20 项的字符串列表')
        submission.options = args.options.map(option => text(option, '提问选项', 500))
        if (new Set(submission.options).size !== submission.options.length) throw new Error('提问选项不能重复')
      }
      return submission
    }
    case 'channel_read': return { full: args.full === true }
    case 'channel_result': {
      const files = resultFileReferences(args.files).sort()
      const attachmentIds = resultAttachmentIds(args.attachment_ids)
      return { text: text(args.text, '结果'), ...(files.length ? { files } : {}),
        ...(attachmentIds.length ? { attachment_ids: attachmentIds } : {}) }
    }
    default: throw new Error('未知频道工具')
  }
}

function actionResponse(action) {
  switch (action.tool) {
    case 'channel_plan': return `已确认 ${action.submissionIds.length} 份交付。系统将按前置依赖派工，收齐直接子任务后完成交接。`
    case 'channel_assign': return action.reused
      ? `已存在相同子任务 ${action.childTaskId}，未重复派工。用 channel_read 查看当前状态和已有结论。`
      : `已派工（子任务 ${action.childTaskId}）。可以继续派工。派完可结束本轮，等子任务完成后再提交本任务的结果。`
    case 'channel_discuss': return action.replyMemberId
      ? `双人讨论（${action.discussionId}）已记录。五棒完成后只派给指定回复成员公开答复。`
      : `已启动双人讨论（${action.discussionId}）。第 1 棒进入排队。组长将在 A 提交总结后继续本任务。`
    default: return action.discussionId ? '本棒已提交。' : action.internalResultId ? '已保存内部结果。' : '已记录到频道'
  }
}

function recordTaskAction(row, kind, reason, by) {
  const history = row.history ??= []
  history.push({ kind, at: Date.now(), ...(by ? { by } : {}), ...(reason ? { reason } : {}) })
}

function recordCancellation(row, cancellationId, reason) {
  if (!row.cancellation || row.cancellation.resumedAt) {
    row.cancellation = {
      id: cancellationId, by: { kind: 'user' }, at: Date.now(), previousStatus: row.status,
      pendingQuestionId: row.pendingQuestionId ?? (row.status === 'waiting' ? row.questionId : null),
      sourceId: row.sourceId, requestId: row.requestId, instruction: row.instruction,
      ...(reason ? { reason } : {}),
    }
  }
}

function cancelContinuousTask(cwd, channel, row, cancelled, turns, reason, { by = 'user', cancellationId = randomUUID() } = {}) {
  if (by === 'user') recordCancellation(row, cancellationId, reason)
  const pending = [row]
  const visited = new Set()
  const discussionIds = new Set()
  while (pending.length) {
    const current = pending.pop()
    if (visited.has(current.id)) continue
    visited.add(current.id)
    if (current.discussionId) discussionIds.add(current.discussionId)
    pending.push(...channel.tasks.filter(child => child.parentId === current.id))
    if (current.discussionId) pending.push(...channel.tasks.filter(item => item.discussionId === current.discussionId))
    if (closedStatuses.has(current.status)) continue
    if (current !== row && by === 'user' && (current.treeRootId || current.discussionId || current.replyDiscussionId)) {
      recordCancellation(current, cancellationId, reason)
    }
    if (current.noticeId && current.status === 'delivering') {
      const member = channel.members.find(item => item.id === current.memberId)
      if (member) cancelled.push(reference(cwd, channel, current, member))
      const entry = member && turns.get(member.sessionId)
      const turn = entry?.claims.get(current.id)?.ref.noticeId === current.noticeId ? entry.turn : undefined
      endAttempt(current, current.noticeId, 'cancelled', turn, reason)
    }
    recordTaskAction(current, 'cancel', reason, by)
    resolveBlockedNotices(channel, current)
    current.status = 'cancelled'
    current.noticeId = null
    current.pendingQuestionId = null
    delete current.error
    delete current.waitingForChildren
  }
  for (const discussion of channel.discussions.filter(item => discussionIds.has(item.id))) {
    if (discussion.status === 'running') discussion.status = 'cancelled'
    for (const turn of discussion.turns) if (turn.status === 'pending') turn.status = 'cancelled'
  }
  resumeParent(channel, row)
}

function queueCancellationLeaderNotice(channel, row) {
  const cancellation = row.cancellation
  if (!cancellation || channel.leaderNotices.some(notice => notice.cancellationId === cancellation.id)) return
  channel.leaderNotices.push({
    id: cancellation.id, type: 'cancellation', cancellationId: cancellation.id, taskId: row.id,
    memberId: row.memberId, sourceId: row.sourceId, requestId: row.requestId,
    instruction: row.instruction, reason: cancellation.reason ?? null, status: 'queued', at: cancellation.at,
  })
}

function queueBlockedLeaderNotice(channel, row, reason, failedNoticeId) {
  if (channel.mode !== 'auto') return
  const id = `group-channel-blocked-${failedNoticeId}`
  if (channel.leaderNotices.some(notice => notice.id === id)) return
  const blockingItems = channel.tasks.filter(item => item.parentId === row.id && !closedStatuses.has(item.status))
    .map(item => ({ taskId: item.id, memberId: item.memberId,
      memberName: channel.members.find(member => member.id === item.memberId)?.name,
      status: item.status, instruction: item.instruction, reason: item.error ?? null }))
  channel.leaderNotices.push({
    id, type: 'blocked', failedNoticeId, taskId: row.id, memberId: row.memberId,
    memberName: channel.members.find(member => member.id === row.memberId)?.name,
    sourceId: row.sourceId, requestId: row.requestId, instruction: row.instruction,
    reason, blockingItems, status: 'queued', at: Date.now(),
  })
}

function queueBlockedQuestion(channel, row, reason) {
  if (channel.mode !== 'ask' || row.pendingQuestionId) return
  const plan = replyPlan(channel, row)
  if (plan && !isPublicReply(plan, row)) return
  const member = channel.members.find(item => item.id === row.memberId)
  if (!member) return
  const question = message(channel, authorOf(member),
    `任务执行中断：${reason}。如果仍需处理，请说明如何继续；如果不再需要，请取消任务。`,
    'question', row.sourceId)
  question.taskId = row.id
  question.interruptedNoticeId = row.attempts.at(-1)?.noticeId
  row.questionId = question.id
  row.pendingQuestionId = question.id
  row.status = 'waiting'
  row.error = reason
  queueTaskMessage(channel, row, question)
}

function transferContinuousTask(channel, row, owner, reason) {
  const problem = transferProblem(channel, row)
  if (problem) throw new Error(problem)
  if (!owner || owner.id === row.memberId) throw new Error('请选择本频道另一位成员接手')
  const pendingQuestionId = row.pendingQuestionId ?? (row.status === 'waiting' ? row.questionId : null)
  const childRows = channel.tasks.filter(child => child.parentId === row.id)
  const liveChildren = childRows.filter(child => child.status !== 'done' && child.status !== 'cancelled'
    && (child.status !== 'delegated' || hasLiveChildren(channel, child)))
  const progress = submittedProgress(channel, row, pendingQuestionId)
  const source = message(channel, row.assignedBy, row.instruction, 'assignment', row.sourceId)
  source.to = owner.id
  const successor = task(channel, owner, source, row.requestId, row.parentId)
  source.taskId = successor.id
  source.transferFromTaskId = row.id
  successor.handoffs = [...(row.handoffs ?? []), {
    fromTaskId: row.id, fromMemberId: row.memberId, toMemberId: owner.id,
    reason, progress, at: Date.now(),
  }]
  successor.instruction = row.instruction
  successor.answers = [...(row.answers ?? [])]
  const answerMessages = successor.answers.map(id => channel.messages.find(item => item.id === id)).filter(Boolean)
  const answeredQuestions = new Set(answerMessages.map(item => item.replyTo).filter(Boolean))
  const lastAnsweredQuestionId = answerMessages.at(-1)?.replyTo
  if (lastAnsweredQuestionId) successor.questionId = successor.answeredQuestionId = lastAnsweredQuestionId
  for (const entry of channel.messages) {
    if (answeredQuestions.has(entry.id) || successor.answers.includes(entry.id)) queueTaskMessage(channel, successor, entry)
  }
  if (liveChildren.length) {
    successor.status = 'paused'
    successor.waitingForChildren = true
    successor.error = '接手任务并等待现有子任务'
  }
  if (row.noticeId && row.status === 'delivering') {
    const receipt = row.receipts.find(item => item.noticeId === row.noticeId)
    endAttempt(row, row.noticeId, 'yielded', receipt?.turn, `已移交给 ${owner.name}：${reason}`)
  }
  const question = channel.messages.find(item => item.id === pendingQuestionId && item.kind === 'question')
  if (question) {
    question.closedByTransfer = true
    successor.handoffs.at(-1).closedQuestionId = question.id
  }
  row.status = 'delegated'
  row.noticeId = null
  row.pendingQuestionId = null
  delete row.waitingForChildren
  row.successorTaskId = successor.id
  row.handoffs = [...(row.handoffs ?? []), {
    toTaskId: successor.id, toMemberId: owner.id, reason, progress, at: Date.now(),
  }]
  recordTaskAction(row, 'transfer', reason)
  resolveBlockedNotices(channel, row)
  for (const child of childRows) child.parentId = successor.id
  // Later turns are created from discussion.taskId, not from the previous
  // speaker. Rebind completed discussions too, so a successor must read the summary.
  for (const discussion of channel.discussions) {
    if (discussion.taskId === row.id) discussion.taskId = successor.id
  }
  resumeParent(channel, row)
  return successor
}

export class GroupModeService extends Service {
  static inject = [
    'agents', 'agentDefaultModel', 'sessions', 'sessionQuery', 'sessionProjections', 'sessionPersistence', 'sessionData', 'commands', 'tools', 'tokenMeter',
    'sessionController', 'agentPresets', 'workspaceRegistry', 'llm', 'workingDirectory', 'permissionPresets',
    'shell', 'approval', 'sandboxPolicy', 'attachments', 'systemPrompt',
  ]

  constructor(ctx) {
    super(ctx, 'groupMode')
    this.store = new ChannelStore()
    this.lounge = new Lounge(this)
    this.turns = new Map()
    this.notices = new Map()
    this.running = new Map()
    this.stoppedSenders = new WeakSet()
    this.identities = new Map()
    this.routes = new Map()
    this.linkingSessions = new Map()
    this.pendingForks = new Map()
    this.pendingExecutionOptions = new Map()
    this.appliedExecutionTurns = new Map()
    this.deliveringLeaderNotices = new Set()
    this.setupSessions = new Set()
    this.readyChannels = new Set()
    this.usageTimer = null
    this.closed = false
  }

  async [Service.init]() {
    const ctx = this.ctx
    this.agents = ctx.agents
    this.forkHandles = new Map()
    this.sessions = ctx.sessions
    this.sessionController = ctx.sessionController
    this.agentPresets = ctx.agentPresets
    this.sessionQuery = ctx.sessionQuery
    this.persistence = ctx.sessionPersistence
    this.sessionData = ctx.sessionData
    this.workingDirectory = ctx.workingDirectory
    this.workspaceRegistry = ctx.workspaceRegistry
    this.llm = ctx.llm
    this.permissionPresets = ctx.permissionPresets
    this.shell = ctx.shell
    this.approval = ctx.approval
    this.sandboxPolicy = ctx.sandboxPolicy
    this.sessionTitle = ctx.get('sessionTitle')
    ctx.systemPrompt.section({
      name: 'group-channel:member-identity', order: 700, interpolate: false,
      text: ({ agent }) => {
        const identity = this.identities.get(agent?.id)
        if (this.closed || !identity || identity.agent !== agent || !this.liveMemberRoute(agent.id, identity.channelId, identity.memberId)) return ''
        const route = this.routes.get(agent.id)
        const guide = route.rulesVersion === continuousRulesVersion && route.memberId === route.leaderId
          ? '\n你是当前组长。单聊默认只讨论，可用 channel_progress 查未结单，不用重发父单；只有用户明确下令且原单唯一时才用 channel_dispatch，提炼必要要求，不复制私聊。原单公开讨论只用 channel_thread_reply 回应，等子任务时可结束本轮。' : ''
        return identity.text() + guide
      },
    })
    ctx.on('system-prompt/assemble', async (_assembly, _context, next) => {
      const assembly = await next()
      // Older versions registered this section on the member's long-lived Agent.
      // Ignore that leftover section during the first live upgrade.
      if (!assembly.sections.some(section => section.name === 'group-channel-identity')) return assembly
      return { ...assembly, sections: assembly.sections.filter(section => section.name !== 'group-channel-identity') }
    }, { global: true })
    ctx.on('agent/pre-step', async ({ agent, messages }, next) => {
      const isSetup = m => isSetupInput(m, agent.id)
      const settingUp = this.setupSessions.has(agent.id) && messages.some(isSetup)
      // rc.5 completes an empty first step without making a model request.
      if (settingUp && messages.every(isSetup)) return { kind: 'enter', messages: [] }
      const decision = await next()
      if (decision.kind !== 'enter') return decision
      let admitted = settingUp ? decision.messages.filter(m => !isSetup(m)) : decision.messages
      const route = this.routes.get(agent.id)
      const blocked = input => input.source.kind === leaderNoticeKind && input.source.type === 'blocked'
      if (admitted.some(blocked)) {
        const state = route?.memberId && await this.store.read(route.cwd, route.channelId)
        admitted = admitted.flatMap(input => {
          if (!blocked(input)) return [input]
          const notice = state?.leaderNotices?.find(item => item.id === input.id)
          if (!notice || state.leaderId !== route.memberId || input.source.memberId !== state.leaderId
            || input.source.channelId !== state.id || !blockedNoticeTask(state, notice)) return []
          return [blockedTaskMessage(state, notice)]
        })
      }
      // The inbox holds only a wake token. Resolve its content against the
      // *current* task at admission; a stale token cannot cross into a chat.
      if (admitted.some(m => m.source.kind === revisionKind)) {
        const current = this.current(agent)
        const state = current && route?.memberId && await this.store.read(route.cwd, route.channelId)
        const delivered = new Set(agent.session.snapshotEvents().filter(e => e.type === 'user/message').map(e => e.data.id))
        admitted = admitted.flatMap(m => {
          if (m.source.kind !== revisionKind) return [m]
          const claim = current?.claims.get(m.source.taskId)
          const row = state?.tasks.find(t => t.id === m.source.taskId)
          const change = row && latestChange(row)
          if (!state || !claim || this.current(agent) !== current || claim.cancelled || claim.settled || !change
            || row.status !== 'delivering' || row.memberId !== route.memberId || row.noticeId !== claim.ref.noticeId
            || m.source.noticeId !== row.noticeId || m.source.channelId !== state.id || m.source.sessionId !== agent.id
            || !this.liveMemberRoute(agent.id, state.id, row.memberId) || m.id !== `revision-${change.key}`
            || change.receivedAt || delivered.has(m.id)) return []
          delivered.add(m.id)
          const requirement = replyRequirement(state, row)
          const source = { ...m.source, stage: 'revision', version: versionOf(row) }
          if (requirement) source.parentRequirementVersion = requirement.change.version
          return [visibleContext(m.id, source, [
            `原任务 ${row.id} 要求已更新为 v${versionOf(row)}。请用 channel_read 读取完整要求并传 confirm_version=${versionOf(row)} 确认；后续写操作传 task_version=${versionOf(row)}。`,
            requirement && !row.instruction.startsWith(requirement.parent.instruction)
              ? `组织任务 v${requirement.change.version} 的完整要求：${requirement.parent.instruction}` : null,
            row.replyDiscussionId ? '当前答复要求：' + row.instruction
              : change.action === 'replace' ? '修改：' + change.instruction : '补充：' + change.instruction,
          ])]
        })
      }
      const handoffWake = admitted.some(input => isChannelContext(input.source) && input.source.stage === 'handoff')
      const hasInput = admitted.some(input => input.source.kind === leaderNoticeKind || !isRuntimeInput(input))
      if (this.closed || !route?.memberId || !this.liveMemberRoute(agent.id, route.channelId, route.memberId) || !handoffWake && (!hasInput || hasSystemHead(agent.session))) {
        return { ...decision, messages: admitted }
      }
      const channel = await this.store.read(route.cwd, route.channelId)
      const member = activeMembers(channel).find(item => item.id === route.memberId && item.sessionId === agent.id)
      if (this.closed || !member || this.agents.get(agent.id) !== agent) return { ...decision, messages: admitted }
      if (handoffWake) {
        const expected = new Set(pendingHandoffs(channel, member.id).map(row => row.handoff.id))
        admitted = admitted.filter(input => input.source.stage !== 'handoff' || expected.has(input.id))
        if (hasSystemHead(agent.session)) return { ...decision, messages: admitted }
      }
      // 宿主接纳步骤消息时会先写受保护的系统头。此处只提供正文；
      // 投递标记等这些稳定 ID 实际落盘后再更新。
      const { inputs } = await this.pendingMemberContexts(channel, member, agent.session)
      if (this.closed || this.agents.get(agent.id) !== agent || !this.liveMemberRoute(agent.id, route.channelId, route.memberId)) {
        return { ...decision, messages: admitted }
      }
      const claimedIds = new Set(admitted.map(input => input.id))
      return { ...decision, messages: [...inputs.filter(input => !claimedIds.has(input.id)), ...admitted] }
    }, { global: true, prepend: true })
    // Agent lifecycle events are scoped to the agent carrier. This service
    // lives at the application root, so opt in to receiving routed events.
    ctx.on('agent/inbox/inserted', ({ agent, message }) => {
      // rc.5 emits insertion synchronously, before followup starts claiming.
      if ((message.source.kind === wakeKind || message.source.kind === cancellationKind && message.source.form === 'wake')
        && this.routes.has(agent.id)) agent.inbox.remove(message.id)
    }, { global: true })
    ctx.on('agent/inbox/claimed', payload => this.claimed(payload), { global: true })
    ctx.on('agent/inbox/discarded', ({ agent, message }) => {
      if (agent.status === 'idle') queueMicrotask(() => this.wakeForks(agent.id))
      if (message.source.kind === leaderNoticeKind) queueMicrotask(() => {
        const route = this.routes.get(agent.id)
        if (!route?.memberId || route.channelId !== message.source.channelId) return
        const stillPending = pendingInputs(agent).some(input => input.id === message.id && input.source.kind === leaderNoticeKind)
        if (stillPending) return
        const observed = deliveryHistory(agent.session).leaderNotices.get(message.id)
        if (observed?.status === 'claimed' && observed.logged) return
        this.runDetached(async () => {
          const channel = await this.store.update(route.cwd, route.channelId, state => {
            const notice = state.leaderNotices?.find(item => item.id === message.id)
            if (!notice || !['delivering', 'delivered'].includes(notice.status)) return false
            notice.status = 'queued'
          })
          this.schedule(route.cwd, channel, route.memberId)
        })
      })
      const ref = this.notices.get(message.id)
      if (ref?.sessionId !== agent.id) return
      // Editing or steering a queued input removes and reinserts the same ID
      // synchronously. Observe the final queue before deciding it was withdrawn.
      queueMicrotask(() => {
        if (this.closed || this.notices.get(message.id) !== ref) return
        const pending = pendingInputs(agent).find(input => input.id === message.id)
        if (pending ? matchesNotice(pending, ref) : this.turns.get(agent.id)?.claims.get(ref.taskId)?.ref === ref) return
        this.park(ref, '通知已撤回或修改').catch(report)
      })
    }, { global: true })
    ctx.on('session/event', (session, event) => this.sessionEvent(session, event), { global: true })
    ctx.on('agent/turn-stopping', async ({ agent }) => {
      const route = this.routes.get(agent.id)
      if (this.current(agent) && route?.memberId) {
        const state = await this.store.read(route.cwd, route.channelId)
        for (const claim of this.current(agent)?.claims.values() ?? []) await this.signalChange(state, claim.ref.taskId)
      }
      if (!this.closed && route?.memberId && !route.removed) await this.applyPendingExecutionOptions(agent)
    }, { global: true })
    ctx.on('agent/status', ({ agent, status }) => {
      // rc.5 leaves keepInbox work parked after an abort or a failed driver.
      const route = this.routes.get(agent.id)
      if (status === 'idle') queueMicrotask(() => this.wakeForks(agent.id))
      if (status === 'idle' && route?.memberId) queueMicrotask(async () => {
        try {
          const currentRoute = this.routes.get(agent.id)
          if (this.closed || !currentRoute?.memberId || currentRoute.removed) return
          await this.applyPendingExecutionOptions(agent)
          await this.wakePending(agent)
          if (!this.closed && this.agents.get(agent.id) === agent) {
            const channel = await this.store.read(currentRoute.cwd, currentRoute.channelId)
            if (channel.rulesVersion === continuousRulesVersion
              || channel.pendingMemberMessages?.some(item => item.memberId === currentRoute.memberId)
              || channel.members.find(member => member.id === currentRoute.memberId)?.fork?.pendingChannelHistory) {
              this.schedule(currentRoute.cwd, channel, currentRoute.memberId)
            }
          }
        } catch (error) { report(error) }
      })
    }, { global: true })
    ctx.on('agent/created', ({ agent }) => {
      const route = this.routes.get(agent.id)
      if (route) this.adopt(agent).then(async () => {
        if (!route.memberId || !this.readyChannels.has(route.anchorId) || this.closed || this.agents.get(agent.id) !== agent
          || !this.liveMemberRoute(agent.id, route.channelId, route.memberId)) return
        const state = await this.store.read(route.cwd, route.channelId)
        if (state.tasks.some(t => t.memberId === route.memberId && t.status === 'queued' && t.expedite)) this.schedule(route.cwd, state, route.memberId)
      }).catch(report)
      this.wakeForks(agent.id)
    }, { global: true })
    ctx.on('agent/disposed', ({ agent }) => {
      if (this.forkHandles.get(agent.id)?.agent === agent) this.forkHandles.delete(agent.id)
      const identity = this.identities.get(agent.id)
      if (identity?.agent === agent) this.identities.delete(agent.id)
      const entry = this.turns.get(agent.id)
      if (entry?.agent === agent) this.end(entry, 'disposed')
      queueMicrotask(() => this.wakeForks(agent.id))
    }, { global: true })
    // Only createFromData forks are owned here. Never dispose a controller's
    // Agent or retire a member on archive / failed deletion.
    ctx.on('workspace/session-stop', async ({ sessionIds }) => {
      const ids = new Set(sessionIds)
      this.lounge.stopSessions(ids)
      for (const [sid, route] of this.routes) {
        if (!route.memberId || !ids.has(sid) && !ids.has(route.anchorId)) continue
        const sender = this.running.get(`send:${sid}`)
        if (sender) this.stoppedSenders.add(sender)
      }
      await Promise.all([...ids].map(sid => this.forkHandles.get(sid)?.dispose()))
    }, { global: true })
    // Normal (non-forced) archive does not send a stop request. A lounge
    // stream is not an Agent turn, so it may still be active in that case.
    ctx.on('workspace/session-archived', ({ sessionId }) => {
      this.lounge.stopSessions(new Set([sessionId]))
    }, { global: true })
    // Both notifications use the same durable absence checks, including
    // when the native registry announces only a subset of a deletion.
    const removed = sid => {
      const route = this.routes.get(sid)
      if (route && !route.memberId) return this.runDetached(() => this.releaseDeletedAnchor(route))
      if (route?.memberId) return this.runDetached(() => this.reconcileDeletedMembers(route.cwd, route.channelId, route.anchorId, sid))
    }
    ctx.on('api-session/removed', removed, { global: true })
    ctx.on('workspace/session-deleted', ({ sessionIds }) => Promise.all(sessionIds.map(removed)), { global: true })
    ctx.effect(() => async () => {
      this.closed = true
      this.lounge.close()
      if (this.usageTimer) clearInterval(this.usageTimer)
      this.usageTimer = null
      this.identities.clear()
      this.turns.clear()
      this.notices.clear()
      this.pendingForks.clear()
      await Promise.allSettled(this.running.values())
      await Promise.allSettled([...this.forkHandles.values()].map(handle => handle.dispose()))
      await Promise.allSettled(this.store.writes.values())
    })
    // 成员头像上下文环:周期刷新每个成员的瞬时上下文占用(DSH 原生口径)。
    this.usageTimer = setInterval(() => { this.once('usage-sweep', () => this.sweepMemberUsage()).catch(report) }, 8000)
    this.usageTimer.unref?.()
    ctx.effect(() => ctx.commands.register({
      name: 'group-channel', description: '创建频道并管理发言、设置和任务', recordInput: false,
      input: { hint: '频道操作 JSON', attachments: true },
      handler: async ({ agent, rawInput, signal, attachments }) => {
        try {
          const result = await this.command(agent, JSON.parse(rawInput), signal, attachments)
          return { kind: 'success', text: result ?? '已保存' }
        } catch (error) {
          const prefix = error.missingForkKey ? `[missing-fork:${error.memberIndex ?? 0}:${error.missingForkKey}] ` : ''
          return { kind: 'error', text: prefix + error.message }
        }
      },
    }), 'channel command')
    this.channelTools = new AgentToolRegistry()
    this.toolNames = this.tools().map(definition => {
      this.channelTools.register(defineTool(definition))
      return definition.name
    })
    ctx.effect(() => ctx.tools.include(this.channelTools), 'channel tools')
    for (const workspace of ctx.workspaceRegistry.list()) await this.recover(this.directoryOf(workspace)).catch(report)
    for (const agent of ctx.agents.list()) if (this.routes.has(agent.id)) await this.adopt(agent).catch(report)
  }

  async adopt(agent) {
    if (this.identities.has(agent.id)) return
    return this.once(`identity:${agent.id}:${this.routes.get(agent.id)?.memberId}`, async () => {
      const route = this.routes.get(agent.id)
      if (!route?.memberId || route.removed || this.closed || this.identities.has(agent.id)) return
      const channel = await this.store.read(route.cwd, route.channelId)
      const member = activeMembers(channel).find(row => row.sessionId === agent.id && row.id === route.memberId)
      if (!member || !this.liveMemberRoute(agent.id, route.channelId, route.memberId) || this.closed || this.identities.has(agent.id) || this.agents.get(agent.id) !== agent) return
      this.assertSession(agent, member.sessionId, route.cwd, member.preset ?? 'group-member')
      const workspace = this.workspaceFor(channel.sessionId)
      // Creation announces the agent before attaching its workspace. Provision
      // calls adopt again after the attachment is durable.
      if (!workspace.sessionIds.includes(agent.id)) return
      if (this.directoryOf(workspace) !== route.cwd || this.workspaceFor(agent.id).id !== workspace.id) throw new Error('成员会话未绑定到频道工作区')
      const identity = { agent, channelId: channel.id, channelName: channel.name, memberId: member.id, name: member.name,
        text: () => `你是「${identity.channelName}」频道里的「${identity.name}」。在单聊中直接回复用户。收到频道通知时，逐项用通知里的 task_id 调用 channel_read。交付、提问和派工都要传该任务的 task_id。一轮有多个通知时请分别处理。执行中收到私聊时，除非用户要求停止或改派，仍要完成原任务并用原 task_id 交付。私聊正文、私人附件和普通回复留在单聊，不要转发到频道。${channel.rulesVersion === continuousRulesVersion ? '\n仅在收到双人讨论任务时使用本讨论的交办与双方发言。逐棒用 channel_result 提交，A 在第五棒向组长交付总结。组长汇报结论时不要公开讨论逐字记录。' : ''}`,
      }
      this.identities.set(agent.id, identity)
    })
  }

  async resolve(sessionId) {
    const result = await this.sessionController.resolveAgent(sessionId)
    if (result?.error) throw result.error
    const agent = result?.agent ?? result
    if (agent?.id !== sessionId) throw new Error(`无法解析会话 ${sessionId}`)
    return agent
  }

  workspaceFor(sessionId) {
    const matches = this.workspaceRegistry.list().filter(workspace => workspace.sessionIds.includes(sessionId))
    if (matches.length !== 1) throw new Error(`会话 ${sessionId} 的工作区归属无法确认`)
    return matches[0]
  }

  // DSH 0.4 workspace records own an environment instead of naming a directory.
  directoryOf(workspace) {
    const directory = this.workspaceRegistry.environments?.mainDirectory(workspace.defaultEnvironmentId)
    if (!directory) throw new Error(`工作区 ${workspace.id} 的目录不可用`)
    return directory
  }

  assertSession(agent, sessionId, cwd, preset) {
    const header = agent.session.header
    if (agent.id !== sessionId || header.id !== sessionId || !header.cwd || relative(header.cwd, cwd) !== '' || this.agents.get(sessionId) !== agent) {
      throw new Error(`会话 ${sessionId} 的身份或工作区元数据不匹配`)
    }
    if (presetOf(this.agentPresets, agent) !== preset) throw new Error(`会话 ${sessionId} 的角色与频道配置不匹配`)
  }

  routeChannel(cwd, state, { restoreLinks = false, linkedMemberId } = {}) {
    const channelRoute = { cwd, channelId: state.id, anchorId: state.sessionId, rulesVersion: state.rulesVersion, creating: state.creationPending === true,
      leaderId: state.leaderId, leaderEpoch: state.leaderEpoch ?? 0 }
    const routes = [[state.sessionId, channelRoute], ...state.members.filter(member => !state.creationPending && ownsMemberSession(member)
      && (!member.linked || restoreLinks || member.id === linkedMemberId)).map(member => [member.sessionId, {
      ...channelRoute, memberId: member.id, linked: member.linked === true, removed: Boolean(member.removedAt),
    }])]
    for (const [id, route] of routes) {
      const old = this.routes.get(id)
      if (old && (old.cwd !== cwd || old.channelId !== route.channelId || old.memberId !== route.memberId)) throw new Error(`会话 ${id} 已属于其他频道或成员`)
    }
    for (const [id, route] of routes) {
      this.routes.set(id, route)
    }
  }

  async anchorDeleted(sid) {
    const absent = () => !this.sessions.get(sid) && !this.agents.get(sid)
      && !this.workspaceRegistry.archivedSessionIds.includes(sid)
      && !this.workspaceRegistry.list().some(workspace => workspace.sessionIds.includes(sid))
    return absent() && await this.persistence.stat(sid) === undefined && absent()
  }

  async releaseDeletedAnchor(route) {
    if (!await this.anchorDeleted(route.anchorId) || this.closed) return false
    this.releaseChannelRoutes(route.cwd, route.channelId, route.anchorId)
    return true
  }

  // Session disposal, detachment, archiving and a missing live Agent are not
  // evidence of deletion. Require absence from *all* stores, twice, and keep
  // historical membership and author IDs even after releasing a dead route.
  async reconcileDeletedMembers(cwd, id, anchorId, sid, snapshot) {
    const initial = snapshot ?? await this.store.read(cwd, id)
    if (this.closed || initial.creationPending || initial.sessionId !== anchorId) return initial
    const absent = new Map()
    for (const m of initial.members) {
      if ((sid && m.sessionId !== sid) || !m.ready || !ownsMemberSession(m)) continue
      if (await this.anchorDeleted(m.sessionId)) absent.set(m.id, m.sessionId)
    }
    if (!absent.size || await this.anchorDeleted(anchorId)) return initial
    const retired = []
    const check = async () => {
      if (this.closed || this.directoryOf(this.workspaceFor(anchorId)) !== cwd) throw new Error('频道已关闭或工作区已变更。')
      for (const m of retired) if (!await this.anchorDeleted(m.sessionId)) throw new Error('成员会话已恢复，未移除成员。')
    }
    const state = await this.store.update(cwd, id, async channel => {
      if (channel.creationPending || channel.sessionId !== anchorId) return false
      const reason = '成员会话已永久删除；原任务已暂停，请按需移交或取消。'
      for (const m of channel.members) {
        if (absent.get(m.id) !== m.sessionId || !m.ready || !ownsMemberSession(m) || !await this.anchorDeleted(m.sessionId)) continue
        retired.push(m)
        m.sessionDeletedAt = Date.now()
        m.ready = false
        delete m.titlePending
        delete m.executionOptions
        if (m.removedAt) continue // Already removed by the user: no new vacancy.
        m.removedAt = m.sessionDeletedAt
        m.vacant = true
        m.wasLeader = channel.leaderId === m.id
        if (m.wasLeader) {
          channel.leaderId = null
          channel.leaderEpoch = (channel.leaderEpoch ?? 0) + 1
          for (const notice of channel.leaderNotices) {
            if (notice.status === 'delivering' || notice.status === 'delivered') notice.status = 'interrupted'
          }
        }
        for (const key of ['pendingMemberMessages', 'pendingDiscussionContexts']) {
          if (channel[key]) channel[key] = channel[key].filter(item => item.memberId !== m.id)
        }
        for (const row of channel.tasks) {
          if (row.memberId !== m.id || closedStatuses.has(row.status) || row.status === 'completed' || structuralTask(row)) continue
          if (row.noticeId && row.status === 'delivering' && row.attempts) endAttempt(row, row.noticeId, 'interrupted', undefined, reason)
          const question = channel.messages.find(item => item.id === (row.pendingQuestionId ?? row.questionId) && item.kind === 'question')
          if (question && question.id !== row.answeredQuestionId) question.closedByDeletion = true
          row.status = 'paused'
          row.manualPause = { by: 'session-deleted', noticeId: null }
          row.noticeId = null
          row.error = reason
          recordTaskAction(row, 'pause', reason, 'system')
        }
      }
      if (!retired.length) return false
      advanceTaskTrees(channel)
    }, false, check)
    for (const m of retired) {
      const route = this.routes.get(m.sessionId)
      if (route?.memberId !== m.id || route.anchorId !== anchorId || route.cwd !== cwd) continue
      this.routes.delete(m.sessionId)
      this.identities.delete(m.sessionId)
      this.pendingExecutionOptions.delete(m.sessionId)
      this.appliedExecutionTurns.delete(m.sessionId)
      this.turns.delete(m.sessionId)
      for (const [key, ref] of this.notices) if (ref.sessionId === m.sessionId) this.notices.delete(key)
    }
    if (retired.some(m => m.wasLeader)) this.refreshLeaderRoutes(cwd, state)
    return state
  }

  // Route maps are just a cache: a channel may have failed cold recovery, or
  // a member fork may have reserved a destination without publishing its Agent.
  async assertUnclaimedSession(cwd, sessionId) {
    let files
    try { files = await readdir(join(cwd, '.dsh-group', 'channels')) } catch (error) { if (error.code === 'ENOENT') return; throw error }
    for (const file of files) {
      const id = file.slice(0, -5)
      if (!file.endsWith('.json') || !validChannelId(id)) continue
      const channel = await this.store.read(cwd, id)
      if (channel.sessionId === sessionId || channel.members.some(m => m.sessionId === sessionId && ownsMemberSession(m) && !(m.linked && channel.creationPending))
        || channel.memberForks.some(f => f.sessionId === sessionId)) {
        if (await this.anchorDeleted(channel.sessionId)) continue
        throw new Error('该会话已是频道、频道成员或预留的成员副本')
      }
    }
  }

  async prepareLink(cwd, anchor, sessionId, guard) {
    const workspaceId = this.workspaceFor(anchor.id).id
    const old = this.routes.get(sessionId)
    if (old?.memberId && old.cwd === cwd && old.anchorId !== anchor.id) {
      await this.releaseDeletedAnchor(old)
      if (this.routes.get(sessionId) === old && await this.store.missingChannelRecord(cwd, old.channelId)) {
        const session = this.sessions.get(old.anchorId)
        const title = session && this.sessionTitle?.get(session)?.title
        const label = title ? `「${title}」` : '原频道'
        throw new Error(`${label}记录缺失。请先打开${label}，恢复记录或选择「归档失效入口」以释放成员，再重试。若已手动归档，请先取消归档。`)
      }
    }
    const checkPlacement = () => {
      guard()
      if (sessionId === anchor.id || this.routes.has(sessionId) || this.pendingForks.has(sessionId)) throw new Error('该会话已被频道占用')
      if (this.workspaceRegistry.archivedSessionIds.includes(sessionId) || this.workspaceRegistry.archivedSessionIds.includes(anchor.id)) throw new Error('已归档的会话或频道不能添加成员')
      if (this.workspaceFor(sessionId).id !== workspaceId) throw new Error('请选择频道所在工作区的普通会话')
    }
    checkPlacement()
    await this.assertUnclaimedSession(cwd, sessionId)
    checkPlacement()
    const agent = await this.resolve(sessionId)
    const preset = presetOf(this.agentPresets, agent)
    assertMemberPresetUsable(preset)
    const validate = () => {
      checkPlacement()
      if (agent.session.header.origin === 'subagent' || !preset || preset === 'group-channel') throw new Error('请选择普通工作区会话，而不是子智能体或频道锚点')
      this.assertSession(agent, sessionId, cwd, preset)
      const boundary = this.agents.turnBoundaryOf(agent.session)
      if (boundary.lastTurn === 0) throw new Error('空白会话可能被宿主复用，请先在原会话完成一轮对话')
      if (agent.status !== 'idle' || boundary.openTurnStartSeq != null || agent.inbox.hasPending) throw new Error('请等待来源会话和排队消息处理完毕后再加入')
    }
    validate()
    const selection = agent.model.current() ?? this.ctx.agentDefaultModel.currentSelection()
    return { agent, validate, title: this.sessionTitle?.get(agent.session)?.title || '工作区会话',
      member: { id: randomUUID(), sessionId, linked: true, ready: true, preset,
        provider: selection?.provider, model: selection?.model, reasoningEffort: selection?.reasoningEffort,
        permissionPreset: this.permissionPresets.current(agent.session) } }
  }

  async linkMember(cwd, channelId, anchor, args, guard) {
    const sessionId = text(args.sourceSessionId, '来源会话', 256)
    const requestedName = args.name == null || args.name === '' ? undefined : text(args.name, '成员名', 256)
    if (this.linkingSessions.has(sessionId)) throw new Error('该会话正在加入频道，请勿重复提交')
    this.linkingSessions.set(sessionId, channelId)
    try {
      const { agent, member, title, validate } = await this.prepareLink(cwd, anchor, sessionId, guard)
      const memberId = member.id
      const state = await this.store.update(cwd, channelId, channel => {
        validate()
        if (channel.sessionId !== anchor.id || channel.members.some(m => m.sessionId === sessionId && ownsMemberSession(m))) throw new Error('频道或成员归属已改变')
        const name = rosterName(channel, requestedName ?? title.slice(0, 240), { useSuffix: !requestedName })
        channel.members.push({ ...member, name })
      }, false, validate)
      this.routeChannel(cwd, state, { linkedMemberId: memberId })
      await this.adopt(agent)
      this.schedule(cwd, state, memberId)
    } finally { this.linkingSessions.delete(sessionId) }
  }

  liveMemberRoute(sessionId, channelId, memberId) {
    const route = this.routes.get(sessionId)
    if (!route || route.removed || route.channelId !== channelId || route.memberId !== memberId) return false
    if (this.stoppedSenders.has(this.running.get(`send:${sessionId}`))) return false
    const archived = this.workspaceRegistry.archivedSessionIds
    if (archived.includes(sessionId) || archived.includes(route.anchorId)) return false
    if (!route.linked) return true
    const owners = this.workspaceRegistry.list().filter(workspace => workspace.sessionIds.includes(sessionId))
    return owners.length === 1 && this.directoryOf(owners[0]) === route.cwd && owners[0].sessionIds.includes(route.anchorId)
  }

  async flush(session) {
    if (!await this.sessions.flush(session)) throw new Error(`会话 ${session.id} 缺少持久化服务`)
  }

  async reserveSession(agent) {
    // New Session can reuse any named blank in a workspace and switch its preset.
    // A real, local-only first turn reserves this identity for all DSH entry points.
    const stale = pendingInputs(agent).filter(input => isSetupInput(input, agent.id) || input.source.kind === wakeKind)
    if (stale.length) {
      for (const input of stale) agent.inbox.remove(input.id)
      await this.flush(agent.session)
    }
    if (this.agents.turnBoundaryOf(agent.session).lastTurn > 0) return
    // Recovery must register a surviving task notice before the host claims it.
    if (pendingInputs(agent).some(input => input.source.kind === noticeKind)) return
    if (pendingInputs(agent).some(input => input.source.kind === leaderNoticeKind)) return
    if (agent.inbox.nextTurn.length) {
      wake(agent)
      await agent.whenIdle()
      if (this.agents.turnBoundaryOf(agent.session).lastTurn === 0) throw new Error(`未能为频道保留会话 ${agent.id}`)
      if (!this.closed && this.agents.get(agent.id) === agent && agent.inbox.hasPending) wake(agent)
      await this.flush(agent.session)
      return
    }
    const source = { kind: setupKind, sessionId: agent.id }
    this.setupSessions.add(agent.id)
    try {
      agent.followup(createUserMessage({ source, content: [] }))
      await agent.whenIdle()
    } finally {
      this.setupSessions.delete(agent.id)
    }
    if (this.agents.turnBoundaryOf(agent.session).lastTurn === 0) throw new Error(`未能为频道保留会话 ${agent.id}`)
    // rc.5 exits an empty first step even if a real input arrived after its claim.
    if (!this.closed && this.agents.get(agent.id) === agent && agent.inbox.hasPending) wake(agent)
    await this.flush(agent.session)
  }

  once(key, operation) {
    const existing = this.running.get(key)
    if (existing) return existing
    const pending = Promise.resolve().then(operation).finally(() => this.running.delete(key))
    this.running.set(key, pending)
    return pending
  }

  runDetached(operation) {
    if (this.closed) return
    try {
      return this.agents.withoutInitiator(operation).catch(error => {
        if (!this.closed && error.message !== 'agent initiator scope is disposed') report(error)
      })
    } catch (error) {
      // The host can close its Agent registry before disposing the plugin.
      if (!this.closed && error.message !== 'agent initiator scope is disposed') report(error)
    }
  }

  async readForkEvents(sessionId, length) {
    await using handle = await this.persistence.open(sessionId, 'read')
    return (await handle.read(0, length)).events
  }

  async forkChannelHistory(sid, workspace, confirmedMissing) {
    const route = this.routes.get(sid)
    if (!route) return
    if (route.cwd !== this.directoryOf(workspace)) throw new Error('来源工作区已改变，请重新选择来源会话。')
    if (await this.releaseDeletedAnchor(route)) return
    const { cwd, channelId } = route
    let channel
    try {
      channel = await this.store.read(cwd, channelId)
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
      if (!route.memberId) throw new Error('原频道记录不存在，请改选成员的单聊会话。')
      const missing = await this.store.missingChannelRecord(cwd, channelId).catch(() => false)
      if (!missing) throw new Error('无法确认原频道记录是否缺失，请检查来源工作区和频道目录后重试。')
      if (this.routes.get(sid) !== route || this.store.writes.has(this.store.path(cwd, channelId))) {
        throw new Error('来源频道正在变化，请稍后重试。')
      }
      // Scope consent to this source and old channel. Never delete other members' routes,
      // change an already frozen fork, or write a replacement for the missing file.
      const key = fingerprintOf([sid, channelId, route.memberId])
      if (confirmedMissing === key) return
      const missingRecord = new Error('找不到原频道记录。可以只复制来源会话已有的对话，不追加原频道的公开消息。')
      missingRecord.missingForkKey = key
      throw missingRecord
    }
    if (confirmedMissing || this.routes.get(sid) !== route || channel.sessionId !== route.anchorId) {
      throw new Error('来源频道状态已改变，请重新检查来源后重试。')
    }
    return { cwd, id: channel.id, name: channel.name, count: channel.messages.length }
  }

  async captureMemberFork(fork, confirmedMissing) {
    const sourceWorkspace = this.workspaceFor(fork.sourceSessionId)
    using source = await this.sessionQuery.observeSession(fork.sourceSessionId)
    const session = this.sessions.get(fork.sourceSessionId)
    const agent = this.agents.get(fork.sourceSessionId)
    const header = source.header
    if (header.origin === 'subagent') throw new Error('请选择工作区中的普通会话或频道会话')
    const projections = source.projections
    const values = projections?.values
    const inbox = values?.inbox
    if (fork.timing === 'idle' && ((agent && agent.status !== 'idle') || agent?.inbox.hasPending
      || inbox?.['next-turn']?.length || inbox?.['next-step']?.length)) return null

    const selection = values?.modelSelection?.next ?? agent?.model.current() ?? this.ctx.agentDefaultModel.currentSelection()
    const sourceTitle = values?.title || basename(this.directoryOf(sourceWorkspace)) || header.id
    const sourcePreset = values?.agentPreset ?? header.agentPreset
    const preset = sourcePreset === 'group-channel' ? 'group-member' : sourcePreset ?? this.agentPresets.defaultId
    assertMemberPresetUsable(preset)
    let eventCount
    if (session) {
      eventCount = source.events.length
      if (session.seq !== eventCount && fork.timing === 'idle') return null
      await this.flush(session)
      const stored = await this.readForkEvents(fork.sourceSessionId, eventCount)
      if (stored.length !== eventCount) throw new Error('来源会话的事件边界尚未持久化')
    } else {
      // Prepared observations may include synthetic closers for a crashed
      // turn. Read the durable prefix separately and ensure it is still the
      // same revision from which the projections were folded.
      const stored = await this.readForkEvents(fork.sourceSessionId)
      const stat = await this.persistence.stat(fork.sourceSessionId)
      if (source.revision !== stat?.revision) {
        if (fork.timing === 'idle') return null
        throw new Error('来源会话在读取期间发生变化，请重试')
      }
      eventCount = stored.length
    }
    if (fork.timing === 'idle' && ((agent && agent.status !== 'idle') || agent?.inbox.hasPending
      || session && session.seq !== source.events.length)) return null

    const channelHistory = await this.forkChannelHistory(fork.sourceSessionId, sourceWorkspace, confirmedMissing)
    if (fork.timing === 'idle') {
      const currentSession = this.sessions.get(fork.sourceSessionId)
      const currentAgent = this.agents.get(fork.sourceSessionId)
      if (currentSession !== session || (currentAgent && currentAgent.status !== 'idle') || currentAgent?.inbox.hasPending
        || currentSession && currentSession.seq !== source.events.length) return null
      if (!currentSession) {
        const currentStat = await this.persistence.stat(fork.sourceSessionId)
        if (currentStat?.revision !== source.revision || this.sessions.get(fork.sourceSessionId)) return null
      }
    }
    if (this.workspaceFor(fork.sourceSessionId).id !== sourceWorkspace.id || this.closed) throw new Error('来源会话已离开工作区')
    const inboxCounts = { 'next-turn': inbox?.['next-turn']?.length ?? 0, 'next-step': inbox?.['next-step']?.length ?? 0 }
    return { eventCount, preset, selection, sourceTitle, inboxCounts, channelHistory }
  }

  nameMemberFork(channel, fork, cut) {
    const name = rosterName(channel, fork.requestedName ?? cut.sourceTitle, { forkId: fork.id, useSuffix: !fork.requestedName })
    return { ...cut, name }
  }

  async createForkAgent(workspace, fork) {
    const { cut } = fork
    const events = await this.readForkEvents(fork.sourceSessionId, cut.eventCount)
    if (events.length !== cut.eventCount) throw new Error('来源会话的分叉位置不可用')
    const time = events.at(-1)?.time ?? Date.now()
    const seed = events.length ? buildForkSeed(events, events.at(-1).seq)
      : [{ type: 'session/end-seed', seq: 0, time, data: { inherited: true } }]
    const appendSeed = (type, data, surfaceOp) => {
      seed.push({ type, seq: seed.length, time, data, ...(surfaceOp ? { surfaceOp } : {}) })
    }
    // Store queue removal and the destination cwd in the same seed as the history.
    // A restart before the member is attached must also see the cleaned copy.
    for (const [target, removedCount] of Object.entries(cut.inboxCounts)) {
      if (removedCount) appendSeed('agent/inbox/spliced', { target, start: 0, removedCount, inserted: [], outcome: 'canceled' })
    }
    // The target workspace, not a root/remote host inherited from the source.
    appendSeed('workspace-root/change', { cwd: this.directoryOf(workspace) })
    appendSeed('environment/change', { id: workspace.defaultEnvironmentId })
    appendSeed('agent-preset/selected', { agentPreset: cut.preset })
    if (cut.selection?.provider && cut.selection.model) appendSeed('model/selection', cut.selection)
    const channelHistory = cut.channelHistory && events.some(event => event.type === 'system/message')
      && await this.store.read(cut.channelHistory.cwd, cut.channelHistory.id, { history: true })
    if (channelHistory) {
      for (const entry of channelHistory.messages.slice(0, cut.channelHistory.count)) {
        appendSeed('user/message', forkHistoryMessage(channelHistory, entry), 'append')
      }
    }
    // DSH 0.4 starts only empty Sessions through create(). Build the seeded
    // data first and hand it to createFromData, which owns the writer from
    // entry, including a failed startup.
    const data = await this.sessionData.create(fork.sessionId, {
      cwd: this.directoryOf(workspace), isSeeded: true, parentSession: fork.sourceSessionId, agentPreset: cut.preset,
    }, {
      seed, inheritedEventCount: cut.eventCount,
      parentSource: { sessionId: fork.sourceSessionId, endSeq: cut.eventCount },
    })
    const handle = await this.agents.createFromData(data, {
      agentOptions: cut.selection,
      setup: async agentCtx => {
        installModelSelection(agentCtx)
        await this.agentPresets.mount(agentCtx, cut.preset)
      },
    })
    this.forkHandles.set(handle.agent.id, handle)
    return handle.agent
  }

  async finishMemberFork(cwd, id, fork) {
    let state = await this.store.read(cwd, id)
    const workspace = this.workspaceFor(state.sessionId)
    const guard = () => {
      if (this.closed || relative(cwd, this.directoryOf(workspace)) !== '' || this.workspaceFor(state.sessionId).id !== workspace.id) {
        throw new Error('频道工作区已改变')
      }
    }
    guard()
    if (!fork.cut) {
      const cut = await this.captureMemberFork(fork, fork.confirmedMissing)
      if (!cut) return false
      state = await this.store.update(cwd, id, channel => {
        const pending = channel.memberForks.find(item => item.id === fork.id)
        if (!pending || pending.cut) return false
        pending.cut = this.nameMemberFork(channel, pending, cut)
        delete pending.confirmedMissing
      }, false, guard)
      fork = state.memberForks.find(item => item.id === fork.id)
      if (!fork) return true
    }
    const agent = await this.materializeFork(cwd, workspace, fork, guard)
    const { id: memberId, sessionId, sourceSessionId, requestedName, timing, cut } = fork
    const member = {
      id: memberId, sessionId, name: cut.name, preset: cut.preset, ready: true,
      provider: cut.selection?.provider, model: cut.selection?.model,
      fork: { sourceSessionId, requestedName, timing: fork.requestedTiming ?? timing },
    }
    if (cut.channelHistory?.count && !agent.session.surface.nodes.length) member.fork.pendingChannelHistory = cut.channelHistory
    state = await this.store.update(cwd, id, channel => {
      channel.members.push(member)
      channel.memberForks = channel.memberForks.filter(item => item.id !== memberId)
    }, false, guard)
    this.routeChannel(cwd, state)
    await this.ensureMemberExecutionBaseline(cwd, id, memberId, agent)
    await this.adopt(agent)
    this.schedule(cwd, state)
    return true
  }

  async materializeFork(cwd, workspace, fork, guard) {
    let agent
    try { agent = await this.resolve(fork.sessionId) } catch (error) {
      if (error.code !== 'session/not-found') throw error
      guard()
      agent = await this.createForkAgent(workspace, fork)
    }
    guard()
    this.assertSession(agent, fork.sessionId, cwd, fork.cut.preset)
    if (!agent.session.header.isSeeded || agent.session.header.parentSession !== fork.sourceSessionId
      || agent.session.inheritedEventCount !== fork.cut.eventCount) throw new Error('成员副本的来源或分叉位置不匹配')
    if (this.workingDirectory.get(agent.session) !== this.directoryOf(workspace) || agent.inbox.hasPending) throw new Error('成员副本的工作目录或收件箱尚未就绪')
    const previousTitle = this.sessionTitle?.get(agent.session)
    if (this.sessionTitle && !previousTitle) this.sessionTitle.rename(agent.session, fork.cut.sourceTitle)
    await this.reserveSession(agent)
    await this.flush(agent.session)
    guard()
    if (!workspace.sessionIds.includes(agent.id)) {
      if (this.workspaceRegistry.archivedSessionIds.includes(agent.id)
        || this.workspaceRegistry.list().some(item => item.sessionIds.includes(agent.id))) throw new Error('成员副本的工作区已改变')
      await workspace.attachSession(agent.id)
    }
    return agent
  }

  watchFork(cwd, channelId, fork) {
    if (!this.closed && !fork.error) {
      const request = { cwd, channelId, id: fork.id, sessionId: fork.sessionId, sourceSessionId: fork.sourceSessionId }
      this.pendingForks.set(request.sessionId, request)
      this.scheduleFork(request)
    }
  }

  scheduleFork(request) {
    if (this.closed) return
    const { cwd, channelId, id, sessionId } = request
    this.runDetached(() => this.once(`fork:${sessionId}`, async () => {
      if (this.closed) return
      const channel = await this.store.read(cwd, channelId)
      const fork = channel.memberForks.find(item => item.id === id)
      try {
        if (fork && !fork.error && !await this.finishMemberFork(cwd, channelId, fork)) return
      } catch (error) {
        if (!this.closed) await this.store.update(cwd, channelId, state => {
          const pending = state.memberForks.find(item => item.id === id)
          if (!pending) return false
          pending.error = error.message ?? String(error)
          if (error.missingForkKey) pending.missingForkKey = error.missingForkKey
        })
      }
      this.pendingForks.delete(sessionId)
    }))
  }

  wakeForks(sourceSessionId) {
    if (this.closed) return
    for (const request of this.pendingForks.values()) {
      if (request.sourceSessionId !== sourceSessionId) continue
      const running = this.running.get(`fork:${request.sessionId}`) ?? Promise.resolve()
      running.then(() => {
        if (this.pendingForks.get(request.sessionId) === request) this.scheduleFork(request)
      }).catch(report)
    }
  }

  async createRoster(cwd, id, anchor, args, signal, guard) {
    const held = [], checks = []
    const check = () => { guard(); for (const validate of checks) validate() }
    try {
      const state = await this.store.update(cwd, id, async channel => {
        guard()
        const old = this.routes.get(anchor.id)
        if (old && (old.channelId !== id || old.cwd !== cwd || old.memberId)) throw new Error('频道会话已被使用')
        if (channel) {
          if (channel.sessionId !== anchor.id || !matchesChannelDraft(channel, args)) throw new Error('频道标识已被不同的频道或配置使用')
          return false // A retry uses the original persisted IDs and cuts, never the source's current head.
        }
        if (!Array.isArray(args.members) || !args.members.length) throw new Error('至少选择一位成员')
        const intents = args.members.map(sourceIntent), prepared = [], sources = new Set()
        for (const intent of intents) {
          if (!intent) continue
          const sid = intent.sourceSessionId
          if (sid === anchor.id || sources.has(sid)) throw new Error('不能选择本频道锚点或重复选择同一来源会话')
          sources.add(sid)
          if (intent.kind === 'link') {
            if (this.linkingSessions.has(sid)) throw new Error('该会话正在加入其他频道')
            this.linkingSessions.set(sid, id); held.push(sid)
          }
        }
        for (const [i, intent] of intents.entries()) {
          if (!intent) continue
          if (intent.kind === 'link') {
            prepared[i] = await this.prepareLink(cwd, anchor, intent.sourceSessionId, guard)
            checks.push(prepared[i].validate)
          } else {
            const sid = intent.sourceSessionId, workspaceId = this.workspaceFor(sid).id
            const placement = () => {
              if (this.workspaceRegistry.archivedSessionIds.includes(sid) || this.workspaceFor(sid).id !== workspaceId) throw new Error('来源会话已归档或离开原工作区')
            }
            placement(); checks.push(placement)
            const fork = { sourceSessionId: sid, timing: 'now', requestedName: intent.name ?? undefined }
            const cut = await this.captureMemberFork(fork, args.members[i].confirmedMissing).catch(error => {
              if (error.missingForkKey) error.memberIndex = i
              throw error
            })
            if (!cut) throw new Error('来源会话没有稳定的分叉边界')
            prepared[i] = { title: cut.sourceTitle, member: { id: randomUUID(), sessionId: newSessionId(), preset: cut.preset,
              provider: cut.selection?.provider, model: cut.selection?.model, ready: false, fork, creationCut: cut } }
          }
        }
        const draft = makeChannel(id, { ...args, cwd }, prepared)
        for (const [i, member] of draft.members.entries()) await this.validateMemberDraft(member, !intents[i], signal)
        if (intents.some(Boolean)) draft.creationPending = true
        return draft
      }, true, check)
      await this.provision(cwd, id)
      this.readyChannels.add(state.sessionId)
      this.schedule(cwd, await this.store.read(cwd, id))
    } finally { for (const sid of held) this.linkingSessions.delete(sid) }
  }

  async validateMemberDraft(member, fresh, signal) {
    assertMemberPresetUsable(member.preset ?? 'group-member')
    const preset = await this.agentPresets.resolve(member.preset ?? 'group-member')
    if (preset.broken) throw new Error(`「${member.name}」的角色不可用：${preset.broken}`)
    if (fresh && member.provider) await this.validateModelSelection(member.provider, member.model, member.reasoningEffort, signal)
    if (member.permissionPreset) this.permissionPresets.resolve(member.permissionPreset)
  }

  async configureNewMember(member, agent) {
    if (member.provider || member.reasoningEffort) {
      const inherited = agent.model.current() ?? this.ctx.agentDefaultModel.currentSelection()
      const selection = {
        ...(member.provider ? { provider: member.provider, model: member.model } : inherited),
        ...(member.reasoningEffort ? { reasoningEffort: member.reasoningEffort } : {}),
      }
      if (!selection.provider || !selection.model) throw new Error(`「${member.name}」没有可验证推理等级的模型`)
      await this.validateModelSelection(selection.provider, selection.model, selection.reasoningEffort)
      agent.model.select(selection)
    }
    if (member.permissionPreset) this.permissionPresets.set(agent.session, member.permissionPreset)
  }

  replacementTarget(channel, expected) {
    if (expected == null) return
    if (expected.deleted === true) {
      const vacancy = channel.members.find(m => m.id === expected.id && m.removedAt && m.sessionDeletedAt && m.vacant && !m.replacedBy)
      if (!vacancy || vacancy.name !== expected.name || vacancy.sessionId !== expected.sessionId || vacancy.wasLeader !== expected.leader
        || (expected.assumeLead !== undefined && expected.assumeLead !== Boolean(vacancy.wasLeader && !channel.leaderId))) {
        throw new Error('该空位已变更或已补位，请刷新频道。')
      }
      return vacancy
    }
    const old = activeMembers(channel).find(m => m.id === expected.id)
    if (!old?.ready || old.sessionId !== expected.sessionId || old.name !== expected.name
      || (channel.leaderId === old.id) !== expected.leader || !this.liveMemberRoute(old.sessionId, channel.id, old.id)) {
      throw new Error('原成员或组长身份已改变，请重新选择要替换的成员。')
    }
    const open = channel.tasks.filter(t => !closedStatuses.has(t.status) && t.status !== 'completed')
    if (expected.leader && (open.length || channel.leaderNotices.some(n => ['queued', 'delivering'].includes(n.status)))) {
      throw new Error('请先完成或取消频道内的未结任务，等待组长处理完通知后再替换组长。')
    }
    if (requiredReplyRoles(channel).requiredMembers.includes(old.id) || pendingHandoffs(channel, old.id).length
      || open.some(t => [t.memberId, t.recipientId, t.reporterId, t.replyMemberId,
      t.handoff?.recipientId, replyPlan(channel, t)?.memberId].includes(old.id)
      || t.participantIds?.includes(old.id) || t.intent?.recipientIds?.includes(old.id) || t.intent?.reporterIds?.includes(old.id))
      || channel.discussions?.some(d => d.status === 'running' && (d.replyMemberId === old.id || d.participants.some(m => m.id === old.id)))) {
      throw new Error(`「${old.name}」还有关联任务、交接或讨论，请先完成或取消。`)
    }
    return old
  }

  assertSwapIdle(old, channelId) {
    if (!old || old.sessionDeletedAt) return
    const live = this.agents.get(old.sessionId)
    if (!this.liveMemberRoute(old.sessionId, channelId, old.id) || this.workspaceRegistry.archivedSessionIds.includes(old.sessionId)
      || this.running.has(`send:${old.sessionId}`)
      || this.running.has(`fork:${old.sessionId}`) || this.deliveringLeaderNotices.has(old.sessionId)
      || live && (live.status !== 'idle' || live.inbox.hasPending || this.agents.turnBoundaryOf(live.session).openTurnStartSeq != null)) {
      throw new Error(`请等「${old.name}」结束当前会话和排队消息后再替换。`)
    }
  }

  async putMember(cwd, id, anchor, args, signal, guard) {
    const { member: draft, replace, id: requestId } = args
    if (args.channelId !== id || !validChannelId(requestId) || !draft || typeof draft !== 'object' || Array.isArray(draft)) {
      throw new Error('成员请求格式无效')
    }
    const workspace = this.workspaceFor(anchor.id)
    // The missing-record confirmation is transient; a retry after the successful
    // fork must recognize the original request even if the source is now gone.
    const signature = fingerprintOf([draft.kind, draft.sourceSessionId, draft.name, draft.preset, draft.provider,
      draft.model, draft.reasoningEffort, draft.permissionPreset, draft.timing, replace?.id, replace?.sessionId, replace?.name, replace?.leader,
      ...(replace?.deleted === true ? ['deleted'] : [])])
    let old, member, agent, validateSource, held, committed = false
    const check = () => {
      guard()
      if (this.workspaceRegistry.archivedSessionIds.includes(anchor.id) || !this.readyChannels.has(anchor.id)) {
        throw new Error('频道尚未就绪或已归档')
      }
      this.assertSwapIdle(old, id)
      validateSource?.()
      if (agent) {
        this.assertSession(agent, member.sessionId, cwd, member.preset ?? 'group-member')
        if (this.workspaceFor(agent.id).id !== workspace.id || this.workspaceRegistry.archivedSessionIds.includes(agent.id)
          || agent.status !== 'idle' || agent.inbox.hasPending || this.routes.has(agent.id)) throw new Error('新成员会话状态已改变，请重试。')
      }
    }
    try {
      // Same per-channel queue as post, settings, removal and dispatch. No partial
      // roster or leader change is visible while DSH is preparing the new session.
      const state = await this.store.update(cwd, id, async channel => {
        check()
        if (channel.sessionId !== anchor.id || channel.creationPending) throw new Error('频道身份已变化')
        const prior = channel.members.find(m => m.id === requestId)
        if (prior) {
          if (prior.putSignature !== signature) throw new Error('成员请求标识已用于其他操作')
          return false
        }
        if (channel.memberForks.some(f => f.id === requestId)) throw new Error('成员请求标识已被分叉使用')
        old = this.replacementTarget(channel, replace)
        if (old && !old.sessionDeletedAt) {
          this.assertSwapIdle(old, id)
          const previous = await this.resolve(old.sessionId)
          this.assertSession(previous, old.sessionId, cwd, old.preset ?? 'group-member')
          if (this.workspaceFor(old.sessionId).id !== workspace.id) throw new Error('原成员已离开频道工作区。')
          check()
        }
        const keepName = old && draft.name === old.name
        const intent = sourceIntent(keepName ? { ...draft, name: '' } : draft)
        const requested = keepName ? old.name : intent ? intent.name : text(draft.name, '成员名', 64)
        const nameFor = fallback => rosterName(channel, requested ?? fallback?.slice(0, 240), {
          memberId: old?.id, useSuffix: !requested,
        })
        let cut
        if (intent?.kind === 'link') {
          const sid = intent.sourceSessionId
          if (this.linkingSessions.has(sid)) throw new Error('该会话正在加入频道，请稍后重试。')
          held = sid
          this.linkingSessions.set(sid, id)
          const link = await this.prepareLink(cwd, anchor, sid, guard)
          validateSource = link.validate
          member = { ...link.member, id: requestId, name: nameFor(link.title) }
          agent = link.agent
        } else {
          if (intent) {
            const sid = intent.sourceSessionId
            if (sid === anchor.id) throw new Error('不能使用当前频道入口作为来源')
            const owner = this.workspaceFor(sid).id
            validateSource = () => {
              if (this.workspaceFor(sid).id !== owner || this.workspaceRegistry.archivedSessionIds.includes(sid)) throw new Error('来源会话已移动或归档。')
            }
            validateSource()
            const fork = { sourceSessionId: sid, timing: 'now', requestedName: requested ?? undefined }
            cut = await this.captureMemberFork(fork, draft.confirmedMissing)
            if (!cut) throw new Error('暂时无法获取稳定的分叉位置')
            member = { id: requestId, name: nameFor(cut.sourceTitle), sessionId: newSessionId(), preset: cut.preset,
              provider: cut.selection?.provider, model: cut.selection?.model, fork }
          } else member = newMemberDraft(draft, nameFor(), requestId)
          await this.validateMemberDraft(member, !intent, signal)
          check()
          held = member.sessionId
          this.linkingSessions.set(held, id)
          if (cut) {
            agent = await this.materializeFork(cwd, workspace, { ...member.fork, sessionId: held, cut }, check)
            if (cut.channelHistory?.count && !agent.session.surface.nodes.length) member.fork.pendingChannelHistory = cut.channelHistory
          } else {
            const preset = member.preset ?? 'group-member'
            const created = await this.sessionController.create({ workspaceId: workspace.id, sessionId: held, agentPreset: preset })
            if (created.sessionId !== held) throw new Error('新成员会话标识冲突')
            agent = await this.resolve(held)
            this.assertSession(agent, held, cwd, preset)
          }
          this.captureExecutionBaseline(member, agent)
          if (!cut) {
            await this.configureNewMember(member, agent)
            await this.reserveSession(agent)
            this.sessionTitle?.rename(agent.session, `${channel.name} · ${member.name}`)
            await this.flush(agent.session)
          }
        }
        check()
        member.ready = true
        member.putSignature = signature
        if (old) {
          old.removedAt ??= Date.now()
          if (old.sessionDeletedAt) {
            delete old.vacant
            old.replacedBy = member.id
          }
          delete old.titlePending
          if (channel.pendingMemberMessages) channel.pendingMemberMessages = channel.pendingMemberMessages.filter(m => m.memberId !== old.id)
          if (channel.pendingDiscussionContexts) channel.pendingDiscussionContexts = channel.pendingDiscussionContexts.filter(m => m.memberId !== old.id)
          if (channel.leaderId === old.id || (!channel.leaderId && old.sessionDeletedAt && old.wasLeader)) {
            rerouteBlockedNotices(channel)
            channel.leaderId = member.id
            channel.leaderEpoch = (channel.leaderEpoch ?? 0) + 1
          }
          channel.members.splice(channel.members.indexOf(old), 0, member)
        } else channel.members.push(member)
      }, false, check)
      committed = true
      if (!member) return '成员已处理'
      if (old && !old.sessionDeletedAt) {
        if (old.linked) this.routes.delete(old.sessionId)
        this.identities.delete(old.sessionId)
        this.pendingExecutionOptions.delete(old.sessionId)
        this.appliedExecutionTurns.delete(old.sessionId)
        this.turns.delete(old.sessionId)
        this.syncChannelTools(this.agents.get(old.sessionId))
      }
      this.routeChannel(cwd, state, { linkedMemberId: member.id })
      if (replace?.leader) this.refreshLeaderRoutes(cwd, state)
      await this.adopt(agent)
      this.schedule(cwd, state, member.id)
      return old ? '成员已替换' : '成员已添加'
    } catch (error) {
      if (committed) {
        report(error)
        return 'member-sync-pending'
      }
      // Do not delete sessions or touch the source of a link. Only archive a
      // new, unclaimed, idle staging session when publication itself failed.
      if (agent && !member?.linked && held === agent.id && agent.status === 'idle'
        && !agent.inbox.hasPending && !this.routes.has(held) && workspace.sessionIds.includes(held)) {
        await this.workspaceRegistry.archiveSession(held).catch(report)
      }
      throw error
    } finally { if (held) this.linkingSessions.delete(held) }
  }

  refreshLeaderRoutes(cwd, state) {
    for (const [sid, mapped] of this.routes) {
      if (mapped.anchorId !== state.sessionId || mapped.channelId !== state.id || mapped.cwd !== cwd) continue
      mapped.leaderId = state.leaderId
      mapped.leaderEpoch = state.leaderEpoch ?? 0
      this.syncChannelTools(this.agents.get(sid))
    }
  }

  async syncMemberTitle(cwd, id, memberId) {
    await this.store.update(cwd, id, async channel => {
      const member = activeMembers(channel).find(item => item.id === memberId)
      if (!member?.titlePending) return false
      const identity = this.identities.get(member.sessionId)
      if (identity?.memberId === member.id) identity.name = member.name
      if (member.linked) {
        delete member.titlePending // The display alias belongs to the channel, not the source session.
        return
      }
      const agent = await this.resolve(member.sessionId)
      this.assertSession(agent, member.sessionId, cwd, member.preset ?? 'group-member')
      if (this.workspaceFor(agent.id).id !== this.workspaceFor(channel.sessionId).id) throw new Error('成员工作区已改变')
      const title = `${channel.name} · ${member.name}`
      if (this.sessionTitle && this.sessionTitle.get(agent.session)?.title !== title) this.sessionTitle.rename(agent.session, title)
      await this.flush(agent.session)
      delete member.titlePending
    })
  }

  async renameChannel(cwd, id, anchor, args, guard) {
    const name = text(args.name, '频道名', 80)
    if (args.channelId !== id || /[\u0000-\u001f\u007f]/u.test(name)) throw new Error('请检查频道标识和名称，名称不能包含换行或控制字符。')
    const state = await this.store.update(cwd, id, channel => {
      guard()
      if (channel.sessionId !== anchor.id || channel.name !== args.previousName && channel.name !== name) {
        throw new Error('频道名称已变化，请重新打开菜单。')
      }
      if (channel.name === name) return false
      // Commit the name first. A restart can then finish any interrupted sidebar refresh.
      channel.pendingChannelTitle ??= channel.name
      channel.name = name
    }, false, guard)
    if (state.pendingChannelTitle) {
      try { await this.syncChannelTitle(cwd, id, anchor) }
      catch (error) { report(error); return 'title-sync-pending' }
    }
    return '已重命名频道'
  }

  async syncChannelTitle(cwd, id, anchor) {
    await this.store.update(cwd, id, async channel => {
      if (!channel.pendingChannelTitle || channel.sessionId !== anchor.id) return false
      const members = activeMembers(channel)
      for (const member of members) {
        const identity = this.identities.get(member.sessionId)
        if (identity?.channelId === id && identity.memberId === member.id) identity.channelName = channel.name
      }
      const titles = this.sessionTitle
      if (titles) {
        this.assertSession(anchor, channel.sessionId, cwd, 'group-channel')
        const title = `频道 · ${channel.name}`
        if (titles.get(anchor.session)?.title !== title) titles.rename(anchor.session, title)
        await this.flush(anchor.session)
        for (const member of members) {
          // Never retitle borrowed chats, copies with inherited titles or custom titles.
          if (member.linked || member.fork || !member.ready) continue
          const session = this.sessions.get(member.sessionId)
          if (!session || !this.liveMemberRoute(member.sessionId, id, member.id)) continue
          if (titles.get(session)?.title !== `${channel.pendingChannelTitle} · ${member.name}`) continue
          titles.rename(session, `${channel.name} · ${member.name}`)
          await this.flush(session)
        }
      }
      delete channel.pendingChannelTitle
    })
  }

  async removeChannel(cwd, id, anchor, args, guard) {
    if (args.channelId !== id || args.confirm !== true) throw new Error('请确认要移除的频道')
    const check = channel => {
      guard()
      if (channel.sessionId !== anchor.id || channel.name !== args.name) throw new Error('频道已改变，请重新确认')
      if (channel.tasks.some(row => !closedStatuses.has(row.status) && row.status !== 'completed')) {
        throw new Error('请先完成或取消所有未结束的任务，包括已暂停和等待答复的任务。')
      }
      if (channel.memberForks.length) throw new Error('请先完成或取消待处理的成员分叉。')
      if (this.running.has(`setup:${cwd}:${id}`) || [...this.linkingSessions.values()].includes(id)) throw new Error('成员正在加入频道，请稍后重试。')
      for (const member of activeMembers(channel)) {
        const live = this.agents.get(member.sessionId)
        if (this.running.has(`send:${member.sessionId}`) || this.running.has(`fork:${member.sessionId}`)
          || live && (live.status !== 'idle' || pendingInputs(live).some(input => input.source?.channelId === id))) {
          throw new Error(`请等待「${member.name}」结束当前会话轮次和频道通知处理后再移除。`)
        }
      }
    }
    // Archive only the channel entry. Never stop, archive or delete a member's session.
    let archivedHere = false
    try {
      await this.store.remove(cwd, id, async channel => {
        check(channel)
        if (!this.workspaceRegistry.archivedSessionIds.includes(anchor.id)) {
          await this.workspaceRegistry.archiveSession(anchor.id)
          archivedHere = true
        }
      }, check)
    } catch (error) {
      if (archivedHere) await this.workspaceRegistry.unarchiveSession(anchor.id)
      throw error
    }
    this.releaseChannelRoutes(cwd, id, anchor.id)
    return '频道已移除'
  }

  releaseChannelRoutes(cwd, id, anchorId) {
    this.lounge.cancel(anchorId)
    this.readyChannels.delete(anchorId)
    for (const [key, ref] of this.notices) if (ref.anchorId === anchorId) this.notices.delete(key)
    for (const [key, fork] of this.pendingForks) if (fork.cwd === cwd && fork.channelId === id) this.pendingForks.delete(key)
    for (const [sid, route] of this.routes) {
      if (route.anchorId !== anchorId || route.channelId !== id || route.cwd !== cwd) continue
      this.routes.delete(sid)
      this.identities.delete(sid)
      this.pendingExecutionOptions.delete(sid)
      this.appliedExecutionTurns.delete(sid)
      this.turns.delete(sid)
      this.syncChannelTools(this.agents.get(sid))
    }
  }

  async archiveMissingAnchor(cwd, anchor, args, guard) {
    const id = args.channelId
    if (!validChannelId(id) || args.confirm !== true) throw new Error('请确认要归档的频道入口')
    const check = async () => {
      if (!await this.store.missingChannelRecord(cwd, id)) throw new Error('频道记录已存在或已正常移除，请重新检查。')
      guard()
      const route = this.routes.get(anchor.id)
      if (route ? route.memberId || route.creating || route.channelId !== id || route.cwd !== cwd
        : ![`session-${id}`, `channel-${id}`].includes(anchor.id)) throw new Error('频道入口与记录不匹配')
      if (this.running.has(`setup:${cwd}:${id}`) || [...this.linkingSessions.values()].includes(id)
        || [...this.pendingForks.values()].some(f => f.cwd === cwd && f.channelId === id)) throw new Error('请等待频道成员准备完毕再试。')
      for (const [sid, member] of this.routes) {
        if (member.anchorId !== anchor.id || !member.memberId || member.removed) continue
        const live = this.agents.get(sid)
        if (this.running.has(`send:${sid}`) || this.running.has(`fork:${sid}`)
          || live && (live.status !== 'idle' || pendingInputs(live).some(input => input.source?.channelId === id))) {
          throw new Error('成员仍在工作或有待处理通知，请稍后再试。')
        }
      }
    }
    return this.store.serialize(this.store.path(cwd, id), async () => {
      await check()
      if (!this.workspaceRegistry.archivedSessionIds.includes(anchor.id)) {
        await this.workspaceRegistry.archiveSession(anchor.id)
        try { await check() } catch (error) { await this.workspaceRegistry.unarchiveSession(anchor.id); throw error }
      }
      this.releaseChannelRoutes(cwd, id, anchor.id)
      return '已归档失效入口，保留成员会话。'
    })
  }

  async stageMemberOptions(member, args, signal, checked = new Map()) {
    const validate = (provider, model, effort) => {
      const key = JSON.stringify([provider, model, effort])
      if (!checked.has(key)) checked.set(key, this.validateModelSelection(provider, model, effort, signal))
      return checked.get(key)
    }
    const fields = ['provider', 'model', 'reasoningEffort', 'permissionPreset']
    if (!fields.some(field => Object.hasOwn(args, field))) throw new Error('请至少提供一项执行选项')
    if (Object.hasOwn(args, 'provider') !== Object.hasOwn(args, 'model')) throw new Error('provider 和 model 必须同时设置或清空')
    if (args.provider === null || args.model === null) {
      if (args.provider !== null || args.model !== null) throw new Error('provider 和 model 必须同时设置或清空')
    }
    const next = { ...(member.executionOptions ?? {}) }
    let modelChanged = false
    if (Object.hasOwn(args, 'provider')) {
      if (args.provider === null) {
        next.provider = null
        next.model = null
        if (!Object.hasOwn(args, 'reasoningEffort')) next.reasoningEffort = null
        delete next.reasoningEffortMode
      } else {
        next.provider = text(args.provider, '模型提供方', 256)
        next.model = text(args.model, '模型', 512)
        const currentProvider = member.executionOptions?.provider === null
          ? member.inheritedExecutionOptions?.provider
          : member.executionOptions?.provider ?? member.provider ?? member.inheritedExecutionOptions?.provider
        const currentModel = member.executionOptions?.model === null
          ? member.inheritedExecutionOptions?.model
          : member.executionOptions?.model ?? member.model ?? member.inheritedExecutionOptions?.model
        modelChanged = next.provider !== currentProvider || next.model !== currentModel
        if (modelChanged && (!Object.hasOwn(args, 'reasoningEffort') || args.reasoningEffort === null)) {
          next.reasoningEffort = null
          const usesInheritedModel = next.provider === member.inheritedExecutionOptions?.provider
            && next.model === member.inheritedExecutionOptions?.model
          if (usesInheritedModel) delete next.reasoningEffortMode
          else next.reasoningEffortMode = 'model-default'
        }
        let effort
        if (Object.hasOwn(args, 'reasoningEffort')) {
          if (args.reasoningEffort !== null) effort = text(args.reasoningEffort, '推理等级', 128)
        } else if (next.reasoningEffortMode !== 'model-default') {
          effort = next.reasoningEffort
        }
        await validate(next.provider, next.model, effort)
      }
    }
    if (Object.hasOwn(args, 'reasoningEffort')) {
      if (args.reasoningEffort === null) {
        next.reasoningEffort = null
        const provider = next.provider === null ? member.inheritedExecutionOptions?.provider
          : next.provider ?? member.provider ?? member.inheritedExecutionOptions?.provider
        const model = next.model === null ? member.inheritedExecutionOptions?.model
          : next.model ?? member.model ?? member.inheritedExecutionOptions?.model
        if (provider !== member.inheritedExecutionOptions?.provider || model !== member.inheritedExecutionOptions?.model) {
          next.reasoningEffortMode = 'model-default'
        }
        else delete next.reasoningEffortMode
      }
      else {
        delete next.reasoningEffortMode
        const effort = text(args.reasoningEffort, '推理等级', 128)
        const provider = next.provider === null ? member.inheritedExecutionOptions?.provider : next.provider ?? member.provider ?? member.inheritedExecutionOptions?.provider
        const model = next.model === null ? member.inheritedExecutionOptions?.model : next.model ?? member.model ?? member.inheritedExecutionOptions?.model
        if (!provider || !model) throw new Error('当前成员没有可验证推理等级的模型')
        await validate(provider, model, effort)
        next.reasoningEffort = effort
      }
    }
    if (Object.hasOwn(args, 'permissionPreset')) {
      if (args.permissionPreset === null) next.permissionPreset = null
      else {
        next.permissionPreset = text(args.permissionPreset, '权限等级', 128)
        this.permissionPresets.resolve(next.permissionPreset)
      }
    }
    member.executionOptions = next
    const savedAt = Math.max(Date.now(), (member.executionOptionsState?.savedAt ?? 0) + 1)
    member.executionOptionsState = { status: 'pending', savedAt, appliedAt: null, error: null }
  }

  async batchOptions(cwd, id, anchor, args, signal, guard) {
    const { targets, patch, id: operationId } = args
    const fields = ['provider', 'model', 'reasoningEffort', 'permissionPreset']
    if (args.channelId !== id || !validChannelId(operationId) || args.confirm !== true
      || !Array.isArray(targets) || !targets.length || !patch || typeof patch !== 'object' || Array.isArray(patch)
      || !Object.keys(patch).length || Object.keys(patch).some(k => !fields.includes(k))) {
      throw new Error('请预览并确认本次批量修改。')
    }
    if (targets.some(t => !t || typeof t.id !== 'string' || typeof t.sessionId !== 'string' || typeof t.name !== 'string'
      || !Number.isSafeInteger(t.revision) || t.revision < 0) || new Set(targets.map(t => t.id)).size !== targets.length) {
      throw new Error('批量成员列表有重复或缺少身份信息，请重新预览。')
    }
    const digest = fingerprintOf([targets.map(t => [t.id, t.sessionId, t.name, t.revision]),
      fields.filter(k => Object.hasOwn(patch, k)).map(k => [k, patch[k]])])
    const workspace = this.workspaceFor(anchor.id)
    const selected = []
    const check = () => {
      guard()
      if (!this.readyChannels.has(anchor.id) || this.workspaceRegistry.archivedSessionIds.includes(anchor.id)) throw new Error('频道已归档或尚未就绪。')
      for (const { member, agent } of selected) {
        if (!this.liveMemberRoute(member.sessionId, id, member.id) || this.workspaceRegistry.archivedSessionIds.includes(member.sessionId)
          || this.workspaceFor(member.sessionId).id !== workspace.id) throw new Error(`「${member.name}」不在原工作区或已归档。`)
        this.assertSession(agent, member.sessionId, cwd, member.preset ?? 'group-member')
      }
    }
    // Stage all changes on one unpublished channel generation. No session is
    // reconfigured until every target passes and the file is atomically replaced.
    const state = await this.store.update(cwd, id, async channel => {
      check()
      if (channel.sessionId !== anchor.id || channel.rulesVersion !== continuousRulesVersion || channel.creationPending) {
        throw new Error('频道身份有变或不支持批量设置。')
      }
      const recent = channel.optionBatches ??= []
      const prior = recent.find(entry => entry.id === operationId)
      if (prior) {
        if (prior.digest !== digest) throw new Error('本次确认已用于其他批量修改，请重新预览。')
        return false
      }
      const active = new Map(activeMembers(channel).map(member => [member.id, member]))
      const checked = new Map()
      for (const target of targets) {
        const member = active.get(target.id)
        if (!member?.ready || member.linked || member.name !== target.name || member.sessionId !== target.sessionId
          || (member.executionOptionsState?.savedAt ?? 0) !== target.revision || member.executionOptionsState?.status === 'pending'
          || member.executionOptionsState?.status === 'error' || !this.liveMemberRoute(member.sessionId, id, member.id)) {
          throw new Error(`「${target.name}」的身份、设置或可用状态已改变，请重新预览。`)
        }
        const agent = this.agents.get(member.sessionId)
        if (!agent) throw new Error(`「${member.name}」尚未加载，请打开成员会话后重试。`)
        selected.push({ member, agent })
      }
      check()
      for (const { member } of selected) {
        const baseline = member.inheritedExecutionOptions
        if ((patch.provider === null && (!baseline?.provider || !baseline?.model))
          || (patch.permissionPreset === null && !baseline?.permissionPreset)) throw new Error(`「${member.name}」缺少可恢复的默认设置。`)
        try {
          signal?.throwIfAborted()
          const next = { ...patch }
          if (Object.hasOwn(next, 'permissionPreset') && (member.permissionPreset ?? null) === next.permissionPreset
            && Object.keys(next).length > 1) delete next.permissionPreset
          await this.stageMemberOptions(member, next, signal, checked)
          if (patch.provider === null && !patch.reasoningEffort) {
            const key = JSON.stringify([baseline.provider, baseline.model, baseline.reasoningEffort])
            if (!checked.has(key)) checked.set(key, this.validateModelSelection(baseline.provider, baseline.model, baseline.reasoningEffort, signal))
            await checked.get(key)
          }
          if (patch.permissionPreset === null && baseline.permissionPreset !== 'custom') this.permissionPresets.resolve(baseline.permissionPreset)
        } catch (error) { throw new Error(`「${member.name}」：${error.message}`) }
      }
      recent.push({ id: operationId, digest })
      if (recent.length > 64) recent.splice(0, recent.length - 64)
    }, false, check)
    if (!selected.length) return '已保存过本次批量设置'
    for (const { member } of selected) this.cachePendingExecutionOptions(cwd, id, state, member.id)
    const applied = await Promise.all(selected.map(({ agent }) => agent.status === 'idle' ? this.applyPendingExecutionOptions(agent) : undefined))
    return applied.includes(false) ? 'batch-sync-error' : '已保存批量设置'
  }

  async command(agent, args, signal, attachments = []) {
    if (!args || typeof args !== 'object' || Array.isArray(args)) throw new Error('频道操作格式无效')
    if (attachments.length && args.op !== 'post') throw new Error('只有发送频道消息时可以附加文件')
    const workspace = this.workspaceFor(agent.id)
    const cwd = this.directoryOf(workspace)
    const guard = () => {
      signal?.throwIfAborted()
      if (this.closed || this.workspaceFor(agent.id).id !== workspace.id) throw new Error('频道工作区已改变')
      this.assertSession(agent, agent.id, cwd, 'group-channel')
    }
    guard()
    await this.assertWorkspaceDirectory(cwd)
    if (args.op === 'archive-missing') return this.archiveMissingAnchor(cwd, agent, args, guard)
    if (args.op === 'create') {
      if (this.workspaceRegistry.archivedSessionIds.includes(agent.id)) throw new Error('频道已移除或已归档，不能用此入口重新建组')
      const id = text(args.id, '频道标识', 80)
      if (agent.id !== args.sessionId) throw new Error('频道锚点与调用者不匹配')
      return this.createRoster(cwd, id, agent, args, signal, guard)
    }
    const route = this.routes.get(agent.id)
    if (!route || route.memberId) throw new Error('频道未加载。若刚恢复频道记录，请完整退出并重启 DSH。')
    if (route.creating) throw new Error('频道成员尚在准备中，请使用原建组请求重试')
    const id = route.channelId
    if (args.channelId !== undefined && args.channelId !== id) throw new Error('所选频道与操作会话不匹配')
    if (cwd !== route.cwd) throw new Error('频道工作区已改变')
    if (args.op === 'rename-channel') return this.renameChannel(cwd, id, agent, args, guard)
    if (args.op === 'remove-channel') return this.removeChannel(cwd, id, agent, args, guard)
    if (args.op === 'member-loads' || args.op === 'check-member') {
      const state = await this.store.read(cwd, id)
      guard()
      if (state.sessionId !== agent.id) throw new Error('频道锚点已改变')
      const members = activeMembers(state)
      if (args.op === 'member-loads') return JSON.stringify(this.memberLoads(state))
      // Validate identity only. Never take private text through this command.
      const target = members.find(m => m.id === args.memberId && m.sessionId === args.sessionId && m.name === args.name)
      if (!target?.ready || !this.liveMemberRoute(target.sessionId, id, target.id)
        || this.workspaceFor(target.sessionId).id !== workspace.id || this.workspaceRegistry.archivedSessionIds.includes(target.sessionId)) {
        throw new Error('成员身份已变更，请重新打开菜单')
      }
      return target.sessionId
    }
    if (args.op === 'lounge') return this.lounge.command(cwd, id, agent, args, guard)
    if (args.op === 'batch-options') return this.batchOptions(cwd, id, agent, args, signal, guard)
    if (args.op === 'put-member') return this.putMember(cwd, id, agent, args, signal, guard)
    if (args.op === 'member-link') return this.linkMember(cwd, id, agent, args, guard)
    const uploads = channelUploads(id, attachments)
    if (uploads.length) await this.store.assertUploadChannel(cwd, id)
    const cancelled = []
    let verifyRecovery
    const state = await this.store.update(cwd, id, async channel => {
      guard()
      if (channel.sessionId !== agent.id) throw new Error('频道锚点已改变')
      switch (args.op) {
        case 'dismiss-vacancy': {
          const member = channel.members.find(m => m.id === args.memberId && m.sessionId === args.sessionId && m.sessionDeletedAt && m.vacant)
          if (!member || member.wasLeader && !channel.leaderId) throw new Error('空位已变更，请先指定组长。')
          delete member.vacant
          return
        }
        case 'thread': {
          if (!channel.leaderId) throw new Error('请先指定组长或替换已删除的组长。')
          if (channel.rulesVersion !== continuousRulesVersion || !validChannelId(args.id)) throw new Error('讨论请求标识无效')
          const row = channel.tasks.find(t => t.id === args.taskId)
          const body = text(args.text, '讨论', 8000)
          const prior = channel.messages.find(m => m.id === args.id)
          if (prior) {
            if (prior.kind !== 'thread' || prior.author.kind !== 'user' || prior.taskId !== args.taskId || prior.text !== body
              || prior.quote?.id !== args.quoteId) throw new Error('消息标识冲突')
            return false
          }
          if (!row || closedStatuses.has(row.status) || ancestorProblem(channel, row)) throw new Error('原单已结束')
          const quote = publicQuote(channel, args.quoteId, row.id)
          const post = message(channel, human, body, 'thread', row.sourceId, args.id)
          if (quote) post.quote = quote
          post.taskId = row.id
          channel.leaderNotices.push({ id: randomUUID(), type: 'thread', messageId: post.id, taskId: row.id, status: 'queued', at: post.at })
          return true
        }
        case 'revise': {
          if (!['append','replace','priority'].includes(args.action)) throw new Error('请使用任务卡原有控制')
          return changeTask(this, channel, args, human, cancelled)
        }
        case 'post': {
          const waiting = args.answerTo && channel.tasks.find(t => t.id === args.answerTo && t.status === 'waiting')
          const question = waiting && channel.messages.find(item => item.id === waiting.pendingQuestionId)
          if (question?.interruptedNoticeId && !channel.messages.some(item => item.id === args.id)) {
            if (args.questionId !== question.id) throw new Error('请刷新后确认当前中断记录')
            verifyRecovery = await this.checkRecovery(channel, waiting, question.interruptedNoticeId)
          }
          const posted = post(channel, uploads.length ? {
            ...args, files: [...new Set([...fileReferences(args.files), ...uploads.map(upload => upload.path)])],
          } : args)
          if (uploads.length) {
            await this.store.persistUploads(cwd, uploads, (ref, signal) => this.ctx.attachments.readFileStream(ref, signal), signal)
          }
          if (posted.duplicate) return false
          if (args.answerTo) queueTaskMessage(channel, channel.tasks.find(row => row.id === args.answerTo), posted.message)
          return true
        }
        case 'settings': {
          const changeLeader = args.leaderId !== undefined && args.leaderId !== channel.leaderId
          if (args.leaderId !== undefined && !activeMembers(channel).some(m => m.id === args.leaderId && m.ready)) {
            throw new Error('组长必须是已就绪的频道成员')
          }
          if (changeLeader && requiredReplyRoles(channel).keepLeader) {
            throw new Error('组长还有未开场的指定回复讨论，请等讨论开始或取消原单后再换组长')
          }
          const nextMode = args.mode === undefined ? channel.mode : mode(args.mode)
          const askInstead = nextMode === 'ask' && channel.mode !== nextMode
          channel.mode = nextMode
          if (changeLeader || askInstead) rerouteBlockedNotices(channel, cancelled)
          if (changeLeader) {
            channel.leaderEpoch = (channel.leaderEpoch ?? 0) + 1
            channel.leaderId = args.leaderId
          }
          if (args.instructions !== undefined) {
            const value = instructions(args.instructions)
            if (value !== (channel.instructions ?? '')) channel.rulesRevision = (channel.rulesRevision ?? 1) + 1
            channel.instructions = value
          }
          return
        }
        case 'member-introduction': {
          const member = activeMembers(channel).find(item => item.id === args.memberId)
          if (!member) throw new Error('成员已移除')
          if (typeof args.introduction !== 'string' || args.introduction.length > 500) {
            throw new Error('个人介绍不能超过 500 个字符')
          }
          const introduction = args.introduction.trim()
          if (introduction === (member.introduction ?? '')) return false
          if (introduction) member.introduction = introduction
          else delete member.introduction
          return true
        }
        case 'member-options': {
          if (channel.rulesVersion !== continuousRulesVersion) throw new Error('当前频道规则不支持成员执行选项')
          const member = activeMembers(channel).find(item => item.id === args.memberId)
          if (!member) throw new Error('成员已移除')
          if (member.linked) throw new Error('直接加入的成员沿用原会话设置，请在原会话调整模型和权限')
          await this.stageMemberOptions(member, args, signal)
          return
        }
        case 'transfer': {
          if (channel.rulesVersion !== continuousRulesVersion) throw new Error('当前频道规则不支持任务移交')
          const row = channel.tasks.find(item => item.id === args.taskId)
          if (!row || row.status === 'cancelled' || row.status === 'done') throw new Error('任务已结束或已取消，不能移交')
          const reason = args.reason == null || args.reason === '' ? '组长决定移交' : text(args.reason, '移交原因', 2000)
          const owner = activeMembers(channel).find(item => item.id === args.memberId)
          if (!owner) throw new Error('接手成员不在此频道')
          if (owner.id === row.memberId || owner.ready === false) throw new Error('请选择其他已就绪的接手成员')
          const member = channel.members.find(item => item.id === row.memberId)
          this.assertPausedTurnEnded(row, member)
          if (member && row.noticeId && row.status === 'delivering') {
            cancelled.push(reference(cwd, channel, row, member))
          }
          transferContinuousTask(channel, row, owner, reason)
          return
        }
        case 'resume-cancelled': {
          if (channel.rulesVersion !== continuousRulesVersion) throw new Error('当前频道规则不支持恢复已取消任务')
          const row = channel.tasks.find(item => item.id === args.taskId)
          const problem = restoreProblem(channel, row)
          if (problem) throw new Error(problem)
          const member = activeMembers(channel).find(item => item.id === row.memberId)
          if (!member) throw new Error('原执行成员已移除，不能恢复原任务')
          this.assertPausedTurnEnded(row, member)
          delete row.manualPause
          const cancelledAt = row.cancellation.at
          const cancellation = row.cancellation
          recordTaskAction(row, 'resume-cancelled', `基于原任务 ${row.id} 显式恢复`)
          row.answers = [...(row.answers ?? [])]
          row.pendingQuestionId = cancellation.pendingQuestionId ?? null
          const treeWait = row.treeRootId && (structuralTask(row) || row.dependsOn.some(id => !channel.tasks.some(item => item.id === id && item.status === 'done'))
            || channel.tasks.some(item => item.parentId === row.id && item.status !== 'done'))
          row.status = row.pendingQuestionId ? 'waiting' : treeWait ? 'paused' : 'queued'
          row.noticeId = null
          row.at = Date.now()
          if (!structuralTask(row)) row.contextId = randomUUID()
          row.contextDeliveredTo = {}
          row.attempts ??= []
          row.cancellation = { ...cancellation, resumedAt: Date.now(), resumedBy: { kind: 'user' }, resumeSourceAt: cancelledAt }
          delete row.error
          delete row.waitingForChildren
          if (treeWait && row.kind === 'execution' && channel.tasks.some(item => item.parentId === row.id)) row.waitingForChildren = true
          if (row.discussionId) {
            // restoreProblem checked the parent, the speakers and the exact pending turn.
            const discussion = channel.discussions.find(item => item.id === row.discussionId)
            discussion.status = 'running'
            discussion.turns.at(-1).status = 'pending'
          }
          if (cancelledReplyStep(channel, row)) waitForReplyStep(row)
          if (!row.treeRootId && row.parentId) {
            const parent = channel.tasks.find(item => item.id === row.parentId)
            if (row.replyDiscussionId) syncReplyRequirement(parent, row)
            if (parent.status === 'queued' || parent.waitingForChildren) {
              if (parent.status === 'queued') parent.status = 'paused'
              parent.waitingForChildren = true
              if (!parent.manualPause) parent.error = '等待子任务或双人讨论完成'
            }
          }
          return
        }
        case 'fork-member': {
          if (!validChannelId(args.id)) throw new Error('分叉请求标识无效')
          if (!['idle', 'now'].includes(args.timing)) throw new Error('请选择分叉时机')
          const sourceSessionId = text(args.sourceSessionId, '来源会话', 256)
          const requestedName = args.name == null || args.name === '' ? undefined : text(args.name, '成员名', 256)
          const existingMember = channel.members.find(item => item.id === args.id)
          if (existingMember && !existingMember.fork) throw new Error('分叉请求标识已用于其他成员')
          const existing = existingMember?.fork ?? channel.memberForks.find(item => item.id === args.id)
          if (existing) {
            if (existing.sourceSessionId !== sourceSessionId || existing.timing !== args.timing
              || existing.requestedName !== requestedName) throw new Error('分叉请求标识已用于其他会话或设置')
            return false
          }
          const sourceWorkspace = this.workspaceFor(sourceSessionId)
          const fork = { id: args.id, sessionId: newSessionId(), sourceSessionId, requestedName, timing: args.timing }
          if (requestedName) rosterName(channel, requestedName)
          if (fork.timing === 'now') {
            const cut = await this.captureMemberFork(fork, args.confirmedMissing)
            if (!cut) throw new Error('来源会话仍忙碌，暂时无法读取稳定边界')
            fork.cut = this.nameMemberFork(channel, fork, cut)
          } else {
            using source = await this.sessionQuery.observeSession(sourceSessionId, { signal })
            if (source.header.origin === 'subagent' || this.workspaceFor(sourceSessionId).id !== sourceWorkspace.id) throw new Error('来源会话已不可用')
          }
          channel.memberForks.push(fork)
          return
        }
        case 'retry-member-fork': {
          const fork = channel.memberForks.find(item => item.id === args.id)
          if (!fork) return false
          // An immediate retry may have seen the missing file before the idle worker.
          // captureMemberFork validates its key again against the live source below.
          if (args.confirmedMissing && (fork.cut || !args.now && fork.missingForkKey !== args.confirmedMissing)) {
            throw new Error('分叉状态已改变，请重新检查。')
          }
          delete fork.confirmedMissing
          delete fork.missingForkKey
          if (args.confirmedMissing) fork.confirmedMissing = args.confirmedMissing
          if (args.now && !fork.cut) {
            const capture = { ...fork, timing: 'now' }
            const cut = await this.captureMemberFork(capture, fork.confirmedMissing)
            if (!cut) throw new Error('来源会话仍忙碌，暂时无法立即分叉')
            fork.cut = this.nameMemberFork(channel, fork, cut)
            delete fork.confirmedMissing
            fork.requestedTiming ??= fork.timing
            fork.timing = 'now'
          }
          delete fork.error
          return
        }
        case 'cancel-member-fork': {
          const fork = channel.memberForks.find(item => item.id === args.id)
          if (!fork) return false
          if (fork.cut) throw new Error('分叉位置已保存，副本正在准备。')
          channel.memberForks = channel.memberForks.filter(item => item.id !== fork.id)
          this.pendingForks.delete(fork.sessionId)
          return
        }
        case 'rename-member': {
          const member = activeMembers(channel).find(item => item.id === args.memberId)
          if (!member) throw new Error('成员已移除')
          const name = rosterName(channel, args.name, { memberId: member.id })
          if (name === member.name) return false
          member.name = name
          member.titlePending = true
          return
        }
        case 'remove-member': {
          const member = activeMembers(channel).find(item => item.id === args.memberId)
          if (!member) return false
          if (member.id === channel.leaderId) throw new Error('请先指定另一位组长')
          if (requiredReplyRoles(channel).requiredMembers.includes(member.id)) {
            throw new Error('该成员仍参与指定回复讨论或交付，请等相应步骤完成或取消原单后再移除')
          }
          member.removedAt = Date.now()
          delete member.titlePending
          channel.pendingDiscussionContexts = channel.pendingDiscussionContexts.filter(context => context.memberId !== member.id)
          if (channel.pendingMemberMessages) channel.pendingMemberMessages = channel.pendingMemberMessages.filter(item => item.memberId !== member.id)
          const reason = '成员已移除'
          if (channel.rulesVersion === continuousRulesVersion) {
            for (const discussion of channel.discussions) {
              if (discussion.status !== 'running' || (discussion.replyMemberId !== member.id
                && !discussion.participants.some(item => item.id === member.id))) continue
              const row = channel.tasks.find(item => item.id === discussion.turns.at(-1).taskId)
              cancelContinuousTask(cwd, channel, row, cancelled, this.turns, reason, { by: 'system', cancellationId: randomUUID() })
            }
            for (const row of channel.tasks.filter(item => item.memberId === member.id && !closedStatuses.has(item.status))) {
              cancelContinuousTask(cwd, channel, row, cancelled, this.turns, reason, { by: 'system', cancellationId: randomUUID() })
            }
          } else {
            for (const row of channel.tasks.filter(item => item.memberId === member.id && !closedStatuses.has(item.status))) {
              if (row.noticeId) cancelled.push(reference(cwd, channel, row, member))
              recordTaskAction(row, 'cancel', reason)
              row.status = 'cancelled'
              row.noticeId = null
              delete row.error
            }
          }
          return
        }
        case 'pause': {
          const row = channel.tasks.find(item => item.id === args.taskId)
          const member = row && activeMembers(channel).find(item => item.id === row.memberId)
          if (!member || structuralTask(row) || !['queued', 'delivering', 'paused'].includes(row.status)) {
            throw new Error('只能暂停排队或执行中的成员任务')
          }
          if (row.status === 'paused' && row.manualPause) {
            if (row.manualPause.by !== 'leader') return false
            row.manualPause.by = 'user'
            recordTaskAction(row, 'pause', '用户保持暂停', 'user')
            return true
          }
          if (row.status === 'paused') throw new Error('任务已经暂停')
          if (Object.hasOwn(args, 'noticeId') && args.noticeId !== row.noticeId) throw new Error('任务已换到新的执行轮次，请刷新后操作')
          const noticeId = row.noticeId
          const reason = '用户暂停'
          if (noticeId) {
            cancelled.push(reference(cwd, channel, row, member))
            const entry = this.turns.get(member.sessionId)
            const turn = entry?.claims.get(row.id)?.ref.noticeId === noticeId ? entry.turn : undefined
            endAttempt(row, noticeId, 'interrupted', turn, reason)
          }
          recordTaskAction(row, 'pause', reason, 'user')
          row.status = 'paused'
          row.manualPause = { noticeId }
          row.noticeId = null
          delete row.error
          if (hasLiveChildren(channel, row)) row.waitingForChildren = true
          return
        }
        case 'cancel':
        case 'close-reply':
        case 'retry': {
          const row = channel.tasks.find(t => t.id === args.taskId)
          if (!row || ['done', 'delegated'].includes(row.status)) throw new Error('任务已结束')
          if (args.op !== 'cancel') {
            if (row.status !== 'paused') throw new Error('只能重发暂停的任务')
            if (Object.hasOwn(args,'noticeId') && args.noticeId !== (row.attempts?.at(-1)?.noticeId ?? null)) throw new Error('原尝试已变化，请刷新后操作')
            if (row.pendingQuestionId || row.resultId || row.internalResult || ancestorProblem(channel, row)) throw new Error('任务仍在等待、已交付或已取消')
            const member = activeMembers(channel).find(item => item.id === row.memberId)
            const published = publishedReplyStatus(channel, row)
            if (published || args.op === 'close-reply') {
              const plan = replyPlan(channel, row)
              if (!published || channel.rulesVersion !== continuousRulesVersion || hasLiveChildren(channel, row)) {
                throw new Error('组织任务或子任务已变化，请刷新后操作')
              }
              if (args.op === 'close-reply' && (args.resultId !== plan.resultId || args.version !== versionOf(row)
                || args.noticeId !== (row.attempts?.at(-1)?.noticeId ?? null))) throw new Error('答复或任务版本已变化，请重新核对')
              const reviewed = args.op === 'close-reply' && args.reviewed === true
              if (published === 'invalid' || published === 'review' && !reviewed) throw new Error(replyReviewMessage(published))
              this.assertPausedTurnEnded(row, member)
              finishReplyParent(channel, row, undefined, reviewed)
              recordTaskAction(row, 'close-reply', reviewed ? '用户核对已有答复后结案' : '按已有答复结案', 'user')
              resumeParent(channel, row)
              return
            }
            if (!structuralTask(row) && !member) throw new Error('原执行成员已移除')
            if (!row.manualPause && row.attempts?.at(-1)?.status === 'interrupted' && !structuralTask(row)) {
              verifyRecovery = await this.checkRecovery(channel, row, args.noticeId)
            }
            resolveBlockedNotices(channel, row)
            this.assertPausedTurnEnded(row, member)
          }
          if (channel.rulesVersion === continuousRulesVersion) {
            if (args.op === 'cancel') {
              if (row.status === 'cancelled') return false
              const reason = args.reason == null || args.reason === '' ? undefined : text(args.reason, '取消原因', 2000)
              const cancellationId = args.id == null ? randomUUID() : text(args.id, '取消标识', 80)
              cancelContinuousTask(cwd, channel, row, cancelled, this.turns, reason, { cancellationId })
              queueCancellationLeaderNotice(channel, row)
            } else {
               if (structuralTask(row)) {
                 if (row.kind !== 'submission' || row.handoff?.status !== 'failed') throw new Error('请重试具体受阻的子任务')
                 if (!activeMembers(channel).some(member => member.id === row.recipientId)) throw new Error('接收人已移除，无法重试交接')
                 row.handoff.status = 'pending'
                 delete row.error
                 recordTaskAction(row, 'retry')
                 return
               }
               if (row.treeRootId && (row.waitingForChildren || row.dependsOn.some(id => !channel.tasks.some(item => item.id === id && item.status === 'done')))) {
                 throw new Error('请先处理未完成的依赖或子任务')
               }
               if (row.waitingForChildren && hasLiveChildren(channel, row)) throw new Error('子任务仍在进行，完成后会自动继续')
               if (cancelledReplyStep(channel, row)) throw new Error('请先恢复已取消的讨论棒次或指定回复任务')
               if (row.discussionId) requireDiscussionTurn(channel, row)
               recordTaskAction(row, 'retry')
               queueTask(row)
            }
            return
          }
          if (args.op === 'cancel' && row.noticeId) cancelled.push(reference(cwd, channel, row, channel.members.find(m => m.id === row.memberId)))
          if (args.op === 'retry') {
            recordTaskAction(row, 'retry')
            queueTask(row)
          } else {
            row.status = 'cancelled'
            row.noticeId = null
            delete row.error
          }
          return
        }
        default: throw new Error('未知频道操作')
      }
    }, false, uploads.length ? async () => {
      await this.store.assertUploadChannel(cwd, id)
      guard()
      verifyRecovery?.()
    } : () => { guard(); verifyRecovery?.() })
    if (args.op === 'settings' && args.leaderId) this.refreshLeaderRoutes(cwd, state)
    if (args.op === 'revise') await this.signalChange(state, args.task_id)
    if (args.op === 'fork-member' || args.op === 'retry-member-fork') {
      const fork = state.memberForks.find(item => item.id === args.id)
      if (fork) this.watchFork(cwd, id, fork)
    }
    if (args.op === 'member-options') {
      const member = state.members.find(item => item.id === args.memberId)
      this.cachePendingExecutionOptions(cwd, id, state, args.memberId)
      const memberAgent = member && this.agents.get(member.sessionId)
      if (memberAgent?.status === 'idle') await this.applyPendingExecutionOptions(memberAgent)
    }
    if (args.op === 'remove-member') {
      this.routeChannel(cwd, state)
      const member = state.members.find(item => item.id === args.memberId)
      if (member && this.identities.get(member.sessionId)?.memberId === member.id) this.identities.delete(member.sessionId)
      if (member?.linked && this.routes.get(member.sessionId)?.memberId === member.id) {
        this.routes.delete(member.sessionId)
        const live = this.agents.get(member.sessionId)
        if (live) {
          let changed = false
          for (const input of pendingInputs(live)) {
            if (input.source.channelId !== id) continue
            if (input.source.kind === noticeKind && input.source.memberId === member.id
              || input.source.kind === leaderNoticeKind
              || isChannelContext(input.source) && input.source.memberId === member.id) {
              changed = live.inbox.remove(input.id) || changed
            }
          }
          if (changed) await this.flush(live.session)
        }
      }
    }
    if (args.op === 'rename-member') await this.syncMemberTitle(cwd, id, args.memberId)
    await this.clearCancelledNotices(cancelled)
    this.schedule(cwd, state)
  }

  assertPausedTurnEnded(row, member) {
    const noticeId = row.manualPause?.noticeId
    if (!noticeId || !member) return
    const agent = this.agents.get(member.sessionId)
    const entry = this.turns.get(member.sessionId)
    const claim = entry?.claims.get(row.id)
    if (this.notices.has(noticeId)
      || agent && (pendingInputs(agent).some(input => input.id === noticeId)
        || entry?.agent === agent && claim?.ref.noticeId === noticeId
          && this.agents.turnBoundaryOf(agent.session).openTurnStartSeq === entry.start)) {
      throw new Error('原任务的会话轮次还没结束，结束后可以重发或移交')
    }
  }

  async clearCancelledNotices(cancelled) {
    const changedSessions = new Set()
    for (const ref of cancelled) {
      this.notices.delete(ref.noticeId)
      const memberAgent = this.agents.get(ref.sessionId)
      const entry = this.turns.get(ref.sessionId)
      const claim = entry?.claims.get(ref.taskId)
      if (claim?.ref.noticeId === ref.noticeId && !claim.settled) {
        claim.cancelled = true
        this.syncChannelTools(entry.agent)
        if (memberAgent === entry.agent && !entry.mixed && !entry.interjected && entry.claims.size === 1 && !pendingInputs(memberAgent).length
          && this.agents.turnBoundaryOf(memberAgent.session).openTurnStartSeq === entry.start) {
          memberAgent.cancel({ kind: 'user' }, { keepInbox: true })
        }
      }
      if (memberAgent?.inbox.remove(ref.noticeId)) changedSessions.add(memberAgent.session)
      for (const input of memberAgent ? pendingInputs(memberAgent) : []) {
        if (input.source.kind === revisionKind && input.source.noticeId === ref.noticeId && memberAgent.inbox.remove(input.id)) changedSessions.add(memberAgent.session)
      }
    }
    await Promise.all([...changedSessions].map(session => this.flush(session)))
  }

  provision(cwd, id, restoreLinks = false) {
    return this.once(`setup:${cwd}:${id}`, async () => {
      const state = await this.store.read(cwd, id)
      const workspace = this.workspaceFor(state.sessionId)
      if (this.directoryOf(workspace) !== cwd) throw new Error('频道锚点与工作区不匹配')
      const anchor = await this.resolve(state.sessionId)
      this.assertSession(anchor, state.sessionId, cwd, 'group-channel')
      // Cold recovery restores leases; normal channel refreshes must not revive a
      // removed link from an older state snapshot.
      this.routeChannel(cwd, state, { restoreLinks })
      const titles = this.sessionTitle
      await this.reserveSession(anchor)
      if (!state.anchorReady) {
        const title = `频道 · ${state.name}`
        const previous = titles?.get(anchor.session)
        if (titles && previous?.title !== title && (state.anchorReady === false || !previous)) titles.rename(anchor.session, title)
        await this.flush(anchor.session)
        await this.store.update(cwd, id, channel => { channel.anchorReady = true })
      }
      for (const member of activeMembers(state)) {
        const preset = member.preset ?? 'group-member'
        if (member.linked) {
          // Never provision, reserve, attach, retitle or configure a borrowed session.
          if (this.liveMemberRoute(member.sessionId, id, member.id)) {
            try { await this.adopt(await this.resolve(member.sessionId)) } catch (error) { report(error) }
          }
          continue
        }
        // A planned fork must always use its frozen prefix and verify its lineage,
        // including recovery after the Agent was created but before it was marked ready.
        if (member.creationCut) {
          if (!state.creationPending || member.ready || !member.fork) throw new Error('建组副本计划不匹配')
          const guard = () => {
            if (this.closed || this.workspaceFor(anchor.id).id !== workspace.id) throw new Error('频道工作区已改变')
          }
          const cut = member.creationCut
          const forked = await this.materializeFork(cwd, workspace, { ...member.fork, sessionId: member.sessionId, cut }, guard)
          await this.ensureMemberExecutionBaseline(cwd, id, member.id, forked)
          await this.store.update(cwd, id, channel => {
            const row = channel.members.find(m => m.id === member.id)
            if (!row || row.sessionId !== forked.id || !row.creationCut) throw new Error('建组副本计划已改变')
            if (cut.channelHistory?.count && !forked.session.surface.nodes.length) row.fork.pendingChannelHistory = cut.channelHistory
            row.ready = true
            delete row.creationCut
          }, false, guard)
          continue
        }
        if (member.fork && !member.ready) throw new Error('缺少建组副本的分叉边界')
        let agent
        try { agent = await this.resolve(member.sessionId) } catch (error) {
          if (member.ready || error.code !== 'session/not-found') throw error
          const created = await this.sessionController.create({ workspaceId: workspace.id, sessionId: member.sessionId, agentPreset: preset })
          if (created.sessionId !== member.sessionId) throw new Error('成员会话标识冲突')
          if (created.agentPreset !== undefined && created.agentPreset !== preset) throw new Error('成员会话角色与请求不一致')
          agent = await this.resolve(member.sessionId)
        }
        this.assertSession(agent, member.sessionId, cwd, preset)
        if (!workspace.sessionIds.includes(member.sessionId)) {
          // Early v2 created members by cwd, without attaching them to the anchor's workspace.
          if (this.workspaceRegistry.archivedSessionIds.includes(member.sessionId)
            || this.workspaceRegistry.list().some(w => w.sessionIds.includes(member.sessionId))) throw new Error('成员会话的工作区归属已改变')
          await workspace.attachSession(member.sessionId)
        }
        if (this.workspaceFor(member.sessionId).id !== workspace.id) throw new Error('成员会话未绑定到频道工作区')
        await this.ensureMemberExecutionBaseline(cwd, id, member.id, agent)
        if (!member.ready) await this.configureNewMember(member, agent)
        await this.adopt(agent)
        await this.reserveSession(agent)
        if (!member.ready) {
          const title = `${state.name} · ${member.name}`
          if (titles && titles.get(agent.session)?.title !== title) titles.rename(agent.session, title)
          await this.flush(agent.session)
          await this.store.update(cwd, id, channel => { channel.members.find(m => m.id === member.id).ready = true })
        }
        this.cachePendingExecutionOptions(cwd, id, await this.store.read(cwd, id), member.id)
        if (agent.status === 'idle') await this.applyPendingExecutionOptions(agent)
      }
      if (state.creationPending) await this.activateCreation(cwd, id, anchor, workspace)
    })
  }

  // A staged channel owns its generated IDs, but does not own or route a borrowed
  // session until every member is provisioned. Reacquire claims on restart; never
  // steal a source that moved or joined another channel while a draft was stalled.
  async activateCreation(cwd, id, anchor, workspace) {
    const held = [], checks = [], agents = []
    const guard = () => {
      if (this.closed || this.workspaceRegistry.archivedSessionIds.includes(anchor.id) || this.workspaceFor(anchor.id).id !== workspace.id) throw new Error('频道工作区已改变或锚点已归档')
      this.assertSession(anchor, anchor.id, cwd, 'group-channel')
    }
    try {
      const state = await this.store.update(cwd, id, async channel => {
        if (!channel.creationPending || channel.sessionId !== anchor.id || !channel.anchorReady || channel.members.some(m => !m.ready || m.removedAt || m.creationCut)) throw new Error('建组成员尚未全部就绪')
        for (const member of channel.members) {
          if (!member.linked) continue
          const sid = member.sessionId, owner = this.linkingSessions.get(sid)
          if (owner !== undefined && owner !== id) throw new Error('来源会话正在加入其他频道')
          if (owner === undefined) { this.linkingSessions.set(sid, id); held.push(sid) }
          const source = await this.prepareLink(cwd, anchor, sid, guard)
          if (source.member.preset !== member.preset) throw new Error('来源会话角色已改变')
          Object.assign(member, { provider: source.member.provider, model: source.member.model,
            reasoningEffort: source.member.reasoningEffort, permissionPreset: source.member.permissionPreset })
          checks.push(source.validate)
        }
        for (const member of channel.members) {
          const agent = await this.resolve(member.sessionId)
          this.assertSession(agent, member.sessionId, cwd, member.preset ?? 'group-member')
          if (this.workspaceFor(agent.id).id !== workspace.id) throw new Error('成员不在频道工作区')
          agents.push(agent)
        }
        delete channel.creationPending
      }, false, () => { guard(); for (const check of checks) check() })
      this.routeChannel(cwd, state, { restoreLinks: true })
      for (const agent of agents) await this.adopt(agent)
    } finally { for (const sid of held) this.linkingSessions.delete(sid) }
  }

  async ensureMemberExecutionBaseline(cwd, id, memberId, agent) {
    await this.store.update(cwd, id, channel => {
      const member = channel.members.find(item => item.id === memberId)
      if (!member || member.inheritedExecutionOptions) return false
      this.captureExecutionBaseline(member, agent)
    })
  }

  captureExecutionBaseline(member, agent) {
    const selection = agent.model.current() ?? this.ctx.agentDefaultModel.currentSelection()
    const approvalOverride = agent.session.snapshotEvents()
      .filter(event => event.type === 'approval/policy').at(-1)?.data.policy
    const sandboxOverride = this.sandboxPolicy.overrideOf(agent.session)
    member.inheritedExecutionOptions = {
      ...(selection?.provider && selection?.model ? { provider: selection.provider, model: selection.model } : {}),
      ...(selection?.reasoningEffort ? { reasoningEffort: selection.reasoningEffort } : {}),
      permissionPreset: this.permissionPresets.current(agent.session),
      sandboxMode: sandboxOverride ?? this.shell.sandboxMode,
      approvalPolicy: approvalOverride ?? this.approval.config.policy ?? 'ask',
    }
    member.executionOptions ??= {}
    member.executionOptionsState ??= { status: 'saved' }
  }

  async assertWorkspaceDirectory(cwd) {
    const canonical = await realpath(cwd)
    if (relative(canonical, cwd) !== '' || !(await stat(canonical)).isDirectory()) {
      throw new Error('频道工作区必须是仍然存在的真实目录')
    }
  }

  async validateModelSelection(provider, model, reasoningEffort, signal) {
    if (!this.llm.listProviders().some(item => item.id === provider)) {
      throw new Error(`模型提供方「${provider}」不可用`)
    }
    return this.llm.resolveCallConfig({ provider, model, ...(reasoningEffort ? { reasoningEffort } : {}) }, signal)
  }

  cachePendingExecutionOptions(cwd, id, channel, memberId) {
    const member = channel.members.find(item => item.id === memberId)
    if (!member || member.removedAt || member.executionOptionsState?.status !== 'pending') return
    const savedAt = member.executionOptionsState.savedAt
    const existing = this.pendingExecutionOptions.get(member.sessionId)
    if (existing?.channelId === id && existing.savedAt > savedAt) return
    this.pendingExecutionOptions.set(member.sessionId, {
      cwd, channelId: id, memberId, options: { ...(member.executionOptions ?? {}) },
      baseline: { ...(member.inheritedExecutionOptions ?? {}) },
      savedAt,
      current: {
        ...(member.provider && member.model ? { provider: member.provider, model: member.model } : {}),
        ...(member.reasoningEffort ? { reasoningEffort: member.reasoningEffort } : {}),
        ...(member.permissionPreset ? { permissionPreset: member.permissionPreset } : {}),
      },
    })
  }

  async applyPendingExecutionOptions(agent) {
    const pending = this.pendingExecutionOptions.get(agent.id)
    if (!pending || this.closed) return
    const turn = this.agents.turnBoundaryOf(agent.session).lastTurn + 1
    const application = `${turn}:${pending.savedAt}`
    if (this.appliedExecutionTurns.get(agent.id) === application) return
    this.appliedExecutionTurns.set(agent.id, application)
    const baseline = pending.baseline
    const options = pending.options
    const current = pending.current
    const provider = options.provider === null ? baseline.provider : options.provider ?? current.provider ?? baseline.provider
    const model = options.model === null ? baseline.model : options.model ?? current.model ?? baseline.model
    const reasoningEffort = options.reasoningEffortMode === 'model-default' ? undefined
      : options.reasoningEffort === null ? baseline.reasoningEffort
        : options.reasoningEffort ?? current.reasoningEffort ?? baseline.reasoningEffort
    const modelOptionsChanged = Object.hasOwn(options, 'provider') || Object.hasOwn(options, 'model')
      || Object.hasOwn(options, 'reasoningEffort')
    try {
      if (modelOptionsChanged && provider && model) {
        const selection = { provider, model, ...(reasoningEffort ? { reasoningEffort } : {}) }
        agent.model.select(selection)
      }
      if (Object.hasOwn(options, 'permissionPreset')) {
        const permission = options.permissionPreset === null ? baseline.permissionPreset : options.permissionPreset
        if (permission === 'custom') {
          if (baseline.sandboxMode) agent.session.append('sandbox/mode', { mode: baseline.sandboxMode })
          if (baseline.approvalPolicy) agent.session.append('approval/policy', { policy: baseline.approvalPolicy })
        } else if (permission) this.permissionPresets.set(agent.session, permission)
      }
      if (this.pendingExecutionOptions.get(agent.id) === pending) this.pendingExecutionOptions.delete(agent.id)
      await this.flush(agent.session)
      await this.store.update(pending.cwd, pending.channelId, channel => {
        const member = channel.members.find(item => item.id === pending.memberId)
        if (!member || member.executionOptionsState?.status !== 'pending'
          || member.executionOptionsState.savedAt !== pending.savedAt) return false
        if (options.provider === null) {
          delete member.provider
          delete member.model
        } else if (typeof options.provider === 'string' && typeof options.model === 'string') {
          member.provider = provider
          member.model = model
        }
        if (options.reasoningEffortMode === 'model-default' || options.reasoningEffort === null) {
          delete member.reasoningEffort
        } else if (typeof options.reasoningEffort === 'string') {
          member.reasoningEffort = options.reasoningEffort
        }
        if (options.permissionPreset === null) delete member.permissionPreset
        else if (typeof options.permissionPreset === 'string') member.permissionPreset = options.permissionPreset
        delete member.executionOptions
        member.executionOptionsState = { status: 'applied', savedAt: member.executionOptionsState.savedAt, appliedAt: Date.now() }
      })
    } catch (error) {
      if (this.pendingExecutionOptions.get(agent.id) === pending) this.pendingExecutionOptions.delete(agent.id)
      await this.store.update(pending.cwd, pending.channelId, channel => {
        const member = channel.members.find(item => item.id === pending.memberId)
        if (!member || member.executionOptionsState?.status !== 'pending'
          || member.executionOptionsState.savedAt !== pending.savedAt) return false
        member.executionOptionsState = {
          status: 'error', savedAt: member.executionOptionsState.savedAt,
          error: error.message ?? String(error), at: Date.now(),
        }
      }).catch(report)
      report(error)
      return false
    }
  }

  async recover(cwd) {
    let entries
    try { entries = await readdir(join(cwd, '.dsh-group', 'channels')) } catch (error) { if (error.code === 'ENOENT') return; throw error }
    for (const file of entries) {
      const id = file.replace(/\.json$/, '')
      if (!file.endsWith('.json') || !validChannelId(id) || this.closed) continue
      try {
        const stored = await this.store.read(cwd, id)
        if (await this.anchorDeleted(stored.sessionId)) continue
        await this.reconcileDeletedMembers(cwd, id, stored.sessionId, undefined, stored)
        await this.provision(cwd, id, true)
        const state = await this.store.update(cwd, id, channel => {
          const interrupted = !this.lounge.live.has(channel.sessionId) && recoverLounges(channel)
          const revised = recoverCoordination(channel)
          return advanceTaskTrees(channel) || refreshTaskActions(channel) || revised || interrupted
        })
        if (state.pendingChannelTitle) await this.syncChannelTitle(cwd, id, await this.resolve(state.sessionId)).catch(report)
        for (const member of state.members) {
          if (member.titlePending && !member.removedAt) await this.syncMemberTitle(cwd, id, member.id)
        }
        const leader = activeMembers(state).find(member => member.id === state.leaderId)
        if (leader && (!leader.linked || this.liveMemberRoute(leader.sessionId, id, leader.id)) && state.leaderNotices?.some(notice => ['queued', 'delivering', 'delivered'].includes(notice.status))) {
          await this.recoverLeaderNotices(cwd, id, leader)
        }
        for (const member of state.members) {
          if (member.sessionDeletedAt || member.linked && !this.liveMemberRoute(member.sessionId, id, member.id)) continue
          if (state.tasks.some(t => t.memberId === member.id)) await this.recoverMember(cwd, id, member)
        }
        for (const fork of state.memberForks) this.watchFork(cwd, id, fork)
        this.readyChannels.add(state.sessionId)
        this.schedule(cwd, await this.store.read(cwd, id))
      } catch (error) { report(error) }
    }
  }

  async recoverMember(cwd, id, member) {
    const agent = await this.resolve(member.sessionId)
    this.assertSession(agent, member.sessionId, cwd, member.preset ?? 'group-member')
    await this.store.update(cwd, id, async channel => {
      const history = deliveryHistory(agent.session)
      let changed = false
      for (const row of channel.tasks.filter(t => t.memberId === member.id)) {
        if (syncReceipts(channel, row, member, agent.session, history)) changed = true
        if (row.status !== 'delivering') continue
        const ref = reference(cwd, channel, row, member)
        const existing = this.notices.get(ref.noticeId)
        if (existing?.sessionId === agent.id && existing.taskId === row.id) continue
        const attempt = history.notices.get(ref.noticeId)
        const receipt = row.receipts.find(r => r.noticeId === ref.noticeId)
        if (!receipt && attempt?.status === 'pending' && matchesNotice(attempt.input, ref)) {
          this.notices.set(ref.noticeId, ref)
          continue
        }
        if (attempt?.status === 'claimed' && this.agents.turnBoundaryOf(agent.session).openTurnStartSeq != null) continue
        const requeue = !receipt && (!attempt || attempt.status === 'claimed' && !attempt.logged)
        const reason = attempt?.status === 'discarded' ? '通知已撤回' : '执行已中断，可检查产出后继续'
        if (channel.rulesVersion === continuousRulesVersion) {
          const turn = receipt?.turn ?? attempt?.turn
          interruptDelivery(channel, row, reason, { requeue, turn })
          this.markStopped(channel, row, member, agent, history)
        } else {
          row.status = requeue ? 'queued' : 'paused'
          row.noticeId = null
          if (!requeue) row.error = reason
        }
        changed = true
      }
      if (!member.removedAt) {
        // Reconcile saved replies from older plugins and previously interrupted deliveries.
        // A visible context keeps the real author and never needs to start a model turn.
        const ownTasks = channel.tasks.filter(row => row.memberId === member.id)
        const byId = new Map(ownTasks.map(row => [row.id, row]))
        const byReply = new Map(ownTasks.flatMap(row => [row.resultId, row.questionId]
          .filter(Boolean).map(id => [id, row])))
        const present = new Set(agent.session.snapshotEvents()
          .filter(event => event.type === 'user/message' && isChannelContext(event.data.source))
          .map(event => event.data.id))
        const queueMissing = (row, entry, stage) => {
          if (row && !present.has(memberEntryId(entry, member.id))) {
            changed = queueMemberEntry(channel, row, entry, member.id, stage) || changed
          }
        }
        for (const entry of channel.messages) {
          if ((entry.kind === 'result' || entry.kind === 'question') && entry.author?.id === member.id) {
            queueMissing(byId.get(entry.taskId) ?? byReply.get(entry.id), entry, entry.kind)
          }
        }
        for (const row of ownTasks) {
          if (row.internalResult?.author?.id === member.id) queueMissing(row, row.internalResult, 'internal-result')
        }
      }
      // Also clean up a crash between committing a cancellation and removing
      // its queued input. Only touch notices addressed to this channel/member.
      let removed = false
      for (const input of pendingInputs(agent)) {
        if (input.source.kind === revisionKind && input.source.channelId === id && input.source.sessionId === agent.id
          && !this.current(agent)?.claims.has(input.source.taskId)) {
          removed = agent.inbox.remove(input.id) || removed
          continue
        }
        if (input.source.kind === wakeKind || input.source.kind === cancellationKind && input.source.form === 'wake') {
          removed = agent.inbox.remove(input.id) || removed
          continue
        }
        if (input.source.kind !== noticeKind || input.source.channelId !== id) continue
        const row = channel.tasks.find(t => t.id === input.source.taskId && t.memberId === member.id)
        if (!row || (row.status === 'delivering' && row.noticeId === input.id)) continue
        this.notices.delete(input.id)
        removed = agent.inbox.remove(input.id) || removed
      }
      if (changed || removed) await this.flush(agent.session)
      return changed
    })
    if (!member.removedAt) await this.wakePending(agent)
    // Reconciliation may have removed the only notice from a still-blank session.
    if (!member.linked && !member.removedAt && this.agents.turnBoundaryOf(agent.session).lastTurn === 0) await this.reserveSession(agent)
  }

  async recoverLeaderNotices(cwd, channelId, member) {
    const agent = await this.resolve(member.sessionId)
    let removed = false
    await this.store.update(cwd, channelId, channel => {
      const history = deliveryHistory(agent.session)
      const queuedIds = new Set(pendingInputs(agent)
        .filter(input => input.source.kind === leaderNoticeKind && input.source.channelId === channelId)
        .map(input => input.id))
      let changed = false
      for (const notice of channel.leaderNotices ?? []) {
        if (notice.type === 'blocked' && notice.status !== 'resolved' && !blockedNoticeTask(channel, notice)) {
          notice.status = 'resolved'
          notice.resolvedAt = Date.now()
          changed = true
        }
        const observed = history.leaderNotices.get(notice.id)
        const alreadyLogged = observed?.status === 'claimed' && observed.logged
        if (queuedIds.has(notice.id) && (['delivered', 'resolved'].includes(notice.status) || alreadyLogged)) {
          removed = agent.inbox.remove(notice.id) || removed
        }
        if (alreadyLogged && notice.status !== 'delivered' && notice.status !== 'resolved') {
          notice.status = 'delivered'
          notice.deliveredAt ??= Date.now()
          changed = true
        } else if (observed?.status === 'claimed' && !observed.logged && ['delivering', 'delivered'].includes(notice.status)) {
          notice.status = 'queued'
          changed = true
        } else if (observed?.status === 'discarded' && ['delivering', 'delivered'].includes(notice.status)) {
          notice.status = 'queued'
          changed = true
        } else if (notice.status === 'delivering' && !queuedIds.has(notice.id) && !observed) {
          notice.status = 'queued'
          changed = true
        }
      }
      return changed
    })
    if (removed) await this.flush(agent.session)
  }

  async wakePending(agent) {
    if (this.closed || agent.status !== 'idle' || this.agents.get(agent.id) !== agent) return
    const route = this.routes.get(agent.id)
    if (!route?.memberId || !this.liveMemberRoute(agent.id, route.channelId, route.memberId)) return
    const channel = await this.store.read(route.cwd, route.channelId)
    const member = activeMembers(channel).find(candidate => candidate.id === route.memberId && candidate.sessionId === agent.id)
    if (!member || this.closed || !this.liveMemberRoute(agent.id, route.channelId, route.memberId) || this.agents.get(agent.id) !== agent || agent.status !== 'idle') return
    if (!pendingInputs(agent).some(input => {
      const ref = this.notices.get(input.id)
      const row = channel.tasks.find(task => task.id === ref?.taskId)
      return ref?.sessionId === agent.id && ref.memberId === member.id && matchesNotice(input, ref)
        && row?.status === 'delivering' && row.noticeId === input.id
    })) return
    wake(agent)
    await this.flush(agent.session)
  }

  memberLoads(channel) {
    const loads = new Map(activeMembers(channel).map(member => {
      const agent = this.liveMemberRoute(member.sessionId, channel.id, member.id) && this.agents.get(member.sessionId)
      const usage = this.usageSnapshot(agent)
      const state = !agent || !member.ready ? 'unknown' : agent.status === 'idle' && !agent.inbox.hasPending ? 'idle' : 'busy'
      return [member.id, { state, executing: 0, queued: 0, usedTokens: usage?.pressureTokens ?? null,
        windowTokens: usage?.contextWindow ?? null, remainingTokens: usage ? Math.max(0, usage.contextWindow - usage.pressureTokens) : null,
        lastDeliveryAt: null }]
    }))
    for (const row of channel.tasks) {
      const load = loads.get(row.memberId)
      if (!load || structuralTask(row)) continue
      if (row.status === 'delivering') load.executing++
      if (row.status === 'queued') load.queued++
      if (load.executing || load.queued) load.state = 'busy'
      if (row.status === 'done' && Number.isFinite(row.internalResult?.at)) load.lastDeliveryAt = Math.max(load.lastDeliveryAt ?? 0, row.internalResult.at)
    }
    for (const item of channel.messages) {
      const load = loads.get(item.author?.id)
      if (load && item.kind === 'result' && Number.isFinite(item.at)) load.lastDeliveryAt = Math.max(load.lastDeliveryAt ?? 0, item.at)
    }
    return Object.fromEntries(loads)
  }

  // A timeout, an empty stream or a cold Agent alone proves nothing. The
  // attempt, session log, current inbox and channel writes must all agree.
  stoppedEvidence(channel, row, member, agent, history, allowUnsent = false) {
    const attempt = row.attempts?.at(-1)
    if (!attempt || !member?.ready || member.removedAt || structuralTask(row) || row.manualPause || row.waitingForChildren
      || row.resultId || row.internalResult || row.successorTaskId || row.settledNotice === attempt.noticeId
      || !['paused','delivering','waiting'].includes(row.status) || row.cancellation && !row.cancellation.resumedAt
      || row.memberId !== member.id || attempt.memberId !== member.id || attempt.sessionId !== member.sessionId
      || !agent || agent.id !== member.sessionId || this.agents.get(agent.id) !== agent || agent.status !== 'idle'
      || !this.liveMemberRoute(agent.id, channel.id, member.id) || agent.inbox.hasPending || pendingInputs(agent).length
      || this.agents.turnBoundaryOf(agent.session).openTurnStartSeq != null || history.approvals.size
      || hasLiveChildren(channel, row) || ancestorProblem(channel, row)
      || channel.discussions?.some(item => item.taskId === row.id && item.status === 'running')
      || row.dependsOn?.some(id => !channel.tasks.some(t => t.id === id && t.status === 'done'))) return null
    const { noticeId } = attempt
    if (row.status === 'delivering' ? row.noticeId !== noticeId || !['processing','delivering'].includes(attempt.status)
      : row.noticeId || attempt.status !== 'interrupted') return null
    if ((row.status === 'waiting' || row.pendingQuestionId) && !channel.messages.some(item => item.id === row.pendingQuestionId
      && item.taskId === row.id && item.interruptedNoticeId === noticeId)) return null
    const notice = history.notices.get(noticeId)
    // Positive evidence is recorded only in the synchronous followup catch.
    // Missing receipts alone (including legacy and truncated logs) never qualify.
    const failed = attempt.beforeInbox
    if (failed) {
      if (!allowUnsent || row.status !== 'paused' || failed.noticeId !== noticeId || failed.taskId !== row.id
        || failed.channelId !== channel.id || failed.sessionId !== agent.id || failed.memberId !== member.id
        || failed.requestId !== row.requestId || failed.sourceId !== row.sourceId || failed.anchorId !== channel.sessionId
        || !Number.isFinite(failed.createdAt) || failed.createdAt !== agent.session.header.createdAt
        || !Number.isSafeInteger(failed.seq) || failed.seq < 1 || failed.seq > agent.session.seq
        || !Number.isSafeInteger(failed.turn) || failed.turn < 1 || failed.turn > this.agents.turnBoundaryOf(agent.session).lastTurn
        || row.attempts.filter(a => a.noticeId === noticeId).length !== 1 || notice || attempt.receiptId || attempt.turn != null
        || this.notices.has(noticeId) || this.turns.has(agent.id) || row.receipts.some(r => r.noticeId === noticeId)
        || history.receipts.some(r => r.input.source.noticeId === noticeId)
        || channel.messages.some(item => item.noticeId === noticeId || item.taskId === row.id && item.kind === 'result')
        || agent.session.snapshotEvents().some(e => e.type === 'agent/inbox/spliced' && e.data.inserted.some(m => m.id === noticeId)
          || e.type === 'user/message' && (e.data.id === noticeId || e.data.source.noticeId === noticeId))) return null
      return { noticeId, reason: 'before-inbox' }
    }
    if (!notice?.logged || notice.status !== 'claimed' || !history.ended.has(notice.turn)
      || attempt.turn != null && attempt.turn !== notice.turn
      || !matchesNotice(notice.input, { ...reference(channel.cwd, channel, row, member), noticeId })) return null
    const receipt = row.receipts.find(item => item.noticeId === noticeId)
    const saved = history.receipts.find(item => item.input.source.noticeId === noticeId)
    if (receipt || saved || attempt.receiptId) {
      if (!receipt || !saved || saved.input.id !== receipt.receiptId || receipt.receiptId !== attempt.receiptId
        || saved.input.source.taskId !== row.id || receipt.sessionId !== agent.id || receipt.turn !== notice.turn
        || saved.input.source.turn !== notice.turn || receipt.settledTool || receipt.resultId
        || receipt.actions?.some(action => !(row.treeRootId && action.tool === 'channel_assign' && action.reused
          && channel.tasks.some(child => child.id === action.childTaskId && child.parentId === row.id
            && child.status === 'done' && child.internalResult)))) return null
    }
    if (channel.messages.some(item => item.taskId === row.id && item.kind === 'result')) return null
    return { noticeId, turn: notice.turn, reason: history.ended.get(notice.turn) ?? 'unknown' }
  }

  markStopped(channel, row, member, agent, history) {
    const proof = this.stoppedEvidence(channel, row, member, agent, history)
    if (!proof) return false
    const attempt = row.attempts.at(-1)
    if (row.status === 'delivering') {
      endAttempt(row, proof.noticeId, 'interrupted', proof.turn, '会话轮次已结束，未收到频道交付')
      row.status = 'paused'
      row.noticeId = null
      row.error = attempt.reason
    }
    attempt.stopped = proof
    return true
  }

  async checkRecovery(channel, row, noticeId) {
    const attempt = row.attempts.at(-1)
    const member = activeMembers(channel).find(m => m.id === row.memberId)
    if (!member || !noticeId || noticeId !== attempt?.noticeId || attempt.status !== 'interrupted') throw new Error('执行记录已变化，请刷新后再操作')
    const agent = await this.resolve(member.sessionId)
    this.assertSession(agent, member.sessionId, channel.cwd, member.preset ?? 'group-member')
    await this.flush(agent.session)
    const seq = agent.session.seq
    const proof = this.stoppedEvidence(channel, row, member, agent, deliveryHistory(agent.session), true)
    if (!proof) throw new Error('无法确认原轮次已停止且尚未交付，请检查成员会话、队列和任务状态')
    return () => {
      this.assertSession(agent, member.sessionId, channel.cwd, member.preset ?? 'group-member')
      if (this.workspaceFor(agent.id).id !== this.workspaceFor(channel.sessionId).id
        || [agent.id, channel.sessionId].some(id => this.workspaceRegistry.archivedSessionIds.includes(id))) throw new Error('成员或频道已离开工作区')
      if (this.agents.get(agent.id) !== agent || agent.status !== 'idle' || agent.session.seq !== seq
        || agent.inbox.hasPending || !this.liveMemberRoute(agent.id, channel.id, member.id)) throw new Error('成员轮次或队列已变化，请刷新重查')
    }
  }

  // DSH 原生口径:tokenMeter.contextPressure 返回会话的瞬时上下文占用与上下文窗口,
  // 不是会话累计消耗。取不到会话或服务时返回 null,前端显示中性边框,不猜值。
  usageSnapshot(agent) {
    const meter = this.ctx.tokenMeter
    if (!meter || !agent?.session) return null
    try {
      const pressure = meter.contextPressure(agent.session)
      if (!pressure || !Number.isFinite(pressure.pressureTokens)
        || !Number.isFinite(pressure.contextWindow) || pressure.contextWindow <= 0) return null
      return { pressureTokens: Math.round(pressure.pressureTokens), contextWindow: Math.round(pressure.contextWindow) }
    } catch { return null }
  }

  // 遍历路由缓存里出现过的 (cwd, channelId),逐个重算成员用量;无变化不发布(不 bump 文件版本)。
  async sweepMemberUsage() {
    if (this.closed) return
    const seen = new Set()
    for (const route of this.routes.values()) {
      if (this.closed) return
      const key = `${route.cwd}\n${route.channelId}`
      if (seen.has(key)) continue
      seen.add(key)
      try {
        await this.store.update(route.cwd, route.channelId, channel => {
          let changed = false
          for (const member of activeMembers(channel)) {
            const agent = this.agents.get(member.sessionId)
            const snap = this.usageSnapshot(agent)
            if (agent?.status === 'idle' && channel.rulesVersion === continuousRulesVersion && this.readyChannels.has(channel.sessionId)) {
              let history
              for (const row of channel.tasks) {
                if (row.memberId !== member.id || row.manualPause || row.waitingForChildren) continue
                const attempt = row.attempts?.at(-1)
                if (!attempt || attempt.stopped || (row.status !== 'delivering' && !(attempt.status === 'interrupted'
                  && (row.status === 'paused' || row.status === 'waiting' && row.pendingQuestionId)))) continue
                history ??= deliveryHistory(agent.session)
                if (this.markStopped(channel, row, member, agent, history)) changed = true
              }
            }
            if (member.usage?.pressureTokens !== snap?.pressureTokens || member.usage?.contextWindow !== snap?.contextWindow) {
              member.usage = snap
              changed = true
            }
          }
          return changed
        })
      } catch { /* 频道已归档或不可读:跳过本轮 */ }
    }
  }

  schedule(cwd, channel, memberId) {
    if (this.closed) return
    const continuous = channel.rulesVersion === continuousRulesVersion
    if (continuous && !this.readyChannels.has(channel.sessionId)) return
    for (const member of activeMembers(channel)) {
      if (!member.ready || (memberId && member.id !== memberId)) continue
      const queued = channel.tasks.some(t => t.memberId === member.id && t.status === 'queued')
      if (!this.liveMemberRoute(member.sessionId, channel.id, member.id)) {
        // An archived member cannot receive a notice. Pause unsent work without
        // opening the session, inventing a receipt or treating a stop as deletion.
        if (queued && this.workspaceRegistry.archivedSessionIds.includes(member.sessionId)) {
          this.runDetached(() => this.store.update(cwd, channel.id, state => {
            if (this.closed || state.sessionId !== channel.sessionId || !this.workspaceRegistry.archivedSessionIds.includes(member.sessionId)
              || !activeMembers(state).some(m => m.id === member.id && m.sessionId === member.sessionId)) return false
            let changed = false
            for (const row of state.tasks) {
              if (row.memberId !== member.id || row.status !== 'queued' || structuralTask(row)) continue
              row.status = 'paused'
              row.error = '成员会话已归档，取消归档后可重发任务。'
              recordTaskAction(row, 'pause', row.error, 'system')
              changed = true
            }
            return changed
          }))
        }
        continue
      }
      const pendingContext = channel.pendingMemberMessages?.some(item => item.memberId === member.id)
        || continuous && channel.pendingDiscussionContexts.some(item => item.memberId === member.id)
      const pendingLeaderNotice = member.id === channel.leaderId && channel.leaderNotices?.some(item => ['queued', 'delivering'].includes(item.status))
      const needsTaskContext = continuous && channel.tasks.some(item => needsContext(channel, item, member.id))
      const needsRulesContext = continuous && !channel.rulesContextIds?.[member.id]?.[(channel.rulesRevision ?? 1)]
      const handoffs = continuous && pendingHandoffs(channel, member.id).length
      if (!queued && !pendingContext && !pendingLeaderNotice && !needsTaskContext && !needsRulesContext && !handoffs && !member.fork?.pendingChannelHistory) continue
      const key = `send:${member.sessionId}`
      const current = this.running.get(key)
      // A post may commit just as the previous sender drains. Check the new
      // generation after that sender releases its slot.
      if (current) this.runDetached(() => current.then(() => this.store.read(cwd, channel.id))
        .then(state => { if (!this.stoppedSenders.has(current)) this.schedule(cwd, state, member.id) }))
      else this.runDetached(() => this.once(key, async () => {
        const active = () => !this.closed && this.liveMemberRoute(member.sessionId, channel.id, member.id)
        if (!active()) return
        await this.syncMemberContexts(cwd, channel.id, member)
        if (handoffs && active()) await this.openFirstHandoffTurn(cwd, channel.id, member)
        if (member.id === channel.leaderId) while (active() && await this.deliverLeaderNotices(cwd, channel.id, member)) { /* 按创建顺序唤醒组长 */ }
        while (active() && await this.deliver(cwd, channel.id, member, continuous)) { /* 按频道任务顺序投递 */ }
      }))
    }
  }

  async syncMemberContexts(cwd, channelId, member) {
    const agent = await this.resolve(member.sessionId)
    if (agent.status !== 'idle' || !hasSystemHead(agent.session)) return
    let handoffs
    const state = await this.store.update(cwd, channelId, async channel => {
      handoffs = pendingHandoffs(channel, member.id)
      return this.syncChannelContexts(channel, member, agent)
    })
    if (handoffs.some(row => row.handoff.status === 'delivered')) this.schedule(cwd, state)
  }

  async openFirstHandoffTurn(cwd, id, member) {
    const agent = this.agents.get(member.sessionId)
    if (!agent || agent.status !== 'idle' || hasSystemHead(agent.session) || this.closed) return
    let sent
    await this.store.update(cwd, id, async channel => {
      const submission = pendingHandoffs(channel, member.id)[0]
      if (!submission || !this.liveMemberRoute(agent.id, id, member.id) || agent.status !== 'idle' || hasSystemHead(agent.session) || this.closed || this.agents.get(agent.id) !== agent) return false
      sent = submission.handoff.id
      if (pendingInputs(agent).some(input => input.id === sent)) wake(agent)
      else agent.followup(handoffMessage(channel, submission, member))
      await this.flush(agent.session)
      return false
    })
    if (!sent) return
    await agent.whenIdle()
    await this.syncMemberContexts(cwd, id, member)
    if (this.closed || agent.status !== 'idle') return
    await this.store.update(cwd, id, channel => {
      const row = pendingHandoffs(channel, member.id).find(item => item.handoff.id === sent)
      if (!row) return false
      row.handoff.status = 'failed'
      row.error = '内部交接未写入接收人会话，可重试交接'
    })
  }

  async pendingMemberContexts(channel, member, session) {
    const continuous = channel.rulesVersion === continuousRulesVersion
    const forkHistory = member.fork?.pendingChannelHistory
    const tasks = continuous ? channel.tasks.filter(row => needsContext(channel, row, member.id)) : []
    const discussions = continuous ? channel.pendingDiscussionContexts.filter(item => item.memberId === member.id) : []
    const entries = (channel.pendingMemberMessages ?? []).filter(item => item.memberId === member.id)
    const handoffs = continuous ? pendingHandoffs(channel, member.id) : []
    const currentRevision = channel.rulesRevision ?? 1
    const revision = continuous && !channel.rulesContextIds?.[member.id]?.[currentRevision] ? currentRevision : undefined
    if (!tasks.length && !discussions.length && !entries.length && !handoffs.length && revision === undefined && !forkHistory) {
      return { tasks, discussions, entries, handoffs, inputs: [] }
    }
    const present = new Set(session.snapshotEvents()
      .filter(event => event.type === 'user/message' && isChannelContext(event.data.source))
      .map(event => event.data.id))
    const inputs = []
    if (forkHistory) {
      // 空白来源的公开历史也由宿主在首轮接纳，避免在种子中提前写表面消息。
      const source = await this.store.read(forkHistory.cwd, forkHistory.id, { history: true })
      for (const entry of source.messages.slice(0, forkHistory.count)) {
        const id = `group-fork-history-${member.id}-${entry.id}`
        if (!present.has(id)) inputs.push(forkHistoryMessage(source, entry, id))
      }
    }
    for (const row of tasks) {
      if (!present.has(row.contextId)) inputs.push(taskContextMessage(channel, row, member))
    }
    if (revision !== undefined && !present.has(`group-rules-${channel.id}-${revision}`)) inputs.push(channelRulesMessage(channel, revision))
    for (const item of discussions) {
      if (present.has(item.id)) continue
      const discussion = channel.discussions.find(record => record.id === item.discussionId)
      if (!discussion || discussion.status === 'cancelled') continue
      const body = item.stage === 'start' ? null : await this.store.readDiscussionTurn(channel.cwd, channel.id, discussion.turns[item.discussionTurn - 1].contentId)
      inputs.push(discussionContextInput(channel, discussion, item, member, body))
    }
    for (const item of entries) {
      if (!present.has(item.id)) inputs.push(taskEntryContext(channel, item, member))
    }
    for (const row of handoffs) {
      if (!present.has(row.handoff.id)) inputs.push(handoffMessage(channel, row, member))
    }
    return { tasks, discussions, entries, handoffs, revision, forkHistory, inputs }
  }

  async syncChannelContexts(channel, member, agent) {
    const currentMember = activeMembers(channel).find(item => item.id === member.id && item.sessionId === agent.id)
    if (!currentMember || !this.liveMemberRoute(agent.id, channel.id, member.id) || agent.status !== 'idle' || this.closed || this.agents.get(agent.id) !== agent || !hasSystemHead(agent.session)) return false
    const { tasks, discussions, entries, handoffs, revision, forkHistory, inputs } = await this.pendingMemberContexts(channel, currentMember, agent.session)
    if (this.closed || this.agents.get(agent.id) !== agent || !this.liveMemberRoute(agent.id, channel.id, member.id) || agent.status !== 'idle') return false
    if (!tasks.length && !discussions.length && !entries.length && !handoffs.length && revision === undefined && !forkHistory) return false
    if (inputs.length) agent.session.append(inputs.map(input => ['user/message', input, { surfaceOp: 'append' }]))
    await this.flush(agent.session)
    for (const row of tasks) {
      row.contextDeliveredTo ??= {}
      row.contextDeliveredTo[member.id] = true
    }
    if (revision !== undefined) {
      channel.rulesContextIds ??= {}
      channel.rulesContextIds[member.id] ??= {}
      channel.rulesContextIds[member.id][revision] = true
      currentMember.rulesRevisionSeen = revision
    }
    if (discussions.length) channel.pendingDiscussionContexts = channel.pendingDiscussionContexts.filter(item => item.memberId !== member.id)
    if (entries.length) channel.pendingMemberMessages = channel.pendingMemberMessages.filter(item => item.memberId !== member.id)
    for (const row of handoffs) {
      row.handoff.status = 'delivered'
      row.handoff.deliveredAt = Date.now()
      row.status = 'done'
      delete row.error
    }
    if (forkHistory) delete currentMember.fork.pendingChannelHistory
    return true
  }

  async deliverLeaderNotices(cwd, channelId, member) {
    if (this.closed || this.agents.get(member.sessionId)?.status !== 'idle') return false
    const agent = await this.resolve(member.sessionId)
    if (agent.status !== 'idle' || this.deliveringLeaderNotices.has(member.sessionId)) return false
    const deliveryKey = member.sessionId
    this.deliveringLeaderNotices.add(deliveryKey)
    let delivered = false
    try {
      await this.store.update(cwd, channelId, async channel => {
        const notice = channel.leaderNotices?.find(item => ['queued', 'delivering'].includes(item.status))
        if (!notice || !this.liveMemberRoute(agent.id, channelId, member.id) || member.id !== channel.leaderId || this.closed || agent.status !== 'idle') return false
        const contextsSaved = await this.syncChannelContexts(channel, member, agent)
        if (this.closed || this.agents.get(agent.id) !== agent || !this.liveMemberRoute(agent.id, channelId, member.id) || agent.status !== 'idle') return contextsSaved
        const history = deliveryHistory(agent.session).leaderNotices.get(notice.id)
        const queued = pendingInputs(agent).find(input => input.id === notice.id && input.source.kind === leaderNoticeKind)
        if (history?.status === 'claimed' && history.logged) {
          notice.status = 'delivered'
          notice.deliveredAt ??= Date.now()
          delivered = true
          return
        }
        notice.status = 'delivering'
        if (notice.type === 'blocked') {
          const row = blockedNoticeTask(channel, notice)
          if (!row) {
            notice.status = 'resolved'
            notice.resolvedAt = Date.now()
            this.notices.delete(notice.id)
            if (queued && agent.inbox.remove(notice.id)) await this.flush(agent.session)
            delivered = true
            return
          }
          this.notices.set(notice.id, {
            cwd, anchorId: channel.sessionId, channelId, taskId: row.id, memberId: member.id,
            sessionId: member.sessionId, noticeId: notice.id, leaderNoticeId: notice.id,
            canTransfer: !transferProblem(channel, row), preset: member.preset ?? 'group-member', rulesVersion: channel.rulesVersion,
          })
        }
        if (queued) wake(agent)
        else agent.followup(leaderNoticeMessage(channel, notice))
        delivered = true
        await this.flush(agent.session)
      })
      if (delivered && agent.status !== 'idle') await agent.whenIdle()
      return delivered
    } finally {
      this.deliveringLeaderNotices.delete(deliveryKey)
    }
  }

  async deliver(cwd, channelId, member, continuous) {
    if (continuous && this.agents.get(member.sessionId)?.status === 'running') return false
    let ref, notice, continueDraining = true
    await this.store.update(cwd, channelId, channel => {
      const row = channel.tasks.filter(t => t.memberId === member.id && t.status === 'queued' && !structuralTask(t)
        && (!continuous || !ancestorProblem(channel, t))
        && !t.manualPause && !t.pendingQuestionId && !t.waitingForChildren
        && !t.dependsOn?.some(id => !channel.tasks.some(dep => dep.id === id && dep.status === 'done')))
        .sort((a,b) => rank(b) - rank(a))[0]
      const activeMember = activeMembers(channel).find(candidate => candidate.id === member.id && candidate.sessionId === member.sessionId)
      if (!row || !activeMember || this.closed || !this.liveMemberRoute(member.sessionId, channelId, member.id)) return false
      if (continuous && (this.agents.get(member.sessionId)?.status === 'running'
        || channel.tasks.some(t => t.memberId === member.id && t.status === 'delivering'))) return false
      const source = { kind: noticeKind, form: 'notice', channelId, memberId: member.id, sessionId: member.sessionId, taskId: row.id }
      if (continuous) Object.assign(source, receiptFields(channel, row, member), { summary: `${row.assignedBy.name} 交办给 ${member.name}` })
      notice = createUserMessage({
        source,
        content: [{ type: 'text', text: noticeBody(row.id) }],
      })
      row.status = 'delivering'
      row.noticeId = notice.id
      if (continuous) row.attempts.push({ noticeId: notice.id, memberId: member.id, sessionId: member.sessionId, status: 'delivering', at: Date.now(), version: versionOf(row) })
      ref = reference(cwd, channel, row, member)
    })
    if (!ref) return false
    try {
      if (!this.liveMemberRoute(member.sessionId, channelId, member.id)) throw new Error('成员会话已改变或归档，暂停本次投递')
      const agent = await this.resolve(member.sessionId)
      await this.adopt(agent)
      await this.store.update(cwd, channelId, async channel => {
        if (this.closed) return false
        if (!activeMembers(channel).some(candidate => candidate.id === member.id && candidate.sessionId === member.sessionId)) return false
        const row = channel.tasks.find(t => t.id === ref.taskId && t.status === 'delivering' && t.noticeId === ref.noticeId)
        if (!row) return false
        const preset = member.preset ?? 'group-member'
        this.assertSession(agent, member.sessionId, cwd, preset)
        if (this.workspaceFor(agent.id).id !== this.workspaceFor(channel.sessionId).id) throw new Error('成员工作区已改变')
        const contextsSaved = continuous && await this.syncChannelContexts(channel, member, agent)
        if (this.closed) return contextsSaved
        if (this.agents.get(agent.id) !== agent || !this.liveMemberRoute(agent.id, channelId, member.id)) throw new Error('成员会话已改变或归档，暂停本次投递')
        this.assertSession(agent, member.sessionId, cwd, preset)
        if (continuous && agent.status !== 'idle') {
          interruptDelivery(channel, row, '成员忙碌，等待空闲', { requeue: true })
          continueDraining = false
          return true
        }
        this.notices.set(notice.id, ref)
        const seq = agent.session.seq, boundary = this.agents.turnBoundaryOf(agent.session)
        const clean = continuous && agent.status === 'idle' && !agent.inbox.hasPending && boundary.openTurnStartSeq == null
        try { agent.followup(notice) } catch (error) {
          const observed = deliveryHistory(agent.session).notices.get(notice.id)
          // An exception after insertion is not a failed send. Preserve the
          // actual claim and let the normal end/receipt path settle it.
          if (observed && ['pending','claimed'].includes(observed.status) && matchesNotice(observed.input, ref)) {
            await this.flush(agent.session)
            if (observed.status === 'pending') this.runDetached(() => this.wakePending(agent))
            return contextsSaved
          }
          if (clean && !observed && agent.session.seq === seq && agent.status === 'idle' && !agent.inbox.hasPending
            && this.agents.get(agent.id) === agent && !this.turns.has(agent.id)) {
            await this.flush(agent.session)
            if (agent.session.seq === seq) ref.beforeInbox = { noticeId: notice.id, channelId, taskId: row.id,
              sourceId: row.sourceId, requestId: row.requestId, anchorId: channel.sessionId,
              memberId: member.id, sessionId: agent.id, seq, turn: boundary.lastTurn, createdAt: agent.session.header.createdAt }
          }
          throw error
        }
        await this.flush(agent.session)
        return contextsSaved
      })
    } catch (error) {
      await this.park(ref, error.message)
    }
    return continueDraining
  }

  claimed({ agent, message: input, turn }) {
    const route = this.routes.get(agent.id)
    if (this.closed || !route?.memberId || route.removed || this.agents.get(agent.id) !== agent) return
    const boundary = this.agents.turnBoundaryOf(agent.session)
    if (boundary.openTurnStartSeq == null || boundary.lastTurn !== turn) return
    let entry = this.turns.get(agent.id)
    if (!entry || entry.agent !== agent || entry.start !== boundary.openTurnStartSeq) {
      // This service joined an already-open turn and did not observe its inputs.
      entry = newTurn(agent, turn, boundary.openTurnStartSeq, true)
      this.turns.set(agent.id, entry)
    }
    // Bind the thread before the host freezes this step's tool catalogue.
    // The durable notice and message are verified again by manage on write.
    if (input.source.kind === leaderNoticeKind && input.source.type === 'thread'
      && input.source.memberId === route.memberId && input.source.channelId === route.channelId) {
      entry.thread = { ...input.source, id: input.id }
      this.syncChannelTools(agent)
      return
    }
    const ref = this.notices.get(input.id)
    if (ref?.sessionId === agent.id && ref.memberId === route.memberId && ref.channelId === route.channelId && matchesNotice(input, ref)) {
      const previous = entry.claims.get(ref.taskId)
      if (!previous) {
        entry.claims.set(ref.taskId, { ref, input, read: false, settled: false, cancelled: false })
        entry.concluded = false
      } else if (previous.ref !== ref) entry.mixed = true
      this.syncChannelTools(agent)
      return
    }
    if (ref?.sessionId === agent.id) this.park(ref, '领取的通知与发送记录不匹配').catch(report)
    noteOtherInput(entry, input)
    this.syncChannelTools(agent)
  }

  sessionEvent(session, event) {
    if (event.type === 'user/message' && isChannelContext(event.data.source) && event.data.source.stage === 'revision') {
      const source = event.data.source, route = this.routes.get(session.id)
      if (route?.channelId === source.channelId && route.memberId === source.memberId && session.id === source.sessionId) {
        this.store.update(route.cwd, route.channelId, state => {
          const row = state.tasks.find(t => t.id === source.taskId && t.memberId === route.memberId && t.noticeId === source.noticeId)
          const change = row && latestChange(row)
          if (!change || change.receivedAt || event.data.id !== `revision-${change.key}` || source.version !== versionOf(row)) return false
          change.receivedAt = event.time
          change.receivedNoticeId = row.noticeId
          acknowledgeReplyRequirement(state, row, source.parentRequirementVersion)
        }).catch(report)
      }
      return
    }
    if (event.type === 'user/message' && event.data.source.kind === leaderNoticeKind) {
      const route = this.routes.get(session.id)
      if (route?.memberId && route.channelId === event.data.source.channelId) {
        this.store.update(route.cwd, route.channelId, channel => {
          const notice = channel.leaderNotices?.find(item => item.id === event.data.id)
          if (!notice || notice.status === 'delivered' || notice.status === 'resolved') return false
          notice.status = 'delivered'
          notice.deliveredAt = Date.now()
        }).catch(report)
      }
      return
    }
    if (event.type === 'turn/start') {
      const agent = this.agents.get(session.id)
      const route = this.routes.get(session.id)
      if (!this.closed && route?.memberId && !route.removed && agent?.session === session) {
        const entry = newTurn(agent, event.data.turn, event.seq)
        if (route.memberId === route.leaderId) entry.leaderEpoch = route.leaderEpoch
        this.turns.set(agent.id, entry)
        this.syncChannelTools(agent)
      }
      return
    }
    const entry = this.turns.get(session.id)
    if (!entry || entry.agent.session !== session) return
    const { data } = event
    if (event.type === 'subagent/catalog' || event.type === 'tool/call' || event.type === 'tool/result') trackChild(entry, event)
    if (event.type === 'turn/end' && data.turn === entry.turn) {
      this.end(entry, data.reason?.kind)
    }
    else if (event.type === 'tool/call' && data.turn === entry.turn) entry.calls.set(data.callId, data.name)
    else if (event.type === 'tool/result' && data.turn === entry.turn) entry.calls.delete(data.message.toolCallId)
    else if (event.type === 'user/message') {
      if (data.source.kind === receiptKind || isRuntimeInput(data)) return
      const claim = entry.claims.get(data.source.taskId)
      if (!claim || !matchesNotice(data, claim.ref)) {
        noteOtherInput(entry, data)
        this.syncChannelTools(entry.agent)
      }
    }
  }

  // Ordinary chat never grants task tools. Leadership is a separate, live scope.
  syncChannelTools(agent) {
    if (!this.channelTools || !agent) return
    const turn = this.current(agent)
    const route = this.routes.get(agent.id)
    const blocked = turn && [...turn.claims.values()].find(c => !c.cancelled && c.ref.leaderNoticeId)
    const names = turn && route?.memberId && !route.removed ? this.toolNames.filter(name => {
      if (management.has(name)) return false
      if (blocked) return name === 'channel_read' || name === 'channel_transfer' && blocked.ref.canTransfer
      if (name === 'channel_transfer') return false
      if (name === 'channel_plan') return [...turn.claims.values()].some(c => !c.cancelled && c.ref.planningStage === 'confirm' && this.notices.get(c.ref.noticeId) === c.ref)
      return name !== 'channel_discuss' || route.rulesVersion === continuousRulesVersion
    }) : []
    const entry = this.turns.get(agent.id)
    if (this.leaderTurn(agent, route, entry)) {
      names.push('channel_progress')
      if (entry.thread && !entry.privateInput) names.push('channel_thread_reply')
      else if (!entry.thread && (entry.privateInput || turn)) names.push('channel_dispatch')
    }
    this.channelTools.set(agent, names)
  }

  leaderTurn(agent, route, entry) {
    if (!agent || !entry || this.closed || entry.agent !== agent || entry.concluded || this.turns.get(agent.id) !== entry
      || [...entry.claims.values()].some(claim => claim.ref.leaderNoticeId)
      || !route?.memberId || route.rulesVersion !== continuousRulesVersion || route.leaderId !== route.memberId
      || entry.leaderEpoch !== route.leaderEpoch || this.agents.get(agent.id) !== agent || !this.readyChannels.has(route.anchorId)
      || !this.liveMemberRoute(agent.id, route.channelId, route.memberId) || this.setupSessions.has(agent.id)
      || [route.anchorId, agent.id].some(id => this.workspaceRegistry.archivedSessionIds.includes(id))) return false
    const boundary = this.agents.turnBoundaryOf(agent.session)
    return boundary.lastTurn === entry.turn && boundary.openTurnStartSeq === entry.start
      && Boolean(entry.privateInput || entry.thread || this.current(agent))
  }

  async signalChange(state, taskId) {
    const row = state.tasks.find(t => t.id === taskId)
    if (row && replyOrganizer(state, row)) {
      const targetId = replyPlan(state, row).taskId
      if (targetId && targetId !== taskId) await this.signalChange(state, targetId)
    }
    const change = row && latestChange(row)
    if (!change || change.receivedAt || row.status !== 'delivering' || row.manualPause) return
    const member = activeMembers(state).find(m => m.id === row.memberId)
    const agent = member && this.agents.get(member.sessionId)
    const entry = agent && this.current(agent), claim = entry?.claims.get(taskId)
    if (!claim || claim.ref.noticeId !== row.noticeId || claim.ref.channelId !== state.id || claim.settled || claim.cancelled
      || !this.liveMemberRoute(agent.id, state.id, member.id) || agent.status !== 'running') return
    const id = `revision-${change.key}`
    if (entry.signalled?.has(id) || pendingInputs(agent).some(m => m.id === id)
      || agent.session.snapshotEvents().some(e => e.type === 'user/message' && e.data.id === id)) return
    try {
      agent.steer(freezeMessage({ role: 'user', id, source: { kind: revisionKind, channelId: state.id, taskId, memberId: member.id,
        sessionId: agent.id, noticeId: row.noticeId }, content: [{ type: 'text', text: '检查本轮任务变更' }] }))
      entry.signalled ??= new Set()
      entry.signalled.add(id)
      await this.flush(agent.session)
    } catch { /* The revision is durable. Admission, next read or stopping will reconcile it. */ }
  }

  current(agent) {
    if (!agent) return null
    const entry = this.turns.get(agent.id)
    if (this.closed || !entry || entry.agent !== agent || entry.mixed || !entry.claims.size || this.agents.get(agent.id) !== agent) return null
    if (![...entry.claims.values()].some(c => !c.cancelled && this.notices.get(c.ref.noticeId) === c.ref)) return null
    const boundary = this.agents.turnBoundaryOf(agent.session)
    return boundary.openTurnStartSeq === entry.start && boundary.lastTurn === entry.turn ? entry : null
  }

  async park(ref, reason, { requeue = false, turn, resumeAfterChat = false } = {}) {
    this.notices.delete(ref.noticeId)
    const agent = this.agents.get(ref.sessionId)
    this.syncChannelTools(agent)
    let needsFlush = agent?.inbox.remove(ref.noticeId)
    const channel = await this.store.update(ref.cwd, ref.channelId, async state => {
      const row = state.tasks.find(t => t.id === ref.taskId)
      if (!row || row.status !== 'delivering' || row.noticeId !== ref.noticeId) return false
      if (agent && this.agents.get(agent.id) === agent) {
        const member = state.members.find(m => m.id === ref.memberId && m.sessionId === agent.id)
        const history = deliveryHistory(agent.session)
        turn ??= history.notices.get(ref.noticeId)?.turn
        if (member && syncReceipts(state, row, member, agent.session, history)) {
          if (state.rulesVersion === continuousRulesVersion) needsFlush = true
          else await this.flush(agent.session)
        }
      }
      const unread = !row.receipts.some(r => r.noticeId === ref.noticeId)
      const waitingOnChildren = hasLiveChildren(state, row)
      // If the model only answered the steer, give the same task one fresh
      // delivery. Never replay dispatches, questions, cancellations or errors.
      const resume = resumeAfterChat && agent && !waitingOnChildren && !ref.leaderNoticeId
        && !row.receipts.some(r => r.noticeId === ref.noticeId && (r.settledTool || r.actions?.length || r.hadLiveChildren))
        && !state.tasks.some(child => child.parentId === row.id && child.status !== 'done')
      const lateChange = latestChange(row)
      const missed = lateChange && !lateChange.receivedAt && lateChange.version > (row.attempts.at(-1)?.version ?? 1)
        && reason === '本轮结束（completed），尚未提交频道结果' && !waitingOnChildren && !row.manualPause && !row.pendingQuestionId
      const shouldRequeue = Boolean(resume || missed || (requeue && agent && unread))
      if (state.rulesVersion === continuousRulesVersion) {
        interruptDelivery(state, row, resume ? '私聊插话后继续原任务' : reason, { requeue: shouldRequeue, turn })
        if (ref.beforeInbox && row.status === 'paused' && row.attempts.at(-1)?.noticeId === ref.noticeId) {
          row.attempts.at(-1).beforeInbox = ref.beforeInbox
        }
        const autoNeedsLeader = state.mode === 'auto' && !shouldRequeue && !waitingOnChildren
          && reason.startsWith('本轮结束（')
        if (!row.treeRootId && !shouldRequeue && (!unread || autoNeedsLeader) && !waitingOnChildren && row.status === 'paused'
          && !publishedReplyStatus(state, row)
          && !reason.includes('混合输入') && !reason.includes('通知已撤回或修改')) {
          if (state.mode === 'ask') queueBlockedQuestion(state, row, reason)
          else queueBlockedLeaderNotice(state, row, reason, ref.noticeId)
        }
      } else {
        row.status = shouldRequeue ? 'queued' : 'paused'
        row.noticeId = null
        if (row.status === 'paused') row.error = reason
      }
    })
    if (needsFlush) await this.flush(agent.session)
    this.schedule(ref.cwd, channel)
  }

  end(entry, reason) {
    this.turns.delete(entry.agent.id)
    this.syncChannelTools(entry.agent)
    for (const claim of entry.claims.values()) {
      if (claim.settled || claim.cancelled) this.notices.delete(claim.ref.noticeId)
      else this.park(claim.ref, entry.mixed ? '混合输入，本次执行已中断' : `本轮结束（${reason}），尚未提交频道结果`, {
        // Retry an unread notice displaced by private input. In a dedicated
        // channel turn, a model that ignores the notice must not be woken in a loop.
        resumeAfterChat: entry.interjected && !entry.mixed && reason === 'completed' && !this.closed,
        requeue: !claim.read && (entry.mixed || claim.ref.rulesVersion !== continuousRulesVersion), turn: entry.turn,
      }).catch(report)
    }
  }

  async memberModelSelection(member, signal) {
    const agent = this.agents.get(member.sessionId)
    if (agent) return agent.model.current() ?? this.ctx.agentDefaultModel.currentSelection()
    if (member.ready !== false) {
      try {
        using observation = await this.sessionQuery.observeSession(member.sessionId, { signal })
        const saved = observation.projections?.values?.modelSelection?.next
        if (saved) return saved
      } catch {
        // Old or unavailable sessions still have the channel's saved settings.
      }
    }
    if (member.provider && member.model) {
      return { provider: member.provider, model: member.model, reasoningEffort: member.reasoningEffort }
    }
    return member.inheritedExecutionOptions ?? this.ctx.agentDefaultModel.currentSelection()
  }

  async readRosterModels(channel, members, signal) {
    const deadline = AbortSignal.any([signal, AbortSignal.timeout(1800)])
    const models = new Map()
    const people = new Map(activeMembers(channel).map(person => [person.id, person]))
    return Promise.all(members.map(async person => {
      const selection = await this.memberModelSelection(people.get(person.id), deadline)
      const { provider, model } = selection ?? {}
      if (!provider || !model) return { ...person, model: null, reasoningEffort: null, contextWindow: null }
      const key = JSON.stringify([provider, model])
      if (!models.has(key)) {
        models.set(key, this.llm.resolveModelInfo(provider, model, deadline).catch(() => null))
      }
      const info = await models.get(key)
      return {
        ...person, provider, model, modelName: info?.name ?? model,
        reasoningEffort: selection.reasoningEffort ?? info?.reasoning?.defaultEffort ?? null,
        contextWindow: info?.context?.contextWindow ?? null,
      }
    }))
  }

  async readContinuousTask(channel, row, member, receipt, { full = false } = {}) {
    if (row.treeRootId) {
      const root = channel.tasks.find(task => task.id === row.treeRootId)
      const details = readResult(channel, row, member, receipt, { full })
      const tree = { kind: row.kind, rootId: root.id, parentId: row.parentId, goal: root.goal, intent: root.intent, dependsOn: row.dependsOn }
      const trim = result => full ? result : { ...result, text: result.text.slice(0, 1200), truncated: result.text.length > 1200 }
      if (row.kind === 'discussion') {
        const discussion = channel.tasks.find(task => task.id === row.parentId)
        const previous = discussion.turns.filter(turn => turn.number < (row.planningTurn ?? Infinity))
        tree.planning = { stage: row.planningStage, turn: row.planningTurn ?? null, participantIds: discussion.participantIds,
          previous: previous.map(turn => ({ ...turn, result: trim(channel.tasks.find(task => task.id === turn.taskId).internalResult) })) }
      }
      if (row.kind === 'report') {
        const submission = channel.tasks.find(task => task.id === row.submissionId)
        tree.handoff = { id: submission.handoff.id, submissionId: submission.id, recipientId: submission.recipientId,
          results: handoffResults(channel, submission).map(trim) }
      }
      if (row.kind === 'execution') {
        const evidence = channel.tasks.filter(task => task.parentId === row.id || row.dependsOn.includes(task.id))
        tree.inputs = evidence.filter(task => task.internalResult)
          .map(task => ({ taskId: task.id, taskVersion: versionOf(task), goal: task.goal, ...trim(task.internalResult), ...fileContext(channel, task.internalResult) }))
        details.canSummarize = evidence.every(task => task.status === 'done' && task.internalResult)
      }
      const guidance = {
        speech: '按点名顺序提出分工、依赖和交付范围建议。只用 channel_result 保存发言。',
        confirm: '可参考 members 中的个人介绍、模型、推理等级和上下文窗口（token）选择执行人。用 channel_plan 书面确认交付、执行人和依赖。用户只说交给某人时设置 recipient_id；明确要求公开汇报才设置 reporter_id。若用户未指定接收人，默认协调人汇报。',
        execution: '执行本节点，可以用 channel_assign 拆分子任务。用 channel_result 提交内部结论和成果文件。',
        report: '核对已交接的两类材料（原需求和子任务结论），用 channel_result 公开一次正式汇报并按需附文件。',
      }
      return { ...details, tree, canPublish: row.kind === 'report', guidance: guidance[row.planningStage ?? row.kind] }
    }
    const plan = replyPlan(channel, row)
    if (row.discussionId) {
      const { discussion, turn } = requireDiscussionTurn(channel, row)
      const previous = await Promise.all(discussion.turns.slice(0, -1).map(async item => {
        const body = await this.store.readDiscussionTurn(channel.cwd, channel.id, item.contentId)
        return {
          turn: item.number, speaker: discussion.participants.find(person => person.id === item.memberId),
          text: full ? body : body.slice(0, 1200), truncated: !full && body.length > 1200,
        }
      }))
      return {
        ...taskDetails(channel, row, member, receipt, { full }), ...fileContext(channel, originalRequest(channel, row)),
        rulesVersion: continuousRulesVersion,
        discussion: { id: discussion.id, taskId: discussion.taskId, topic: discussion.topic, participants: discussion.participants,
          turn: turn.number, turns: discussion.turns, previous, replyMemberId: discussion.replyMemberId ?? null },
        guidance: `${row.instruction} 只根据本讨论的交办和双方发言处理。请用 channel_result 提交本棒内容。`,
      }
    }
    const children = channel.tasks.filter(child => child.parentId === row.id && !child.discussionId).map(child => {
      const result = channel.messages.find(item => item.id === child.resultId) ?? child.internalResult
      return {
        taskId: child.id, memberId: child.memberId, status: child.status,
        ...childRequirements(child, full),
        result: result ? { ...result, text: full ? result.text : result.text.slice(0, 1200),
          truncated: !full && result.text.length > 1200 } : null,
      }
    })
    const discussions = await Promise.all(channel.discussions.filter(item => item.taskId === row.id || item.id === row.replyDiscussionId).map(async item => {
      const details = { id: item.id, taskId: item.taskId, topic: item.topic, participants: item.participants, status: item.status,
        turns: item.turns, replyMemberId: item.replyMemberId ?? null, replyTaskId: item.replyTaskId ?? null }
      if (item.status !== 'completed') {
        return { ...details, summary: null, summaryTruncated: false }
      }
      const summary = await this.store.readDiscussionTurn(channel.cwd, channel.id, item.turns.at(-1).contentId)
      return {
        ...details,
        summary: full ? summary : summary.slice(0, 1200),
        summaryTruncated: !full && summary.length > 1200,
      }
    }))
    const canPublish = !plan || isPublicReply(plan, row, member.id)
    const replyMember = plan && channel.members.find(person => person.id === plan.memberId)
    const organizer = plan && channel.tasks.find(item => item.id === plan.parentTaskId)
    const parentChange = organizer && latestChange(organizer)
    const trimParent = !full && !parentChange && organizer?.instruction.length > 1200
    return {
      ...readResult(channel, row, member, receipt, { full }), rulesVersion: continuousRulesVersion, children, discussions,
      canPublish,
      ...(plan ? { replyPlan: { replyMemberId: plan.memberId, replyMemberName: replyMember?.name ?? null,
        ...(organizer && canPublish ? { parentRequirementVersion: parentChange?.version ?? 1,
          parentInstruction: trimParent ? organizer.instruction.slice(0, 1200) : organizer.instruction,
          parentInstructionTruncated: trimParent } : {}),
        replyTaskId: plan.taskId ?? null, discussionId: plan.discussionId ?? null, resultId: plan.resultId ?? null } } : {}),
      guidance: plan ? (canPublish
        ? '你是用户指定的唯一公开回复成员。按当前 instruction 和 replyPlan.parentInstruction 核对五棒摘要，原需求仅供参考。要求有变更时先确认当前版本，再用 channel_result 交付一条公开答复。'
        : `只有 ${replyMember?.name ?? '指定成员'} 可以公开答复。${!plan.discussionId && member.id === channel.leaderId
          ? '用 channel_discuss 发起讨论，并将 replyPlan.replyMemberId 填入 reply_member_id。'
          : replyOrganizer(channel, row) ? '等待讨论和指定成员答复即可结束本轮，组织单自动结案。' : '交办或提交内部结果。'}`)
        : `channel_assign 可以连续派工，派工后本任务仍由你交付。子任务完成后，可用 channel_result 提交汇总。如果还在等子任务，可以结束本轮。${member.id === channel.leaderId ? '分派前可参考 members 中的个人介绍。需要双人讨论时用 channel_discuss。用户指定别人回复时，按 members 中的成员 ID 填写 reply_member_id；未指定时由你汇报。' : ''}${channel.mode === 'ask' ? '如需用户补充信息，用 channel_ask。' : ''}`,
    }
  }

  async submitDiscussionTurn(channel, row, receipt, body) {
    const { discussion, turn } = requireDiscussionTurn(channel, row)
    const contentId = receipt.noticeId
    // 正文先落盘。频道状态提交前，该正文不会进入领取结果或会话气泡。
    await this.store.writeDiscussionTurn(channel.cwd, channel.id, contentId, body)
    Object.assign(turn, { status: 'completed', contentId, noticeId: receipt.noticeId, receiptId: receipt.receiptId })
    row.status = 'done'
    queueDiscussionContexts(channel, discussion, 'speech', discussion.participants.map(item => item.id), turn.number)
    if (turn.number < discussionLength) {
      const parent = channel.tasks.find(item => item.id === discussion.taskId)
      queueDiscussionTurn(channel, parent, discussion, turn.number + 1)
    } else {
      discussion.status = 'completed'
      const parent = channel.tasks.find(item => item.id === discussion.taskId)
      const recipients = new Set([parent.memberId, discussion.replyMemberId])
      for (const participant of discussion.participants) recipients.delete(participant.id)
      recipients.delete(undefined)
      queueDiscussionContexts(channel, discussion, 'summary', [...recipients], turn.number)
      if (discussion.replyMemberId) {
        const owner = activeMembers(channel).find(member => member.id === discussion.replyMemberId)
        if (!owner) throw new Error('指定回复成员已离开频道')
        const plan = replyPlan(channel, parent)
        const reply = task(channel, owner, { id: parent.sourceId, author: discussion.startedBy,
          text: `根据双人讨论「${discussion.topic}」的摘要和原始需求，向用户提交唯一公开答复。` }, parent.requestId, parent.id)
        reply.goal = parent.goal ?? parent.instruction
        reply.replyDiscussionId = discussion.id
        syncReplyRequirement(parent, reply)
        plan.taskId = discussion.replyTaskId = parent.replyTaskId = reply.id
      }
    }
    resumeParent(channel, row)
    return { discussionId: discussion.id, discussionTurn: turn.number }
  }

  async copyResultFiles(channel, plan, body, signal, guard) {
    const inferred = plan.files.length ? undefined : await inferResultFile(channel, body)
    if (inferred) plan.files.push(inferred)
    await validateResultFiles(channel, plan.referenced)
    guard()
    if (plan.uploads.length) {
      await this.store.assertUploadChannel(channel.cwd, channel.id)
      const attachments = this.ctx.attachments
      await this.store.persistUploads(channel.cwd, plan.uploads, async function* (ref, signal) {
        if (ref.mediaType?.startsWith('image/')) yield (await attachments.readImage(ref, signal)).data
        else yield* attachments.readFileStream(ref, signal)
      }, signal)
    }
    guard()
    return inferred
  }

  async submitContinuousTask(channel, row, member, receipt, name, args, exec, entry, guard) {
    const { callId } = exec
    if (typeof callId !== 'string' || !callId) throw new Error('工具调用标识无效')
    const plan = replyPlan(channel, row)
    const submission = toolSubmission(name, name === 'channel_discuss' && plan && args.reply_member_id === undefined
      ? { ...args, reply_member_id: plan.memberId } : args)
    const fingerprint = createHash('sha256').update(JSON.stringify({ name, submission })).digest('hex')
    const actions = receipt.actions ??= []
    const recorded = actions.find(action => action.callId === callId)
    if (recorded && recorded.fingerprint !== fingerprint) throw new Error('同一工具调用标识被用于不同交付')
    if (recorded) return { action: recorded, changed: false }
    if (receipt.settledTool || row.status !== 'delivering') throw new Error('本次通知已经结案')
    const prepareResult = async () => {
      const files = prepareResultFilePlan(channel, submission, entry)
      await this.copyResultFiles(channel, files, submission.text, exec.signal, guard)
      submission.files = files.files
    }

    let references
    if (row.treeRootId) {
      if (name === 'channel_plan') {
        const groups = registerTreePlan(channel, row, submission.deliverables)
        references = { submissionIds: groups.map(group => group.submissionId) }
      } else if (name === 'channel_assign') {
        references = assignTask(channel, row, member, receipt, submission)
      } else if (name === 'channel_ask' && (row.kind === 'report' || row.planningStage === 'confirm')) {
        settle(channel, row, member, receipt, name, submission)
        references = { questionId: receipt.questionId }
      } else if (name === 'channel_result' && row.kind === 'report') {
        const parent = channel.tasks.find(task => task.id === row.submissionId)
        if (parent?.handoff?.status !== 'delivered' || parent.reportTaskId !== row.id || parent.reporterId !== member.id
          || row.resultId || ancestorProblem(channel, row)) {
          throw new Error('正式汇报只能由指定任务在完成交接后发布一次')
        }
        await prepareResult()
        settle(channel, row, member, receipt, name, submission)
        references = { resultId: row.resultId }
      } else if (name === 'channel_result' && (row.kind === 'execution' || row.planningStage === 'speech')) {
        if (channel.tasks.some(task => task.parentId === row.id && (task.status !== 'done' || !task.internalResult))) {
          throw new Error('须等待各直接子任务提交有效结论')
        }
        await prepareResult()
        row.internalResult = { id: randomUUID(), author: authorOf(member), text: submission.text, at: Date.now(),
          ...(submission.files?.length ? { files: submission.files } : {}) }
        row.status = 'done'
        queueTaskMessage(channel, row, row.internalResult, 'internal-result')
        references = { internalResultId: row.internalResult.id }
      } else {
        throw new Error(row.planningStage === 'confirm' ? '请用 channel_plan 登记书面计划' : '此操作不适用于当前任务节点')
      }
    } else if (row.discussionId) {
      if (name !== 'channel_result') throw new Error('讨论任务仅接受本棒发言')
      if (submission.files?.length || submission.attachment_ids?.length) throw new Error('讨论每棒只保存正文，请在最终提交时附上成果文件')
      references = await this.submitDiscussionTurn(channel, row, receipt, submission.text)
    } else if (name === 'channel_assign') {
      references = assignTask(channel, row, member, receipt, submission)
      // 旧界面的单收据视图可显示最近一条交办，完整历史在 actions 中。
      Object.assign(receipt, references)
      Object.assign(row, references)
    } else if (name === 'channel_discuss') {
      if (member.id !== channel.leaderId) throw new Error('只有组长可以启动双人讨论')
      references = startDiscussion(channel, row, member, submission)
    } else {
      const protectedReply = Boolean(plan && isPublicReply(plan, row, member.id))
      if (plan && name === 'channel_ask' && !protectedReply) throw new Error('只有指定回复成员可向用户公开提问')
      if (protectedReply) {
        const parent = channel.tasks.find(item => item.id === plan.parentTaskId)
        if (!parent || row.parentId !== parent.id || row.replyDiscussionId !== plan.discussionId
          || (row.parentRequirementVersion ?? 1) !== (latestChange(parent)?.version ?? 1)
          || latestChange(parent) && (!latestChange(parent).confirmedAt
            || latestChange(row)?.confirmedParentVersion !== row.parentRequirementVersion)) throw new Error('组织任务要求已变化，请先核对并确认当前版本')
      }
      if (name === 'channel_result') {
        if (hasLiveChildren(channel, row)) throw new Error('子任务仍在进行，请等子任务完成或取消后再提交汇总')
        if (replyOrganizer(channel, row)) {
          throw new Error(plan.discussionId ? '请等待指定成员提交公开答复，组织任务将自动结束' : '用户指定了回复人，请先用 channel_discuss 完成讨论安排')
        }
        if (protectedReply && plan.resultId) throw new Error('指定回复已经公开交付')
        const discussions = channel.discussions.filter(item => item.taskId === row.id || item.id === row.replyDiscussionId)
        if (discussions.some(item => item.status === 'running')) throw new Error('请等 A 提交讨论总结后再发布本任务的结果')
        if (discussions.some(item => item.status === 'completed' && !receipt.discussionSummaryIds?.includes(item.id))) {
          throw new Error('请先用 channel_read 读取本任务的讨论总结')
        }
        await prepareResult()
      }
      if (plan && !protectedReply && name === 'channel_result') {
        row.internalResult = {
          id: randomUUID(), author: authorOf(member), text: submission.text, at: Date.now(),
          ...(submission.files?.length ? { files: submission.files } : {}),
        }
        row.status = 'done'
        queueTaskMessage(channel, row, row.internalResult, 'internal-result')
        references = { internalResultId: row.internalResult.id }
      } else {
        settle(channel, row, member, receipt, name, submission)
        references = name === 'channel_result' ? { resultId: receipt.resultId } : { questionId: receipt.questionId }
        if (protectedReply && name === 'channel_result') {
          const discussion = channel.discussions.find(item => item.id === row.replyDiscussionId)
          plan.resultId = discussion.replyResultId = receipt.resultId
          plan.resultRequirementVersion = row.parentRequirementVersion ?? 1
        }
      }
    }

    const action = { callId, tool: name, fingerprint, ...references, at: Date.now() }
    actions.push(action)
    if (row.discussionId && name === 'channel_result') {
      endAttempt(row, receipt.noticeId, 'completed', receipt.turn)
    } else if (name === 'channel_result' || name === 'channel_ask' || name === 'channel_plan') {
      receipt.settledTool = row.settledTool = name
      row.settledNotice = receipt.noticeId
      endAttempt(row, receipt.noticeId, 'completed', receipt.turn)
      if (row.status === 'done') resumeParent(channel, row)
    }
    return { action, changed: true }
  }

  tools() {
    const tools = [
      ['channel_progress', '当前组长查询本频道未结单、成员、版本和回执，不唤醒成员。单聊默认仅讨论，多个可能目标先向用户问清。', {
        task_id: { type: 'string' }, offset: { type: 'integer' },
      }],
      ['channel_dispatch', '当前组长仅在用户明确要求下达变更时使用。先用 channel_progress 核对原单和成员。只写必要要求，禁止转发私聊原文、附件或另建单。暂停/取消不能撤销外部操作。', {
        channel_id: stringArg, task_id: stringArg, member_id: stringArg, version: { type: 'integer', required: true },
        operation_id: { ...stringArg, description: '每次操作唯一，重试沿用；英文、数字、下划线或短横线' },
        action: { ...stringArg, enum: ['replace','append','pause','resume','cancel','priority'] },
        instruction: { type: 'string', description: 'replace 修改或 append 补充的任务要求' },
        priority: { type: 'integer', description: '待办优先级：1 优先、0 普通、-1 稍后' },
        confirmed: { type: 'boolean', required: true, description: '只有用户明确下达指令且目标唯一时才能为 true' },
      }],
      ['channel_thread_reply', '只回复本轮收到的公开讨论，关联原单但不结案；不得转发单聊。', { task_id: stringArg, message_id: stringArg, text: stringArg }],
      ['channel_read', '领取本轮频道任务，默认读取原需求、任务和交办来源的短预览；需要核对原文时设置 full=true。', { full: { type: 'boolean' },
        confirm_version: { type: 'integer', description: '已收到变更并确认本次执行按该版本处理时填写' } }],
      ['channel_result', '提交本任务的结果。正文只写一个本工作区文件路径时，文件会显示为可点击的成果。双人讨论只保存本棒正文。有指定回复人时，仅其正式回复任务可以公开交付，其他结果在内部保留。', {
        text: stringArg, files: { type: 'array', items: { type: 'string' }, description: '已保存在本频道工作区的文件相对路径，例如 成果/报告.pdf。上传回执、会话附件 ID 和其他频道的附件路径不可填在 files 中。' },
        attachment_ids: { type: 'array', items: { type: 'string' }, description: '直接附上当前成员在本轮为此频道任务生成的图片或文件。填工具输出中对应的 sha256 附件 ID，最多 12 个。频道会复制附件，无需另存。与 files 合计最多 24 个。' },
      }],
      ['channel_assign', '将本项工作交给频道中的另一位成员。请给出成员 ID 和具体任务。', { member_id: stringArg, instruction: stringArg }],
      ['channel_plan', '仅协调人在开头多人点名的规划确认任务中调用。每份交付可指定内部接收人和公开汇报人，并列出执行项。并行不填 depends_on，接力填同一交付内前置执行键。', {
        deliverables: { type: 'array', required: true, items: {
          type: 'object', additionalProperties: false, properties: {
            goal: stringArg, recipient_id: { type: 'string' }, reporter_id: { type: 'string' },
            executions: { type: 'array', required: true, items: { type: 'object', additionalProperties: false, properties: {
              key: stringArg, goal: stringArg, member_id: stringArg,
              depends_on: { type: 'array', items: { type: 'string' } },
            } } },
          },
        } },
      }],
      ['channel_transfer', '仅在组长收到任务受阻通知时使用：将原任务连同已有进展和子任务移交给另一位成员。', { member_id: stringArg, reason: { type: 'string' } }],
      ['channel_ask', '将需要用户回答的问题发到频道，暂停本任务。可附最多 20 个可选答案。', {
        question: stringArg, options: { type: 'array', items: { type: 'string' }, description: 'Optional answer choices for the user.' },
      }],
      ['channel_discuss', '组长发起 A→B→A→B→A 的双人讨论。topic 写具体目标。用户说“最后让某成员回复我”时，按成员 ID 填 reply_member_id，可选择组长或参与者。', {
        a_member_id: stringArg, b_member_id: stringArg, topic: stringArg,
        reply_member_id: { type: 'string', description: '用户指定的唯一公开回复成员 ID' },
      }],
    ]
    return tools.map(([name, description, parameters]) => ({
      name, description, parameters: management.has(name) ? parameters : { task_id: stringArg, ...parameters,
        ...(name === 'channel_read' ? {} : { task_version: { type: 'integer', description: '原单变更后必填，使用 channel_read 返回的 taskVersion' } }) }, output,
      execute: (args, exec) => this.runTool(name, args, exec),
      isConcurrencySafe: () => false,
    }))
  }

  async manage(name, args, exec) {
    const { agent } = exec, entry = this.turns.get(agent.id), route = this.routes.get(agent.id)
    const cancelled = []
    let leader, target, result, changed = false
    const guard = () => {
      exec.signal.throwIfAborted()
      const root = exec.rootCallId ?? exec.callId
      if (!this.leaderTurn(agent, route, entry) || this.routes.get(agent.id) !== route
        || exec.turn !== undefined && exec.turn !== entry.turn || !entry.calls.has(root)
        || exec.parent === undefined && entry.calls.get(root) !== name
        || this.workspaceFor(agent.id).id !== this.workspaceFor(route.anchorId).id || this.directoryOf(this.workspaceFor(agent.id)) !== route.cwd) {
        throw new Error('当前会话没有本频道组长调度权')
      }
      if (leader) this.assertSession(agent, leader.sessionId, route.cwd, leader.preset ?? 'group-member')
      if (target && (!this.liveMemberRoute(target.sessionId, route.channelId, target.id)
        || this.workspaceRegistry.archivedSessionIds.includes(target.sessionId)
        || this.workspaceFor(target.sessionId).id !== this.workspaceFor(route.anchorId).id)) throw new Error('目标成员归属已变更')
      if (name === 'channel_thread_reply' && (!entry.thread || entry.privateInput)) throw new Error('只能在原单公开讨论轮次回复')
      if (name === 'channel_dispatch' && (entry.thread || !entry.privateInput && !this.current(agent))) throw new Error('讨论不修改任务')
    }
    guard()
    const state = await this.store.update(route.cwd, route.channelId, channel => {
      leader = activeMembers(channel).find(m => m.id === channel.leaderId && m.sessionId === agent.id && m.id === route.memberId)
      if (!leader?.ready || channel.sessionId !== route.anchorId || channel.rulesVersion !== continuousRulesVersion
        || (channel.leaderEpoch ?? 0) !== entry.leaderEpoch || args.channel_id !== undefined && args.channel_id !== channel.id) throw new Error('组长或频道已变更')
      guard()
      if (name === 'channel_progress') {
        const offset = Number.isSafeInteger(args.offset) && args.offset >= 0 ? args.offset : 0
        const list = channel.tasks.filter(t => !closedStatuses.has(t.status) && (!args.task_id || args.task_id === t.id))
        const tasks = list.slice(offset,offset+40).map(t => progressOf(channel,t))
        entry.inspected ??= new Map()
        for (const item of tasks) entry.inspected.set(item.task_id, item)
        result = { channel_id: channel.id, leader_id: leader.id, tasks, total: list.length, offset, loads: this.memberLoads(channel),
          guidance: '只讨论时直接答复，不派工。明确要求变更原单才用 channel_dispatch；目标不清先询问。saved 已保存，received 已收到，confirmed 已确认。' }
        return false
      }
      if (name === 'channel_thread_reply') {
        const notice = channel.leaderNotices.find(n => n.type === 'thread' && n.id === entry.thread.id
          && n.taskId === args.task_id && n.messageId === args.message_id && n.status === 'delivered')
        if (!notice || !channel.messages.some(m => m.id === args.message_id && m.taskId === args.task_id && m.kind === 'thread')) throw new Error('讨论来源无效')
        const body = text(args.text, '讨论答复', 8000)
        if (notice.replyId) {
          if (!channel.messages.some(m => m.id === notice.replyId && m.text === body)) throw new Error('讨论已有答复')
          result = { replyId: notice.replyId }; return false
        }
        const reply = message(channel, authorOf(leader), body, 'thread', notice.messageId)
        reply.taskId = notice.taskId
        notice.replyId = reply.id
        result = { replyId: reply.id }; return true
      }
      const seen = entry.inspected?.get(args.task_id)
      if (args.confirmed !== true || !seen || seen.member_id !== args.member_id || seen.version !== args.version) throw new Error('须先查明目标，并取得用户明确的变更指令')
      if (typeof args.instruction === 'string') {
        // Fail closed on literal forwarding without copying the private text to
        // the channel, logs or tool errors. Intent still needs model judgement.
        const body = args.instruction.trim().replace(/\s+/gu,' ')
        for (const e of agent.session.snapshotEvents()) {
          if (e.type !== 'user/message' || e.data.source.kind !== 'user' || e.data.source.contextKind) continue
          const original = e.data.content.filter(b => b.type === 'text').map(b => b.text).join(' ').trim().replace(/\s+/gu,' ')
          if (original && (original === body || original.length >= 12 && body.includes(original))) throw new Error('不要转发单聊原文，请仅提炼必要的任务要求')
        }
      }
      target = activeMembers(channel).find(m => m.id === args.member_id)
      if (!target?.ready || target.id === leader.id && this.current(agent)?.claims.has(args.task_id)) throw new Error('不能调度未就绪的成员或本轮自身任务')
      guard()
      changed = changeTask(this, channel, args, authorOf(leader), cancelled)
      result = { ...progressOf(channel, channel.tasks.find(t => t.id === args.task_id)), duplicate: !changed }
      return changed
    }, false, guard)
    if (changed) {
      await this.clearCancelledNotices(cancelled)
      await this.signalChange(state, args.task_id)
      this.schedule(route.cwd, state)
    }
    return JSON.stringify(result)
  }

  async runTool(name, args, exec) {
    if (management.has(name)) return this.manage(name, args, exec)
    const entry = this.current(exec.agent)
    const claim = entry?.claims.get(args?.task_id)
    if (!claim) throw new Error('task_id 必须来自本轮实际领取的频道通知')
    const { ref } = claim
    const guard = () => {
      exec.signal.throwIfAborted()
      if (this.current(exec.agent) !== entry || claim.cancelled || this.notices.get(ref.noticeId) !== ref
        || entry.claims.get(args.task_id) !== claim || !matchesNotice(claim.input, ref)) throw new Error('频道任务已取消或执行轮次已变更')
      // rc.5 logs a top-level tool/call before dispatch. Nested PTC calls
      // inherit its rootCallId. An explicit execution turn must also agree.
      const root = exec.rootCallId ?? exec.callId
      if (exec.turn !== undefined && exec.turn !== entry.turn) throw new Error('工具执行轮次不匹配')
      if (!entry.calls.has(root) || (exec.parent === undefined && entry.calls.get(root) !== name)) throw new Error('工具不属于当前执行轮次')
      this.assertSession(exec.agent, ref.sessionId, ref.cwd, ref.preset)
      const route = this.routes.get(exec.agent.id), workspace = this.workspaceFor(exec.agent.id)
      if (route?.cwd !== ref.cwd || !this.liveMemberRoute(exec.agent.id, ref.channelId, ref.memberId)
        || this.directoryOf(workspace) !== ref.cwd || this.workspaceFor(ref.anchorId).id !== workspace.id) throw new Error('频道成员归属已改变')
    }
    guard()
    let result = '已记录到频道'
    let readDetails
    let readPeerModels = false
    let settled = false
    const state = await this.store.update(ref.cwd, ref.channelId, async channel => {
      guard()
      const row = channel.tasks.find(t => t.id === ref.taskId)
      const member = activeMembers(channel).find(m => m.sessionId === exec.agent.id && m.id === ref.memberId)
      const leaderNotice = ref.leaderNoticeId && channel.leaderNotices.find(item => item.id === ref.leaderNoticeId)
      const delegatedLeaderRead = Boolean(leaderNotice && member?.id === channel.leaderId
        && ['delivering', 'delivered'].includes(leaderNotice.status)
        && row && blockedNoticeTask(channel, leaderNotice) === row)
      if (!member || !row || (!delegatedLeaderRead && row.memberId !== member.id) || (!ref.leaderNoticeId && row.noticeId !== ref.noticeId)
        || row.status === 'cancelled'
        || channel.rulesVersion === continuousRulesVersion && ancestorProblem(channel, row)
        || channel.sessionId !== ref.anchorId) throw new Error('任务归属或通知已变更')
      if ((member.preset ?? 'group-member') !== ref.preset) throw new Error('频道成员角色已改变')
      const continuous = channel.rulesVersion === continuousRulesVersion
      if (ref.leaderNoticeId) {
        if (!delegatedLeaderRead || !['channel_read', 'channel_transfer'].includes(name)) {
          throw new Error('组长受阻通知仅允许先读取任务，再明确决定移交')
        }
        if (name === 'channel_read') {
          const noticeChanged = leaderNotice.status !== 'delivered'
          leaderNotice.status = 'delivered'
          leaderNotice.deliveredAt ??= Date.now()
          const owner = channel.members.find(candidate => candidate.id === row.memberId)
          const details = await this.readContinuousTask(channel, row, member, {
            noticeId: ref.noticeId, receiptId: null, turn: entry.turn, sessionId: exec.agent.id,
            startedAt: row.at, request: channel.messages.find(item => item.id === row.requestId) ?? null,
          }, { full: args.full === true })
          details.taskOwner = owner ? authorOf(owner) : null
          details.canPublish = false
          details.guidance = blockedGuidance(channel, row)
          details.blockingNotification = {
            id: leaderNotice.id, reason: leaderNotice.reason,
            blockingItems: leaderNotice.blockingItems ?? [],
          }
          readDetails = details
          readPeerModels = canReadPeerProfiles(channel, row, member)
          return noticeChanged
        }
        if (!claim.read) throw new Error('先用 channel_read 查看受阻任务')
        if (row.manualPause || claim.readVersion !== versionOf(row) || (args.task_version ?? 1) !== versionOf(row)) {
          throw new Error('原单暂停或已变更，不可直接移交。请重新用 channel_read 核对当前版本')
        }
        this.assertPausedTurnEnded(row, channel.members.find(item => item.id === row.memberId))
        if (row.discussionId) throw new Error('双人讨论棒次不能单独移交')
        const owner = activeMembers(channel).find(candidate => candidate.id === args.member_id && candidate.ready !== false)
        if (!owner) throw new Error('请选择已就绪的接手成员')
        const reason = args.reason == null || args.reason === '' ? '组长决定移交' : text(args.reason, '移交原因', 2000)
        const successor = transferContinuousTask(channel, row, owner, reason)
        leaderNotice.status = 'resolved'
        leaderNotice.resolvedAt = Date.now()
        leaderNotice.transferToTaskId = successor.id
        settled = true
        return true
      }
      let receipt = row.receipts.find(r => r.noticeId === ref.noticeId)
      if (name === 'channel_read') {
        if (row.status !== 'delivering' && (continuous || !receipt?.settledTool)) throw new Error('任务已结束')
        if (row.discussionId) requireDiscussionTurn(channel, row)
        const revision = latestChange(row)
        const parentVersion = row.parentRequirementVersion
        if (args.confirm_version !== undefined && (args.confirm_version !== versionOf(row)
          || revision && receipt?.readVersion !== versionOf(row) && revision.receivedNoticeId !== ref.noticeId
          || parentVersion && (revision?.receivedParentVersion !== parentVersion || !replyRequirement(channel, row)))) {
          throw new Error('请先读取当前版本的要求再确认')
        }
        const history = deliveryHistory(exec.agent.session)
        let changed = syncReceipts(channel, row, member, exec.agent.session, history, { noticeId: ref.noticeId, turn: entry.turn })
        await this.flush(exec.agent.session)
        guard()
        receipt = row.receipts.find(r => r.noticeId === ref.noticeId)
        if (receipt.readVersion !== versionOf(row)) { receipt.readVersion = versionOf(row); changed = true }
        if (revision && !revision.receivedAt) { revision.receivedAt = Date.now(); revision.receivedNoticeId = ref.noticeId; changed = true }
        if (revision && args.confirm_version === versionOf(row) && (!revision.confirmedAt
          || parentVersion && revision.confirmedParentVersion !== parentVersion)) {
          revision.confirmedAt = Date.now(); revision.confirmedReceipt = receipt.receiptId; changed = true
        }
        if (row.expedite) { delete row.expedite; changed = true }
        if (continuous && !receipt.hadLiveChildren && hasLiveChildren(channel, row)) {
          receipt.hadLiveChildren = true
          changed = true
        }
        const details = continuous ? await this.readContinuousTask(channel, row, member, receipt, { full: args.full === true })
          : readResult(channel, row, member, receipt, { full: args.full === true })
        if (revision && parentVersion && details.replyPlan?.parentRequirementVersion === parentVersion
          && details.replyPlan.parentInstructionTruncated === false && !details.instructionTruncated
          && (revision.receivedParentVersion !== parentVersion || args.confirm_version === versionOf(row) && changed)) {
          acknowledgeReplyRequirement(channel, row, parentVersion, args.confirm_version === versionOf(row))
          changed = true
        }
        if (revision) details.changeState = deliveryState(revision)
        const summaryIds = details.discussions?.filter(item => item.status === 'completed').map(item => item.id)
        if (summaryIds && summaryIds.length !== (receipt.discussionSummaryIds?.length ?? 0)) {
          receipt.discussionSummaryIds = summaryIds
          changed = true
        }
        readDetails = details
        readPeerModels = canReadPeerProfiles(channel, row, member)
        return changed
      }
      if (!claim.read || !receipt?.receiptId || receipt.turn !== entry.turn || receipt.sessionId !== exec.agent.id) throw new Error('先用 channel_read 领取此任务')
      const change = latestChange(row)
      if (receipt.readVersion !== versionOf(row) || (args.task_version ?? 1) !== versionOf(row)
        || change && !change.confirmedAt || row.parentRequirementVersion && change?.confirmedParentVersion !== row.parentRequirementVersion) throw new Error(`原单已更新，请用 channel_read 重新核对并传 confirm_version=${versionOf(row)}，再按新要求提交 task_version=${versionOf(row)}`)
      if (continuous) {
        const submission = await this.submitContinuousTask(channel, row, member, receipt, name, args, exec, entry, guard)
        result = submission.changed ? actionResponse(submission.action) : '这项操作已记录。请用 channel_read 查看当前任务状态。'
        settled = Boolean(receipt.settledTool || (row.discussionId && name === 'channel_result'))
        return submission.changed
      }
      settled = true
      const filePlan = name === 'channel_result' ? prepareResultFilePlan(channel, args, entry) : null
      const submission = filePlan ? { ...args, files: filePlan.files } : args
      if (receipt.settledTool) {
        if (filePlan && !filePlan.files.length && receipt.inferredResultFile) submission.files = [receipt.inferredResultFile]
        if (!sameSubmission(channel, receipt, name, submission)) throw new Error('本次通知已用于不同的交付')
        return false
      }
      if (row.status !== 'delivering') throw new Error('任务已结束')
      if (filePlan) {
        const inferred = await this.copyResultFiles(channel, filePlan, submission.text, exec.signal, guard)
        if (inferred) receipt.inferredResultFile = inferred
      }
      settle(channel, row, member, receipt, name, submission)
    }, false, guard)
    if (name === 'channel_read') {
      if (readPeerModels && readDetails.members) {
        const loads = this.memberLoads(state)
        readDetails.members = (await this.readRosterModels(state, readDetails.members, exec.signal))
          .map(person => ({ ...person, introduction: person.introduction ?? null, load: loads[person.id] }))
        readDetails.dispatchAdvice = dispatchAdvice(state, readDetails)
      }
      guard()
      claim.read = true
      if (ref.leaderNoticeId) claim.readVersion = readDetails.taskVersion
      return JSON.stringify(readDetails)
    }
    claim.settled = settled
    this.schedule(ref.cwd, state)
    if (!entry.concluded && this.current(exec.agent) === entry && [...entry.claims.values()].every(c => c.settled || c.cancelled)) {
      entry.concluded = true
      exec.concludeTurn()
    }
    return result
  }
}

export default GroupModeService
