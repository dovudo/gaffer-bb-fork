// Migration id 12 (ADR 0044); sql.ts appends it after the version migrations.
export const usageMigrations: string[] = [
	// The thread's cumulative token total as bb last reported it; NULL until a report arrives.
	"ALTER TABLE task_threads ADD COLUMN tokens INTEGER CHECK (tokens IS NULL OR tokens >= 0)",
];
