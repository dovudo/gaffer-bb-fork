import { useRealtime } from "@get-bb/plugin-sdk/app";
import { toast } from "sonner";

// Same string the engine publishes; a value import would pull the backend into the app bundle.
const TASK_STATUS_CHANNEL = "gaffer-task-status";

const TOASTS = {
	needs_human: toast.warning,
	review: toast.info,
	done: toast.success,
} as const;

const isToastStatus = (status: unknown): status is keyof typeof TOASTS =>
	typeof status === "string" && Object.hasOwn(TOASTS, status);

// Invisible: toasts when a task moves to review, needs_human or done.
export const StatusToasts = () => {
	useRealtime(TASK_STATUS_CHANNEL, (payload) => {
		if (typeof payload !== "object" || payload === null) {
			return;
		}

		const status = "status" in payload ? payload.status : null;

		if (!isToastStatus(status)) {
			return;
		}

		const key = "key" in payload ? String(payload.key) : "";
		const title = "title" in payload ? String(payload.title) : "";

		TOASTS[status](`${key} · ${title} — ${status}`);
	});

	return null;
};
