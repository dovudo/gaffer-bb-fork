import { describe, expect, it } from "vitest";
import { characterize, RICH_BASE } from "../../test/fakes/characterize.js";
import { customPorts } from "../../test/fakes/custom-ports.js";
import { exitWith } from "../../test/fakes/scripts.js";
import { customEffect } from "./custom.js";
import { customSubject, sha256 } from "./custom-subject.js";

const params = (command: string) => ({
	command,
	timeoutSeconds: 30,
	pass: "review",
	fail: "building",
});

describe("custom command", () => {
	it("runs the command once under a stable hashed step name", async () => {
		const setup = customPorts([exitWith(1, "", "lint: 3 problems\n")]);
		const result = await characterize(
			customEffect(setup.ports, params("npm run lint")),
			{
				...RICH_BASE,
				taskId: setup.taskId,
			},
		);
		const hex = sha256("npm run lint").slice(0, 12);

		expect(result.steps[2]).toBe(`custom: command ${hex}`);
		expect(setup.requests.map((request) => request.program)).toEqual([
			{ command: "npm run lint" },
		]);
		expect(result.data?.reason).toBe(
			`custom command ${hex} failed: exit 1: lint: 3 problems`,
		);
	});

	it("changes the name when the command changes", () => {
		expect(customSubject(params("a"))).not.toBe(customSubject(params("b")));
		expect(customSubject(params("a"))).toBe(customSubject(params("a")));
	});
});
