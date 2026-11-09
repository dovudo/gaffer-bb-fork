import type { BbPluginApi } from "@get-bb/plugin-sdk";
import { describe, expect, it } from "vitest";
import { bbThreads } from "./bb.js";

const threadsOver = (thread: {
	deletedAt: number | null;
	archivedAt: number | null;
}) =>
	bbThreads({
		sdk: { threads: { get: async () => ({ status: "idle", ...thread }) } },
	} as unknown as BbPluginApi);

describe("bbThreads.get", () => {
	it("reports a live thread as not gone", async () => {
		const threads = threadsOver({ deletedAt: null, archivedAt: null });

		expect(await threads.get("thr_1")).toEqual({
			status: "idle",
			deleted: false,
		});
	});

	it("treats an archived thread as gone: it takes no more messages", async () => {
		const threads = threadsOver({ deletedAt: null, archivedAt: 1 });

		expect((await threads.get("thr_1")).deleted).toBe(true);
	});

	it("treats a deleted thread as gone", async () => {
		const threads = threadsOver({ deletedAt: 1, archivedAt: null });

		expect((await threads.get("thr_1")).deleted).toBe(true);
	});
});
