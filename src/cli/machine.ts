import { cliCommand } from "@get-bb/plugin-sdk";
import { guarded, settingsCall } from "./errors.js";
import { detail, reply } from "./format.js";
import { JSON_OPTION, PROJECT_OPTION } from "./options.js";
import { pickProject } from "./resolve.js";
import type { CliDeps, MachineCheck } from "./types.js";

const SOURCE_TIMEOUT_MS = 10_000;

const yesNo = (value: boolean) => (value ? "yes" : "NO");

// Reaches the project's machine through Gaffer's host entry and checks the paths the engine will use there.
export const machineCheck = ({ store, machine }: CliDeps) =>
	cliCommand({
		summary:
			"Check that Gaffer runs on the project's machine and sees its repository",
		options: { project: PROJECT_OPTION, json: JSON_OPTION },
		run: (input, ctx) =>
			guarded(async () => {
				const project = pickProject(store, input.options.project, ctx);
				const settings = settingsCall(() => store.getSettings(project.id));
				const hostId = settings.machineId;

				if (!hostId || !machine) {
					const body = { project: project.prefix, machine: null };

					return reply(
						input.options.json,
						body,
						`${project.prefix} runs on this machine (settings set --machine <host-id> to move it).`,
					);
				}

				const result: MachineCheck = await machine.check(hostId, {
					repoPath:
						settings.repoPath ??
						(project.bbProjectId
							? await machine
									.sourcePath(
										project.bbProjectId,
										AbortSignal.timeout(SOURCE_TIMEOUT_MS),
									)
									.catch(() => null)
							: null),
					worktreeRoot: settings.worktreeRoot,
				});
				const text = detail([
					["Project", project.prefix],
					["Machine", hostId],
					["Host entry", result.ping ? "answers" : `NO: ${result.error ?? ""}`],
					["Platform", result.ping?.platform ?? "-"],
					[
						"Node",
						result.ping ? `${result.ping.node} (${result.ping.execPath})` : "-",
					],
					["Repository", result.repoPath ?? "- (none)"],
					["Repository there", yesNo(result.repoExists)],
					["Worktree root", settings.worktreeRoot],
					["Worktree root there", yesNo(result.worktreeRootExists)],
				]);

				return reply(
					input.options.json,
					{ project: project.prefix, machine: hostId, ...result },
					text,
				);
			}),
	});

export const machineCommands = (deps: CliDeps) => ({
	"machine check": machineCheck(deps),
});
