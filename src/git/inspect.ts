import { lines } from "./lines.js";
import { gitOut, IDENTITY } from "./run.js";
import type { Exec } from "./types.js";

export const isDirty = async (exec: Exec, cwd: string, signal?: AbortSignal) =>
	(await gitOut(exec, ["status", "--porcelain"], cwd, signal)).length > 0;

export const commitAll = async (
	exec: Exec,
	cwd: string,
	message: string,
	signal?: AbortSignal,
) => {
	await gitOut(exec, ["add", "-A"], cwd, signal);
	await gitOut(
		exec,
		[...IDENTITY, "commit", "--no-verify", "-m", message],
		cwd,
		signal,
	);
};

export const aheadCount = async (
	exec: Exec,
	cwd: string,
	base: string,
	signal?: AbortSignal,
) =>
	Number(
		await gitOut(exec, ["rev-list", "--count", `${base}..HEAD`], cwd, signal),
	);

export const commitLines = async (
	exec: Exec,
	cwd: string,
	base: string,
	signal?: AbortSignal,
) =>
	lines(
		await gitOut(exec, ["log", "--format=%h %s", `${base}..HEAD`], cwd, signal),
	);

export const diffStat = (
	exec: Exec,
	cwd: string,
	base: string,
	signal?: AbortSignal,
) => gitOut(exec, ["diff", "--stat", `${base}...HEAD`], cwd, signal);
