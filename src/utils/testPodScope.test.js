import test from "node:test";
import assert from "node:assert/strict";
import { testPodNodesForCluster, testPodsForCluster } from "./testPodScope.js";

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
