import assert from "node:assert/strict";
import { test } from "node:test";
import { USER_ROLES, findUserRole } from "./userRoles.js";

test("등급은 서버 관리자, LAB 관리자, 사용자 셋이다", () => {
  assert.deepEqual(USER_ROLES.map((role) => role.label), ["서버 관리자", "LAB 관리자", "사용자"]);
});

test("등급 값으로 표시 이름을 찾고, 모르는 값은 사용자로 본다", () => {
  assert.equal(findUserRole("LAB_ADMIN").label, "LAB 관리자");
  assert.equal(findUserRole("ADMIN").label, "서버 관리자");
  assert.equal(findUserRole(undefined).value, "USER");
});
