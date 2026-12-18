import assert from "node:assert/strict";
import test from "node:test";
import { groupsForCluster } from "./clusterGroups.js";
test("동일 이름의 FARM/LAB 그룹을 섞지 않고 미지정 그룹을 제외한다", () => {
  const groups = [{ groupId: 1, serverName: "FARM" }, { groupId: 2, serverName: "LAB" }, { groupId: 3 }];
  assert.deepEqual(groupsForCluster(groups, "LAB").map(g => g.groupId), [2]);
  assert.deepEqual(groupsForCluster(groups, "FARM").map(g => g.groupId), [1]);
});
