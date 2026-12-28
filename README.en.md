# DSH Group Mode

[简体中文](README.md)

Bring several DeepSeek Harness (DSH) sessions into one channel. Give the lead a goal to break down, or assign a task directly to a member. Members work in their own sessions. The channel keeps the request, discussion, handoffs and results together.

**Current source: `0.3.7-rc.23` · Works with DSH `0.4.0-rc.1` (`^0.4.0-rc.1`)** · [Changelog (Chinese)](./CHANGELOG.md) · [Code license and artwork credits](#license)

**Keep talking while work is in progress.** Ask the lead for a private status update or discuss an open task in the channel. Once you decide what to change, update the original task. Its history shows when the change was saved, received and confirmed.

![A test channel in Daylight showing messages, subtask progress and recent results in DSH.](./docs/preview.png)

## Installation and upgrades

Check your **DSH version** first. The plugin and DSH use different version numbers. An older plugin can load on the new host but fail to list channels. Keep your existing channels and upgrade the plugin in place.

| DSH host | Group Mode | Where to get it |
| --- | --- | --- |
| `0.4.0-rc.1` | `0.3.7-rc.23` candidate | [Download the rc.23 package](https://github.com/Carvyo/dsh-group-mode/releases/download/v0.3.7-rc.23/dsh-group-mode-0.3.7-rc.23.tgz) or pack the source as described below. |
| `0.4.0-alpha.1` | `0.3.7-rc.22` candidate | [Download the rc.22 package](https://github.com/Carvyo/dsh-group-mode/releases/download/v0.3.7-rc.22/dsh-group-mode-0.3.7-rc.22.tgz). |
| `0.3.0-rc.4` | `0.3.7-rc.15` candidate | Keep the previous candidate or pack [that source](https://github.com/Carvyo/dsh-group-mode/tree/3c16ccbe3bea9a166911b640e006e65a182f4b94). |
| `0.3.0-rc.2` | `0.3.7-rc.3` candidate | Keep the previous candidate or pack [that source](https://github.com/Carvyo/dsh-group-mode/tree/118b25c491ca6e5b9f5bf81914cdaa46b694c50b). |
| `0.3.0-rc.1` | `0.3.7-rc.2` candidate | Keep the previous candidate or pack [that source](https://github.com/Carvyo/dsh-group-mode/tree/48736b8fa70e2eaa34ec2f0616c2caf7229eb280). |
| `0.2.2-rc.5` | `0.3.5` | [Previous package](https://github.com/Carvyo/dsh-group-mode/releases/download/v0.3.5/dsh-group-mode-0.3.5.tgz) · [Previous instructions](https://github.com/Carvyo/dsh-group-mode/blob/v0.3.5/README.en.md) |

1. If you already have the candidate `.tgz`, skip to step 2. Otherwise obtain the source for the desired version, check the version in `package.json` and run the following command in that directory. No dependency installation or build is required. The ZIP itself is not the plugin package.

   ```sh
   npm pack --ignore-scripts
   ```

2. Pause or end any discussion and wait for active tasks, chats and background jobs to finish. In **Plugins → Add plugin → Install third-party plugin**, enter the absolute local path to `dsh-group-mode-0.3.7-rc.23.tgz`. Upgrade `dsh-group-mode` in place. Do not install it alongside the differently named `@local/dsh-group-mode`.
3. Fully quit and restart DSH once. For a Web deployment, restart the host process. Reloading the page alone does not update running agents. Reopen your existing channel; there is no need to recreate members or history.

If using [npm](https://www.npmjs.com/package/dsh-group-mode), check that the version you need is listed and matches your host. The default npm version can differ from this Git candidate. For the Web CLI, use `dsh plugin --profile web add <package@version-or-local-tarball-path>`.

## Daylight, Nightfall and local pictures

Open **Appearance** with the sliders in the channel header. The design follows the host by default. Choose Daylight, Nightfall or Classic, adjust message size and spacing, or hide illustrations. These preferences apply across groups in this browser.

- With **Follow layout**, Daylight uses a right panel on wide screens in the conversation layout. Nightfall shows progress above the composer. Click a step for its original task, a result for its source or a turn to find it in the current round. Manual placement is saved per channel. Existing layout, palette and background options remain available in channel settings.
- Press **Ctrl+K** or **⌘K** to find channels, members and messages in the current mode. Work also searches active task titles. Enter opens the first match. Escape clears the field. Quick find shows up to five tasks and eight messages. Use the Work search button for full filters.
- Under **Appearance → Custom images**, select, paste or drop a picture. Daylight and Nightfall have separate sidebar and wallpaper slots. Portraits follow the member in that channel across themes. You can also change a portrait from the member menu. Use a supported PNG, JPEG, WebP, AVIF or GIF up to 20 MiB and 50 megapixels.
- Under **Custom images → Portraits**, select a member and choose one of 20 illustrated AI characters. **Save locally** pins the portrait across model changes. Use **Use model** and save to resume automatic matching. The button says **Reset image** when a previous custom avatar takes priority or there is no match. Changing a portrait leaves the model, roles and permissions alone.
- Daylight and Nightfall use the model name recorded on the channel member. A known provider can supply a fallback for a default model. An unknown name falls back to initials. Existing local colors, glyphs and images take priority. Reordering members preserves their choices. Turn **Match avatars to models** off in Appearance to disable automatic matching. The 20 unofficial portraits were individually redrawn using character art from the [AI Gijinka gallery](https://genderswapai.com/zh-CN/ai-gijinka/gallery) as visual references. They work offline. Pinned characters follow artwork updates and keep their framing. Personal uploads stay unchanged.
- Drag or use the arrow keys to reposition, hold Shift for larger steps, zoom or adjust opacity. Wallpaper opacity is capped at 24%. Use **Full preview**, return to editing and **Save locally**. Closing the editor discards unsaved changes. Resetting all pictures and saving brings back previous avatars and the shared wallpaper.
- Pictures stay in this browser's IndexedDB for this site, workspace, channel and channel session. They are never attached to a message by the editor. Keep the originals. If storage is unavailable, **Apply once** lasts until reload. If another window saves first, reopen the editor before saving changes.

## Work, Seminar and Chat

Current-rule channels open in **Work**, with the existing task queue and permissions. **Seminar** reserves the last turn for a lead summary; a one-call seminar is a summary only. **Chat** lets members respond or pass. Choose a speaker, interject, pause, resume or end. Switching modes pauses the active discussion; switching channels or closing the page may leave it running. Existing work is independent. Restarting the host never resumes paid conversation automatically.

Each round allows 1–10 model calls (default 5), including passes, interruptions, errors and summaries. Each answer is capped at 768 output tokens, or 1,024 for a summary. Reported usage may be partial. Each mode keeps its last 200 messages in the channel workspace record. A speaker’s model receives roster names, its introduction and up to 16 recent same-mode entries (8,000 characters of conversation). A fresh topic excludes earlier context without erasing it. These calls have no tools, files, private chats or work transcript.

Pause or finish before choosing **Make task**. Review the exact text: confirming creates one normal work task for the current lead, regardless of mentions or broadcast settings. Work tasks can use tools under ordinary permissions.

## Create a group

1. Open **Channels → New group** (频道 → 新建小组) in the sidebar. Name the channel and select a workspace. To register a different folder, use the first option in the workspace menu (**＋ 添加工作区…**).
2. For each member, choose a role, pick a model, use an existing session from the selected workspace, or fork a session into an independent copy. A linked or forked member can be the lead, even if it is the only member.
3. Open **Advanced settings** for instructions, request handling, reasoning and permissions. In an empty channel you can optionally add instructions, introduce members or select a model using the setup shortcuts.
4. Check the recipient preview below the composer. Leading mentions assign work; multiple members plan together, while a broadcast creates separate tasks. Press `Enter` to send, or `Shift+Enter` or `Ctrl+Enter` to insert a line break.

## Choosing a role or session

The compact roster prefers the standard assistant and shows required model or source selectors immediately. In **Advanced settings**, expand **Which role or session should I choose?** to compare all available choices without changing the form.

- **Start fresh:** choose Standard for everyday work, Add by model to pick a particular model, or the channel member preset to use the default model. PTC combines tool calls in a program; Minimal emphasizes a persistent shell; Cordis is for developing DSH plugins and inspecting the host.
- **Start with history:** link an eligible session in the channel’s workspace to continue in the original conversation. Fork to explore another approach in a separate conversation. A fork copies conversation history, not workspace files.
- **Keep access separate:** the role controls tool behavior, the model produces the answer, and permissions govern allowed actions. Choose read-only permissions for a reviewer who should not edit files. The lead is a separate choice.

DSH's built-in Chat preset cannot call channel tools, so it is not offered as a member role. Remove an existing `chat` member and add it under another role; its original session is kept.

Channel files stay in the main directory of the local workspace's default environment. A cross-workspace fork uses the destination workspace's directory and environment. Joining with an existing session leaves its environment unchanged. New sessions follow the host's Agent Team defaults; its task board is separate from channel tasks.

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

- The expanded header shows all current members, including idle ones. The ring around a member’s avatar shows current context usage clockwise from the top. An empty track means zero usage, a dashed outline means unknown, and a solid warning color means full. Hover or focus the member to see the numbers. Open **Member activity** to see active and queued tasks, remaining context and last delivery. Missing readings appear as **Unknown**, not zero.
- The lead and plan coordinator can use member introductions, model information and workload to guide assignments. Keyword matches are hints, not capability tests. Recommendations do not override explicit mentions or reassign work automatically.
- **Still thinking** is informational. For **Stopped without delivery**, inspect the member's chat and existing output before choosing **Check and resume**. If a notice never reached the inbox, resolve the cause and use **Resend task** on the original card. Conflicting evidence blocks recovery.
- In a Work task, open **Show discussion turns** and choose **Resume discussion at this turn** on the last turn you cancelled. Completed turns are preserved. If you cancelled the entire designated-reply task, resume the parent first, then the pending turn or the reporting task. Start a new task if the parent has already closed.
- Transferring an ordinary discussion moves the remaining turns and summary to the new organizer. Keep the original lead until a designated discussion starts and the designated reporter until delivery. The reporter must read and confirm any new parent requirements. Instructions given directly to the reporter are preserved. When both tasks change, the reporter receives the complete revised parent requirements and current reply instructions. Pending replies need fresh confirmation after an upgrade if the old receipt cannot establish full delivery.
- If a reply was already published, wait for other subtasks to finish. Select **Close with existing reply** on the paused organizing task. If it says **Review existing reply**, compare the current instructions and the published answer before confirming. Closing preserves the answer without sending it again. Create a new task if you need additional work.
- In automatic mode, unresolved blocked-task notices go to the new lead on a lead change. The new lead must read the current task before handing it over. Old notices expire. Switching to **Ask me** turns eligible unresolved notices into questions. Those questions wait for your answer even if you switch back.
- Upgrading alone does not replay alerts already read by a former lead. If an older version missed a handoff, use the task card to transfer the work or check progress and retry. Legacy channels support retrying paused subtasks in the original delegation chain.
- Pausing or cancelling cannot undo external actions. Before retrying, check whether the member already sent, committed or published something.

## Assign and track work

- **Assign one member.** Start a message with a mention. Type `@` to filter the member list or choose a shortcut below the composer. Mentions are highlighted. Press `Backspace` immediately after a mention to remove it in one step. The channel lead handles requests without a mention.
- **Split work among members.** Mention several members at the start of a message. They propose a division of work in order, then carry out the agreed plan in parallel or in sequence. Subtask results and files can pass to a designated member for a summary in the channel.
- **Send to everyone.** Choose `@全体成员` from the member list or shortcuts to send one message to everyone. Turn on 全员投递 to send subsequent messages in that channel to everyone until you turn it off. Each current member gets a separate task.
- **Track tasks and handoffs.** The channel timeline shows who received each assignment and what they were asked to do. Expand the task tree to see the original request, subtasks, timing, blockers, and handoffs. Open task history to review completed work. A link at the top of a member's session takes you back to the corresponding channel task.
- **Answer questions and review discussions.** In the mode that asks for your input, answer directly in the task card. In automatic mode, members can proceed on their own or ask the lead to take over. The lead can also start a five-turn discussion between two members. Read the transcript in task details and the final response in the channel timeline.
- **Share files.** Paste or upload attachments, or reference existing workspace files. Members can submit files they created during a task or point to files already in the workspace. Supported images appear as thumbnails that open at full size.

- **Channel settings.** Channel rules appear first, with explanations for both request-handling modes. The member list starts collapsed and scrolls within its own panel when expanded.
- **Reading and copying.** Common Markdown headings, lists, quotes, links and code blocks render without loading remote images or executing HTML. Copy plain text, raw Markdown or individual code blocks. Long messages fold until expanded; source jumps reveal them automatically.
- **Attachments.** Drop local files in the channel to stage them, then send manually. No folders. Upload at most 12 files, 20 MiB each and 50 MiB total. Files and workspace references together are limited to 24 items.
- **People.** Right-click an active member’s avatar to mention them or open their chat. Member overview shows settings, tasks, context use and recent delivery in one place. For linked chats, check current settings in the original session.
- **Reminders.** Open a completed task, question or pending confirmation from its reminder. Dismissing the reminder does not answer or approve anything.
- **Deleted member chat.** Permanent deletion removes the member from the active roster, including on recovery. Select **Fill vacancy** or dismiss the notice. If the lead is gone, explicitly pick another lead or fill the lead vacancy. A new member does not inherit old tasks or private chats. Channel history remains; transfer eligible paused work or cancel and reassign. Archiving is not deletion.
- **Organize.** Drag to reorder members or use Alt+Up/Down. The member menu lets you choose text, emoji, color or a small local photo. Pin and reorder channels from the channel menu; collapse workspaces by their headings. Browser-local presentation does not change assignments or leadership.
- **Batch member settings.** Review model, reasoning and permission changes before saving. Permission changes require an extra confirmation. Busy members apply saved changes after their turn. Check individual application failures in the roster.
- **History and results.** Filter archived tasks by member, recent activity and outcome, or browse public deliveries, open files and jump to their source tasks or messages.
- **Reading.** The channel list separates unread messages from questions awaiting your answer. Initial history and your own messages do not count. Scroll up to read without being pulled back, then jump to the latest message. Read cursors are stored locally without message text.
- **Drafts.** Unsent composer text survives channel and private chat switches in the current window. Opt into plain-text browser storage per channel under Channel appearance → Composer to restore it on the same site after restart. Turning this off deletes the stored copy. No attachments, file references, private notes or quote dialog text are saved.
- **Search.** Use the magnifier to filter public messages by keyword, author or type. Select a result to jump to its source. Private chats and attachment contents are not searched.
- **Quote and reply.** Right-click a message or use its reply button. Discuss an open task with the lead or create a new task. Quoted text is limited to 1,200 characters; quoted mentions and files are not forwarded as assignments or attachments. Use the task card to answer a question.
- **Redacted diagnostics.** In Settings and members, review a snapshot of local counts and states, then copy it or export JSON. Update snapshot recalculates from the current screen. Missing channels and list errors offer limited reports. Names, IDs, paths, model configuration, messages and raw errors are excluded. Nothing is uploaded automatically. Share only the reviewed report, not a full screenshot.
- **New member.** Choose Add member → New member, enter a name and select a preset or a model. No existing chat is required.
- **Replace member.** From the member menu or roster, create a new session, link one or make an immediate copy. The original member leaves only once the new session is ready. Chats and historical task ownership stay intact; introductions are not transferred. Wait for the member to be idle and finish related tasks and discussions first. Replacing the lead requires all tasks to be closed and transfers leadership automatically.
- **Missing source channel record.** Confirm a session-only fork to copy the existing conversation without appending the old channel's public messages. Alternatively, cancel and restore the record before retrying. Deferred forks offer this choice under Settings and members.
- **Members still claimed.** Once the old channel session is permanently deleted, link its idle members again without deleting workspace files. If only the directory is missing, open the old channel and restore the backup or confirm archiving the broken entry. All channels in a workspace share `.dsh-group`.
- **Session still in use.** DSH `0.4.0-rc.1` can hold a write lock on a regular session. A failed deletion does not mark that member as missing. Stop related work and retry once the host releases the session. Do not delete session or channel files by hand.
- **Channel menu.** Right-click a channel, click **⋯** or focus its name and press Shift+F10 to rename it, add members, open settings or disband the group. Renaming preserves history, tasks and linked, forked or customized member titles.
- **Remove a channel.** Finish or cancel open tasks and pending forks, then wait for idle members. Choose **Disband group (remove channel)** in the menu or settings and confirm the name and workspace. Only the channel entry is archived. Member chats remain available and can join other channels. The record stays at `.dsh-group/channels/<id>.json.removed`; attachments and discussion files are unchanged. Removal cannot be undone in the plugin, even by unarchiving the entry.
- **Channel appearance.** Expand the appearance panel to change the conversation layout, task panel position, colors and background, or composer height. Drag to adjust the message width.
- **Composer.** The composer grows as text wraps. You can lock its height in the channel appearance settings.

### Try a shared task

Create a group with members named **Docs**, **QA**, and **Lead**, then send this message.

> @Docs @QA Please review the README in parallel. Docs, check whether the installation instructions are clear. QA, try the installation steps. Once both reviews are complete, have Lead post a summary of the issues and suggested fixes.

## Member profiles

Members can read their own introduction when claiming a task. The lead and the member confirming a plan can also see the team’s introductions, models, reasoning levels, and context windows in tokens.

Available models and reasoning levels come from the current DSH model catalog. For example, members using DeepSeek-V4.1-Flash can choose `off`, `low`, `high` or `max` when offered by the current connection.

## Data and permissions

Private notes are not automatically posted to the channel. The model can still see private and task messages in the same session and may repeat information in its replies. Use a fresh, separate session when you need to keep contexts apart.

The plugin stores channel data under `.dsh-group/channels/`, attachments under `.dsh-group/attachments/`, and discussion transcripts under `.dsh-group/discussion-turns/` in the selected workspace. References to existing workspace files leave those files in place. DSH manages member sessions. Under channel settings, choose whether to link an existing session directly or create a fork. Direct linking uses the same session, not a copy: the original session must be in the channel's workspace, already used, idle, unarchived, and not a member of another channel. Removing the member does not delete that session. Use a fork if you want subsequent channel work to remain separate. Task context is sent to the member's configured model, and file access follows DSH permissions.

Exclude `.dsh-group/` from version control. The plugin enables DSH's browser sidebar tab; you can disable it in plugin settings. Browser and workspace file actions remain in the sidebar.

This candidate was tested on Windows with an isolated DSH Web host, a test model and headless Edge, including the built-in Chat preset's restriction and the default Computer Use tool. Real model behavior, macOS and Linux were not covered by those tests. Some controls are in Chinese only. Computer Use defaults follow DSH and remain subject to its application grants and system-input settings; the plugin does not override its global switch.

## Feedback

Open a [GitHub issue](https://github.com/Carvyo/dsh-group-mode/issues) with the DSH and plugin versions, the steps to reproduce the issue, and what happened.

## License

The plugin code uses the [MIT License](LICENSE). Carvyo used AI to redraw 20 unofficial portraits as square close-ups, adapting the framing and details and converting the results to 256 px WebP. The original creators retain their rights to the designs and artwork, including the characters visible in screenshots. The code license grants no rights to third-party art.

- **DeepSeek** was designed by 上善无形. The portrait draws on [ZipZipPipe’s illustration](https://www.bilibili.com/opus/1233069202138464289) and [maid outfit turnaround](https://www.bilibili.com/opus/1238267551429951496). This adaptation uses [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Credit the creators, link the license, indicate changes, use it only for noncommercial purposes and share adaptations under the same license.
- **Additional references** include artwork and community designs shared by ZipZipPipe in [set one](https://www.bilibili.com/opus/1233069202138464289), [set two](https://www.bilibili.com/opus/1236803362705375305), [costume sheets](https://www.bilibili.com/opus/1238267551429951496), [dragon character sheets](https://www.bilibili.com/opus/1238613841710940181), [Hunyuan](https://www.bilibili.com/opus/1242184338245681157) and [JEV](https://www.bilibili.com/opus/1253808555541135367). See the [AI Gijinka gallery](https://genderswapai.com/zh-CN/ai-gijinka/gallery) for individual versions.
- **Doubao** draws on the [app icon](https://apps.apple.com/cn/app/id6459478672) and [Gender Swap AI’s character sheet](https://genderswapai.com/zh-CN/ai-gijinka/doubao).

Terms for other characters vary by source. Check with the relevant rights holders before redistribution or commercial use.
