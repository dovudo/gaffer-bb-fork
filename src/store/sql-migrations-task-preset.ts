// Migration ids 37-38 (ADR 0092): the preset the owner chose for one task in the New task window, and the same
// choice kept on the interview until its brief is approved. NULL (every existing row) is the project's preset.
// Appended last on purpose: migration ids are positional.
export const taskPresetMigrations: string[] = [
	"ALTER TABLE tasks ADD COLUMN preset_override TEXT",
	"ALTER TABLE intake_sessions ADD COLUMN preset_override TEXT",
];
