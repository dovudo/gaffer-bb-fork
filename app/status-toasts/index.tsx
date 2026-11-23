import { useRealtime } from "@get-bb/plugin-sdk/app";
import { toast } from "sonner";
import { isOwnEcho, statusNotice } from "../../src/ui/index.js";
import { ownActionAt, readPersisted } from "../shared/index.js";
import { playChime } from "./chime.js";

// Same string the engine publishes; a value import would pull the backend into the app bundle.
const TASK_STATUS_CHANNEL = "gaffer-task-status";
// The "sound" preference of SoundToggle; read per message, so the toggle acts at once.
export const SOUND_KEY = "sound";

const isBoolean = (value: unknown): value is boolean =>
	typeof value === "boolean";

// Invisible: a toast and a quiet chime when a task starts to wait on the person, when an agent answers
// their comment, and when a task is done. A notice that only echoes the person's own action of the last
// seconds stays quiet: that action already showed its toast.
export const StatusToasts = () => {
	useRealtime(TASK_STATUS_CHANNEL, (payload) => {
		const notice = statusNotice(payload);

		if (
			!notice ||
			(notice.chime !== "reply" &&
				isOwnEcho(ownActionAt(notice.key), Date.now()))
		) {
			return;
		}

		toast[notice.tone](notice.text);

		// A result ready for review and a return to work are quiet (ADR 0082, 0083).
		if (notice.chime && readPersisted(SOUND_KEY, true, isBoolean)) {
			playChime(notice.chime);
		}
	});

	return null;
};
