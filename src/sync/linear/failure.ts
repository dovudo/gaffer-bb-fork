import { type Failure, FailureKind } from "../types.js";

export const failure = (kind: FailureKind, message: string): Failure => ({
	kind,
	message,
});

export const NO_KEY = failure(
	FailureKind.NoKey,
	"Linear не подключён: нет ключа LINEAR_API_KEY в ~/.config/gaffer-bb/sync.env на машине сервера bb",
);

export const REFUSED = failure(
	FailureKind.Refused,
	"Linear не принял ключ из ~/.config/gaffer-bb/sync.env: проверьте его или выпустите новый",
);

export const RATE_LIMITED = failure(
	FailureKind.RateLimited,
	"Linear просит подождать: слишком много запросов, повторю позже",
);

export const TIMEOUT = failure(
	FailureKind.Timeout,
	"Linear не ответил вовремя, повторю позже",
);

export const network = (error: unknown) =>
	failure(
		FailureKind.Network,
		`Нет связи с Linear: ${error instanceof Error ? error.message : String(error)}`,
	);

export const broken = (detail: string) =>
	failure(FailureKind.Broken, `Linear ответил непонятно: ${detail}`.trim());

const REFUSED_CODES = new Set(["AUTHENTICATION_ERROR", "FORBIDDEN"]);

// The failure of an answer with GraphQL errors or a bad status; undefined when it is fine.
export const answerFailure = (
	status: number,
	codes: readonly string[],
	firstMessage: string | undefined,
): Failure | undefined => {
	if (status === 429 || codes.includes("RATELIMITED")) {
		return RATE_LIMITED;
	}

	if (
		status === 401 ||
		status === 403 ||
		codes.some((code) => REFUSED_CODES.has(code))
	) {
		return REFUSED;
	}

	if (status >= 400 || firstMessage !== undefined) {
		return broken(`${status} ${firstMessage ?? ""}`);
	}

	return undefined;
};
