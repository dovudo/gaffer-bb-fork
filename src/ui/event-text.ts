import type { FeedTaskEvent } from "./types.js";

const fieldOf = (payload: unknown, name: string): unknown =>
	typeof payload === "object" && payload !== null
		? Object.entries(payload).find(([key]) => key === name)?.[1]
		: undefined;

const labelList = (value: unknown) =>
	Array.isArray(value)
		? value.filter((item): item is string => typeof item === "string")
		: [];

export const eventText = (event: FeedTaskEvent) => {
	switch (event.kind) {
		case "created":
			return [
				`created in ${String(fieldOf(event.payload, "status") ?? "backlog")}`,
			];
		case "status":
			return [`moved to ${String(fieldOf(event.payload, "to"))}`];
		case "labels": {
			const before = labelList(fieldOf(event.payload, "from"));
			const after = labelList(fieldOf(event.payload, "to"));

			return [
				...after
					.filter((label) => !before.includes(label))
					.map((label) => `added label ${label}`),
				...before
					.filter((label) => !after.includes(label))
					.map((label) => `removed label ${label}`),
			];
		}
		default:
			return [];
	}
};
