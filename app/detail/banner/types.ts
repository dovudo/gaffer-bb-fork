import type { LayoutAction } from "../../../src/board/ui.js";

export type Busy =
	| "retry"
	| "resolve"
	| "rebuild"
	| "cancel"
	| "adopt"
	| "investigate"
	| "mark-merged";

export interface BannerFacts {
	/** The pinned stage's actions, for buttonFace (ADR 0024). */
	actions: readonly LayoutAction[];
	/** The stage's kanban effects the pin hides; a button shows only when shows() holds (ADR 0024). */
	hiddenEffects: readonly string[];
	/** Whether the ledger row is parked on a merge conflict, so Resolve and Rebuild can work. */
	conflictStop: boolean;
	/** Whether exactly one finished branch of the task is still in a worktree, so Adopt branch can work. */
	adoptable: boolean;
	/** Whether gaffer holds a ledger row for the task; Mark merged refuses without one. */
	markable: boolean;
}

/** What a banner button reads to gate and face itself; BannerButtons passes `facts` on to every child. */
export type ButtonFacts = Pick<BannerFacts, "actions" | "hiddenEffects">;

/** The busy state and runner every banner button shares. */
export interface BannerRun {
	busy: Busy | null;
	run: (which: Busy, action: () => Promise<string | null>) => Promise<void>;
}
