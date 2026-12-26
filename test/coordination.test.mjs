import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import {
  ancestorProblem, hasLiveChildren, makeChannel, post, publishedReplyStatus, refreshTaskActions,
  replyOrganizer, restoreProblem, task, transferProblem,
} from '../channel.js'

function scene(body = '核对材料') {
  const id = randomUUID()
  const channel = makeChannel(id, {
    sessionId: 'session-' + id, cwd: process.cwd(), name: '交叉检查',
    members: ['组长', '甲', '乙', '丙'].map(name => ({ name, preset: 'standard' })),
  })
  for (const member of channel.members) member.ready = true
  const { message, tasks: [root] } = post(channel, { id: randomUUID(), text: body })
  const [, a, b, c] = channel.members
  const child = (owner, parent = root) => task(channel, owner, message, message.id, parent.id)
  return { channel, message, root, a, b, c, child }
}

function cancel(row) {
  row.status = 'cancelled'
  row.cancellation = { by: { kind: 'user' } }
}

test('指定汇报在首棒前绑定组织任务，兼容尚未写入组织单 ID 的旧记录', () => {
  const { channel, root, message, c } = scene('请进行讨论，最后让丙汇报给我')
  const plan = channel.replyPlans[message.id]
  assert.equal(plan.parentTaskId, root.id)
  assert.equal(plan.memberId, c.id)
  refreshTaskActions(channel)
  assert.equal(channel.taskActions.keepLeader, true)
  assert.deepEqual(channel.taskActions.requiredMembers, [root.memberId, c.id])
  assert.ok(transferProblem(channel, root))
  delete plan.parentTaskId
  assert.equal(replyOrganizer(channel, root), true)
  assert.ok(transferProblem(channel, root))
  const again = post(channel, { id: message.id, text: message.text })
  assert.equal(again.duplicate, true)
  assert.equal(channel.tasks.length, 1)
})

test('普通接手人可以移交，指定回复、讨论棒次和任务树不能单独移交', () => {
  const { channel, root, a, child } = scene()
  const protectedTasks = ['replyDiscussionId', 'discussionId', 'treeRootId'].map(key => {
    const row = child(a)
    row[key] = randomUUID()
    return row
  })
  assert.equal(refreshTaskActions(channel), true)
  assert.deepEqual(channel.taskActions.transfer, [root.id])
  for (const row of protectedTasks) assert.ok(transferProblem(channel, row))
  assert.equal(refreshTaskActions(channel), false)
})

test('已关闭、移交、缺失或成环的上级都不能放行孙任务', () => {
  const { channel, root, a, b, child } = scene()
  const middle = child(a), last = child(b, middle)
  cancel(last)
  assert.equal(restoreProblem(channel, last), undefined)
  for (const status of ['done', 'completed', 'cancelled', 'delegated']) {
    root.status = status
    refreshTaskActions(channel)
    assert.deepEqual(channel.taskActions.restore, [])
    assert.ok(restoreProblem(channel, last))
    assert.ok(transferProblem(channel, middle))
  }
  root.status = 'queued'
  root.parentId = last.id
  assert.ok(ancestorProblem(channel, last))
  root.parentId = randomUUID()
  assert.ok(ancestorProblem(channel, last))
})

test('旧规则只允许沿可核实的转派链重发，不跨需求、错单、结案或绕过新版移交', () => {
  const { channel, root, a, b, child } = scene()
  channel.rulesVersion = 2
  const middle = child(a), last = child(b, middle)
  for (const [parent, next] of [[root, middle], [middle, last]]) {
    next.sourceId = randomUUID()
    Object.assign(parent, { childTaskId: next.id, assignmentId: next.sourceId, status: 'delegated' })
  }
  last.status = 'paused'
  const byId = new Map(channel.tasks.map(row => [row.id, row]))
  assert.equal(ancestorProblem(channel, middle), undefined)
  assert.equal(ancestorProblem(channel, last, byId), undefined)
  for (const key of ['childTaskId', 'assignmentId', 'requestId']) {
    const old = middle[key]
    middle[key] = randomUUID()
    assert.ok(ancestorProblem(channel, last))
    middle[key] = old
  }
  for (const status of ['cancelled', 'done', 'completed']) {
    root.status = status
    assert.ok(ancestorProblem(channel, last))
  }
  root.status = 'delegated'
  root.parentId = last.id
  assert.ok(ancestorProblem(channel, last))
  root.parentId = null
  channel.rulesVersion = 3
  assert.ok(ancestorProblem(channel, last))
  channel.rulesVersion = 2
  delete middle.assignmentId
  delete last.sourceId
  assert.ok(ancestorProblem(channel, last))
})

