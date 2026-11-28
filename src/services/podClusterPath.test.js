import assert from "node:assert/strict";
import test from "node:test";

import { adminPodPath } from "./podClusterPath.js";

test("Pod 관리 경로는 클러스터를 path segment로 명시한다", () => {
  assert.equal(adminPodPath("farm"), "/api/admin/clusters/FARM/pods");
  assert.equal(adminPodPath("LAB", "status-refresh"), "/api/admin/clusters/LAB/pods/status-refresh");
  assert.equal(adminPodPath("LAB", "/pod-a/logs"), "/api/admin/clusters/LAB/pods/pod-a/logs");
});

test("legacy 경로나 묵시적 FARM fallback을 만들지 않는다", () => {
  assert.throws(() => adminPodPath(), /Unsupported cluster id/);
  assert.throws(() => adminPodPath("unknown"), /Unsupported cluster id/);
});
