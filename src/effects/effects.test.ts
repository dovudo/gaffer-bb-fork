import { describe, expect, it, vi } from "vitest";
import { noopPorts } from "./index.js";
import { note } from "./shared.js";

describe("note", () => {
	it("comments with the Gaffer prefix", () => {
		const comment = vi.fn();

		note({ ...noopPorts, comment }, "task-1", "merged");

		expect(comment).toHaveBeenCalledWith("task-1", "Gaffer: merged");
	});
});
