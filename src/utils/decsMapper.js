import i18n from "../i18n";
import { testPodRequestStatus } from "./testPodScope";
import { daysLeft, expiryState, localDate } from "./expiry";
import { optionalClusterId } from "./clusterId";
import { endpointOf } from "./publicEndpoint";

const STATUS_MAP = {
  Running: { type: "success", key: "running" },
  Pending: { type: "in-progress", key: "provisioning" },
  ContainerCreating: { type: "in-progress", key: "provisioning" },
  Failed: { type: "error", key: "error" },
  Error: { type: "error", key: "error" },
  CrashLoopBackOff: { type: "error", key: "crash-loop" },
  ImagePullBackOff: { type: "error", key: "image-pull-error" },
  ErrImagePull: { type: "error", key: "image-pull-error" },
  OOMKilled: { type: "error", key: "oom-killed" },
  Evicted: { type: "error", key: "evicted" },
  Succeeded: { type: "stopped", key: "stopped" },
  Completed: { type: "stopped", key: "stopped" },
  ready: { type: "success", key: "running" },
  failed: { type: "error", key: "error" },
  unknown: { type: "pending", key: "unknown" },
  started: { type: "in-progress", key: "provisioning" },
  selecting_node: { type: "in-progress", key: "provisioning" },
  building_pod_spec: { type: "in-progress", key: "provisioning" },
  allocating_nodeport: { type: "in-progress", key: "provisioning" },
  deploying_krb5: { type: "in-progress", key: "provisioning" },
  creating_pod: { type: "in-progress", key: "provisioning" },
  waiting_ready: { type: "in-progress", key: "provisioning" },
  creating_services: { type: "in-progress", key: "provisioning" },
  PENDING: { type: "pending", key: "pending" },
  PROCESSING: { type: "in-progress", key: "provisioning" },
  FULFILLED: { type: "success", key: "running" },
  DENIED: { type: "error", key: "denied" },
  MIGRATING: { type: "in-progress", key: "migrating" },
  EXPIRING: { type: "in-progress", key: "expiring" },
  DELETED: { type: "stopped", key: "deleted" },
  "lookup-failed": { type: "error", key: "lookup-failed" },
  "pod-missing": { type: "error", key: "pod-missing" },
};

function formatDate(dateStr) {
  return localDate(dateStr || null) ?? "—";
}

function getPodExternalPorts(dto) {
  // portMappings는 "신청 때 요청한 포트"라 externalPort가 없고, pod_external_ports가 실제 배정된
  // NodePort다. 추가 포트를 한 개라도 신청하면 portMappings가 비지 않으므로 "비어있지 않은 첫
  // 배열"로 고르면 접속 정보가 통째로 "—"가 된다 — externalPort를 실제로 가진 배열을 고른다.
  const ports = [dto.podExternalPorts, dto.pod_external_ports, dto.portMappings, dto.port_mappings]
    .find((candidate) => Array.isArray(candidate) && candidate.some((port) => getExternalPort(port) != null));
  return ports ?? [];
}

function getExternalPort(port) {
  return port?.externalPort ?? port?.external_port;
}

function getInternalPort(port) {
  return port?.internalPort ?? port?.internal_port;
}

function getUsagePurpose(port) {
  return port?.usagePurpose ?? port?.usage_purpose ?? "";
}

// SSH/Jupyter 외의 추가 포트(예: novnc 6080)는 지금까지 어느 화면에도 안 나와서,
// 사용자가 배정받은 외부 포트를 알 방법이 없었다.
function toExtraPort(port, endpoint) {
  const internalPort = getInternalPort(port);
  const externalPort = getExternalPort(port);
  const publicPort = endpoint.toPublicPort(externalPort);
  const purpose = String(getUsagePurpose(port) || i18n.t("data.portDefault", { port: internalPort }));

  // noVNC는 컨테이너가 websockify로 웹 페이지를 띄우므로 브라우저 주소로 안내할 수 있다.
  // 그 밖의 추가 포트는 사용자가 무엇을 띄울지 모르니(HTTP라는 보장이 없다) 주소만 알려준다.
  const isVnc = /vnc/i.test(purpose) || internalPort === 6080;

  return {
    internalPort,
    publicPort,
    purpose,
    isVnc,
    // NodePort가 DNAT 대역(30000~30097) 밖이면 내부만 열리고 외부는 막힌다 — 주소를 안내하면 안 된다
    reachable: publicPort != null,
    address: publicPort != null ? `${endpoint.host}:${publicPort}` : "—",
    url: publicPort != null && isVnc ? `http://${endpoint.host}:${publicPort}` : null,
  };
}

