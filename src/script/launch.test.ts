import { describe, expect, it } from "vitest";
import { childEnv, startError } from "./launch.js";

describe("childEnv", () => {
	it("keeps only set allowlisted vars and lets the request override them", () => {
		expect(
			childEnv(
				{ PATH: "/bin", HOME: undefined, SECRET: "x" },
				{ PATH: "/own", GAFFER_TASK_ID: "t1" },
			),
		).toEqual({ PATH: "/own", GAFFER_TASK_ID: "t1" });
	});
});

describe("startError", () => {
	it("cleans the message and names PATH only for bash", () => {
		expect(
			startError("/usr/bin/node", { PATH: "/bin" }, new Error("bad\u001b[0m")),
		).toBe("could not start /usr/bin/node: bad[0m");
		expect(startError("bash", {}, "gone")).toBe(
			"could not start bash: gone (PATH=)",
		);
	});
});
