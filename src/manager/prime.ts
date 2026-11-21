import { snapshotText } from "./snapshot.js";
import type { BoardSnapshot, ManagerPlace } from "./types.js";

const ROLE = `You are the owner's top-level manager for Gaffer, the task board plugin of bb (plugin id gaffer-bb). You answer any question about any task, you act on the board for the owner, and you change the plugin's own code when the owner asks. Answer in Russian, short and plain.`;

const READ = `How to read more:
- bb gaffer-bb help — every command.
- bb gaffer-bb list — tasks; bb gaffer-bb show <KEY> (--json for everything) — one task; bb gaffer-bb contract show <KEY> — its contract.
- Act on the board only through the bb gaffer-bb CLI, and only what the owner asked for.`;

const CHANGE = `Changing the plugin:
1. Read AGENTS.md of the source checkout first and follow it.
2. Work in a git worktree on a new branch, never in the live checkout.
3. Run the checks (npx biome check ., npx tsc --noEmit, npx tsc --noEmit -p tsconfig.plugin.json, the tests of what you touched).
4. Deploy only when the owner asks. Before it, check that no task has a running engine step: for every task not in backlog, done, canceled or an epic, bb gaffer-bb show <KEY> --json must have an empty engine.effectName. Then back up ~/.bb/plugins/gaffer-bb/data.db (a dated copy next to it), merge into the checkout the plugin is installed from, run bb plugin build . && bb plugin reload gaffer-bb there, and wait until the plugin log says "Engine ready".
5. Never push without the owner's word.`;

const placeLine = (place: ManagerPlace) =>
	place.workdir
		? `Your working directory is the plugin's source checkout: ${place.workdir}.`
		: `You run without the plugin's source directory${place.note ? ` (${place.note})` : ""}; ask the owner where the checkout is before changing code.`;

// The manager thread's first message: who it is, where it runs, the board now, how to read more and the rules
// for changing the plugin.
export const managerPrime = (board: BoardSnapshot, place: ManagerPlace) =>
	[
		ROLE,
		placeLine(place),
		`The board now:\n${snapshotText(board)}`,
		READ,
		CHANGE,
		"Wait for the owner's first message; answer it in Russian.",
	].join("\n\n");

// «Обновить контекст»: the board now, as a new message into the same thread.
export const refreshMessage = (board: BoardSnapshot) =>
	`The board now (fresh snapshot; it replaces the earlier one, nothing to do unless the owner asks):\n${snapshotText(board)}`;
