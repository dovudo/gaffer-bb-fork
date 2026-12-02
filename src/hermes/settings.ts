export enum HermesReview {
	Auto = "auto",
	On = "on",
	Off = "off",
}

export const HERMES_SETTINGS = {
	hermesReview: {
		type: "select",
		label: "Gaffer: Hermes review import and sync",
		description:
			"Auto keeps existing Hermes mirrors in sync. On also enables first-time import. Off pauses import and background sync.",
		options: Object.values(HermesReview),
		default: HermesReview.Auto,
	},
} as const;

export const hermesReviewEnabled = (value: string, hasMirror: () => boolean) =>
	value === HermesReview.On || (value !== HermesReview.Off && hasMirror());
