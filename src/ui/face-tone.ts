// Every tone of the app's Button (app/shared/button.tsx). String members, so each fits the app's literal
// ButtonTone union. Controls keep their literal tone (Approve success, Revert warning, Cancel revert ghost);
// only a retoned action takes a SpecFaceTone (ADR 0024).
export enum FaceTone {
	Default = "default",
	Primary = "primary",
	Success = "success",
	Warning = "warning",
	Danger = "danger",
	Ghost = "ghost",
}
