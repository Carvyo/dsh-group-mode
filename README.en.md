# DSH Group Mode

[简体中文](README.md)

Organize work across DSH sessions with group-chat channels and task tickets. Even if you only have a rough goal, tell the lead what you want and have them break it into tasks, assign the work, and bring the results back to you.

Create a channel in a workspace, assign work to a channel lead or individual members, track subtasks and handoffs, and collect results and files in the channel. Each member has a separate DSH session with its own model, reasoning level, and workspace permissions.

[Changelog (Chinese)](./CHANGELOG.md) · [Release notes](https://github.com/Carvyo/dsh-group-mode/releases/tag/v0.3.3)

## Installation and upgrades

Version `0.3.3` supports DSH `0.2.2-rc.5`. A fresh installation and an in-place upgrade from the GitHub `rc.17` preview were tested on Windows with DSH Web.

1. [Download dsh-group-mode-0.3.3.tgz](https://github.com/Carvyo/dsh-group-mode/releases/download/v0.3.3/dsh-group-mode-0.3.3.tgz).
2. In DSH, open **Plugins → Add plugin → Install third-party plugin**. Enter the absolute path to the downloaded file in **Package name or address**. Restart DSH after installation.
3. In the sidebar, open **New session** and choose the group option (**新建小组**).

To upgrade the GitHub version, install the archive over the existing installation and restart DSH. If you installed the @local/dsh-group-mode test build, use a local upgrade package with the same package name.

## Create a group

1. Name the channel and select a workspace. To register a different folder, use the first option in the workspace menu (**＋ 添加工作区…**).
2. Add members and choose a lead. You can use existing DSH roles or create members by choosing a name and model. Use the channel description to share project context, working rules, or the expected output format.
3. Send a request in the channel. Press `Enter` to send, or `Shift+Enter` or `Ctrl+Enter` to insert a line break. Select a member's name to open their session, edit their profile, or change how they run tasks.

## Assign and track work

- **Assign one member.** Start a message with a mention. Type `@` to filter the member list or choose a shortcut below the composer. Mentions are highlighted. Press `Backspace` immediately after a mention to remove it in one step. The channel lead handles requests without a mention.
- **Split work among members.** Mention several members at the start of a message. They propose a division of work in order, then carry out the agreed plan in parallel or in sequence. Subtask results and files can pass to a designated member for a summary in the channel.
- **Send to everyone.** Choose `@全体成员` from the member list or shortcuts to send one message to everyone. Turn on 全员投递 to send subsequent messages in that channel to everyone until you turn it off. Each current member gets a separate task.
- **Track tasks and handoffs.** The channel timeline shows who received each assignment and what they were asked to do. Expand the task tree to see the original request, subtasks, timing, blockers, and handoffs. Open task history to review completed work. A link at the top of a member's session takes you back to the corresponding channel task.
- **Answer questions and review discussions.** In the mode that asks for your input, answer directly in the task card. In automatic mode, members can proceed on their own or ask the lead to take over. The lead can also start a five-turn discussion between two members. Read the transcript in task details and the final response in the channel timeline.
- **Share files.** Paste or upload attachments, or reference existing workspace files. Members can submit files they created during a task or point to files already in the workspace. Supported images appear as thumbnails that open at full size.

- **Channel settings.** Channel rules appear first, with explanations for both request-handling modes. The member list starts collapsed and scrolls within its own panel when expanded.
- **Channel appearance.** Expand the appearance panel to change the conversation layout, task panel position, colors and background, or composer height. Drag to adjust the message width.
- **Member activity.** Activity appears beside the channel title by default and can be collapsed. Click a member in the activity strip or their message avatar to open the member menu or session.
- **Composer.** The composer grows as text wraps. You can lock its height in the channel appearance settings.

### Try a shared task

Create a group with members named **Docs**, **QA**, and **Lead**, then send this message.

> @Docs @QA Please review the README in parallel. Docs, check whether the installation instructions are clear. QA, try the installation steps. Once both reviews are complete, have Lead post a summary of the issues and suggested fixes.

## Member profiles

Members can read their own introduction when claiming a task. The lead and the member confirming a plan can also see the team’s introductions, models, reasoning levels, and context windows in tokens.

## Data and permissions

The plugin stores channel data under `.dsh-group/channels/`, attachments under `.dsh-group/attachments/`, and discussion transcripts under `.dsh-group/discussion-turns/` in the selected workspace. References to existing workspace files leave those files in place. DSH manages member sessions. When adding a member from an existing session, you can copy that session's history. Task context is sent to the member's configured model, and file access follows DSH permissions.

## Feedback

Open a [GitHub issue](https://github.com/Carvyo/dsh-group-mode/issues) with the DSH and plugin versions, the steps to reproduce the issue, and what happened.

## License

[MIT](LICENSE).
