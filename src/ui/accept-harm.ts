// Options «Принять все рекомендации» never runs by itself (ADR 0091): they merge, close or cancel the task, stop
// its agent, reach outside (push, deploy, release, publish, send), or destroy work. A stage action is judged by
// its kind: its effect id, the stage it leads to and its tone. Only a Hermes option, which has a label and no
// kind, is judged by its words.
import { type LayoutAction, Tone } from "../board/ui.js";
import { AcceptLook } from "./accept-look.js";

export type AcceptHarm =
	| AcceptLook.Merge
	| AcceptLook.Close
	| AcceptLook.Stop
	| AcceptLook.Outward
	| AcceptLook.Destroy;

type Rule = readonly [RegExp, AcceptHarm];

// Effect ids are camelCase English (approve, markMerged, epicDone, deployProd…); a substring is enough.
const BY_EFFECT: readonly Rule[] = [
	[/merge|approve|adopt/i, AcceptLook.Merge],
	[/push|deploy|release|publish/i, AcceptLook.Outward],
	[/cancel|close|done|finish|abandon|accept/i, AcceptLook.Close],
	[/stop|kill|abort|halt/i, AcceptLook.Stop],
	[
		/delete|remove|drop|discard|revert|reset|destroy|purge|wipe/i,
		AcceptLook.Destroy,
	],
];

// The stage an action leads to.
const BY_TARGET: ReadonlyMap<string, AcceptHarm> = new Map([
	["done", AcceptLook.Close],
	["canceled", AcceptLook.Close],
	["merging", AcceptLook.Merge],
]);

const BY_LABEL: readonly Rule[] = [
	[/слит|слия|влит|в основную|merge|approve/iu, AcceptLook.Merge],
	[
		/опублик|выкат|выпуст|деплой|релиз|пуш|отправ|push|deploy|release|publish|send/iu,
		AcceptLook.Outward,
	],
	[/отмен|закр[ыо]|заверш|cancel|close/iu, AcceptLook.Close],
	[/останов|прерв|stop|kill|abort/iu, AcceptLook.Stop],
	[
		/удал[иеяю]|стереть|сотри|сброс|откат|необратим|delete|remove|drop|revert|discard|reset/iu,
		AcceptLook.Destroy,
	],
];

const matchOf = (rules: readonly Rule[], text: string) =>
	rules.find(([pattern]) => pattern.test(text))?.[1] ?? null;

export const harmOfAction = (
	action: Pick<LayoutAction, "effect" | "tone" | "target">,
): AcceptHarm | null =>
	matchOf(BY_EFFECT, action.effect) ??
	BY_TARGET.get(action.target ?? "") ??
	(action.tone === Tone.Destructive ? AcceptLook.Destroy : null);

export const harmOfLabel = (label: string) => matchOf(BY_LABEL, label);
