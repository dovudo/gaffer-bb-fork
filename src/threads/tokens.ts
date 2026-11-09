import type { BbPluginApi } from "@get-bb/plugin-sdk";

// The first `totalTokens` under a `total` object anywhere in an event row.
export const totalTokensOf = (value: unknown, depth = 0): number | null => {
	if (!value || typeof value !== "object" || depth > 6) {
		return null;
	}

	const record = value as Record<string, unknown>;
	const total = record.total as Record<string, unknown> | undefined;

	if (total && typeof total.totalTokens === "number") {
		return total.totalTokens;
	}

	for (const child of Object.values(record)) {
		const found = totalTokensOf(child, depth + 1);

		if (found !== null) {
			return found;
		}
	}

	return null;
};

// The thread's running total from its newest `thread/tokenUsage/updated` event, else null.
export const bbThreadTokens =
	(bb: BbPluginApi) =>
	async (threadId: string): Promise<number | null> => {
		const events = await bb.sdk.threads.events.list({
			threadId,
			types: ["thread/tokenUsage/updated"],
			order: "desc",
			limit: "1",
		});

		return totalTokensOf(events[0]);
	};
