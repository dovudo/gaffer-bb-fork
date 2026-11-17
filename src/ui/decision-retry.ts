import type { OutageRetry } from "./decision-types.js";

// When gaffer tries an outage again, as far as the card knows: "Следующая попытка в 14:05 · попытка 2 из 3".
export const retryLine = (
	retry: OutageRetry | null,
	timeOf: (at: number) => string,
): string | null => {
	if (!retry) {
		return null;
	}

	const parts = [
		...(retry.at === undefined
			? []
			: [`Следующая попытка в ${timeOf(retry.at)}`]),
		...(retry.attempt === undefined
			? []
			: [
					`попытка ${retry.attempt}${retry.max === undefined ? "" : ` из ${retry.max}`}`,
				]),
	];

	return parts.length === 0 ? null : parts.join(" · ");
};
