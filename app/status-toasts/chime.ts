// A short, quiet chime made with Web Audio: no sound file to ship. Two soft sine notes for "needs you"
// and "agent replied", one lower note for "done". A browser that blocks audio before the first click
// just stays silent.
const NOTES = {
	attention: [659.25, 880],
	reply: [587.33, 783.99],
	done: [523.25],
} as const;

export type Chime = keyof typeof NOTES;

const PEAK = 0.06;
const NOTE_SECONDS = 0.22;
const GAP_SECONDS = 0.11;

let context: AudioContext | null = null;

export const playChime = (kind: Chime) => {
	try {
		context ??= new AudioContext();

		const audio = context;

		if (audio.state === "suspended") {
			void audio.resume();
		}

		NOTES[kind].forEach((frequency, index) => {
			const start = audio.currentTime + index * GAP_SECONDS;
			const oscillator = audio.createOscillator();
			const gain = audio.createGain();

			oscillator.type = "sine";
			oscillator.frequency.value = frequency;
			// A fast attack and a smooth fade: no click at either end.
			gain.gain.setValueAtTime(0, start);
			gain.gain.linearRampToValueAtTime(PEAK, start + 0.015);
			gain.gain.exponentialRampToValueAtTime(0.0001, start + NOTE_SECONDS);
			oscillator.connect(gain).connect(audio.destination);
			oscillator.start(start);
			oscillator.stop(start + NOTE_SECONDS + 0.02);
		});
	} catch {
		// No audio in this browser: the toast still shows.
	}
};
