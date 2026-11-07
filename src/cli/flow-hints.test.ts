import { describe, expect, it } from "vitest";
import {
	drainNote,
	flowHint,
	migrateAgain,
	rollbackBaseHint,
	rollbackHint,
	showHint,
} from "./flow-hints.js";

describe("flow hints", () => {
	it("name the commands without --project when none was given", () => {
		expect(showHint(undefined)).toBe(
			"run `bb gaffer-bb flow history`; roll back with `bb gaffer-bb flow rollback <older VERSION> --base <the active VERSION from flow history>`, then run `bb gaffer-bb flow show --json` again",
		);
		expect(flowHint(undefined)).toBe(
			"run `bb gaffer-bb flow show --json` once, redo the edit on its spec and pass its version as --base (null → builtin)",
		);
		expect(rollbackBaseHint(undefined)).toBe(
			"pass the active VERSION from `bb gaffer-bb flow history` as --base",
		);
		expect(rollbackHint(undefined)).toBe(
			"pick another version from `bb gaffer-bb flow history`",
		);
	});

	it("repeat the given --project in every command they name", () => {
		expect(showHint("XYZ")).toBe(
			"run `bb gaffer-bb flow history --project XYZ`; roll back with `bb gaffer-bb flow rollback <older VERSION> --base <the active VERSION from flow history> --project XYZ`, then run `bb gaffer-bb flow show --json --project XYZ` again",
		);
		expect(flowHint("XYZ")).toContain(
			"`bb gaffer-bb flow show --json --project XYZ`",
		);
		expect(rollbackBaseHint("XYZ")).toBe(
			"pass the active VERSION from `bb gaffer-bb flow history --project XYZ` as --base",
		);
		expect(rollbackHint("XYZ")).toBe(
			"pick another version from `bb gaffer-bb flow history --project XYZ`",
		);
	});

	it("always name the resolved prefix in the migrate texts", () => {
		expect(drainNote("ABC")).toBe(
			"existing tasks stay on their version. To move them: bb gaffer-bb flow migrate --project ABC",
		);
		expect(migrateAgain("ABC")).toBe(
			"run `bb gaffer-bb flow migrate --project ABC` again once draining tasks settle",
		);
	});
});
