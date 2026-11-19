// Migration id 29 (ADR 0069): what stop a brief was written for (`stop`: the stage, the stop reason and the open
// owner questions, as src/briefer/ keys them). A flow migration bumps the core counter of a task that did not
// move; a ready brief of the same stop is carried to the new counter instead of written again. Older rows have
// none and are written again once. Appended last on purpose: migration ids are positional.
export const briefStopMigrations: string[] = [
	"ALTER TABLE task_briefs ADD COLUMN stop TEXT",
];
