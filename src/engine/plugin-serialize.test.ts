import { afterEach, describe, expect, it } from "vitest";
import { pluginInstance } from "../../test/fakes/plugin-instance.js";
import { openStore } from "../store/test-db.js";
import { REGISTRY_KEY, sharedSerialize } from "../versions/index.js";

afterEach(() => {
	globalThis.gafferBbFlow = undefined;
	globalThis.gafferBbRegistrar = undefined;
});

describe("enginePlugin across loads", () => {
	it("shares the registered definition and the serializer", async () => {
		const store = openStore();
		const first = pluginInstance(store).plugin;
		const second = pluginInstance(store).plugin;

		await first.load();
		const one = await first.build();
		await second.load();
		const two = await second.build();

		expect(two.flow).toBe(one.flow);
		expect(two.versions.serialize).toBe(one.versions.serialize);
		expect(one.versions.serialize).toBe(sharedSerialize());
	});

	it("loads only after work holding the registry key", async () => {
		const { plugin } = pluginInstance(openStore());
		let release = () => {};
		const held = sharedSerialize()(
			REGISTRY_KEY,
			() =>
				new Promise<void>((resolve) => {
					release = resolve;
				}),
		);
		const loaded = plugin.load().then(() => globalThis.gafferBbFlow);

		await new Promise((resolve) => setTimeout(resolve, 10));
		expect(globalThis.gafferBbFlow).toBeUndefined();
		release();
		await held;
		expect(await loaded).toBeDefined();
	});
});
