// Why the New task window offers no machine but the project's (ADR 0092). The reasons are shown to the owner.
export const NO_REPO = "На этой машине нет репозитория проекта";
export const NOT_YET =
	"Пока только машина проекта: папка worktree, команды проверки и слияние настроены для неё";
export const UNCHECKED =
	"Не удалось проверить, есть ли здесь репозиторий проекта";

export type MachineChoice = {
	// The bb host id; null is the plugin's own machine when its id is unknown.
	id: string | null;
	name: string;
	// The project's machine: the default and, for now, the only choice.
	project: boolean;
	// Why it cannot be chosen; null when it can.
	disabled: string | null;
};

// Where a new task may run: the project's machine first, then every other machine bb knows, each with the reason
// it is not offered. `repoHosts`: the machines that hold the project's repository (null: could not be read).
export const machineChoices = (input: {
	project: { id: string | null; name: string };
	hosts: ReadonlyMap<string, string>;
	repoHosts: readonly string[] | null;
}): MachineChoice[] => {
	const others = [...input.hosts]
		.filter(([id]) => id !== input.project.id)
		.sort(([, left], [, right]) => left.localeCompare(right))
		.map(([id, name]) => ({
			id,
			name,
			project: false,
			disabled: whyNot(id, input.repoHosts),
		}));

	return [{ ...input.project, project: true, disabled: null }, ...others];
};

const whyNot = (hostId: string, repoHosts: readonly string[] | null) => {
	if (repoHosts === null) {
		return UNCHECKED;
	}

	return repoHosts.includes(hostId) ? NOT_YET : NO_REPO;
};