function findPort(ports, usagePurpose, internalPort) {
  return ports.find((port) => {
    const purpose = String(getUsagePurpose(port)).toLowerCase();
    return purpose.includes(usagePurpose) || getInternalPort(port) === internalPort;
  });
}

/**
 * @param {string} podStatus K8s Pod status 또는 신청 status 문자열
 * @returns {{ type: string, label: string }}
 */
export function mapPodStatus(podStatus, test = false) {
  const normalized = typeof podStatus === "string" ? podStatus.trim() : "";
  const status = testPodRequestStatus(test, normalized) ?? STATUS_MAP[normalized] ?? STATUS_MAP[normalized.toLowerCase()];
  return status ? { type: status.type, label: i18n.t(`status.${status.key}`) } : { type: "pending", label: podStatus || i18n.t("status.unknown") };
}

/**
 * @param {{ requestId: string | number, userId: string | number, userName: string, ubuntuUsername: string, podName: string, nodeName: string, imageName: string, imageVersion: string, resourceGroupId: string | number, expiresAt: string }} dto ContainerInfoDTO
 * @returns {{ id: string, requestId: string | number, name: string, user: string, gpu: string, node: string, status: string, label: string, expires: string }}
 */
export function mapAdminContainer(dto) {
  const status = mapPodStatus(dto.status, dto.test);
  const image = [dto.imageName, dto.imageVersion].filter(Boolean).join(":");
  const detail = dto.podDetail ?? {};
  const clusterId = optionalClusterId(dto.serverName);
  const endpoint = endpointOf(clusterId);

  const ports = getPodExternalPorts(dto);
  const sshPort = getExternalPort(findPort(ports, "ssh", 22));
  const jupyterPort = getExternalPort(findPort(ports, "jupyter", 8888));
  const sshPublicPort = endpoint.toPublicPort(sshPort);
  const jupyterPublicPort = endpoint.toPublicPort(jupyterPort);
  const sshCommand = endpoint.host && sshPort && dto.ubuntuUsername
    ? `ssh ${dto.ubuntuUsername}@${endpoint.host} -p ${sshPublicPort ?? sshPort}`
    : "—";
  const jupyterUrl = endpoint.host && jupyterPort
    ? `http://${endpoint.host}:${jupyterPublicPort ?? jupyterPort}`
    : "—";

  return {
    // 행 식별자이자 상세 화면 주소(/admin/containers/:id). 웹 계정당 우분투 유저네임이 하나라 한 사용자가
    // 컨테이너를 여러 개 가지면 유저네임으로는 겹쳐, 표 행이 섞이고 상세가 늘 첫 컨테이너를 열었다.
    id: String(dto.requestId ?? dto.podName ?? dto.ubuntuUsername ?? dto.userId),
    requestId: dto.requestId,
    // Pod 로그·이벤트·상태 갱신 API가 어느 클러스터를 읽을지 상세 화면까지 보존한다.
    // 대기 신청은 null일 수 있지만, 이 값을 FARM으로 추측하지 않는다.
    clusterId,
    test: dto.test === true,
    failureReason: dto.failureReason ?? null,
    // 화면이 "기다리는 중"과 "끝"을 가르는 데 쓴다(PENDING·PROCESSING·pod-missing 등).
    rawStatus: dto.status,
    // 계정 회수(DELETE /api/admin/users/{userId}/ubuntu-account)가 사용자 번호로 대상을 정한다.
    userId: dto.userId,
    name: dto.ubuntuUsername ?? dto.userName ?? "—",
    // 사람 이름. 유저네임은 name 열이 따로 보인다.
    user: dto.userName ?? dto.ubuntuUsername ?? "—",
    userName: dto.userName,
    podName: dto.podName,
    // "리소스 그룹 3"처럼 번호만 보이면 어떤 GPU인지 알 수 없다 — 그룹 이름(GPU 종류)과 서버를 보인다.
    gpu: dto.resourceGroupName
      ? [dto.resourceGroupName, dto.serverName].filter(Boolean).join(" · ")
      : dto.resourceGroupId != null ? i18n.t("data.resourceGroup", { id: dto.resourceGroupId }) : "—",
    // 이동 화면이 신청 그룹을 받는 노드만 후보로 보이는 데 쓴다.
    resourceGroupId: dto.resourceGroupId ?? null,
    node: detail.nodeName ?? dto.nodeName ?? "—",
    namespace: detail.namespace ?? "—",
    hostIP: detail.hostIP ?? "—",
    createdAt: formatDate(detail.creationTimestamp),
    podContainers: detail.containers ?? [],
    status: status.type,
    label: status.label,
    statusReason: detail.reason ?? null,
    // admin_be가 k8s에서 상태를 읽은 시각(시간대 없는 현지 시각). 아직 한 번도 못 읽었으면 null
    statusCheckedAt: dto.statusCheckedAt ? new Date(dto.statusCheckedAt) : null,
    expires: formatDate(dto.expiresAt),
    image: image || "—",
    sshCommand,
    jupyterUrl,
  };
}

