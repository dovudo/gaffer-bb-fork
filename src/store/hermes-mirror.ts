import type Database from "better-sqlite3";

// When the last Hermes review Gaffer mirrored had finished (ADR 0071); null before the first mirror.
export const hermesMirrorFunctions = (db: Database.Database) => ({
	hermesMirroredAt: (): number | null => {
		const value: unknown = db
			.prepare("SELECT review_finished_at FROM hermes_mirror WHERE id = 1")
			.pluck()
			.get();

		return typeof value === "number" ? value : null;
	},
	setHermesMirroredAt: (finishedAt: number) => {
		db.prepare(
			`INSERT INTO hermes_mirror (id, review_finished_at) VALUES (1, ?)
			ON CONFLICT (id) DO UPDATE SET review_finished_at = excluded.review_finished_at`,
		).run(finishedAt);
	},
});
