import { expect, it } from "vitest";
import { Column } from "../board/ui.js";
import { needsYou } from "./needs-you.js";

it("a plan waiting for review needs you although its column is the flow's own", () => {
	expect(needsYou({ column: Column.Backlog, stage: "plan_review" })).toBe(true);
	expect(needsYou({ column: Column.Review })).toBe(true);
	expect(needsYou({ column: Column.Backlog, stage: "planning" })).toBe(false);
});
