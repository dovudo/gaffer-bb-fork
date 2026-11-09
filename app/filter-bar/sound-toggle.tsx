import { usePersistentState } from "../shared/index.js";
import { playChime } from "../status-toasts/chime.js";
import { SOUND_KEY } from "../status-toasts/index.js";

const isBoolean = (value: unknown): value is boolean =>
	typeof value === "boolean";

// Turns the notice chime on and off; turning it on plays it once, so the person hears what to expect.
export const SoundToggle = () => {
	const [sound, setSound] = usePersistentState(SOUND_KEY, true, isBoolean);

	return (
		<button
			type="button"
			aria-pressed={sound}
			aria-label="Notification sound"
			title={sound ? "Sound on: press to mute" : "Sound off: press to unmute"}
			onClick={() => {
				setSound(!sound);

				if (!sound) {
					playChime("attention");
				}
			}}
			className="inline-flex size-6 items-center justify-center rounded-full border border-border text-xs text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
		>
			{sound ? "♪" : "∅"}
		</button>
	);
};
