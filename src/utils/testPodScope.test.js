import test from "node:test";
import assert from "node:assert/strict";
import { testPodNodesForCluster, testPodRequestStatus, testPodsForCluster } from "./testPodScope.js";

test("FARM과 LAB 노드는 serverName 정본으로 분리한다", () => {
  const nodes = [
    { nodeId: "farm1", serverName: "FARM" },
    { nodeId: "lab5", serverName: "lab" },
    { nodeId: "lab-looking-name", serverName: "FARM" },
    { nodeId: "unknown" },
  ];

  assert.deepEqual(testPodNodesForCluster(nodes, "LAB").map((node) => node.nodeId), ["lab5"]);
  assert.deepEqual(testPodNodesForCluster(nodes, "FARM").map((node) => node.nodeId), ["farm1", "lab-looking-name"]);
});

test("테스트 Pod 목록도 선택한 클러스터만 보인다", () => {
  const containers = [
    { id: "1", test: true, clusterId: "FARM" },
    { id: "2", test: true, clusterId: "LAB" },
    { id: "3", test: false, clusterId: "LAB" },
    { id: "4", test: true, clusterId: null },
  ];

  assert.deepEqual(testPodsForCluster(containers, "LAB").map((container) => container.id), ["2"]);
});

test("자동 생성 요청만 Pod가 없는 대기·진행·실패 상태를 사용한다", () => {
  assert.deepEqual(testPodRequestStatus(true, "PENDING"), { type: "pending", key: "testCreateQueued" });
  assert.deepEqual(testPodRequestStatus(true, "PROCESSING"), { type: "in-progress", key: "testCreating" });
  assert.deepEqual(testPodRequestStatus(true, "DENIED"), { type: "error", key: "testCreateFailed" });
  for (const status of ["PENDING", "PROCESSING", "DENIED"]) {
    assert.equal(testPodRequestStatus(false, status), null);
    assert.equal(testPodRequestStatus(undefined, status), null);
  }
  for (const status of ["Pending", "Running", "FULFILLED"]) {
    assert.equal(testPodRequestStatus(true, status), null);
  }
});
