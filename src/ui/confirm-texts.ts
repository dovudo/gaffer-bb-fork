// The kinds of costly action a confirmation explains, and their one sentence in English and Russian: what
// happens and what cannot be undone.
export enum Costly {
	Approve = "approve",
	Adopt = "adopt",
	MarkMerged = "markMerged",
	Cancel = "cancel",
	Retry = "retry",
	Rebuild = "rebuild",
	Accept = "accept",
	Revert = "revert",
	Delete = "delete",
	Merge = "merge",
}

export enum CopyLang {
	En = "en",
	Ru = "ru",
}

export const SENTENCE: Readonly<Record<CopyLang, Record<Costly, string>>> = {
	[CopyLang.En]: {
		[Costly.Approve]:
			"The branch is merged into main. Only a revert commit can undo a merge.",
		[Costly.Adopt]:
			"The branch is merged as it is, without another check. Only a revert commit can undo it.",
		[Costly.MarkMerged]:
			"The task is closed as merged without a merge by Gaffer; Gaffer stops tracking its branch.",
		[Costly.Cancel]:
			"The agent stops and the task is cancelled. Uncommitted work is lost; you can reopen the task later.",
		[Costly.Retry]:
			"The current branch is thrown away and the task starts again from main. This cannot be undone.",
		[Costly.Rebuild]:
			"The work starts again from a fresh copy of main; the agent keeps the old branch only as context.",
		[Costly.Accept]:
			"The task is closed as done; the agent does no more work on it.",
		[Costly.Revert]: "A revert commit is pushed to the base branch.",
		[Costly.Delete]:
			"The task, its comments, events and attachments are removed for good.",
		[Costly.Merge]: "The branch is merged into main.",
	},
	[CopyLang.Ru]: {
		[Costly.Approve]:
			"Ветка вливается в main. Отменить слияние можно только revert-коммитом.",
		[Costly.Adopt]:
			"Ветка вливается как есть, без повторной проверки. Отменить можно только revert-коммитом.",
		[Costly.MarkMerged]:
			"Задача закрывается как влитая без слияния через Gaffer; Gaffer перестаёт следить за веткой.",
		[Costly.Cancel]:
			"Агент останавливается, задача отменяется. Незакоммиченная работа теряется; задачу можно вернуть позже.",
		[Costly.Retry]:
			"Текущая ветка выбрасывается, задача начинается заново от main. Это нельзя отменить.",
		[Costly.Rebuild]:
			"Работа начинается заново от свежего main; старая ветка остаётся агенту только как контекст.",
		[Costly.Accept]:
			"Задача закрывается как готовая; агент больше над ней не работает.",
		[Costly.Revert]: "В базовую ветку уходит revert-коммит.",
		[Costly.Delete]:
			"Задача, её комментарии, события и вложения удаляются навсегда.",
		[Costly.Merge]: "Ветка вливается в main.",
	},
};
