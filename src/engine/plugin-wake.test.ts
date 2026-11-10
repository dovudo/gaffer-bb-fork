import { afterEach, describe, expect, it } from "vitest";
import { pluginInstance } from "../../test/fakes/plugin-instance.js";
import { openStore } from "../store/test-db.js";

afterEach(() => {
	globalThis.gafferBbFlow = undefined;
	globalThis.gafferBbRegistrar = undefined;
});

describe("the engine the plugin builds", () => {
	it("has the waker's clock, on the real time, so a wait ends without any setting", async () => {
		const { plugin } = pluginInstance(openStore());

		await plugin.load();
		const engine = await plugin.build();
		const before = Date.now();
		const now = engine.wake?.now() ?? 0;

		expect(now).toBeGreaterThanOrEqual(before);
		expect(now).toBeLessThanOrEqual(Date.now());
	});
});
