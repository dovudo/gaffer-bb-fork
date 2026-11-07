import { afterEach, describe, expect, it } from "vitest";
import { getRuntime, isReady, isRunning, setRuntime } from "./state.js";
import { CoreStatus } from "./types.js";

afterEach(() => {
	globalThis.gafferBbCore = undefined;
});

describe("core state", () => {
	it("is stopped before anything runs", () => {
		expect(getRuntime()).toEqual({ status: CoreStatus.Stopped, message: null });
		expect(isReady()).toBe(false);
		expect(isRunning()).toBe(false);
	});

	it("is running but not ready while starting", () => {
		setRuntime(CoreStatus.Starting, "starting");

		expect(isReady()).toBe(false);
		expect(isRunning()).toBe(true);
	});

	it("is ready with no message", () => {
		setRuntime(CoreStatus.Ready);

		expect(getRuntime()).toEqual({ status: CoreStatus.Ready, message: null });
		expect(isReady()).toBe(true);
		expect(isRunning()).toBe(true);
	});

	it("is not running after a failure or a stop", () => {
		setRuntime(CoreStatus.Failed, "failed: boom");
		expect(isRunning()).toBe(false);

		setRuntime(CoreStatus.Stopped, "stopped");
		expect(isRunning()).toBe(false);
	});
});
