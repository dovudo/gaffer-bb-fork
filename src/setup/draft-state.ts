// Where a describe-flow thread is (ADR 0027). No imports: src/board/ui.ts re-exports it for the browser.
export enum DraftState {
	Running = "running",
	Failed = "failed",
	Done = "done",
}
