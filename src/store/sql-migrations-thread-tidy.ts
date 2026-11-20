// Migration id 30 (ADR 0072): when Gaffer archived a thread of a done or canceled task (`tidied_at`, ms), so the
// tidy pass archives each thread once, the backfill of old closed tasks runs once, and a reopened task knows
// which of its threads Gaffer archived. Appended last on purpose: migration ids are positional.
export const threadTidyMigrations: string[] = [
	"ALTER TABLE task_threads ADD COLUMN tidied_at INTEGER",
];
