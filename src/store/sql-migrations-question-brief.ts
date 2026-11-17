// Migration id 24 (ADR 0068): what the asker gave with an owner question: the context (what happened), 2-3
// options with their consequences as JSON, the recommended option (0-based) and why. Nullable: older rows and
// questions without options keep working. Appended last on purpose: migration ids are positional.
export const questionBriefMigrations: string[] = [
	`ALTER TABLE owner_questions ADD COLUMN context TEXT;
	ALTER TABLE owner_questions ADD COLUMN options TEXT;
	ALTER TABLE owner_questions ADD COLUMN recommended INTEGER;
	ALTER TABLE owner_questions ADD COLUMN why TEXT`,
];
