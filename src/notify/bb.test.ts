import { describe, expect, it } from "vitest";
import type { z } from "zod";
import { bbSend, modeOf } from "./bb.js";
import { NotifyMode } from "./types.js";

const plugins = (reply: unknown) => {
	const calls: { pluginId: string; method: string; input: unknown }[] = [];

	return {
		calls,
		plugins: {
			callRpc: async <Output>(args: {
				pluginId: string;
				method: string;
				input?: unknown;
				outputSchema: z.ZodType<Output>;
			}) => {
				calls.push({
					pluginId: args.pluginId,
					method: args.method,
					input: args.input,
				});

				return args.outputSchema.parse(reply);
			},
		},
	};
};

describe("bbSend", () => {
	it("calls notifications.send of the push-notifications plugin", async () => {
		const fake = plugins({ ok: true, channels: ["desktop"] });

		await bbSend(fake.plugins)({
			title: "ABC-1 is waiting for you: review",
			body: "link",
		});

		expect(fake.calls).toEqual([
			{
				pluginId: "push-notifications",
				method: "notifications.send",
				input: { title: "ABC-1 is waiting for you: review", body: "link" },
			},
		]);
	});

	it("fails when no channel received it", async () => {
		const fake = plugins({ ok: true, channels: [] });

		await expect(
			bbSend(fake.plugins)({ title: "t", body: "b" }),
		).rejects.toThrow("no notification channel received it");
	});

	it("fails on an answer of another shape", async () => {
		const fake = plugins({ ok: false });

		await expect(
			bbSend(fake.plugins)({ title: "t", body: "b" }),
		).rejects.toThrow();
	});
});

describe("modeOf", () => {
	it("reads the three modes and falls back to attention", () => {
		expect(modeOf("all")).toBe(NotifyMode.All);
		expect(modeOf("off")).toBe(NotifyMode.Off);
		expect(modeOf("attention")).toBe(NotifyMode.Attention);
		expect(modeOf("loud")).toBe(NotifyMode.Attention);
	});
});
