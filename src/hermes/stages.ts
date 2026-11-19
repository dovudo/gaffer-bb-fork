// The stages of a mirrored Hermes card (ADR 0071). The ids are the core's own where one fits: `needs_human` is
// required of every flow and `canceled` is the terminal lane of what is not needed. Import-free: the task panel
// reads it too.
export enum HermesStage {
	Later = "backlog",
	Owner = "needs_human",
	Hermes = "hermes_working",
	Check = "checking",
	Done = "done",
	Dismissed = "canceled",
}
