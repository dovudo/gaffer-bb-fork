import { StageName } from "../flow/index.js";
import {
	goalQuestionBrief,
	goalQuestionText,
	goalState,
	goalTasks,
} from "../goal-budget/index.js";
import {
	CommentKind,
	QuestionSource,
	Stage,
	type Task,
} from "../store/index.js";
import { CHANGED_CHANNEL } from "./call.js";
import type { Engine } from "./types.js";

const CLOSED: string[] = [Stage.Done, Stage.Canceled];
const UNSTARTED: string[] = [StageName.Backlog, StageName.Todo];

const say = (engine: Engine, taskId: string, body: string) =>
	engine.store.addComment({
		taskId,
		kind: CommentKind.System,
		authorName: "Gaffer",
		body,
	});

// "Stop the remaining tasks": the goal's tasks that have not started are held (and lose their autostart) until a
// person presses Start; the running ones finish their round.
const holdUnstarted = async (engine: Engine, goal: Task) => {
	for (const task of goalTasks(engine.store, goal)) {
		const link = engine.store.getCoreTask(task.id);
		const core = link ? await engine.core.getTask(link.coreTaskId) : undefined;

		if (!core || !UNSTARTED.includes(core.stageName) || core.data.held) {
			continue;
		}

		await engine.core.update(core.id, (data) => ({ ...data, held: true }));
		engine.store.setAutostart(task.id, false);
		say(
			engine,
			task.id,
			`Gaffer: цель ${goal.key} израсходовала бюджет токенов, задача остановлена до «Старт»`,
		);
	}
};

// One pass over the goals with a goal budget (ADR 0076): a goal over it asks the owner once per limit, as a
// blocking question on the goal (the goal goes to Needs you); the queue and the autostart hold its tasks that have
// not started meanwhile (goalHoldOf). The answer "stop" holds them for good.
export const watchGoalBudgets = async (engine: Engine) => {
	for (const goalId of engine.store.planEpicIds()) {
		const goal = engine.store.getTaskById(goalId);
		const state =
			goal && !CLOSED.includes(goal.stage)
				? goalState(engine.store, goal)
				: null;

		if (!goal || !state?.over) {
			continue;
		}

		if (!state.asked) {
			engine.store.addOwnerQuestion({
				taskId: goal.id,
				question: goalQuestionText(state.used, state.limit),
				blocking: true,
				source: QuestionSource.Gaffer,
				brief: goalQuestionBrief(state.used, state.limit),
			});
			say(
				engine,
				goal.id,
				`Gaffer: задачи цели израсходовали ${state.used} из ${state.limit} токенов бюджета цели; не начатые задачи ждут вашего ответа`,
			);
			engine.publish(CHANGED_CHANNEL, {});
			continue;
		}

		if (state.stopped) {
			await holdUnstarted(engine, goal);
		}
	}
};
