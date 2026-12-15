import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import i18n from "../i18n";
import { requestService } from "../services/requestService";
import { mapUserServer, mapPodStatus, daysLeft } from "../utils/decsMapper";
import { toGroupOption } from "../utils/groupOption";
import { pickPendingRequest } from "../utils/pendingRequest";
import { visibleUserImages } from "../utils/visibleImages.js";


function getArrayData(res) {
  if (Array.isArray(res?.data)) return res.data;
  if (Array.isArray(res?.data?.data)) return res.data.data;
  return undefined;
}

function formatExpiresText(expiresAt) {
  if (!expiresAt) return "—";

  const date = new Date(expiresAt);
  if (Number.isNaN(date.getTime())) return "—";

  return i18n.t("data.expiresOn", { date: new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "long" }).format(date) });
}

// PENDING/FULFILLED 외의 값(PROCESSING, MIGRATING, EXPIRING 등)을 전부 "거절됨"으로
// 잘못 표시하던 자체 매핑을 없애고, 서버 상태와 동일한 단일 소스(mapPodStatus)를 쓴다.
function mapActivity(request) {
  const createdAt = request.createdAt ?? request.created_at;

  const statusLabel = mapPodStatus(request.status, request.test).label;
  return {
    label: createdAt ? String(createdAt).slice(0, 10) : "—",
    value: i18n.t("data.activityValue", { status: statusLabel }),
    requestId: request.requestId ?? request.request_id,
    status: request.status,
    statusLabel,
    test: request.test === true,
    createdAt,
    resourceGroupName: request.resourceGroup?.resourceGroupName ?? request.resource_group?.resource_group_name,
    serverName: request.resourceGroup?.serverName ?? request.resource_group?.server_name,
    imageName: request.imageName ?? request.image_name,
    imageVersion: request.imageVersion ?? request.image_version,
    usagePurpose: request.usagePurpose ?? request.usage_purpose,
    expiresAt: request.expiresAt ?? request.expires_at,
    comment: request.comment,
  };
}

function getImageDate(imageVersion) {
  const match = String(imageVersion ?? "").match(/(\d{6})(?!.*\d{6})/);
  return match ? Number(match[1]) : 0;
}

function sortImagesByLatest(a, b) {
  const bImageId = Number(b.imageId ?? 0);
  const aImageId = Number(a.imageId ?? 0);
  if (bImageId !== aImageId) return bImageId - aImageId;
  return getImageDate(b.imageVersion) - getImageDate(a.imageVersion);
}

function normalizeGpuOption(gpu) {
  const rsgroupId = gpu.rsgroupId ?? gpu.rsgroup_id ?? gpu.resourceGroupId ?? gpu.resource_group_id ?? gpu.id;
  const nodeId = gpu.nodeId ?? gpu.node_id ?? gpu.nodeName ?? gpu.node_name;
  return {
    rsgroupId,
    resourceGroupName: gpu.resourceGroupName ?? gpu.resource_group_name ?? gpu.gpuModel ?? gpu.gpu_model ?? "GPU",
    serverName: gpu.serverName ?? gpu.server_name ?? "—",
    ramGb: gpu.ramGb ?? gpu.ram_gb ?? gpu.ramGiB ?? gpu.ram_gib,
    availableNodes: gpu.availableNodes ?? gpu.available_nodes ?? gpu.availableNodeCount ?? gpu.available_node_count ?? 0,
    nodeId,
    description: gpu.description ?? "",
  };
}

function buildGpuOptions(gpuTypes) {
  return Object.values(
    gpuTypes.reduce((acc, rawGpu) => {
      const gpu = normalizeGpuOption(rawGpu);
      if (gpu.rsgroupId == null) return acc;
      const key = String(gpu.rsgroupId);
      if (!acc[key]) {
        acc[key] = { id: key, title: gpu.resourceGroupName, desc: "", memory: gpu.ramGb ? `${gpu.ramGb} GB` : "—", availableNodes: 0, serverNames: [], nodeIds: [] };
      }
      acc[key].availableNodes += Number(gpu.availableNodes) || 0;
      if (gpu.serverName && !acc[key].serverNames.includes(gpu.serverName)) acc[key].serverNames.push(gpu.serverName);
      if (gpu.nodeId && !acc[key].nodeIds.includes(gpu.nodeId)) acc[key].nodeIds.push(gpu.nodeId);
      return acc;
    }, {})
  ).map((option) => ({
    ...option,
    serverName: option.serverNames[0] ?? "",
    desc: option.nodeIds.map((n) => n.toUpperCase()).join(", ") || option.serverNames.join(", ") || "—",
    memory: i18n.t("data.gpuMemory", { memory: option.memory, count: option.nodeIds.length || option.availableNodes || 1 }),
  }));
}

