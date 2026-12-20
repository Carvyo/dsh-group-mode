# DSH Group Mode

[简体中文](README.md)

Bring several DeepSeek Harness (DSH) sessions into one channel. Give the lead a goal to break down, or assign a task directly to a member. Members work in their own sessions. The channel keeps the request, discussion, handoffs and results together.

**Current source: `0.3.7-rc.5` · Requires DSH `0.3.0-rc.4`** · [Changelog (Chinese)](./CHANGELOG.md) · [MIT](./LICENSE)

**Keep talking while work is in progress.** Ask the lead for a private status update or discuss an open task in the channel. Once you decide what to change, update the original task. Its history shows when the change was saved, received and confirmed.

![The lead answers a question while waiting for a subtask. The task card shows the original request and the member's confirmation of version 2.](./docs/preview.png)

## Installation and upgrades

Check your **DSH version** first. The plugin and DSH use different version numbers. The manifest pins the host version because tool registration, session events and inbox behavior affect delivery.

| DSH host | Group Mode | Where to get it |
| --- | --- | --- |
| `0.3.0-rc.4` | `0.3.7-rc.5` candidate | Pack this repository as described below. |
| `0.3.0-rc.2` | `0.3.7-rc.3` candidate | Keep the previous candidate or pack [that source](https://github.com/Carvyo/dsh-group-mode/tree/118b25c491ca6e5b9f5bf81914cdaa46b694c50b). |
| `0.3.0-rc.1` | `0.3.7-rc.2` candidate | Keep the previous candidate or pack [that source](https://github.com/Carvyo/dsh-group-mode/tree/48736b8fa70e2eaa34ec2f0616c2caf7229eb280). |
| `0.2.2-rc.5` | `0.3.5` | [Previous package](https://github.com/Carvyo/dsh-group-mode/releases/download/v0.3.5/dsh-group-mode-0.3.5.tgz) · [Previous instructions](https://github.com/Carvyo/dsh-group-mode/blob/v0.3.5/README.en.md) |

1. If you already have the candidate `.tgz`, skip to step 2. Otherwise [download the source ZIP](https://github.com/Carvyo/dsh-group-mode/archive/refs/heads/main.zip), extract it and run the following command in the directory containing `package.json`. No dependency installation or build is required. The ZIP itself is not the plugin package.

   ```sh
   npm pack --ignore-scripts
   ```

2. Wait for active tasks, chats and background jobs to finish. In **Plugins → Add plugin → Install third-party plugin**, enter the absolute local path to `dsh-group-mode-0.3.7-rc.5.tgz`. Upgrade `dsh-group-mode` in place. Do not install it alongside the differently named `@local/dsh-group-mode`.
3. Fully quit and restart DSH once. For a Web deployment, restart the host process. Reloading the page alone does not update running agents. Reopen your existing channel; there is no need to recreate members or history.

If using [npm](https://www.npmjs.com/package/dsh-group-mode), check that the version you need is listed and matches your host. The default npm version can differ from this Git candidate. For the Web CLI, use `dsh plugin --profile web add <package@version-or-local-tarball-path>`.

## Create a group

1. Open **Channels → New group** (频道 → 新建小组) in the sidebar. Name the channel and select a workspace. To register a different folder, use the first option in the workspace menu (**＋ 添加工作区…**).
2. For each member, choose a role, pick a model, use an existing session from the selected workspace, or fork a session into an independent copy. A linked or forked member can be the lead, even if it is the only member.
3. Send a request in the channel. Press `Enter` to send, or `Shift+Enter` or `Ctrl+Enter` to insert a line break. Select a member's name to open their session, edit their profile, or change how they run tasks.

## Choosing a role or session

Changing a member’s selection shows an explanation and example for that member. Expand **Which role or session should I choose?** to compare all available choices without changing the form.

- **Start fresh:** choose Standard for everyday work, Add by model to pick a particular model, or the channel member preset to use the default model. PTC combines tool calls in a program; Minimal emphasizes a persistent shell; Cordis is for developing DSH plugins and inspecting the host.
- **Start with history:** link an eligible session in the channel’s workspace to continue in the original conversation. Fork to explore another approach in a separate conversation. A fork copies conversation history, not workspace files.
- **Keep access separate:** the role controls tool behavior, the model produces the answer, and permissions govern allowed actions. Choose read-only permissions for a reviewer who should not edit files. The lead is a separate choice.

DSH `0.3.0-rc.4`'s built-in Chat preset allows only web search and fetch and cannot call channel tools, so it is not offered as a member role. Remove an existing `chat` member and add it under another role; its original session is kept.

## Discuss a task or change the requirements?

| What you want | Where to go | Effect |
| --- | --- | --- |
| Check progress or explore an idea privately | Chat with the lead | The current lead can check open work across turns without waking the assignee or resending the parent task. |
| Ask a public question | Task card → **Continue discussion** | The lead's reply stays with the original task. No new assignment or change to the requirements. |
| Change the work | Assignee's task card → **Update task** → **Apply update** | Add to or replace the requirements. The task ID, owner and original instructions are preserved. Stale results cannot close the updated task. |
| Give one member private context | Member menu → **Private note** | Steer a running turn or send a regular private message when idle. This does not create a formal revision. |
| Start separate work | Main channel composer | Create a new request, routed by mentions or to the lead. |

For example, ask the lead, “Should we test narrow windows too?” Once you decide, use **Add requirements** on the QA task: “Also test at 680 px and make sure the last member can scroll into view.” **Replace requirements** instead replaces the current instructions. Revisions are visible in task details, so leave out private information.

**Saved** means the channel recorded the change. **Received** means it reached the member's session or was read there. **Confirmed** means the member acknowledged that version, not that the work is done. Updates do not bypass approvals, outstanding questions or dependencies.

Only the current lead has cross-turn management tools. Give explicit instructions to change, pause or cancel a specific task, resume a task paused by the lead, or reorder queued work. A lead cannot release a user pause. The model interprets natural-language instructions; there is no separate human approval dialog for dispatch. If you are still deciding, say “Discuss only; don't change the task.”

## Workload and recovery

- The expanded header shows all current members, including idle ones. The avatar border reflects current context usage, not lifetime token consumption. Open **Member activity** to see active and queued tasks, remaining context and last delivery. Missing readings appear as **Unknown**, not zero.
- The lead and plan coordinator can use member introductions, model information and workload to guide assignments. Keyword matches are hints, not capability tests. Recommendations do not override explicit mentions or reassign work automatically.
- **Still thinking** is informational. For **Stopped without delivery**, inspect the member's chat and existing output before choosing **Check and resume**. If a notice never reached the inbox, resolve the cause and use **Resend task** on the original card. Conflicting evidence blocks recovery.
- Pausing or cancelling cannot undo external actions. Before retrying, check whether the member already sent, committed or published something.

## Assign and track work

- **Assign one member.** Start a message with a mention. Type `@` to filter the member list or choose a shortcut below the composer. Mentions are highlighted. Press `Backspace` immediately after a mention to remove it in one step. The channel lead handles requests without a mention.
- **Split work among members.** Mention several members at the start of a message. They propose a division of work in order, then carry out the agreed plan in parallel or in sequence. Subtask results and files can pass to a designated member for a summary in the channel.
- **Send to everyone.** Choose `@全体成员` from the member list or shortcuts to send one message to everyone. Turn on 全员投递 to send subsequent messages in that channel to everyone until you turn it off. Each current member gets a separate task.
- **Track tasks and handoffs.** The channel timeline shows who received each assignment and what they were asked to do. Expand the task tree to see the original request, subtasks, timing, blockers, and handoffs. Open task history to review completed work. A link at the top of a member's session takes you back to the corresponding channel task.
- **Answer questions and review discussions.** In the mode that asks for your input, answer directly in the task card. In automatic mode, members can proceed on their own or ask the lead to take over. The lead can also start a five-turn discussion between two members. Read the transcript in task details and the final response in the channel timeline.
- **Share files.** Paste or upload attachments, or reference existing workspace files. Members can submit files they created during a task or point to files already in the workspace. Supported images appear as thumbnails that open at full size.

- **Channel settings.** Channel rules appear first, with explanations for both request-handling modes. The member list starts collapsed and scrolls within its own panel when expanded.
- **Remove a channel.** Finish or cancel open tasks and pending forks, then wait for idle members. Choose **Settings and members → Remove channel** and confirm the name. Only the channel entry is archived. Member chats remain available and can join other channels. The record stays at `.dsh-group/channels/<id>.json.removed`; attachments and discussion files are unchanged. Removal cannot be undone in the plugin, even by unarchiving the entry.
- **Channel appearance.** Expand the appearance panel to change the conversation layout, task panel position, colors and background, or composer height. Drag to adjust the message width.
- **Composer.** The composer grows as text wraps. You can lock its height in the channel appearance settings.

### Try a shared task

Create a group with members named **Docs**, **QA**, and **Lead**, then send this message.

> @Docs @QA Please review the README in parallel. Docs, check whether the installation instructions are clear. QA, try the installation steps. Once both reviews are complete, have Lead post a summary of the issues and suggested fixes.

## Member profiles

Members can read their own introduction when claiming a task. The lead and the member confirming a plan can also see the team’s introductions, models, reasoning levels, and context windows in tokens.

Available models and reasoning levels come from the current DSH model catalog. In DSH `0.3.0-rc.4`, DeepSeek-V4.1-Flash offers `off`, `low`, `high` and `max`; you can choose a different level for each member.

## Data and permissions

Private notes are not automatically posted to the channel. The model can still see private and task messages in the same session and may repeat information in its replies. Use a fresh, separate session when you need to keep contexts apart.

The plugin stores channel data under `.dsh-group/channels/`, attachments under `.dsh-group/attachments/`, and discussion transcripts under `.dsh-group/discussion-turns/` in the selected workspace. References to existing workspace files leave those files in place. DSH manages member sessions. Under channel settings, choose whether to link an existing session directly or create a fork. Direct linking uses the same session, not a copy: the original session must be in the channel's workspace, already used, idle, unarchived, and not a member of another channel. Removing the member does not delete that session. Use a fork if you want subsequent channel work to remain separate. Task context is sent to the member's configured model, and file access follows DSH permissions.

Exclude `.dsh-group/` from version control. The plugin enables DSH's browser sidebar tab; you can disable it in plugin settings. Browser and workspace file actions remain in the sidebar.

This candidate was tested on Windows with an isolated DSH Web host, a test model and headless Edge, including the built-in Chat preset's restriction and the default Computer Use tool. Real model behavior, macOS and Linux were not covered by those tests. Some controls are in Chinese only. Computer Use defaults follow DSH and remain subject to its application grants and system-input settings; the plugin does not override its global switch.

## Feedback

Open a [GitHub issue](https://github.com/Carvyo/dsh-group-mode/issues) with the DSH and plugin versions, the steps to reproduce the issue, and what happened.

## License

[MIT](LICENSE).
