import { canonicalClusterId } from "./clusterId.js";

function belongsToCluster(value, clusterId) {
  try {
    return canonicalClusterId(value) === canonicalClusterId(clusterId);
  } catch {
    return false;
  }
}

// 노드 응답의 serverName만 정본으로 사용한다. 이름 접두어로 FARM/LAB을 추측하면
// 잘못된 클러스터에 생성 요청을 보낼 수 있으므로 누락·미지원 값은 화면에서 제외한다.
export function testPodNodesForCluster(nodes, clusterId) {
  return (nodes ?? []).filter((node) => belongsToCluster(node?.serverName, clusterId));
}

export function testPodsForCluster(containers, clusterId) {
  return (containers ?? []).filter((container) => container?.test === true
    && belongsToCluster(container?.clusterId, clusterId));
}
