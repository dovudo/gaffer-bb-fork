import { describe, expect, it } from "vitest";
import { serialized, sharedSerialize } from "./serialize.js";

const deferred = () => {
	let release = () => {};
	const promise = new Promise<void>((resolve) => {
		release = resolve;
	});

	return { promise, release };
};

describe("serialized", () => {
	it("runs work of one key in order, and other keys independently", async () => {
		const serialize = serialized();
		const gate = deferred();
		const order: string[] = [];
		const first = serialize("a", async () => {
			await gate.promise;
			order.push("a1");
		});
		const second = serialize("a", async () => {
			order.push("a2");
		});
		await serialize("b", async () => {
			order.push("b1");
		});

		expect(order).toEqual(["b1"]);
		gate.release();
		await Promise.all([first, second]);
		expect(order).toEqual(["b1", "a1", "a2"]);
	});

	it("answers each work's own value and rejection, and goes on after a rejection", async () => {
		const serialize = serialized();
		const failed = serialize("a", async () => {
			throw new Error("boom");
		});
		const next = serialize("a", async () => 42);

		await expect(failed).rejects.toThrow("boom");
		await expect(next).resolves.toBe(42);
	});

	it("lets work of one key wait on another key", async () => {
		const serialize = serialized();

		await expect(
			serialize("outer", () => serialize("inner", async () => "done")),
		).resolves.toBe("done");
	});
});

describe("sharedSerialize", () => {
	it("is one chain per process", () => {
		expect(sharedSerialize()).toBe(sharedSerialize());
		expect(globalThis.gafferBbSerialize).toBe(sharedSerialize());
	});
});
