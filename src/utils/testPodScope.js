import { canonicalClusterId } from "./clusterId.js";

// 아직 Pod가 없는 테스트 신청의 상태. 생성 후에는 Kubernetes에서 받은 Pod 상태를 표시한다.
const TEST_REQUEST_STATUS = {
  PENDING: { type: "pending", key: "testCreateQueued" },
  PROCESSING: { type: "in-progress", key: "testCreating" },
  DENIED: { type: "error", key: "testCreateFailed" },
};

export function testPodRequestStatus(test, status) {
  return test === true ? TEST_REQUEST_STATUS[status] ?? null : null;
}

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

// The delete endpoint locks the request and accepts FULFILLED only. Kubernetes phase
// (including a missing or stopped Pod) cannot tell whether a request is being reclaimed.
export function canDeleteTestPod(pod) {
  if (pod?.test !== true || pod.requestStatus !== "FULFILLED") return false;
  const id = pod.requestId;
  return typeof id === "number" ? Number.isSafeInteger(id) && id > 0 : typeof id === "string" && /^[1-9]\d*$/.test(id);
}
