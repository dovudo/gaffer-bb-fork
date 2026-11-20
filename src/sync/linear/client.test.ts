import { describe, expect, it } from "vitest";
import {
	fakeLinear,
	fixtureIssues,
	TEST_KEY,
} from "../../../test/fakes/linear.js";
import { FailureKind } from "../types.js";
import { linearClient } from "./client.js";
import { keyFromEnv } from "./key.js";

const withKey = async () => TEST_KEY;

describe("the Linear client", () => {
	it("reads every page of open issues with the key as the Authorization header", async () => {
		const linear = fakeLinear(fixtureIssues(), 4);
		const read = await linearClient(linear.http, withKey).openIssues();

		expect(
			read.ok && read.value.issues.map((issue) => issue.identifier),
		).toEqual([
			"TRA-101",
			"TRA-102",
			"TRA-103",
			"TRA-104",
			"TRA-105",
			"TRA-106",
		]);
		expect(read.ok && read.value.viewer).toBe("Owner");
		expect(linear.requests.map((request) => request.variables.after)).toEqual([
			null,
			"4",
		]);
		expect(linear.requests.every((request) => request.key === TEST_KEY)).toBe(
			true,
		);
		expect(read.ok && read.value.issues[1]).toMatchObject({
			stateName: "In Progress",
			stateType: "started",
			teamKey: "TRA",
			priority: 2,
			createdAt: Date.parse("2026-11-02T10:00:00.000Z"),
		});
	});

	it("says plainly when there is no key and calls nothing", async () => {
		const linear = fakeLinear();
		const read = await linearClient(linear.http, async () => null).openIssues();

		expect(read.ok ? null : read.failure.kind).toBe(FailureKind.NoKey);
		expect(linear.requests).toEqual([]);
	});

	it.each([
		[
			{
				status: 401,
				text: '{"errors":[{"message":"Authentication required","extensions":{"code":"AUTHENTICATION_ERROR"}}]}',
			},
			FailureKind.Refused,
		],
		[{ status: 429, text: "" }, FailureKind.RateLimited],
		[
			{
				status: 400,
				text: '{"errors":[{"message":"slow down","extensions":{"code":"RATELIMITED"}}]}',
			},
			FailureKind.RateLimited,
		],
		[{ status: 200, text: "<html>" }, FailureKind.Broken],
		[{ status: 200, text: '{"data":{"viewer":null}}' }, FailureKind.Broken],
	])("turns %j into %s, never naming the key", async (answer, kind) => {
		const linear = fakeLinear();

		linear.world.answer = answer;

		const read = await linearClient(linear.http, withKey).openIssues();

		expect(read.ok ? null : read.failure.kind).toBe(kind);
		expect(JSON.stringify(read)).not.toContain(TEST_KEY);
	});

	it("tells a timeout from a network failure", async () => {
		const linear = fakeLinear();
		const timeout = new Error("aborted");

		timeout.name = "TimeoutError";
		linear.world.throws = timeout;

		const timedOut = await linearClient(linear.http, withKey).openIssues();

		linear.world.throws = new Error("getaddrinfo ENOTFOUND api.linear.app");

		const offline = await linearClient(linear.http, withKey).openIssues();

		expect(timedOut.ok ? null : timedOut.failure.kind).toBe(
			FailureKind.Timeout,
		);
		expect(offline.ok ? null : offline.failure.message).toContain(
			"Нет связи с Linear",
		);
	});

	it("reads issues by Linear id in any state", async () => {
		const issues = fixtureIssues();
		const first = issues[0];

		if (first) {
			first.state = { name: "Done", type: "completed" };
		}

		const linear = fakeLinear(issues);
		const read = await linearClient(linear.http, withKey).issuesById([
			first?.id ?? "",
		]);

		expect(
			read.ok && read.value.map((issue) => [issue.identifier, issue.stateType]),
		).toEqual([["TRA-101", "completed"]]);
	});
});

describe("the key file", () => {
	it.each([
		["LINEAR_API_KEY=abc\n", "abc"],
		["# comment\nexport LINEAR_API_KEY='abc'\n", "abc"],
		['LINEAR_API_KEY="abc"', "abc"],
		["OTHER=1\n", null],
		["LINEAR_API_KEY=\n", null],
	])("reads %j as %j", (text, key) => {
		expect(keyFromEnv(text)).toBe(key);
	});
});
