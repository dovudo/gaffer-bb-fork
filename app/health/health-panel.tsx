import type { HealthView } from "../../src/board/ui.js";
import { clockTime } from "../../src/ui/index.js";

// The strip's panel: the engine's own message, then per project machine its projects, the tasks waiting for it,
// the lost calls of the last hour and the newest errors.
export const HealthPanel = (props: { view: HealthView }) => {
	const { core, machines } = props.view;

	return (
		<div className="mt-2 space-y-2 border-t border-border/60 pt-2 text-[12px]">
			{core.message && core.state !== "ready" && (
				<p className="text-muted-foreground">Движок: {core.message}</p>
			)}
			{machines.map((machine) => (
				<div key={machine.machine} className="space-y-0.5">
					<p className="font-medium">
						{machine.machineName ?? machine.machine}
						{machine.projects.length > 0 && (
							<span className="font-normal text-muted-foreground">
								{" "}
								· проекты {machine.projects.join(", ")}
							</span>
						)}
					</p>
					<p className="text-muted-foreground">
						Ждут связи: {machine.waiting} · обрывов за час: {machine.drops}
					</p>
					{machine.errors.length > 0 && (
						<ul className="font-mono text-[11px] text-muted-foreground">
							{machine.errors.map((error) => (
								<li key={`${error.at}-${error.text}`}>
									{clockTime(error.at)} {error.text}
								</li>
							))}
						</ul>
					)}
				</div>
			))}
		</div>
	);
};
