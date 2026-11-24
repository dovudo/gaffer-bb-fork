import { describe, expect, it } from "vitest";
import { parseReply, ReplyKind, runName } from "./index.js";

describe("the detached script's answer", () => {
	it("reads each kind and refuses anything else", () => {
		expect(parseReply("EXIT 2\nlast lines\n")).toEqual({
			kind: ReplyKind.Exit,
			code: 2,
			output: "last lines\n",
		});
		expect(parseReply("RUNNING 75\n")).toEqual({
			kind: ReplyKind.Running,
			seconds: 75,
		});
		expect(
			parseReply("BUSY TP-33.check_tests.ab12cd34.v9-0123456789ab\n"),
		).toEqual({
			kind: ReplyKind.Busy,
			holder: "TP-33.check_tests.ab12cd34.v9-0123456789ab",
		});
		expect(parseReply("STARTED\n")).toEqual({ kind: ReplyKind.Started });
		expect(parseReply("EXIT x\n")).toBeNull();
		expect(parseReply("bash: git: command not found\n")).toBeNull();
	});

	it("names a run by task, step, command and stage visit, safe for a path", () => {
		const name = runName({
			taskKey: "TP-36",
			step: "check tests",
			command: "npm test",
			visit: 41,
		});

		expect(name).toMatch(/^TP-36\.check_tests\.[0-9a-f]{8}\.v41$/);
		expect(
			runName({
				taskKey: "TP-36",
				step: "check tests",
				command: "npm test -- -x",
				visit: 41,
			}),
		).not.toBe(name);
	});
});
