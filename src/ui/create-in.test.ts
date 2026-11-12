import { describe, expect, it } from "vitest";
import type { Tracker } from "../board/ui.js";
import { createInOptions, defaultCreateIn } from "./create-in.js";

const tracker = (
	id: string,
	capabilities?: { planning: boolean; git: boolean },
	extra: Partial<Tracker> = {},
): Tracker =>
	({
		id,
		prefix: id.toUpperCase(),
		projectId: `bb-${id}`,
		projectName: `Project ${id}`,
		...(capabilities ? { capabilities } : {}),
		...extra,
	}) as Tracker;

const trackers = [
	tracker("ops", { planning: false, git: false }),
	tracker("code", { planning: true, git: true }),
	tracker("unknown"),
];

describe("createInOptions", () => {
	it("disables a project whose flow cannot plan a goal, with the reason in the label", () => {
		const options = createInOptions(trackers, { goal: true, code: true });
		const ops = options.find((item) => item.value === "ops");

		expect(ops).toMatchObject({
			disabled: true,
			reason: "its flow has no planning, which a goal needs",
		});
		expect(ops?.label).toContain("no planning");
	});

	it("disables a plain-directory project for a code task but not for an ops one", () => {
		const code = createInOptions(trackers, { goal: false, code: true });
		const ops = createInOptions(trackers, { goal: false, code: false });

		expect(code.find((item) => item.value === "ops")?.disabled).toBe(true);
		expect(ops.find((item) => item.value === "ops")?.disabled).toBe(false);
	});

	it("leaves a project of unknown capabilities enabled and hides archived ones", () => {
		const options = createInOptions(
			[...trackers, tracker("old", undefined, { archived: true })],
			{ goal: true, code: true },
		);

		expect(options.find((item) => item.value === "unknown")?.disabled).toBe(
			false,
		);
		expect(options.some((item) => item.value === "old")).toBe(false);
	});
});

describe("defaultCreateIn", () => {
	const options = createInOptions(trackers, { goal: true, code: true });

	it("keeps the interview's project while it can take the brief", () => {
		expect(defaultCreateIn(options, "code")).toBe("code");
	});

	it("falls to the first project that can when the interview's cannot", () => {
		expect(defaultCreateIn(options, "ops")).toBe("code");
	});

	it("is null when no project can", () => {
		const none = createInOptions([trackers[0] as Tracker], {
			goal: true,
			code: true,
		});

		expect(defaultCreateIn(none, "ops")).toBeNull();
	});
});
