import { describe, expect, it } from "vitest";
import { createMachineLocks } from "./index.js";

const holder = (taskId: string) => ({
	taskId,
	key: taskId.toUpperCase(),
	step: "check tests",
});

const gate = () => {
	let open = () => {};
	const opened = new Promise<void>((resolve) => {
		open = resolve;
	});

	return { open, opened };
};

describe("machine locks (ADR 0088)", () => {
	it("runs one holder per machine in order of arrival and says who waits for whom", async () => {
		const locks = createMachineLocks();
		const order: string[] = [];
		const first = gate();
		const a = locks.run("m1", holder("a"), async () => {
			order.push("a");
			await first.opened;
		});
		const b = locks.run("m1", holder("b"), async () => order.push("b"));
		const c = locks.run("m1", holder("c"), async () => order.push("c"));
		const other = locks.run("m2", holder("d"), async () => order.push("d"));

		await other;
		expect(order).toEqual(["a", "d"]);
		expect(locks.waitingOf("b")).toEqual({
			machine: "m1",
			holder: holder("a"),
		});
		expect(locks.waitingOf("a")).toBeNull();
		first.open();
		await Promise.all([a, b, c]);
		expect(order).toEqual(["a", "d", "b", "c"]);
		expect(locks.holderOf("m1")).toBeNull();
	});

	it("lets a waiter leave the line on abort and releases after a failed work", async () => {
		const locks = createMachineLocks();
		const first = gate();
		const a = locks.run("m1", holder("a"), async () => {
			await first.opened;
			throw new Error("check crashed");
		});
		const abort = new AbortController();
		const b = locks.run("m1", holder("b"), async () => "b", abort.signal);

		abort.abort(new Error("stopped"));
		await expect(b).rejects.toThrow("stopped");
		expect(locks.waitingOf("b")).toBeNull();
		first.open();
		await expect(a).rejects.toThrow("check crashed");
		expect(await locks.run("m1", holder("c"), async () => "c")).toBe("c");
	});
});
