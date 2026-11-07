import Database from "better-sqlite3";
import { createStore } from "./index.js";
import { migrations, upsertSettings } from "./sql.js";

export const openDatabase = () => {
	const db = new Database(":memory:");

	for (const statement of migrations) {
		db.exec(statement);
	}

	return db;
};

export const openStore = (db = openDatabase()) => createStore(db);

// Writes a raw settings row, bypassing validation, to test corrupt data.
export const writeSettingsRow = (
	db: Database.Database,
	projectId: string,
	data: string,
) => db.prepare(upsertSettings).run(projectId, data);