function buildServerVm(dto, groupNameByGid = {}, groupIdByGid = {}) {
  const vm = mapUserServer(dto);
  const clusterId = String(dto.resourceGroup?.serverName ?? dto.resource_group?.server_name ?? "").toUpperCase();
  // 노드가 배정돼 있으면 "FARM1"처럼 노드 번호까지 보여 준다. 아직 없으면 서버 이름만 쓴다.
  const serverName = (dto.nodeName ?? "").toUpperCase() || (dto.resourceGroup?.serverName ?? "");
  // 웹 계정 하나당 우분투 유저네임이 하나로 고정돼 있고, 같은 서버·같은 GPU 종류로 컨테이너를
  // 여러 개 가질 수도 있다 — 컨테이너마다 반드시 다른 값은 SSH 포트라 서버와 함께 제목으로 쓴다.
  // 신청 때 적은 사용 목적은 길어서 제목으로 쓰지 않는다(신청 현황에서 본다).
  const sshPortLabel = vm.sshPort != null ? i18n.t("data.sshPort", { port: vm.sshPort }) : null;

  return {
    requestId: vm.id,
    clusterId: clusterId || null,
    ubuntuUsername: dto.ubuntuUsername ?? "—",
    resourceGroupName: vm.gpuName,
    serverName: serverName || null,
    sshPort: vm.sshPort,
    image: vm.image,
    expiresAt: vm.expiresAt,
    gpuName: serverName || vm.gpuName,
    gpuSpec: serverName ? vm.gpuName : null,
    statusType: vm.statusType ?? "success",
    statusLabel: vm.statusLabel ?? i18n.t("data.available"),
    jobBadge: i18n.t("data.myServerBadge", { name: serverName || vm.gpuName }),
    jobTitle: [serverName || vm.gpuName, sshPortLabel].filter(Boolean).join(" · ") || i18n.t("data.myServer"),
    daysLeft: vm.daysLeft ?? daysLeft(dto.expiresAt),
    expiresText: formatExpiresText(vm.expiresAt),
    sshCommand: vm.sshCommand || "—",
    jupyterUrl: vm.jupyterUrl || "—",
    extraPorts: vm.extraPorts ?? [],
    // SaveRequestResponseDTO.ubuntuGids는 gid만 준다 — 이름은 /api/groups 조회 결과(groupOptions와
    // 같은 소스)에서 찾아 붙인다. 그룹 목록 API에 없는 gid는 관리자가 DB에서 그룹을 지운 경우라
    // 이름 대신 "GID <n>"으로 표시한다.
    groups: (dto.ubuntuGids ?? []).map((gid) => ({
      ubuntuGid: gid,
      groupName: groupNameByGid[`${clusterId}:${gid}`] ?? `GID ${gid}`,
      serverName: clusterId,
      // 그룹 탈퇴 신청에 쓴다. 그룹 목록에 없으면 신청할 수 없다.
      groupId: groupIdByGid[`${clusterId}:${gid}`] ?? null,
    })),
  };
}

