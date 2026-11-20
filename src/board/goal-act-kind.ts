// What the goal's panel does with the goal's branch and its pull request (ADR 0075). A refusal comes back as
// `{ok: false, message}` in plain Russian, never as a thrown error.
// Import-free: the board UI reads it (src/board/ui.ts).
export enum GoalPrAct {
	// «Слить сейчас»: out of draft if needed, then gh pr merge with the project's method.
	Merge = "merge",
	// «Перевести в ready, солью сам на GitHub».
	Ready = "ready",
	// «Создать задачу-починку»: a task in the goal with the failed checks or the conflict.
	Fix = "fix",
	// «Повторить»: publish the branch and the pull request again after a failure.
	Retry = "retry",
}
