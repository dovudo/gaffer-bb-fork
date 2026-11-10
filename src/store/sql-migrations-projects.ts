// Migration id 22 (ADR 0058): a project is archived by a timestamp, never deleted by it. Appended last on
// purpose: migration ids are positional.
export const projectMigrations: string[] = [
	"ALTER TABLE projects ADD COLUMN archived_at TEXT",
];
