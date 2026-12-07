# DSH Group Mode

[简体中文](README.md)

Organize work across DSH sessions with group-chat channels and task tickets. Even if you only have a rough goal, tell the lead what you want and have them break it into tasks, assign the work, and bring the results back to you.

Create a channel in a workspace, assign work to a channel lead or individual members, track subtasks and handoffs, and collect results and files in the channel. Each member has a separate DSH session with its own model, reasoning level, and workspace permissions.

[Download 0.3.5](https://github.com/Carvyo/dsh-group-mode/releases/download/v0.3.5/dsh-group-mode-0.3.5.tgz) · [Changelog (Chinese)](./CHANGELOG.md)

## Installation and upgrades

Version `0.3.5` targets DSH `0.2.2-rc.5`. Open **Plugins → Add plugin → Install third-party plugin** and choose one source. Install over the existing `dsh-group-mode` package; `@local/dsh-group-mode` is a different package.

- **[npm](https://www.npmjs.com/package/dsh-group-mode):** Enter `dsh-group-mode` in **Package name or address** for the latest version published on npm, or `dsh-group-mode@0.3.5` once that version is listed. If it is not yet available from your registry, use the GitHub download instead.
- **GitHub:** Download `dsh-group-mode-0.3.5.tgz` above and enter its absolute local path in the same field.

For a command-line DSH Web deployment, install the npm package into the `web` profile with the DSH CLI rather than running `npm install` in a project directory:

```sh
dsh plugin --profile web add dsh-group-mode@0.3.5
```

After running work finishes, fully quit and restart the DSH host once. Reloading the browser does not refresh already-running agents. Reopen your existing channel to continue with its members and history. To try the new controls, open the role or session selector when creating a group, or add an existing session in channel settings.

## Create a group

1. Name the channel and select a workspace. To register a different folder, use the first option in the workspace menu (**＋ 添加工作区…**).
2. For each member, choose a role, pick a model, use an existing session from the selected workspace, or fork a session into an independent copy. A linked or forked member can be the lead, even if it is the only member.
3. Send a request in the channel. Press `Enter` to send, or `Shift+Enter` or `Ctrl+Enter` to insert a line break. Select a member's name to open their session, edit their profile, or change how they run tasks.

## Choosing a role or session

Changing a member’s selection shows an explanation and example for that member. Expand **Which role or session should I choose?** to compare all available choices without changing the form.

- **Start fresh:** choose Standard for everyday work, Add by model to pick a particular model, or the channel member preset to use the default model. PTC combines tool calls in a program; Minimal emphasizes a persistent shell; Cordis is for developing DSH plugins and inspecting the host.
- **Start with history:** link an eligible session in the channel’s workspace to continue in the original conversation. Fork to explore another approach in a separate conversation. A fork copies conversation history, not workspace files.
- **Keep access separate:** the role controls tool behavior, the model produces the answer, and permissions govern allowed actions. Choose read-only permissions for a reviewer who should not edit files. The lead is a separate choice.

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

The plugin stores channel data under `.dsh-group/channels/`, attachments under `.dsh-group/attachments/`, and discussion transcripts under `.dsh-group/discussion-turns/` in the selected workspace. References to existing workspace files leave those files in place. DSH manages member sessions. Under channel settings, choose whether to link an existing session directly or create a fork. Direct linking uses the same session, not a copy: the original session must be in the channel's workspace, already used, idle, unarchived, and not a member of another channel. Removing the member does not delete that session. Use a fork if you want subsequent channel work to remain separate. Task context is sent to the member's configured model, and file access follows DSH permissions.

## Feedback

Open a [GitHub issue](https://github.com/Carvyo/dsh-group-mode/issues) with the DSH and plugin versions, the steps to reproduce the issue, and what happened.

## License

[MIT](LICENSE).
