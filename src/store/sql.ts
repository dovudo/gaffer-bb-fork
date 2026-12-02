import { agentMigrations } from "./sql-migrations-agents.js";
import { backlogMigrations } from "./sql-migrations-backlog.js";
import { boardMigrations } from "./sql-migrations-board.js";
import { briefStopMigrations } from "./sql-migrations-brief-stop.js";
import { briefMigrations } from "./sql-migrations-briefs.js";
import { contractMigrations } from "./sql-migrations-contracts.js";
import { flowMigrations } from "./sql-migrations-flow.js";
import { goalBranchMigrations } from "./sql-migrations-goal-branches.js";
import { hermesMigrations } from "./sql-migrations-hermes.js";
import { intakeMigrations } from "./sql-migrations-intake.js";
import { plannerMigrations } from "./sql-migrations-planner.js";
import { projectMigrations } from "./sql-migrations-projects.js";
import { questionBriefMigrations } from "./sql-migrations-question-brief.js";
import { questionMigrations } from "./sql-migrations-questions.js";
import { replyMigrations } from "./sql-migrations-replies.js";
import { reviewReturnMigrations } from "./sql-migrations-review-returns.js";
import { ruleMigrations } from "./sql-migrations-rules.js";
import { syncMigrations } from "./sql-migrations-sync.js";
import { taskPresetMigrations } from "./sql-migrations-task-preset.js";
import { threadTidyMigrations } from "./sql-migrations-thread-tidy.js";
import { touchesMigrations } from "./sql-migrations-touches.js";
import { triageMigrations } from "./sql-migrations-triage.js";
import { usageMigrations } from "./sql-migrations-usage.js";
import { verdictMigrations } from "./sql-migrations-verdicts.js";
import { versionMigrations } from "./sql-migrations-versions.js";

// Ordered migrations: the index of a statement is its migration id.
export const migrations: string[] = [
	...boardMigrations,
	...agentMigrations,
	...versionMigrations,
	...usageMigrations,
	...plannerMigrations,
	...replyMigrations,
	...contractMigrations,
	...verdictMigrations,
	...intakeMigrations,
	...questionMigrations,
	...projectMigrations,
	...flowMigrations,
	...questionBriefMigrations,
	...briefMigrations,
	...triageMigrations,
	...hermesMigrations,
	...briefStopMigrations,
	...threadTidyMigrations,
	...syncMigrations,
	...goalBranchMigrations,
	...ruleMigrations,
	...touchesMigrations,
	...backlogMigrations,
	...reviewReturnMigrations,
	...taskPresetMigrations,
];

export const projectColumns = `id, prefix, name, next_task_number AS nextTaskNumber,
	bb_project_id AS bbProjectId, created_at AS createdAt,
	archived_at AS archivedAt`;

export const taskColumns = `t.id, t.project_id AS projectId, t.number,
	p.prefix || '-' || t.number AS key, t.title, t.description, t.priority,
	t.parent_task_id AS parentTaskId, t.position, t.stage,
	t.created_at AS createdAt, t.updated_at AS updatedAt`;

export const taskFrom = "tasks t JOIN projects p ON p.id = t.project_id";

export const commentColumns = `id, task_id AS taskId, kind, author_name AS authorName,
	thread_id AS threadId, body, created_at AS createdAt`;

export const presetColumns = `id, name, provider_id AS providerId, model_id AS modelId,
	reasoning_level AS reasoningLevel, permission_mode AS permissionMode,
	environment_kind AS environmentKind, base_branch AS baseBranch,
	machine_id AS machineId, instructions`;

export const threadColumns = `task_id AS taskId, thread_id AS threadId,
	preset_name AS presetName, title, live_status AS liveStatus,
	attached_at AS attachedAt, tokens`;

export const selectSettings =
	"SELECT data FROM project_settings WHERE project_id = ?";

export const upsertSettings = `INSERT INTO project_settings (project_id, data) VALUES (?, ?)
	ON CONFLICT (project_id) DO UPDATE SET data = excluded.data`;

export const flowVersionColumns = `id, project_id AS projectId, version, spec,
	created_at AS createdAt`;

export const flowMigrationColumns = `task_id AS taskId, flow_version_id AS flowVersionId,
	expected_counter AS expectedCounter, created_at AS createdAt`;
