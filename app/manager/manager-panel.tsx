import { ThreadChat, useBbNavigate } from "@get-bb/plugin-sdk/app";
import { CloseButton } from "../detail/index.js";
import { Button, ConfirmButton, MenuItem, MoreMenu } from "../shared/index.js";
import { useManager } from "./use-manager.js";

const Note = (props: { text: string; tone?: "error" }) => (
	<p
		className={`px-3 py-2 text-xs ${props.tone ? "text-destructive" : "text-muted-foreground"}`}
	>
		{props.text}
	</p>
);

// The manager's panel on the right (in place of the task's): its head, the session's chat (bb's ThreadChat), and
// «Новая сессия» / «Обновить контекст» / «Открыть в bb ↗».
export const ManagerPanel = (props: { onClose: () => void }) => {
	const manager = useManager();
	const navigate = useBbNavigate();
	const { thread } = manager;

	return (
		<div className="flex h-full min-h-0 flex-col">
			<div className="flex shrink-0 items-center gap-1 border-b border-border px-3 py-2 text-xs">
				<div className="min-w-0 flex-1">
					<h2 className="text-sm font-semibold">Менеджер Gaffer</h2>
					<p className="truncate text-[11px] text-muted-foreground">
						видит все задачи, может менять плагин
					</p>
				</div>
				<ConfirmButton
					confirm
					tone="ghost"
					label="Новая сессия"
					consequence="Текущий разговор уйдёт в архив, новая сессия начнётся со свежей сводкой доски."
					disabled={manager.busy}
					onClick={manager.renew}
				/>
				<MoreMenu label="Ещё о менеджере">
					{(done) => (
						<div className="flex flex-col gap-0.5">
							<MenuItem
								label="Обновить контекст"
								sub="Отправить в разговор свежую сводку доски"
								disabled={manager.busy || thread === null}
								onClick={() => {
									done();
									manager.refresh();
								}}
							/>
						</div>
					)}
				</MoreMenu>
				<Button
					tone="ghost"
					disabled={thread === null}
					title="Открыть сессию в bb (уходит из Gaffer)"
					onClick={() => thread && navigate.toThread(thread.threadId)}
				>
					Открыть в bb ↗
				</Button>
				<CloseButton title="Закрыть" onClick={props.onClose} />
			</div>
			{thread?.note && <Note text={thread.note} />}
			{manager.error && (
				<div className="flex items-center gap-2 px-3 py-2">
					<Note text={manager.error} tone="error" />
					<Button tone="ghost" onClick={manager.retry}>
						Повторить
					</Button>
				</div>
			)}
			{thread === null && !manager.error && (
				<Note text="Открываю сессию менеджера…" />
			)}
			{thread !== null && (
				<ThreadChat
					key={thread.threadId}
					threadId={thread.threadId}
					variant="compact"
					className="min-h-0 flex-1"
				/>
			)}
		</div>
	);
};
