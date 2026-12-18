import assert from "node:assert/strict";
import test from "node:test";
import { changeRequestError } from "./changeRequestError.js";
test("409라고 이미 처리됐다고 바꾸지 않는다", () => {
  assert.equal(changeRequestError({ status: 409, message: "계정 작업이 진행 중입니다." }), "계정 작업이 진행 중입니다.");
});
test("실제 종료와 반영 중 오류를 구분한다", () => {
  assert.match(changeRequestError({ code: "PASSWORD_RESET_IN_PROGRESS" }), /진행 중/);
  assert.match(changeRequestError({ code: "PASSWORD_RESET_ALREADY_CLOSED" }), /완료되거나 거절/);
});
test("부분 반영 후 재승인 안내를 대기 안내로 덮어쓰지 않는다", () => {
  const message = "같은 비밀번호로 재승인해 완료해 주세요.";
  assert.equal(changeRequestError({ code: "PASSWORD_RESET_IN_PROGRESS", message }), message);
});
