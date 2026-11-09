import type { Ports } from "./ports.js";

const SUFFIX = ".plan";

export const quoted = (text: string) => `'${text.replaceAll("'", `'\\''`)}'`;

// `<worktreeRoot>/<KEY>.plan`: the planner's one directory.
export const plannerDirOf = (root: string, key: string) =>
	`${root.replace(/\/+$/, "")}/${key}${SUFFIX}`;

// Whether `directory` is a planner directory under `root`: exactly one segment below the root, ending in
// `.plan` with a name before it, no `..`. Anything else is never deleted.
export const isPlannerDir = (root: string, directory: string): boolean => {
	const base = root.replace(/\/+$/, "");
	const name = directory.slice(base.length + 1);

	return (
		base.startsWith("/") &&
		directory.startsWith(`${base}/`) &&
		name.endsWith(SUFFIX) &&
		name.length > SUFFIX.length &&
		!name.includes("/") &&
		!name.startsWith(".") &&
		!/[\0\n]/.test(directory)
	);
};

// Deletes a planner directory, on the project's machine through the git port. Refuses a path that is not one.
export const removePlannerDir = async (
	ports: Pick<Ports, "git">,
	root: string,
	directory: string,
	signal: AbortSignal,
): Promise<void> => {
	if (!isPlannerDir(root, directory)) {
		throw new Error(
			`refusing to delete ${directory}: not a ${SUFFIX} directory directly under ${root}`,
		);
	}

	const removed = await ports.git.run(
		`rm -rf -- ${quoted(directory)}`,
		"/",
		signal,
	);

	if (!removed.ok) {
		throw new Error(removed.output.trim() || "rm failed");
	}
};
