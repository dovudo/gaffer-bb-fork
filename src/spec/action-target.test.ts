import { describe, expect, it } from "vitest";
import { BOARD_SPEC } from "../../test/fixtures/version-specs.js";
import { BlockKind } from "../blocks/index.js";
import { actionTarget } from "./action-target.js";
import { KANBAN_SPEC } from "./kanban.js";
import { withEffects } from "./test-spec.js";

describe("actionTarget", () => {
	it("gives the stage of a goto, stopThen or notify block", () => {
		expect(actionTarget(BOARD_SPEC, "toSecurity")).toBe("security");
		expect(actionTarget(BOARD_SPEC, "toBacklog")).toBe("backlog");
		expect(actionTarget(KANBAN_SPEC, "markMerged")).toBe("done");
	});

	it("gives nothing for a block that does not move the task by itself", () => {
		expect(actionTarget(BOARD_SPEC, "redo")).toBeUndefined();
		expect(actionTarget(KANBAN_SPEC, "approve")).toBeUndefined();
		expect(actionTarget(KANBAN_SPEC, "retry")).toBeUndefined();
	});

	it("gives nothing for a notify without a stage or an unknown effect", () => {
		const spec = withEffects({
			note: { block: BlockKind.Notify, params: { body: "hi" }, label: "Note" },
		});

		expect(actionTarget(spec, "note")).toBeUndefined();
		expect(actionTarget(spec, "missing")).toBeUndefined();
		expect(actionTarget(spec, "constructor")).toBeUndefined();
	});
});
