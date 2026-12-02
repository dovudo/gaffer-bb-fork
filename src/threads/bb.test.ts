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

describe("bbThreads.spawn", () => {
	const spawnWith = async (hidden: boolean | undefined) => {
		const calls: Record<string, unknown>[] = [];
		const threads = bbThreads({
			sdk: {
				threads: {
					spawn: async (args: Record<string, unknown>) => {
						calls.push(args);

						return { id: "thr_1" };
					},
				},
			},
		} as unknown as BbPluginApi);

		await threads.spawn({
			projectId: "proj_1",
			preset: {
				id: "p",
				name: "p",
				providerId: "claude-code",
				modelId: "claude-opus-5-5",
				reasoningLevel: "high",
				permissionMode: "auto",
				environmentKind: "unmanaged",
				baseBranch: null,
				machineId: null,
				instructions: "",
			},
			title: "AI review TP-1 r1",
			prompt: "review",
			worktreePath: "/wt",
			hostId: "host_1",
			...(hidden === undefined ? {} : { hidden }),
		});

		return calls[0];
	};

	it("starts a service thread hidden from bb's sidebar (ADR 0072)", async () => {
		expect((await spawnWith(true))?.visibility).toBe("hidden");
	});

	it("leaves the visibility to bb otherwise", async () => {
		expect(await spawnWith(undefined)).not.toHaveProperty("visibility");
		expect(await spawnWith(false)).not.toHaveProperty("visibility");
	});
});

describe("bbThreads.lastEventAt", () => {
	const threadsWith = (rows: { createdAt: number }[]) => {
		const calls: Record<string, unknown>[] = [];
		const threads = bbThreads({
			sdk: {
				threads: {
					events: {
						list: async (args: Record<string, unknown>) => {
							calls.push(args);

							return rows;
						},
					},
				},
			},
		} as unknown as BbPluginApi);

		return { threads, calls };
	};

	it("reads the newest event of any type, the sign of life of a streaming turn (ADR 0086)", async () => {
		const { threads, calls } = threadsWith([{ createdAt: 1234 }]);

		expect(await threads.lastEventAt("thr_1")).toBe(1234);
		expect(calls).toEqual([{ threadId: "thr_1", order: "desc", limit: "1" }]);
	});

	it("is null for a thread with no events", async () => {
		expect(await threadsWith([]).threads.lastEventAt("thr_1")).toBeNull();
	});
});
