// «Правила» (ADR 0077): the owner's rules, for all projects and per project, as editable rows, and «Экспорт» as
// one readable markdown text.
import { useRpc } from "@get-bb/plugin-sdk/app";
import { useEffect, useState } from "react";
import type { RuleView } from "../../src/board/contract-rules.js";
import type { rpcContract } from "../../src/board/index.js";
import { RULES_BUTTON } from "../../src/ui/index.js";
import { PANEL } from "../attention/panel-class.js";
import { Button, messageOf } from "../shared/index.js";
import { RuleRow } from "./rule-row.js";

const RulesPanel = (props: { onClose: () => void }) => {
	const rpc = useRpc<typeof rpcContract>();
	const [rules, setRules] = useState<RuleView[] | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);
	const [markdown, setMarkdown] = useState<string | null>(null);

	useEffect(() => {
		let open = true;

		rpc
			.call("rulesList", {})
			.then((next) => open && setRules(next))
			.catch((cause) => open && setError(messageOf(cause)));

		return () => {
			open = false;
		};
	}, [rpc]);

	const write = async (call: () => Promise<unknown>) => {
		setBusy(true);
		setError(null);

		try {
			await call();
			setRules(await rpc.call("rulesList", {}));
		} catch (cause) {
			setError(messageOf(cause));
		} finally {
			setBusy(false);
		}
	};

	return (
		<section
			aria-label={RULES_BUTTON}
			className={PANEL}
			onKeyDown={(event) => event.key === "Escape" && props.onClose()}
		>
			<header className="flex items-center justify-between gap-2">
				<h2 className="text-sm font-semibold">{RULES_BUTTON}</h2>
				<div className="flex gap-2">
					<Button
						disabled={busy}
						onClick={() =>
							void write(async () =>
								setMarkdown((await rpc.call("rulesExport", {})).markdown),
							)
						}
					>
						Экспорт
					</Button>
					<Button tone="ghost" onClick={props.onClose}>
						Закрыть
					</Button>
				</div>
			</header>
			<p className="text-muted-foreground">
				Gaffer решает сам по правилу, только когда остановка явно под него
				подходит, и пишет в задаче, по какому. Слияние, публикацию, бюджет,
				отмену, смену задачи и приём непрошедшей проверки он всегда спрашивает.
			</p>
			{error && <p className="text-destructive">{error}</p>}
			{rules === null && !error && (
				<p className="text-muted-foreground">Читаю правила…</p>
			)}
			{rules?.length === 0 && (
				<p className="text-muted-foreground">
					Правил пока нет. Ответьте на карточку задачи и нажмите «Сохранить
					правило».
				</p>
			)}
			<ul className="flex flex-col">
				{(rules ?? []).map((rule) => (
					<RuleRow
						key={`${rule.id}:${rule.text}`}
						rule={rule}
						busy={busy}
						onSave={(text) =>
							void write(() => rpc.call("ruleEdit", { id: rule.id, text }))
						}
						onEnable={(enabled) =>
							void write(() => rpc.call("ruleEnable", { id: rule.id, enabled }))
						}
						onRemove={() =>
							void write(() => rpc.call("ruleRemove", { id: rule.id }))
						}
					/>
				))}
			</ul>
			{markdown !== null && (
				<pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded border border-border bg-background/60 p-2">
					{markdown}
				</pre>
			)}
		</section>
	);
};

// The toolbar's «Правила» button and its panel.
export const RulesButton = () => {
	const [open, setOpen] = useState(false);

	return (
		<div className="relative">
			<Button aria-expanded={open} onClick={() => setOpen(!open)}>
				{RULES_BUTTON}
			</Button>
			{open && <RulesPanel onClose={() => setOpen(false)} />}
		</div>
	);
};
