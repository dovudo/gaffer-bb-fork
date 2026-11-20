// The board's notice of a reviewer that is down, and the pushes about it (ADR 0076). Browser-safe: type imports only.
import type {
	ReviewerDown,
	ReviewerNoticeView,
} from "../reviewer-health/types.js";

type Shown = ReviewerDown & { machineName: string | null };

const PROVIDERS: Record<string, string> = {
	codex: "Codex",
	"claude-code": "Claude",
};

const LOGIN: Record<string, string> = {
	codex: "codex login",
	"claude-code": "claude login",
};

const AUTH =
	/authori[sz]|sign in|log ?in|access token|auth_required|unauthenticated|401/i;

export const providerName = (provider: string) =>
	PROVIDERS[provider] ?? provider;

const placeOf = (item: Shown) =>
	item.machineName ?? item.machine ?? "этой машине";

export const isAuthError = (error: string) => AUTH.test(error);

export const dayText = (at: number) =>
	new Date(at).toLocaleDateString("ru-RU", { day: "numeric", month: "long" });

const what = (item: Shown) =>
	`${providerName(item.provider)} на ${placeOf(item)} ${isAuthError(item.error) ? "не авторизован" : "недоступен"}`;

// One line on what to do about it.
export const fixLine = (item: Shown) => {
	const login = LOGIN[item.provider];

	if (isAuthError(item.error) && login) {
		return `Войдите в ${providerName(item.provider)} на сервере: ${login}`;
	}

	return `Проверьте ${providerName(item.provider)} на ${placeOf(item)}: ${item.error}`;
};

export type ReviewerNotice = { title: string; fix: string; both: boolean };

// The notice, or null when every reviewer works. Two or more down: the reviews wait and are retried by themselves.
export const reviewerNotice = (
	view: ReviewerNoticeView,
): ReviewerNotice | null => {
	const [first, ...rest] = [...view.down].sort((a, b) => a.firstAt - b.firstAt);

	if (!first) {
		return null;
	}

	const since = dayText(first.firstAt);

	if (rest.length > 0) {
		const all = [first, ...rest];

		return {
			title: `Ревьюеры недоступны с ${since}: ${all.map(what).join("; ")}. Проверки не идут, задачи ждут, Gaffer повторит сам.`,
			fix: all.map(fixLine).join(" · "),
			both: true,
		};
	}

	const self =
		first.provider === "claude-code" ? "" : " (Claude проверяет Claude)";

	return {
		title: `Основной ревьюер недоступен с ${since}: ${what(first)}. Проверки идут на запасном${self}.`,
		fix: fixLine(first),
		both: false,
	};
};

// The push when a reviewer goes down (`day`: when it has been down for a day).
export const reviewerPush = (item: Shown, day: boolean) => ({
	title: day
		? "Gaffer: ревьюер недоступен уже сутки"
		: "Gaffer: ревьюер недоступен",
	body: `${what(item)}: ${item.error}. Проверки идут на запасном ревьюере. ${fixLine(item)}`,
});

const REVIEW = /\*\*(AI review|Evaluat)|^Reviewed by the fallback reviewer/m;
const FALLBACK =
	/^Reviewed by the fallback reviewer (\S+): the primary is unavailable - (.*)$/m;

// The decision card's folded note when the last AI review or evaluation ran on the fallback reviewer.
export const fallbackReviewNote = (
	comments: readonly { body: string }[],
): string | null => {
	const last = [...comments]
		.reverse()
		.find((comment) => REVIEW.test(comment.body));
	const found = last ? FALLBACK.exec(last.body) : null;

	return found
		? `Проверял запасной ревьюер ${found[1]}: основной недоступен (${found[2]}).`
		: null;
};
