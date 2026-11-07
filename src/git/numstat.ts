import { lines } from "./lines.js";
import { gitOut } from "./run.js";
import type { Exec, FileChange } from "./types.js";

// Binary files count as 0 added and 0 deleted.
export const numstat = async (
	exec: Exec,
	cwd: string,
	base: string,
	tip = "HEAD",
	signal?: AbortSignal,
): Promise<FileChange[]> =>
	lines(
		await gitOut(exec, ["diff", "--numstat", `${base}...${tip}`], cwd, signal),
	).map((line) => {
		const [added = "", deleted = "", ...path] = line.split("\t");

		return {
			path: path.join("\t"),
			added: Number(added) || 0,
			deleted: Number(deleted) || 0,
		};
	});
