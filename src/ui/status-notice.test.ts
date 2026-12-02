import { describe, expect, it } from "vitest";
import { statusNotice } from "./status-notice.js";

const base = { key: "T-1", title: "Fix it" };

describe("statusNotice", () => {
	it("announces an agent's reply", () => {
		expect(statusNotice({ ...base, status: "reply" })).toEqual({
			key: "T-1",
			tone: "info",
			text: "T-1 · Fix it — agent replied",
			chime: "reply",
		});
	});

	it("warns when a task needs a decision", () => {
		expect(statusNotice({ ...base, status: "needs_human" })).toMatchObject({
			tone: "warning",
			chime: "attention",
		});
	});

	it("announces a stage that waits on a person by its flow, whatever its name", () => {
		expect(statusNotice({ ...base, status: "check", attention: true })).toEqual(
			{
				key: "T-1",
				tone: "info",
				text: "T-1 · Fix it — waits for you (check)",
				chime: "attention",
			},
		);
	});

	it("announces done with its own chime", () => {
		expect(statusNotice({ ...base, status: "done" })).toMatchObject({
			tone: "success",
			chime: "done",
		});
	});

	it("stays silent for a machine stage and for junk", () => {
		expect(statusNotice({ ...base, status: "building" })).toBeNull();
		expect(statusNotice({ ...base, status: "check" })).toBeNull();
		expect(statusNotice(null)).toBeNull();
		expect(statusNotice("x")).toBeNull();
	});

	it("is quiet for a result ready for review and for a return to work (ADR 0082, 0083)", () => {
		expect(
			statusNotice({ ...base, status: "check", attention: true, review: true }),
		).toEqual({
			key: "T-1",
			tone: "info",
			text: "T-1 · Fix it — result ready for review (check)",
			chime: null,
		});
		expect(
			statusNotice({
				...base,
				status: "returned",
				reason: "AI review не пройден",
				round: 2,
				maxRounds: 6,
			}),
		).toEqual({
			key: "T-1",
			tone: "warning",
			text: "T-1 · Fix it — не прошла проверку перед Review: AI review не пройден. Возвращена в работу, круг 2/6",
			chime: null,
		});
	});
});
