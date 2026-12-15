import test from "node:test";
import assert from "node:assert/strict";
import { formatGroupValue } from "./groupValue.js";

const options = [
  { groupId: 11, ubuntuGid: 1001, groupName: "lab-a" },
  { groupId: 12, ubuntuGid: 1002, groupName: "lab-b" },
];

test("DB 그룹 ID 배열과 JSON 문자열을 그룹명으로 바꾼다", () => {
  assert.equal(formatGroupValue([11, 12], options), "lab-a, lab-b");
  assert.equal(formatGroupValue("[11]", options), "lab-a");
});

test("배포 전에 저장된 GID 배열도 계속 표시한다", () => {
  assert.equal(formatGroupValue([1001, 1002], options), "lab-a, lab-b");
});

test("모르는 그룹 ID, 빈 값, 잘못된 JSON", () => {
  assert.equal(formatGroupValue([999], options), "그룹 ID 999");
  assert.equal(formatGroupValue("[]", options), "");
  assert.equal(formatGroupValue("abc", options), "abc");
  assert.equal(formatGroupValue(null, options), null);
});
