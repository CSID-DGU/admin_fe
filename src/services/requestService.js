import apiClient from "./api.js";

// 서버는 시각을 시간대 없이 주고받는다. toISOString()은 UTC로 바꿔 버리므로 화면의 현지 시각 그대로 적는다.
function toLocalDateTime(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
    + `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

// 신청·승인 API. 인증과 공통 오류 처리는 apiClient가 담당합니다.
export const requestService = {
  createRequest: (data) => apiClient.post("/api/requests", data),
  getResourceGroups: () => apiClient.get("/api/resources/groups"),
  getContainerImages: () => apiClient.get("/api/images"),
  getUserRequests: () => apiClient.get("/api/requests/my"),
  // 승인 대기·거절 상태인 내 신청을 취소한다. 승인을 기다리는 신청은 한 건만 둘 수 있어, 바꾸려면 취소하고 다시 낸다.
  cancelRequest: (requestId) =>
    apiClient.request(`/api/requests/${encodeURIComponent(requestId)}`, { method: "DELETE" }),
  // statuses(상태 이름 배열)·createdFrom(Date)으로 좁힌다. 둘 다 없으면 모든 상태·전체 기간이다.
  getAllRequests: ({ statuses, createdFrom } = {}) =>
    apiClient.get("/api/admin/requests", {
      status: statuses?.length ? statuses.join(",") : undefined,
      createdFrom: createdFrom ? toLocalDateTime(createdFrom) : undefined,
    }),
  getRequest: (requestId) => apiClient.get(`/api/admin/requests/${encodeURIComponent(requestId)}`),
  getRequestStatusCounts: () => apiClient.get("/api/admin/requests/status-counts"),
  // 신청의 생성·회수 작업 단계 기록(신청 상세). 관리자 API로만 받는다.
  getJobSteps: (requestId) =>
    apiClient.get(`/api/admin/requests/${encodeURIComponent(requestId)}/job-steps`),

  // 승인은 생성 작업을 등록하고 바로 202로 돌아온다. 결과는 신청 상태 폴링으로 판정한다.
  approveRequest: (requestId, { imageId, resourceGroupId, adminComment, professorApprovalConfirmed }) =>
    apiClient.post(`/api/admin/requests/${encodeURIComponent(requestId)}/approval`, {
      imageId,
      resourceGroupId,
      adminComment,
      professorApprovalConfirmed,
    }),
  rejectRequest: (requestId, adminComment) =>
    apiClient.post(`/api/admin/requests/${encodeURIComponent(requestId)}/rejection`, { adminComment }),

  // 대상 신청(requestId)은 본문에 넣는다. 비밀번호 변경은 메일 인증이 필요해 authService.requestPasswordReset으로 낸다.
  createChangeRequest: (data) => apiClient.post("/api/users/me/change-requests", data),
  getChangeRequests: () => apiClient.get("/api/admin/change-requests"),
  // 바로 반영되면 200, 반영 작업만 등록되면 202로 돌아온다.
  approveChangeRequest: (changeRequestId, adminComment) =>
    apiClient.post(`/api/admin/change-requests/${encodeURIComponent(changeRequestId)}/approval`, { adminComment }),
  rejectChangeRequest: (changeRequestId, adminComment) =>
    apiClient.post(`/api/admin/change-requests/${encodeURIComponent(changeRequestId)}/rejection`, { adminComment }),
  getMyChangeRequests: () => apiClient.get("/api/users/me/change-requests"),
  // 승인 대기 중인 내 변경 요청을 취소한다(비밀번호 변경 제외).
  cancelChangeRequest: (changeRequestId) =>
    apiClient.request(`/api/users/me/change-requests/${encodeURIComponent(changeRequestId)}`, { method: "DELETE" }),

  // 마이그레이션은 작업을 등록하고 바로 202로 돌아온다. 끝났는지는 신청 상태(MIGRATING → FULFILLED)와
  // 마지막 마이그레이션 결과로 확인한다.
  migrateRequest: (requestId, nodes, minImprovementRatio, force) =>
    apiClient.post(`/api/admin/requests/${encodeURIComponent(requestId)}/migrations`, {
      nodes,
      ...(minImprovementRatio != null && { minImprovementRatio }),
      ...(force && { force }),
    }),
  getLatestMigration: (requestId) =>
    apiClient.get(`/api/admin/requests/${encodeURIComponent(requestId)}/migrations/latest`),

  // 재시작은 현재 노드에서 컨테이너를 다시 만드는 작업이다. 마이그레이션처럼 작업만 등록하고 202로 돌아온다.
  // keepChanges가 false면 설치한 내용을 버리고 기본 이미지로 초기화한다. imageId를 주면(관리자만) 그 이미지로 바꿔
  // 다시 만든다 — 이때는 변경분을 이어 줄 수 없어 keepChanges를 false로 보낸다.
  restartContainer: (requestId, keepChanges, imageId) =>
    apiClient.post(`/api/admin/requests/${encodeURIComponent(requestId)}/restarts`, {
      keepChanges,
      ...(imageId != null && { imageId }),
    }),
  restartMyContainer: (requestId, keepChanges) =>
    apiClient.post(`/api/requests/${encodeURIComponent(requestId)}/restarts`, { keepChanges }),
  getMyLatestRestart: (requestId) =>
    apiClient.get(`/api/requests/${encodeURIComponent(requestId)}/restarts/latest`),

  // 컨테이너 하나만 회수한다. 우분투 계정과 같은 사용자의 다른 컨테이너는 그대로 둔다. 홈은 마지막 컨테이너였다면 보존 기간 뒤 지워진다.
  // 계정까지 회수하려면 userService.deleteUbuntuAccount를 쓴다 — 그쪽은 컨테이너를 전부 정리한다.
  deleteContainer: (requestId) =>
    apiClient.request(`/api/admin/requests/${encodeURIComponent(requestId)}/container`, {
      method: "DELETE",
    }),

  getGpuTypes: () => apiClient.get("/api/resources/gpu-types"),
  getGroups: () => apiClient.get("/api/groups"),
  checkUbuntuUsername: (username) =>
    apiClient.get("/api/requests/config/check-username", { username }),
  // 그룹은 바로 생긴다(201, gid 없음 — 승인 대기 그룹). 인프라 그룹은 이 그룹을 고른 신청이 승인될 때 만들어진다.
  createGroup: (groupName, serverName) => apiClient.post("/api/groups", { groupName, serverName }),
  // 그룹 탈퇴는 신청 → 관리자 승인이다. 신청만으로는 소속이 바뀌지 않는다.
  createGroupLeaveRequest: (groupId) =>
    apiClient.post(`/api/groups/${encodeURIComponent(groupId)}/leave-requests`, {}),
  getMyGroupLeaveRequests: () => apiClient.get("/api/groups/leave-requests/me"),
  getPendingGroupLeaveRequests: () => apiClient.get("/api/admin/group-leave-requests"),
  approveGroupLeaveRequest: (leaveRequestId) =>
    apiClient.post(`/api/admin/group-leave-requests/${encodeURIComponent(leaveRequestId)}/approval`, {}),
  rejectGroupLeaveRequest: (leaveRequestId) =>
    apiClient.post(`/api/admin/group-leave-requests/${encodeURIComponent(leaveRequestId)}/rejection`, {}),
  getGroupOperation: (operationId) =>
    apiClient.get(`/api/groups/operations/${encodeURIComponent(operationId)}`),
  getDashboardServers: (status = "ALL") =>
    apiClient.get("/api/dashboard/me/servers", { status }),
  // 내 서버의 GPU별 사용률·메모리·내 프로세스. 다른 사용자는 사람 수와 메모리 합계만 온다.
  getMyGpuUsage: (requestId) =>
    apiClient.get(`/api/dashboard/me/servers/${encodeURIComponent(requestId)}/gpus`),
  getApprovedRequests: () => apiClient.get("/api/requests/my/approved"),
};
