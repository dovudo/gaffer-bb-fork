import { MenuItem, usePersistentState } from "../shared/index.js";
import { playChime } from "../status-toasts/chime.js";
import { SOUND_KEY } from "../status-toasts/index.js";

const isBoolean = (value: unknown): value is boolean =>
	typeof value === "boolean";

// The «⋯» entry that turns the notice chime on and off; turning it on plays it once, so the person hears what
// to expect.
export const SoundToggle = () => {
	const [sound, setSound] = usePersistentState(SOUND_KEY, true, isBoolean);

	return (
		<MenuItem
			label={
				sound ? "♪ Звук уведомлений: включён" : "∅ Звук уведомлений: выключен"
			}
			pressed={sound}
			onClick={() => {
				setSound(!sound);

				if (!sound) {
					playChime("attention");
				}
			}}
		/>
	);
};
