import type { Exec, ExecResult } from "../../src/git/index.js";

type Reply = Partial<ExecResult> | ((command: string) => Partial<ExecResult>);

const quote = (arg: string) => `'${arg.replaceAll("'", "'\\''")}'`;

// An exec that records `file 'arg' ...` lines; `replies` answers the first line containing the key.
// A reply's `output` is used for `stdout` too unless given.
export const fakeExec = (replies: Record<string, Reply> = {}) => {
	const commands: string[] = [];
	const exec: Exec = async (file, args, _cwd) => {
		const command = [file, ...args.map(quote)].join(" ");

		commands.push(command);

		const key = Object.keys(replies).find((item) => command.includes(item));
		const reply = key === undefined ? undefined : replies[key];
		const partial = typeof reply === "function" ? reply(command) : reply;
		const output = partial?.output ?? "";

		return { ok: true, code: 0, stdout: output, output, ...partial };
	};

	return { exec, commands };
};
