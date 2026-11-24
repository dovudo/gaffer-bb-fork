// A refusal of «Принять все рекомендации» in plain Russian with what to do next. The server and the RPC bridge
// refuse in English («rpc input validation failed», «rework is not allowed in merging»); the owner never sees
// those words: a known one is said again, an unknown one sends him to answer from the task's panel, whose card
// shows the cause.
const OPEN =
	"Откройте задачу и ответьте из её панели: там будет видна причина.";

const RULES: readonly [RegExp, string][] = [
	[
		/input validation failed|is not a JSON value/i,
		"Gaffer не принял запрос: в нём не хватило данных. Откройте задачу и ответьте из её панели.",
	],
	[
		/rejected \(stale\)|stale version|version conflict/i,
		"Задача изменилась, пока вы решали; ничего не применено. Повторите или откройте задачу.",
	],
	[
		/failed to fetch|network|timed? ?out|ECONN|socket hang up/i,
		"Gaffer не ответил. Проверьте, что плагин запущен, и повторите.",
	],
	[
		/is not allowed (in \S+|here)$/,
		"Это действие сейчас недоступно: задача уже в другом состоянии.",
	],
	[
		/needs a change request/,
		"Этому действию нужен текст для агента. Откройте задачу и напишите его.",
	],
	[
		/takes no comment/,
		"Это действие не принимает текст. Откройте задачу и ответьте из её панели.",
	],
	[
		/is a built-in action|is not run by an owner rule/,
		"Это действие запускается только из панели задачи.",
	],
	[
		/investigation is starting/,
		"Разбор запускается; его тред скоро появится в задаче.",
	],
	[/gaffer paused/i, "Gaffer на паузе: слияние начнётся, когда его включат."],
	[
		/approval not picked up/i,
		"Принятие записано, но слияние ещё не началось. Проверьте задачу позже.",
	],
];

const CYRILLIC = /[А-Яа-яЁё]/;

const sentence = (text: string) => (/[.!?…)]$/.test(text) ? text : `${text}.`);

export const acceptRefusal = (message: string): string => {
	const text = message
		.trim()
		.replace(/^(Error:\s*)+/, "")
		.replace(/^Gaffer: /, "")
		.trim();
	const known = RULES.find(([pattern]) => pattern.test(text));

	if (known) {
		return known[1];
	}

	if (CYRILLIC.test(text)) {
		return sentence(text.charAt(0).toUpperCase() + text.slice(1));
	}

	return text === "" ? `Не получилось. ${OPEN}` : `Gaffer отказал. ${OPEN}`;
};
