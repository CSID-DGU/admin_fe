import { Alert, KeyValuePairs } from "../design-system";

import { passwordExecutionLabel as label, passwordTargetSummary } from "../utils/passwordExecution";

export default function PasswordExecutionStatus({ execution }) {
  if (!execution?.targets?.length) return null;
  return <Alert type={execution.phase === "RECOVERY_REQUIRED" ? "error" : "info"}
    header={label(execution.phase)}>
    <p>모든 서버 반영이 성공해야 웹 비밀번호가 변경됩니다. 일부 실패 시 기존 비밀번호로 복구하며,
      결과가 불명확하면 관리자 확인이 필요합니다.</p>
    <KeyValuePairs columns={1} items={execution.targets.map((t) => ({
      label: t.cluster,
      value: passwordTargetSummary(t),
    }))} />
  </Alert>;
}
