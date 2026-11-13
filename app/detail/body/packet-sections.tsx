import type { TaskDetail } from "../../../src/board/ui.js";
import { formatTime, MarkdownBody } from "../../shared/index.js";
import { Section } from "../section/index.js";

type Packet = NonNullable<TaskDetail["reviewPacket"]>;

/** `open`: the task waits for the person's review, so the packet is what they came to read. */
export const PacketSections = (props: { packet: Packet; open: boolean }) => {
	const { packet } = props;

	return (
		<>
			<Section title="Review packet" collapsed={!props.open}>
				<div className="space-y-2 rounded-md border border-primary/40 bg-primary/5 p-3">
					<div className="text-xs text-muted-foreground">
						{formatTime(packet.at)}
					</div>
					<MarkdownBody source={packet.markdown} />
				</div>
			</Section>
			{packet.verify.length > 0 && (
				<Section title="Verify" collapsed={!props.open}>
					<ul className="space-y-0.5 font-mono text-xs">
						{packet.verify.map((check) => (
							<li
								key={check.name}
								className={check.ok ? "text-emerald-500" : "text-destructive"}
							>
								{check.ok ? "pass" : "FAIL"} {check.name}
								{check.summary ? `: ${check.summary}` : ""}
							</li>
						))}
					</ul>
				</Section>
			)}
		</>
	);
};
