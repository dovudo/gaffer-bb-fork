import type { Engine } from "../engine/index.js";

// The engine exists once the core is ready; handlers read it through `current`.
export const engineRef = () => {
	const ref: { engine: Engine | null } = { engine: null };

	return { ref, current: () => ref.engine };
};
