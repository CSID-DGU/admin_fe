import test from "node:test";
import assert from "node:assert/strict";
import { groupLabel, migrationCandidates, servedGroups } from "./nodeResourceGroups.js";

const lab5 = {
  nodeId: "LAB5", resourceGroupName: "RTX A6000 Cluster", numberGpu: 7,
  resourceGroups: [
    { rsgroupId: 6, resourceGroupName: "RTX A6000 Cluster", numberGpu: 3 },
    { rsgroupId: 9, resourceGroupName: "RTX PRO 5000 Cluster", numberGpu: 4 },
  ],
};
const lab9 = { nodeId: "LAB9", resourceGroupName: "RTX 6000 Ada Cluster", numberGpu: 6, resourceGroups: [{ rsgroupId: 7, resourceGroupName: "RTX 6000 Ada Cluster", numberGpu: 6 }] };
const lab1 = { nodeId: "LAB1", resourceGroupName: "RTX 3090 Cluster", numberGpu: 8, resourceGroups: [{ rsgroupId: 4, resourceGroupName: "RTX 3090 Cluster", numberGpu: 8 }] };
const lab7 = { nodeId: "LAB7", resourceGroupName: "RTX 3090 Cluster", numberGpu: 6, resourceGroups: [{ rsgroupId: 4, resourceGroupName: "RTX 3090 Cluster", numberGpu: 6 }] };

test("섞인 노드는 그룹 이름을 모두 보인다", () => {
  assert.equal(groupLabel(lab5), "RTX A6000 Cluster + RTX PRO 5000 Cluster");
  assert.equal(groupLabel(lab1), "RTX 3090 Cluster");
  assert.equal(groupLabel({ nodeId: "old", resourceGroupName: "X", numberGpu: 2 }), "X");
  assert.deepEqual(servedGroups({ resourceGroupName: "X", numberGpu: 2 }), [{ rsgroupId: null, resourceGroupName: "X", numberGpu: 2 }]);
});

test("PRO 5000 신청의 이동 후보는 그 그룹 이름과 그룹 GPU 수로 보인다", () => {
  const c = migrationCandidates([lab1, lab5, lab9], "lab5", 9);
  assert.deepEqual(c.map((n) => [n.nodeId, n.displayGroupName, n.displayGpu]), [["LAB5", "RTX PRO 5000 Cluster", 4]]);
});

test("A6000 신청은 A6000 3장으로 보인다", () => {
  const c = migrationCandidates([lab5, lab9], "lab5", "6");
  assert.deepEqual(c.map((n) => [n.nodeId, n.displayGroupName, n.displayGpu]), [["LAB5", "RTX A6000 Cluster", 3]]);
});

test("일반 그룹은 그 그룹의 노드가 모두 후보다", () => {
  const c = migrationCandidates([lab1, lab5, lab7], "lab1", 4);
  assert.deepEqual(c.map((n) => [n.nodeId, n.displayGpu]), [["LAB1", 8], ["LAB7", 6]]);
});

test("옛 응답(그룹 목록 없음)이나 신청 그룹을 모르면 현재 노드의 기본 그룹으로 고른다", () => {
  const old = [{ nodeId: "LAB1", resourceGroupName: "A", numberGpu: 8 }, { nodeId: "LAB7", resourceGroupName: "A", numberGpu: 6 }, { nodeId: "LAB9", resourceGroupName: "B", numberGpu: 6 }];
  assert.deepEqual(migrationCandidates(old, "lab1", 4).map((n) => n.nodeId), ["LAB1", "LAB7"]);
  assert.deepEqual(migrationCandidates([lab1, lab5, lab7], "lab1", null).map((n) => n.nodeId), ["LAB1", "LAB7"]);
});
