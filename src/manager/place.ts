import type { ManagerPlace } from "./types.js";

export type BbProject = {
	id: string;
	kind: string;
	sources: readonly { path: string }[];
};

const PATH_SOURCE = "path:";

// The directory of a plugin installed from a local checkout (`bb plugin list`: source "path:<dir>"); null for one
// installed from a registry.
export const sourceDirOf = (source: string | undefined) =>
	source?.startsWith(PATH_SOURCE) ? source.slice(PATH_SOURCE.length) : null;

const inside = (dir: string, root: string) =>
	dir === root || dir.startsWith(`${root.replace(/\/+$/, "")}/`);

// Where the manager runs: the `managerWorkdir` setting, else the checkout the plugin was installed from; in the
// bb project whose source holds that directory, else in the Personal project. Without a directory it runs in
// Personal and says so.
export const placeOf = (input: {
	setting: string;
	source: string | undefined;
	projects: readonly BbProject[];
}): ManagerPlace => {
	const personal = input.projects.find((item) => item.kind === "personal");
	const workdir = input.setting.trim() || sourceDirOf(input.source);
	const owner = workdir
		? input.projects.find(
				(item) =>
					item.kind !== "personal" &&
					item.sources.some((source) => inside(workdir, source.path)),
			)
		: undefined;
	const projectId = owner?.id ?? personal?.id;

	if (projectId === undefined) {
		throw new Error("bb has no Personal project to run the manager in");
	}

	return {
		projectId,
		workdir,
		note: workdir
			? null
			: "Каталог исходников плагина не найден: сессия работает в Personal без каталога. Укажите его в настройке managerWorkdir.",
	};
};