/**
 * 관리자 컨테이너 상세의 포트 표. SSH·Jupyter·추가 포트를 모두 같은 줄 모양으로 보인다.
 * @param {{ podExternalPorts?: Array, resourceGroup?: { serverName?: string } }} dto SaveRequestResponseDTO
 * @returns {Array<{ purpose: string, internalPort: number, nodePort: number, publicPort: number | null, address: string }>}
 */
export function mapAdminPorts(dto) {
  const endpoint = endpointOf(dto?.resourceGroup?.serverName);
  return getPodExternalPorts(dto ?? {})
    .map((port) => {
      const internalPort = getInternalPort(port);
      const nodePort = getExternalPort(port);
      const publicPort = endpoint.toPublicPort(nodePort);
      return {
        purpose: String(getUsagePurpose(port) || i18n.t("data.portDefault", { port: internalPort })),
        internalPort,
        nodePort,
        publicPort,
        address: publicPort != null ? `${endpoint.host}:${publicPort}` : "—",
      };
    })
    .sort((a, b) => a.nodePort - b.nodePort);
}

export { daysLeft, expiryState } from "./expiry";

/** 남은 일수 표시 문구. 오늘·지남은 공통 문구, 그 외는 호출처 키(count)를 쓴다. */
export function daysLeftLabel(days, key) {
  if (days == null) return "—";
  const state = expiryState(days);
  if (state === "today") return i18n.t("expiry.today");
  if (state === "past") return i18n.t("expiry.past", { count: -days });
  return i18n.t(key, { count: days });
}

/**
 * @param {{ requestId: string | number, podExternalPorts?: Array, pod_external_ports?: Array, expiresAt: string, resourceGroupId: string | number, resourceGroup?: { resourceGroupName?: string }, imageName?: string, imageVersion?: string, ubuntuUsername?: string, status: string }} dto SaveRequestResponseDTO
 * @returns {{ id: string | number, gpuName: string, statusType: string, statusLabel: string, expiresAt: string, daysLeft: number, serverAddress: string, sshCommand: string, sshPort: number | null, jupyterUrl: string, image: string }}
 */
export function mapUserServer(dto) {
  const status = mapPodStatus(dto.status);
  const resourceGroup = dto.resourceGroup ?? {};
  const endpoint = endpointOf(resourceGroup.serverName);
  const ports = getPodExternalPorts(dto);
  const sshEntry = findPort(ports, "ssh", 22);
  const jupyterEntry = findPort(ports, "jupyter", 8888);
  const sshPort = getExternalPort(sshEntry);
  const jupyterPort = getExternalPort(jupyterEntry);
  const sshPublicPort = endpoint.toPublicPort(sshPort);
  const jupyterPublicPort = endpoint.toPublicPort(jupyterPort);
  const sshCommand = sshPort && dto.ubuntuUsername
    ? `ssh ${dto.ubuntuUsername}@${endpoint.host} -p ${sshPublicPort ?? sshPort}`
    : "—";
  const jupyterUrl = jupyterPort
    ? `http://${endpoint.host}:${jupyterPublicPort ?? jupyterPort}`
    : "—";
  const extraPorts = ports
    .filter((port) => port !== sshEntry && port !== jupyterEntry)
    .map((port) => toExtraPort(port, endpoint));

  return {
    id: dto.requestId,
    extraPorts,
    gpuName: resourceGroup.resourceGroupName ?? dto.resourceGroupName ?? (
      dto.resourceGroupId != null ? i18n.t("data.resourceGroup", { id: dto.resourceGroupId }) : "—"
    ),
    statusType: status.type,
    statusLabel: status.label,
    expiresAt: dto.expiresAt,
    daysLeft: daysLeft(dto.expiresAt),
    serverAddress: sshCommand,
    sshCommand,
    // 접속 명령에 들어가는 번호(공인 포트, 없으면 NodePort). 아직 배정 전이면 null
    sshPort: sshPublicPort ?? sshPort ?? null,
    jupyterUrl,
    image: [dto.imageName, dto.imageVersion].filter(Boolean).join(":")
      || dto.containerImage?.imageName
      || dto.containerImage?.name
      || "—",
    cpuCoreCount: dto.cpuCoreCount,
    memoryGB: dto.memoryGB,
  };
}