test('移交链只等待仍有工作在做的下级', () => {
  const { channel, root, a, b, child } = scene()
  const middle = child(a), last = child(b, middle)
  middle.status = 'delegated'
  assert.equal(hasLiveChildren(channel, root), true)
  last.status = 'done'
  assert.equal(hasLiveChildren(channel, root), false)
  last.status = 'cancelled'
  assert.equal(hasLiveChildren(channel, root), false)
})

test('恢复只对当前末棒开放，缺少参与人、非用户撤单或重复恢复均拒绝', () => {
  const { channel, root, a, b, child } = scene()
  const earlier = child(a), last = child(b), id = randomUUID()
  const turns = [earlier, last].map((row, i) => {
    cancel(row)
    Object.assign(row, { discussionId: id, discussionTurn: i + 1 })
    return { taskId: row.id, number: i + 1, memberId: row.memberId, status: 'cancelled' }
  })
  channel.discussions.push({ id, taskId: root.id, participants: [a, b], status: 'cancelled', turns })
  refreshTaskActions(channel)
  assert.deepEqual(channel.taskActions.restore, [last.id])
  a.removedAt = Date.now()
  assert.ok(restoreProblem(channel, last))
  delete a.removedAt
  last.cancellation.by.kind = 'leader'
  assert.ok(restoreProblem(channel, last))
  last.cancellation.by.kind = 'user'
  last.cancellation.resumedAt = Date.now()
  refreshTaskActions(channel)
  assert.deepEqual(channel.taskActions.restore, [])
})

test('换组长后继续保护原组织人，讨论结束先放开发言人，交付后解除其余限制', () => {
  const { channel, message, root, a, b, c } = scene('请进行讨论，最后让丙汇报给我')
  const plan = channel.replyPlans[message.id]
  plan.discussionId = randomUUID()
  const discussion = { id: plan.discussionId, taskId: root.id, participants: [a, b], status: 'running' }
  channel.discussions.push(discussion)
  channel.leaderId = b.id
  refreshTaskActions(channel)
  assert.equal(channel.taskActions.keepLeader, false)
  assert.deepEqual(new Set(channel.taskActions.requiredMembers), new Set([root.memberId, a.id, b.id, c.id]))
  discussion.status = 'completed'
  refreshTaskActions(channel)
  assert.deepEqual(channel.taskActions.requiredMembers, [root.memberId, c.id])
  plan.resultId = randomUUID()
  refreshTaskActions(channel)
  assert.deepEqual(channel.taskActions.requiredMembers, [])
})

function publishedScene() {
  const { channel, message, root, a, c, child } = scene('请进行讨论，最后让丙汇报给我')
  const plan = channel.replyPlans[message.id]
  const reply = child(c)
  const result = { id: randomUUID(), kind: 'result', taskId: reply.id, replyTo: message.id,
    author: { kind: 'member', id: c.id }, at: 45, text: '已交付' }
  const discussion = { id: randomUUID(), taskId: root.id, status: 'completed', replyMemberId: c.id,
    replyTaskId: reply.id, replyResultId: result.id }
  channel.discussions.push(discussion)
  channel.messages.push(result)
  Object.assign(plan, { taskId: reply.id, discussionId: discussion.id, resultId: result.id })
  Object.assign(reply, { at: 40, status: 'done', resultId: result.id, replyDiscussionId: discussion.id })
  root.status = 'paused'
  return { channel, root, reply, plan, discussion, result, a, child, check: () => publishedReplyStatus(channel, root) }
}

