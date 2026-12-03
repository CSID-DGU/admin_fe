// 노드가 신청을 받는 리소스 그룹. admin_be가 resourceGroups(그룹별 GPU 수)를 주면 그것을, 옛 응답이면
// 노드 기본 그룹 하나(resourceGroupName, numberGpu)를 쓴다. GPU 종류가 섞인 노드(LAB5: A6000 + PRO 5000)는 그룹이 여럿이다.
export function servedGroups(node) {
  if (Array.isArray(node?.resourceGroups) && node.resourceGroups.length > 0) return node.resourceGroups;
  return [{ rsgroupId: null, resourceGroupName: node?.resourceGroupName ?? "—", numberGpu: node?.numberGpu ?? null }];
}

/** 테스트 Pod 화면의 노드 옆 표시: 그룹 이름들. 섞인 노드는 "A + B". */
export function groupLabel(node) {
  return servedGroups(node).map((g) => g.resourceGroupName).join(" + ");
}

/**
 * 이동 화면 후보. 신청의 리소스 그룹을 받는 노드만 남기고, 표시할 그룹 이름·GPU 수는 그 그룹 기준으로 붙인다.
 * 신청 그룹을 모르거나 노드 응답에 그룹 목록이 없으면 예전처럼 현재 노드의 기본 그룹과 같은 노드를 후보로 한다.
 * @param {Array} nodes 같은 클러스터의 노드들
 * @param {string} currentNodeId 현재 노드
 * @param {number|string|null} rsgroupId 신청의 리소스 그룹 ID
 */
export function migrationCandidates(nodes, currentNodeId, rsgroupId) {
  const same = (a, b) => String(a ?? "").toLowerCase() === String(b ?? "").toLowerCase();
  const hasGroups = nodes.some((n) => Array.isArray(n.resourceGroups) && n.resourceGroups.length > 0);
  if (rsgroupId != null && hasGroups) {
    return nodes.flatMap((n) => {
      const g = servedGroups(n).find((x) => x.rsgroupId != null && String(x.rsgroupId) === String(rsgroupId));
      return g ? [{ ...n, displayGroupName: g.resourceGroupName, displayGpu: g.numberGpu }] : [];
    });
  }
  const current = nodes.find((n) => same(n.nodeId, currentNodeId));
  const pool = current ? nodes.filter((n) => n.resourceGroupName === current.resourceGroupName) : nodes;
  return pool.map((n) => ({ ...n, displayGroupName: n.resourceGroupName, displayGpu: n.numberGpu }));
}
