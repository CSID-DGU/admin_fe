import assert from "node:assert/strict";
import test from "node:test";

import { canonicalClusterId, optionalClusterId } from "./clusterId.js";

test("FARM과 LAB만 대소문자를 정규화해 허용한다", () => {
  assert.equal(canonicalClusterId("farm"), "FARM");
  assert.equal(canonicalClusterId(" LAB "), "LAB");
});

test("빈 값과 알 수 없는 클러스터를 FARM으로 추측하지 않는다", () => {
  assert.throws(() => canonicalClusterId(), /Unsupported cluster id/);
  assert.throws(() => canonicalClusterId("dev"), /Unsupported cluster id/);
  assert.equal(optionalClusterId(null), null);
  assert.equal(optionalClusterId(""), null);
  assert.throws(() => optionalClusterId("dev"), /Unsupported cluster id/);
});
