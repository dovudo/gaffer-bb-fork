import type { Stage } from "../../../src/board/ui.js";

export type Mode = "release" | "status" | "delete";

/** Each handler returns the error message, or null on success. */
export interface DangerHandlers {
	onRelease: () => Promise<string | null>;
	onSetStatus: (status: Stage) => Promise<string | null>;
	onDelete: (force: boolean) => Promise<string | null>;
}

/** `hiddenEffects`: the stage's kanban effects the pin hides; Release shows only when they keep it (ADR 0024). */
export interface DangerMenuProps extends DangerHandlers {
	status: Stage;
	hiddenEffects: readonly string[];
	/** False hides "Set status…": a mirrored Hermes task is moved only by its Hermes card (ADR 0071). */
	setStatus?: boolean;
}
