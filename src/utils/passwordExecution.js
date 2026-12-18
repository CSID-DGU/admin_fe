const LABELS = {
  READY: "실행 대기", APPLYING: "서버 비밀번호 반영 중", ROLLING_BACK: "기존 비밀번호로 복구 중",
  RECOVERY_REQUIRED: "복구 필요 — 새 변경·재승인 금지", ROLLED_BACK: "기존 비밀번호로 복구 완료",
  COMPLETED: "변경 완료", WAITING: "작업 결과 확인 중", SUCCESS: "성공", FAILED: "실패", UNCHANGED: "변경 없이 거절됨",
};
export const passwordExecutionLabel = (value) => LABELS[value] ?? value ?? "미시작";
export const passwordTargetSummary = (target) =>
  `변경: ${passwordExecutionLabel(target.applyState)} (작업 ${target.jobId ?? "미확인"}) / 복구: ${passwordExecutionLabel(target.rollbackState)} (작업 ${target.rollbackJobId ?? "미확인"})`;
