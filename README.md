# Gaffer for bb

Gaffer is a board for running and reviewing agent work in bb. Describe a task, approve what counts as done, then follow the builder's work and the evaluator's checks. Focus brings the decisions that need you into one view. [Get bb](https://getbb.app)

[Quick start](#quick-start) · [Screenshots](#screenshots) · [Integrations](#optional-integrations) · [Reference](docs/reference.md)

## Screenshots

**Board** shows the backlog, active work, checks and results ready for review.

![Gaffer board with cards in Needs you, Backlog, To start, Working, Checking and Review](docs/images/board.webp)

<details>
<summary>Focus and task details</summary>

**Focus** shows what needs your decision, with the options and what each would change.

![Gaffer Focus showing a decision, a recommendation and work in progress](docs/images/focus.webp)

**Task details** brings the decision, contract and agent activity together beside the board.

![Gaffer task panel with its status, two decision options and task details](docs/images/task.webp)

</details>

Screenshots use fictional tasks in a demo project.

## How it works

```mermaid
flowchart LR
    A["Describe the task"] --> B["Approve the contract"]
    B --> C["Agent builds"]
    C --> D["Evaluator checks"]
    D -->|More work| C
    D -->|Decision needed| E["Focus"]
    D -->|Ready| F["Review or done"]
```

The interview turns a request into a contract with acceptance criteria. The queue starts work when a slot opens. The evaluator records evidence and can send the task back for another round. Flow settings determine when work needs review and how it is delivered.

## Quick start

On the machine running the bb server, install bb, Git and Node.js 22.12 or later with npm. Gaffer declares bb 0.46.0 and Plugin SDK 0.6.37 as minimums. You need access to the two private GitHub repositories. Keep the two checkouts beside each other because npm links the core from `../gaffer`.

```sh
git clone https://github.com/offcall/gaffer.git
git -C gaffer checkout --detach aa9f783383c026e83fb96c40945c8438df2a8f44
npm --prefix gaffer ci
npm --prefix gaffer run build

git clone --branch public-handoff https://github.com/dovudo/gaffer-bb-fork.git gaffer-bb
cd gaffer-bb
npm ci
npm run build:plugin
bb plugin install "$PWD"
bb gaffer-bb status
```

Run the bb server as a regular user. Gaffer uses embedded PostgreSQL on local port 54342. Open **Gaffer** in bb when the status reads `Engine: ready`. For startup errors, check `bb plugin logs gaffer-bb`.

If you received a source archive, unpack it into `gaffer-bb` next to `gaffer` and continue from `cd gaffer-bb`.

### Set up a first project

Add a Git repository as a project in bb. Replace the provider, model and project ID below with values from `bb provider list`, `bb provider models <provider-id>` and `bb project list`. Set the base branch and check command to match your repository.

```sh
bb gaffer-bb preset create --name builder --provider '<provider-id>' \
  --model '<model-id>' --reasoning medium --permission accept-edits
bb gaffer-bb project create --name "Demo" --prefix DEMO --bb-project '<proj_id>'
bb gaffer-bb settings set --project DEMO --preset builder --base main --verify 'tests=npm test'
bb gaffer-bb create --project DEMO --title "Try Gaffer on a small change"
```

Start the backlog card from Gaffer. For more control, see the [sample code flow](flows-proposed/claude-sol.v10.flow.json), the [operations flow](flows-proposed/ops.v6.flow.json) and the [settings reference](docs/reference.md#settings).

## Optional integrations

| Integration | Setup and use |
| --- | --- |
| **Jarvis Voice** | Dictate into linked bb threads and answer their questions. Install the separate `jarvis-voice` plugin on bb 0.50+ and configure a voice service and Claude Code with Haiku access. |
| **Hermes Bridge** | With a bridge that supports `bb hermes review --json`, set `bb plugin config gaffer-bb set hermesReview on` and run **Find unfinished** to bring Hermes cards into Focus. |
| **Linear** | Put `LINEAR_API_KEY` in `~/.config/gaffer-bb/sync.env` with owner-only permissions. Set `syncLinearProjects` to map teams to Gaffer project prefixes. |
| **GitHub pull requests** | Authenticate `gh` on the execution machine. Use `--delivery pr` for one PR per task or `--goal-delivery pr` for one draft PR per goal. |
| **bb push notifications** | Enable `push-notifications` and set `notify` in Gaffer to choose which task events arrive. |
| **Thread List Plus** | Hiding a thread with `thread-list-plus` excludes it from **Find unfinished**. |

Compatible voice clients can read the Focus queue and act on its decisions through the CLI. [Focus CLI contract](docs/adr/0094-focus-queue-cli.md)

## Documentation

- [CLI, workflows, settings and development](docs/reference.md)
- [Smoke test](smoke/README.md)
- [Architecture decisions](docs/adr/README.md)

Gaffer for bb builds on the original plugin and core by Offcall. [Fork and upstream](FORK.md)
