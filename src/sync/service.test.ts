import { describe, expect, it } from "vitest";
import { syncDeps } from "../../test/fakes/sync-deps.js";
import { openStore } from "../store/test-db.js";

// Every kept record and every gaffer-changed, in order.
const logged = () => {
	const store = openStore();

	store.createProject({ prefix: "TP", name: "ExampleProject" });

	const w = syncDeps(store);
	const log: string[] = [];
	const set = w.deps.kv.set;

	w.deps.kv.set = async (key, value) => {
		log.push("kept");
		await set(key, value);
	};
	w.deps.changed = () => log.push("changed");

	return { ...w, log };
};

describe("the end of a sync", () => {
	it("is published after its record is kept, so the Inbox read on it is not stale", async () => {
		const w = logged();

		await w.service.run();

		expect(w.log.at(-1)).toBe("changed");
		expect(w.log.indexOf("kept")).toBeLessThan(w.log.lastIndexOf("changed"));
	});

	it("is published when it failed too", async () => {
		const w = logged();

		w.clock.key = null;
		await w.service.run();

		expect(w.log).toEqual(["kept", "changed"]);
	});
});