test('无待核对答复的旧频道无需仅为新增按钮重写任务清单', () => {
  const { channel, root } = scene()
  channel.taskActions = { transfer: [root.id], restore: [], requiredMembers: [], keepLeader: false }
  assert.equal(refreshTaskActions(channel), false)
})

test('仅在所有分支结束后展示指定回复结案入口，交付记录错配时禁止结案', () => {
  const { channel, root, reply, plan, discussion, result, a, child, check } = publishedScene()
  assert.equal(check(), 'verified')
  assert.equal(publishedReplyStatus(channel, reply), undefined)
  refreshTaskActions(channel)
  assert.equal(channel.taskActions.published[root.id], 'verified')
  const extra = child(a)
  refreshTaskActions(channel)
  assert.equal(channel.taskActions.published, undefined)
  extra.status = 'done'
  for (const [target, field] of [[plan, 'resultId'], [discussion, 'replyMemberId'], [discussion, 'taskId'],
    [discussion, 'replyTaskId'], [reply, 'parentId'], [reply, 'replyDiscussionId'], [reply, 'requestId'],
    [reply, 'resultId'], [result, 'taskId'], [result, 'replyTo'], [result.author, 'id']]) {
    const old = target[field]
    target[field] = randomUUID()
    assert.equal(check(), 'invalid', field)
    target[field] = old
  }
  assert.equal(check(), 'verified')
})

test('旧版只接受可证实的会前确认，晚确认、不同版本或其他讨论需用户核对', () => {
  const { root, reply, plan, discussion, check } = publishedScene()
  const revision = { action: 'replace', version: 2, at: 10, confirmedAt: 20, confirmedReceipt: randomUUID() }
  root.revisions = [revision, { action: 'pause', version: 3 }]
  assert.equal(check(), 'review')
  const action = { tool: 'channel_discuss', discussionId: discussion.id, replyMemberId: plan.memberId, at: 30 }
  root.receipts.push({ receiptId: revision.confirmedReceipt, readVersion: 2, actions: [action] })
  assert.equal(check(), 'verified')
  for (const [target, key, value] of [[revision, 'confirmedAt', 31], [revision, 'at', null], [action, 'at', 41],
    [root.receipts[0], 'readVersion', 1], [reply, 'goal', '旧要求'], [action, 'discussionId', randomUUID()]]) {
    const old = target[key]
    target[key] = value
    assert.equal(check(), 'review', key)
    target[key] = old
  }
})

test('已答复的改版组织任务要有对应的双向版本凭据才能直接结案', () => {
  const { root, reply, plan, check } = publishedScene()
  root.revisions = [{ action: 'append', version: 2, confirmedAt: 25 }]
  const edit = { action: 'replace', version: 3, confirmedAt: 25 }
  reply.revisions = [edit, { action: 'resume', version: 4 }]
  reply.parentRequirementVersion = plan.resultRequirementVersion = 2
  assert.equal(check(), 'review')
  edit.receivedParentVersion = 2
  assert.equal(check(), 'review')
  edit.confirmedParentVersion = 2
  assert.equal(check(), 'verified')
  plan.resultRequirementVersion = 1
  assert.equal(check(), 'review')
})

test('指定流程撤单后先恢复组织任务，再恢复指定回复', () => {
  const { channel, message, root, c, child } = scene('请进行讨论，最后让丙汇报给我')
  const reply = child(c)
  reply.replyDiscussionId = randomUUID()
  Object.assign(channel.replyPlans[message.id], { taskId: reply.id, discussionId: reply.replyDiscussionId })
  channel.discussions.push({ id: reply.replyDiscussionId, taskId: root.id, status: 'completed' })
  cancel(root)
  cancel(reply)
  refreshTaskActions(channel)
  assert.deepEqual(channel.taskActions.restore, [root.id])
  root.status = 'paused'
  refreshTaskActions(channel)
  assert.deepEqual(channel.taskActions.restore, [reply.id])
  channel.replyPlans[message.id].resultId = randomUUID()
  refreshTaskActions(channel)
  assert.deepEqual(channel.taskActions.restore, [])
})
