// Extra rules for a goal that is about evaluating something. They shape the plan like an experiment: the
// cases and the hold-out first, a baseline before any fix, an offline gate and a report at the end.
export const EVAL_PLAN_RULES = [
	"This goal is about checking or evaluating something. Plan it as an experiment, not as an ad-hoc list of fixes, and follow the checklist below. Use a local stand or synthetic data only, never production data or systems.",
	"One task builds the case matrix (its dimensions, cases across them, the unhappy and hostile corners) and freezes the hold-out (about a quarter, committed before any fixing). Every task that fixes or tunes anything lists it in `dependsOn`.",
	"One task runs the baseline before any fix and stores the per-item results with the source revision and the cost. Every task that fixes a defect lists the baseline task in `dependsOn`.",
	"One task records the real model answers once under a cost cap and adds an offline replay test, so the benchmark becomes a free regression gate; a corrupted recording or a changed prompt version must fail it.",
	"The last task writes the report: the evidence (baseline, after-run, per-item diff), the hold-out results apart, the findings left unfixed with the reason, and recommendations including the deferred work (for example a blind test on real data).",
	"The acceptance criteria name the scoring dimensions and say which of them is zero-tolerance (for example leaks of other people's data, invented commitments). 'Quality improves' is not a criterion.",
	"Every task states its cost cap, or 'offline, free', and what it must not touch (production data, other people's code, merge, deploy, sending).",
];
