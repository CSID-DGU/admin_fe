import apiClient from "./api.js";
import { adminPodPath } from "./podClusterPath.js";

export const podService = {
  getAllPods: (clusterId) => apiClient.get(adminPodPath(clusterId)),
  getPodLogs: (clusterId, podName, container) =>
    apiClient.get(adminPodPath(clusterId, `${encodeURIComponent(podName)}/logs`), container ? { container } : undefined),
  getPodEvents: (clusterId, podName) =>
    apiClient.get(adminPodPath(clusterId, `${encodeURIComponent(podName)}/events`)),
  // 한 사용자가 컨테이너를 여러 개 동시에 신청할 수 있어, username이 아니라 requestId로
  // 진행 상황을 조회한다 — 그래야 서로 다른 신청의 진행 상황이 안 섞인다.
  // 응답의 data.data가 { stage, message }다.
  getProvisioningStatus: (requestId) =>
    apiClient.get(`/api/admin/requests/${encodeURIComponent(requestId)}/provisioning-status`),
  // 상태는 admin_be가 5분마다 읽어 둔 값이 함께 온다(statusCheckedAt이 읽은 시각).
  // includeWaitingTests: Pod가 아직 없는 대기·생성 중 테스트 신청도 받는다(테스트 Pod 화면의 진행 표시용).
  // apiClient.get의 둘째 인자는 쿼리 객체 자체다({ params } 로 감싸면 params=[object Object]가 붙는다).
  getActiveContainers: (includeWaitingTests = true) =>
    apiClient.get("/api/admin/requests/containers", { includeWaitingTests }),
  // 주기 갱신을 기다리지 않고 지금 다시 읽게 한다. 10초 안에 다시 부르면 직전 값을 쓴다.
  refreshPodStatus: (clusterId) => apiClient.post(adminPodPath(clusterId, "status-refresh")),
  getUsage: () => apiClient.get("/api/admin/requests/usage"),
};
