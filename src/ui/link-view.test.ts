import { describe, expect, it } from "vitest";
import { linkView } from "./link-view.js";

describe("linkView", () => {
	it("names the bb project, the machine and the command that relinks", () => {
		expect(
			linkView({ prefix: "TPOPS", bbProjectId: "proj_a", machineId: "host_x" }),
		).toEqual({
			bbProject: "proj_a",
			machine: "host_x",
			command:
				"bb gaffer-bb project link --project TPOPS --bb-project <proj_id>",
		});
	});

	it("says so when the project is not linked and runs here", () => {
		expect(
			linkView({ prefix: "ABC", bbProjectId: null, machineId: null }),
		).toMatchObject({ bbProject: "not linked", machine: "this machine" });
	});

	it("does not guess the machine of invalid settings", () => {
		expect(
			linkView({ prefix: "ABC", bbProjectId: "proj_a", machineId: undefined })
				.machine,
		).toContain("unknown");
	});
});
