import assert from "node:assert/strict";
import test from "node:test";
import { passwordExecutionLabel, passwordTargetSummary } from "./passwordExecution.js";

test("복구 필요와 완료를 구분하고 임의로 승인 대기로 표현하지 않는다", () => {
  assert.match(passwordExecutionLabel("RECOVERY_REQUIRED"), /복구 필요.*재승인 금지/);
  assert.match(passwordExecutionLabel("ROLLING_BACK"), /복구 중/);
  assert.match(passwordExecutionLabel("ROLLED_BACK"), /복구 완료/);
  assert.equal(passwordExecutionLabel(null), "미시작");
});
test("서버별 변경과 롤백 작업 번호를 구분하고 비밀번호 필드를 표시하지 않는다", () => {
  const text = passwordTargetSummary({ applyState: "SUCCESS", jobId: 7,
    rollbackState: "RECOVERY_REQUIRED", rollbackJobId: 8, passwordHash: "sensitive" });
  assert.match(text, /변경: 성공 \(작업 7\)/);
  assert.match(text, /복구: 복구 필요.*작업 8/);
  assert.ok(!text.includes("sensitive"));
});
