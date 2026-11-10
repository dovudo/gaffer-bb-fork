import { describe, expect, it } from "vitest";
import { isGone } from "./gone.js";

describe("isGone", () => {
	it.each([
		new Error("HTTP 404: Project not found"),
		"HTTP 404",
		new Error("project proj_x not found"),
	])("reads %j as a deleted project", (error) => {
		expect(isGone(error)).toBe(true);
	});

	it.each([
		new Error("fetch failed"),
		new Error("HTTP 503: Service Unavailable"),
		new Error("bb did not answer within 3 s"),
		new Error("host not found"),
		new Error("request 5040 failed"),
	])("does not read %j as one", (error) => {
		expect(isGone(error)).toBe(false);
	});
});