export function useDecsUserData() {
  const [servers, setServers] = useState(undefined);
  const [activities, setActivities] = useState(undefined);
  const [awaitingRequest, setAwaitingRequest] = useState(undefined);
  const [gpuOptions, setGpuOptions] = useState(undefined);
  const [envOptions, setEnvOptions] = useState(undefined);
  const [groupOptions, setGroupOptions] = useState(undefined);
  const [error, setError] = useState(null);
  // 재시작처럼 접속 정보가 바뀌는 작업 뒤에 다시 불러온다.
  const [reloadKey, setReloadKey] = useState(0);
  // 화면에 보일 문구(상태·만료일 등)를 불러올 때 만들어 두므로, 언어가 바뀌면 다시 불러와 새 언어로 만든다.
  const language = useTranslation().i18n.resolvedLanguage;

  useEffect(() => {
    let cancelled = false;

    Promise.allSettled([
      requestService.getApprovedRequests(),
      requestService.getUserRequests(),
      requestService.getGpuTypes(),
      requestService.getContainerImages(),
      requestService.getGroups(),
    ]).then(([serversResult, requestsResult, gpuTypesResult, imagesResult, groupsResult]) => {
      if (cancelled) return;

      let hasError = false;

      // 그룹명 조회를 서버 목록보다 먼저 풀어서, 신청 응답의 gid 목록(ubuntuGids)을
      // 그룹명과 짝지어 "내 컨테이너"의 소속 그룹 표시에 쓴다.
      let groupNameByGid = {};
      let groupIdByGid = {};
      if (groupsResult.status === "fulfilled" && groupsResult.value?.status === 200) {
        const groups = getArrayData(groupsResult.value);
        if (groups) {
          groupNameByGid = Object.fromEntries(
            groups
              .filter((g) => (g.ubuntuGid ?? g.ubuntu_gid) != null)
              .map((g) => [`${String(g.serverName ?? g.server_name ?? "FARM").toUpperCase()}:${g.ubuntuGid ?? g.ubuntu_gid}`, g.groupName ?? g.group_name])
          );
          groupIdByGid = Object.fromEntries(
            groups
              .filter((g) => (g.ubuntuGid ?? g.ubuntu_gid) != null)
              .map((g) => [`${String(g.serverName ?? g.server_name ?? "FARM").toUpperCase()}:${g.ubuntuGid ?? g.ubuntu_gid}`, g.groupId ?? g.group_id])
          );
          setGroupOptions(groups.map(toGroupOption).filter((g) => g.value !== "undefined"));
        } else {
          hasError = true;
        }
      } else {
        hasError = true;
      }

      if (serversResult.status === "fulfilled" && serversResult.value?.status === 200) {
        const serverDtos = getArrayData(serversResult.value);
        if (serverDtos) {
          // 만료 임박 순 — 대시보드 단일 카드와 만료 경고는 가장 급한 컨테이너 기준
          setServers(
            serverDtos
              .map((dto) => buildServerVm(dto, groupNameByGid, groupIdByGid))
              .sort((a, b) => a.daysLeft - b.daysLeft)
          );
        } else {
          hasError = true;
        }
      } else {
        hasError = true;
      }

      if (requestsResult.status === "fulfilled" && requestsResult.value?.status === 200) {
        const requests = getArrayData(requestsResult.value);
        if (requests) {
          const awaiting = pickPendingRequest(requests);
          setAwaitingRequest(awaiting ? mapActivity(awaiting) : null);
          setActivities(
            [...requests]
              .sort((a, b) => {
                const aDate = a.createdAt ?? a.created_at;
                const bDate = b.createdAt ?? b.created_at;
                return new Date(bDate).getTime() - new Date(aDate).getTime();
              })
              .slice(0, 3)
              .map(mapActivity)
          );
        } else {
          hasError = true;
        }
      } else {
        hasError = true;
      }

      if (gpuTypesResult.status === "fulfilled" && gpuTypesResult.value?.status === 200) {
        const gpuTypes = getArrayData(gpuTypesResult.value);
        if (gpuTypes) {
          const options = buildGpuOptions(gpuTypes);
          if (options.length > 0) {
            setGpuOptions(options);
          }
        } else {
          hasError = true;
        }
      } else {
        hasError = true;
      }

      if (imagesResult.status === "fulfilled" && imagesResult.value?.status === 200) {
        const images = getArrayData(imagesResult.value);
        if (images) {
          const visibleImages = visibleUserImages(images);
          const options = [...visibleImages].sort(sortImagesByLatest).map((im) => ({
            value: String(im.imageId),
            label: [im.imageName, im.imageVersion].filter(Boolean).join(" "),
            description: im.description ?? undefined,
          }));
          if (options.length > 0) {
            setEnvOptions(options);
          }
        } else {
          hasError = true;
        }
      } else {
        hasError = true;
      }

      // 다시 불러와 모두 성공했으면 이전 오류 안내를 지운다.
      setError(hasError ? i18n.t("data.loadFailed") : null);
    });

    return () => {
      cancelled = true;
    };
  }, [reloadKey, language]);

  const server = servers?.[0];
  const expiryDays =
    server && server.daysLeft != null && server.daysLeft <= 7
      ? server.daysLeft
      : null;

  const awaitingRequestId = awaitingRequest ? awaitingRequest.requestId : awaitingRequest;

  const refetch = () => setReloadKey((key) => key + 1);

  return { server, servers, expiryDays, activities, awaitingRequest, awaitingRequestId, gpuOptions, envOptions, groupOptions, error, refetch };
}
