const BAR_INDEXES = [0, 1, 2];

export const Bars = (props: { bars: number }) =>
	BAR_INDEXES.map((index) => (
		<rect
			key={index}
			x={2 + index * 3.6}
			y={9 - index * 3}
			width="2.4"
			height={3 + index * 3}
			rx="0.6"
			className={
				index < props.bars ? "fill-foreground" : "fill-muted-foreground/30"
			}
		/>
	));
