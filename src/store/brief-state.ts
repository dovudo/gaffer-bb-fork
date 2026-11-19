// Where the owner brief of a stop stands (ADR 0069): waiting for a free briefer, being written, accepted, or
// given up (timeout, refused three times, no machine); a failed brief leaves the decision card as it is.
export enum BriefState {
	Queued = "queued",
	Running = "running",
	Ready = "ready",
	Failed = "failed",
}
