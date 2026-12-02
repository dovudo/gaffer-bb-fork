import { describe, expect, it } from "vitest";
import { decisionBrief } from "./decision-brief.js";
import { fallbackReviewNote, reviewerNotice } from "./reviewer-notice.js";

const NOV_13 = Date.UTC(2026, 10, 13, 12);

const down = (provider: string, model: string, error: string) => ({
	provider,
	model,
	machine: "host-1",
	machineName: "build-server",
	error,
	firstAt: NOV_13,
	lastAt: NOV_13,
	count: 3,
	place: null,
	pushed: { down: true, day: false },
});

const AUTH =
	"Provider authorization failed — Your access token could not be refreshed.";

describe("the reviewer notice (ADR 0076)", () => {
	it("is absent while every reviewer works", () => {
		expect(reviewerNotice({ down: [] })).toBeNull();
	});

	it("names the primary, the machine, the date and the login to run", () => {
		const notice = reviewerNotice({
			down: [down("codex", "gpt-6.1-sol", AUTH)],
		});

		expect(notice).toEqual({
			title:
				"Основной ревьюер недоступен с 13 ноября: Codex на build-server не авторизован. Проверки идут на запасном (Claude проверяет Claude).",
			fix: "Войдите в Codex на сервере: codex login",
			both: false,
		});
	});

	it("says when both are down that the reviews wait and are retried", () => {
		const notice = reviewerNotice({
			down: [
				down("codex", "gpt-6.1-sol", AUTH),
				down("claude-code", "claude-opus-5-5", "Host is not connected"),
			],
		});

		expect(notice?.both).toBe(true);
		expect(notice?.title).toContain("Ревьюеры недоступны");
		expect(notice?.title).toContain("Gaffer повторит сам");
		expect(notice?.fix).toContain("Host is not connected");
	});
});

const FALLBACK_COMMENT =
	"Reviewed by the fallback reviewer claude-opus-5-5: the primary is unavailable - codex/gpt-6.1-sol: the thread ended as error\n\n**AI review (claude-opus-5-5), round 1/2: passed.**";

describe("a review by the fallback reviewer", () => {
	it("is noted from the last review comment only", () => {
		expect(fallbackReviewNote([{ body: FALLBACK_COMMENT }])).toBe(
			"Проверял запасной ревьюер claude-opus-5-5: основной недоступен (codex/gpt-6.1-sol: the thread ended as error).",
		);
		expect(
			fallbackReviewNote([
				{ body: FALLBACK_COMMENT },
				{ body: "**AI review (gpt-6.1-sol), round 2/2: passed.**" },
			]),
		).toBeNull();
	});

	it("goes to the decision card's folded facts, not its question", () => {
		const brief = decisionBrief({
			parked: false,
			reason: null,
			actions: [],
			questions: [],
			comments: [{ actor: "Opus · AI review", body: FALLBACK_COMMENT }],
			conflict: false,
		});

		expect(brief.folded.reviewer).toContain("запасной ревьюер");
		expect(brief.question).not.toContain("запасной");
	});
});
