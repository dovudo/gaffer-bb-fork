// Migration id 33 (ADR 0077): the owner's rules and every decision Gaffer took by one. `owner_rules.scope` is
// `global` or a project id; `text` is the owner's plain wording, `prefer` a short hint of the preferred action;
// `source_task` and `source_at` say which answer the rule came from (null for one written by hand); `uses`,
// `last_used_at` and `wrong` count decisions and "this was wrong" marks. `rule_uses` keeps one row per decision
// (`wrong` 1 once the owner marked it). `task_briefs.rule_outcome` is what became of the rule the brief of a stop
// named (JSON owned by src/store/rule-outcome.ts). Times are epoch ms. Appended last on purpose: migration ids are
// positional.
export const ruleMigrations: string[] = [
	`CREATE TABLE owner_rules (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		scope TEXT NOT NULL,
		text TEXT NOT NULL,
		prefer TEXT NOT NULL DEFAULT '',
		source_task TEXT,
		source_at INTEGER,
		enabled INTEGER NOT NULL DEFAULT 1,
		uses INTEGER NOT NULL DEFAULT 0,
		last_used_at INTEGER,
		wrong INTEGER NOT NULL DEFAULT 0,
		created_at INTEGER NOT NULL,
		updated_at INTEGER NOT NULL
	);
	CREATE TABLE rule_uses (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		rule_id INTEGER NOT NULL REFERENCES owner_rules(id) ON DELETE CASCADE,
		task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
		counter INTEGER NOT NULL,
		stage TEXT NOT NULL,
		reason TEXT,
		option_label TEXT NOT NULL,
		action TEXT NOT NULL,
		at INTEGER NOT NULL,
		wrong INTEGER NOT NULL DEFAULT 0
	);
	CREATE INDEX rule_uses_task ON rule_uses (task_id, at);
	ALTER TABLE task_briefs ADD COLUMN rule_outcome TEXT`,
];
