import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Alert, Badge, Button, Container, FormField, Header, Input, Modal, Select, StatusIndicator, Table } from "../../design-system";
import { getImages } from "../../services/imageService";
import { nodeService } from "../../services/nodeService";
import { podService } from "../../services/podService";
import { testPodService } from "../../services/testPodService";
import { requestService } from "../../services/requestService";
import { canonicalClusterId } from "../../utils/clusterId";
import { toGroupOption } from "../../utils/groupOption";
import { canDeleteTestPod, testPodNodesForCluster, testPodRequestStatus, testPodsForCluster } from "../../utils/testPodScope";

const unwrap = (res) => res?.data?.data ?? res?.data ?? [];
const requestKey = (pod) => String(pod.requestId);
const MAX_PORTS = 10;
const POLL_MS = 5000;
const WATCH_MS = 10 * 60 * 1000; // 생성 뒤 이 시간 동안은 끝난 건도 상태 확인을 따라간다
const GROUP_NAME_PATTERN = /^[a-z_][a-z0-9_-]*$/; // 신청서(RequestWizard)와 같은 규칙
const WAITING = ["PENDING", "PROCESSING", "unknown", "Pending", "ContainerCreating"];

// 쉼표/공백으로 구분한 포트 문자열 → 정수 배열. 잘못된 값이 있으면 null.
function parsePorts(text) {
  const tokens = text.split(/[\s,]+/).filter(Boolean);
  const ports = tokens.map(Number);
  if (ports.some((p) => !Number.isInteger(p) || p < 1 || p > 65535) || ports.length > MAX_PORTS) return null;
  return [...new Set(ports)];
}

export default function TestPodPage({ containers, onRefetch, onOpenDetail }) {
  const [clusterId, setClusterId] = useState("FARM");
  const [images, setImages] = useState([]);
  const [nodes, setNodes] = useState([]);
  const [imageId, setImageId] = useState(null);
  const [selected, setSelected] = useState([]);
  const [portText, setPortText] = useState("");
  const [groupOptions, setGroupOptions] = useState([]);
  const [selectedGroups, setSelectedGroups] = useState([]);
  const [newGroupName, setNewGroupName] = useState("");
  const [groupError, setGroupError] = useState(null);
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [alert, setAlert] = useState(null);
  const [submission, setSubmission] = useState(null);
  const [progress, setProgress] = useState({});
  const [selectedIds, setSelectedIds] = useState([]);
  const [confirmIds, setConfirmIds] = useState(null);
  const [checkingIds, setCheckingIds] = useState([]);
  const [deleting, setDeleting] = useState(false);
  const deletionLock = useRef(false);
  const latestTargets = useRef(new Map());

  useEffect(() => {
    (async () => {
      try {
        const [img, nd] = await Promise.all([getImages(), nodeService.getAllNodes()]);
        setImages(img.success ? unwrap({ data: img.data }) : []);
        setNodes(unwrap(nd));
      } catch {
        setAlert({ type: "error", message: "이미지·노드 목록을 불러오지 못했습니다." });
      }
      // 공유 그룹은 고르지 않아도 Pod를 만들 수 있으므로, 목록을 못 읽어도 화면은 그대로 쓴다.
      try {
        setGroupOptions(unwrap(await requestService.getGroups()).map(toGroupOption));
      } catch {
        setGroupOptions([]);
      }
    })();
  }, []);

  const selectedGroupIds = new Set(selectedGroups.map((g) => g.value));
  const addGroup = (value) => {
    const group = groupOptions.find((g) => g.value === value);
    if (group && !selectedGroupIds.has(value)) setSelectedGroups((cur) => [...cur, group]);
  };
  const removeGroup = (value) => setSelectedGroups((cur) => cur.filter((g) => g.value !== value));

  // 새 그룹은 DB에만 생기고(gid 없음), 이 그룹을 고른 테스트 Pod가 만들어질 때 실제 그룹과 gid가 생긴다.
  const createNewGroup = async () => {
    const groupName = newGroupName.trim();
    if (!groupName) return;
    if (!GROUP_NAME_PATTERN.test(groupName) || groupName.length > 32) {
      return setGroupError("그룹 이름은 영어 소문자로 시작하고, 영어 소문자·숫자·밑줄(_)·하이픈(-)만 사용해 32자 이내로 정하시기 바랍니다.");
    }
    setCreatingGroup(true);
    setGroupError(null);
    try {
      const res = await requestService.createGroup(groupName);
      const dto = res?.data?.data ?? res?.data;
      if (dto?.groupId == null) return setGroupError("그룹을 만들지 못했습니다.");
      const group = toGroupOption(dto);
      setGroupOptions((cur) => [...cur.filter((g) => g.value !== group.value), group]);
      setSelectedGroups((cur) => [...cur.filter((g) => g.value !== group.value), group]);
      setNewGroupName("");
    } catch (e) {
      setGroupError(e?.response?.data?.message ?? e?.message ?? "그룹을 만들지 못했습니다.");
    } finally {
      setCreatingGroup(false);
    }
  };

  const visibleNodes = testPodNodesForCluster(nodes, clusterId);
  const tests = testPodsForCluster(containers, clusterId);
  const selectable = tests.filter((c) => canDeleteTestPod(c) && !checkingIds.includes(requestKey(c)));
  const selectedPods = selectable.filter((c) => selectedIds.includes(requestKey(c)));
  const confirmPods = selectedPods.filter((c) => confirmIds?.includes(requestKey(c)));
  useLayoutEffect(() => {
    latestTargets.current = new Map(selectedPods.map((c) => [requestKey(c), c]));
  }, [selectedPods]);

  useEffect(() => {
    const eligible = (containers ?? []).filter(canDeleteTestPod);
    const inCluster = new Set(testPodsForCluster(eligible, clusterId).map(requestKey));
    const all = new Set(eligible.map(requestKey));
    const retain = (ids, keep) => ids.every((id) => keep.has(id)) ? ids : ids.filter((id) => keep.has(id));
    setSelectedIds((ids) => retain(ids, inCluster));
    // A stale list may still show FULFILLED after the server accepted a delete.
    setCheckingIds((ids) => retain(ids, all));
  }, [containers, clusterId]);

  const refetchAfterDeletes = async (ids) => {
    if (await onRefetch() && ids.length) {
      setCheckingIds((current) => current.filter((id) => !ids.includes(id)));
    }
  };
  const podMissing = tests.filter((c) => c.rawStatus === "pod-missing");
  const waiting = tests.filter((c) => WAITING.includes(c.rawStatus));
  const watching = submission?.clusterId === clusterId && Date.now() < submission.until;
  const missingSubmission = watching && submission.ids.some((id) => !tests.some((c) => c.requestId === id));
  const revoking = tests.some((c) => c.requestStatus === "EXPIRING" || checkingIds.includes(requestKey(c)));
  const active = revoking || waiting.length > 0 || missingSubmission || (watching && podMissing.length > 0);

  // 진행 중인 동안 목록을 5초마다 다시 읽는다. FULFILLED인데 Pod가 아직 상태 캐시(5분 주기)에 없으면 지금 다시 읽게 한다.
  useEffect(() => {
    if (!active) return;
    const tick = async () => {
      if (podMissing.length > 0) await podService.refreshPodStatus(clusterId).catch(() => {});
      void refetchAfterDeletes(checkingIds);
      const processing = tests.filter((c) => c.rawStatus === "PROCESSING");
      const entries = await Promise.all(processing.map(async (c) => {
        try { return [c.requestId, (await podService.getProvisioningStatus(c.requestId))?.data?.data]; } catch { return [c.requestId, null]; }
      }));
      setProgress((cur) => ({ ...cur, ...Object.fromEntries(entries.filter(([, v]) => v)) }));
    };
    const timer = setInterval(tick, POLL_MS);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, containers, clusterId]);

  const progressOf = (c) => {
    if (c.requestStatus === "EXPIRING") return "회수 중";
    if (checkingIds.includes(requestKey(c))) return "회수 상태 확인 중";
    if (c.rawStatus === "PENDING") return "같은 계정의 요청을 순서대로 자동 처리합니다.";
    if (c.rawStatus === "PROCESSING") return progress[c.requestId]?.message || "생성 중";
    if (c.rawStatus === "pod-missing" && watching) return "Pod 상태를 읽는 중";
    if (c.rawStatus === "DENIED") return c.failureReason;
    return "";
  };

  // 화면을 열 때 한 번 상태 캐시를 다시 읽게 한다 — 방금 만든 Pod가 5분 주기 갱신 전이라 "Pod 없음"으로 보이는 것을 막는다.
  useEffect(() => { podService.refreshPodStatus(clusterId).catch(() => {}).finally(onRefetch); }, [clusterId]); // eslint-disable-line react-hooks/exhaustive-deps

  const selectCluster = (value) => {
    if (deletionLock.current) return;
    setSelectedIds([]);
    setConfirmIds(null);
    setClusterId(canonicalClusterId(value));
    setSelected([]);
    setSelectedGroups([]);
    setAlert(null);
  };

  const deleteSelected = async () => {
    if (deletionLock.current || !confirmPods.length) return;
    deletionLock.current = true;
    setDeleting(true);
    const targets = [...new Set(confirmPods.map(requestKey))];
    const accepted = [];
    const failures = [];
    const attempted = [];
    let skipped = confirmIds.length - targets.length;
    try {
      for (const id of targets) {
        if (!latestTargets.current.has(id)) { skipped += 1; continue; }
        attempted.push(id);
        try {
          await requestService.deleteContainer(id);
          accepted.push(id);
        } catch (e) {
          const status = e?.status ?? e?.response?.status;
          const unknown = !status || status === 408 || status >= 500;
          failures.push({ id, message: e?.response?.data?.message || e?.message || "회수 요청 실패", unknown });
        }
      }
      setCheckingIds((ids) => [...new Set([...ids, ...attempted])]);
      setSelectedIds(failures.map((f) => f.id));
      const parts = [];
      if (accepted.length) parts.push(`테스트 Pod ${accepted.length}개 회수 요청을 접수했습니다.`);
      if (skipped) parts.push(`상태가 바뀐 ${skipped}개는 건너뛰었습니다.`);
      const failed = failures.filter((f) => !f.unknown);
      const uncertain = failures.filter((f) => f.unknown);
      if (failed.length) parts.push(`회수 요청 실패 ${failed.map((f) => `#${f.id} (${f.message})`).join(", ")}`);
      if (uncertain.length) parts.push(`응답을 확인하지 못한 신청 ${uncertain.map((f) => `#${f.id}`).join(", ")}의 회수 상태를 다시 조회합니다.`);
      setAlert({ type: failures.length ? "error" : skipped ? "warning" : "success", message: parts.join(" ") });
    } finally {
      setConfirmIds(null);
      setDeleting(false);
      deletionLock.current = false;
      void refetchAfterDeletes(attempted);
    }
  };

  const toggle = (id) => setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  const submit = async () => {
    const ports = parsePorts(portText);
    if (imageId == null) return setAlert({ type: "error", message: "이미지를 선택하시기 바랍니다." });
    if (selected.length === 0) return setAlert({ type: "error", message: "노드를 하나 이상 선택하시기 바랍니다." });
    if (ports === null) return setAlert({ type: "error", message: `포트는 1~65535 정수를 ${MAX_PORTS}개까지 쉼표로 구분해 입력하시기 바랍니다.` });
    setBusy(true);
    try {
      const res = await testPodService.create({
        clusterId,
        imageId,
        nodeIds: selected,
        internalPorts: ports,
        groupIds: clusterId === "FARM" ? selectedGroups.map((g) => g.groupId) : [],
      });
      const ids = unwrap(res);
      setAlert({ type: "success", message: `테스트 Pod ${Array.isArray(ids) ? ids.length : selected.length}개 생성을 시작했습니다. 아래 목록에서 진행을 확인하시기 바랍니다.` });
      setSubmission({ clusterId, ids: Array.isArray(ids) ? ids : [], until: Date.now() + WATCH_MS });
      onRefetch();
    } catch (e) {
      setAlert({ type: "error", message: e?.response?.data?.message ?? e?.message ?? "테스트 Pod 생성에 실패했습니다." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--decs-space-l)" }}>
      <Header variant="h1" description="선택한 노드마다 테스트 Pod 하나를 자동으로 생성합니다.">테스트 Pod</Header>
      {alert && <Alert type={alert.type} dismissible onDismiss={() => setAlert(null)}>{alert.message}</Alert>}

      <Container header={<Header variant="h2">생성</Header>}>
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--decs-space-m)", maxWidth: 560 }}>
          <FormField label="클러스터" description="선택한 클러스터의 Config Server로만 생성 요청을 보냅니다.">
            <Select
              selectedValue={clusterId}
              disabled={deleting}
              onChange={selectCluster}
              options={[
                { value: "FARM", label: "FARM" },
                { value: "LAB", label: "LAB" },
              ]}
            />
          </FormField>
          <FormField label="이미지">
            <Select
              selectedValue={imageId}
              onChange={setImageId}
              options={images.map((i) => ({ value: i.imageId, label: `${i.imageName}:${i.imageVersion}`, description: i.cudaVersion ? `CUDA ${i.cudaVersion}` : undefined }))}
            />
          </FormField>
          <FormField label="노드" description="선택한 노드마다 Pod 하나가 만들어집니다.">
            <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--decs-space-s)" }}>
              {visibleNodes.map((n) => (
                <label key={n.nodeId} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <input type="checkbox" checked={selected.includes(n.nodeId)} onChange={() => toggle(n.nodeId)} />
                  {n.nodeId} <span style={{ color: "var(--decs-text-secondary)" }}>{n.resourceGroupName}</span>
                </label>
              ))}
            </div>
          </FormField>
          <FormField label="추가 내부 포트" description="쉼표로 구분, 최대 10개 (예: 3000, 6006)">
            <Input value={portText} onChange={setPortText} placeholder="3000, 6006" />
          </FormField>
          {clusterId === "FARM" ? <>
          <FormField label="공유 그룹 (선택)" description="Pod를 만들면서 내 계정을 고른 공유 그룹에 넣습니다. 고르지 않으면 지금 속한 그룹 그대로 만듭니다.">
            <Select
              selectedValue=""
              onChange={addGroup}
              options={groupOptions.map((g) => ({ ...g, disabled: selectedGroupIds.has(g.value) }))}
              placeholder="공유 그룹 선택"
            />
            {selectedGroups.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--decs-space-xs)", marginTop: "var(--decs-space-xs)" }}>
                {selectedGroups.map((g) => (
                  <span key={g.value} style={{ display: "inline-flex", alignItems: "center", gap: "var(--decs-space-xxxs)" }}>
                    <Badge color="blue">{g.label}</Badge>
                    <Button variant="icon" iconName="x-mark" onClick={() => removeGroup(g.value)} ariaLabel={`${g.label} 선택 해제`} />
                  </span>
                ))}
              </div>
            )}
          </FormField>
          <FormField label="새 공유 그룹 만들기" description="새 그룹은 이 그룹을 고른 테스트 Pod가 만들어질 때 함께 만들어집니다." errorText={groupError}>
            <div style={{ display: "flex", gap: "var(--decs-space-xs)" }}>
              <Input value={newGroupName} onChange={(v) => { setNewGroupName(v); setGroupError(null); }} placeholder="예: vision-lab" invalid={!!groupError} style={{ flex: 1 }} />
              <Button onClick={createNewGroup} disabled={!newGroupName.trim() || creatingGroup} loading={creatingGroup}>새로 만들기</Button>
            </div>
          </FormField>
          </> : <Alert type="info">LAB 테스트 Pod는 LAB 계정·홈을 사용하며 FARM 공유 그룹은 적용하지 않습니다.</Alert>}
          <div><Button variant="primary" onClick={submit} loading={busy} disabled={busy}>생성</Button></div>
        </div>
      </Container>

      <Container disablePadding header={<Header variant="h2" counter={`(${tests.length})`} actions={<>
        <Button disabled={!selectedPods.length || deleting} onClick={() => setConfirmIds(selectedPods.map(requestKey))}>
          선택 삭제{selectedPods.length > 0 ? ` (${selectedPods.length})` : ""}
        </Button>
        <Button onClick={() => podService.refreshPodStatus(clusterId).catch(() => {}).finally(onRefetch)}>새로고침</Button>
      </>}>{clusterId} 테스트 Pod</Header>}>
        <Table
          selectionType="multi" selectedItems={selectedPods}
          onSelectionChange={(items) => setSelectedIds(items.map(requestKey))}
          isItemDisabled={(c) => deleting || !canDeleteTestPod(c) || checkingIds.includes(requestKey(c))}
          rowSelectionLabel={(c) => `테스트 Pod #${c.requestId} 선택`}
          density="compact" trackBy="id" items={tests} empty="테스트 Pod가 없습니다."
          columns={[
            { id: "req", header: "신청", cell: (c) => (testPodRequestStatus(c.test, c.rawStatus)
              ? <span>#{c.requestId}</span> // 아직 컨테이너가 없어 상세 화면이 없다
              : <a href="#" onClick={(e) => { e.preventDefault(); onOpenDetail(c); }} style={{ color: "var(--decs-text-link)" }}>#{c.requestId}</a>) },
            { id: "node", header: "노드", cell: (c) => c.node },
            { id: "gpu", header: "GPU", cell: (c) => <Badge color="brand" style={{ maxWidth: "none" }}>{c.gpu}</Badge> },
            { id: "image", header: "이미지", cell: (c) => c.image },
            { id: "status", header: "상태", cell: (c) => (c.rawStatus === "pod-missing" && watching
              ? <StatusIndicator type="in-progress">확인 중</StatusIndicator>
              : <StatusIndicator type={c.status}>{c.label}</StatusIndicator>) },
            { id: "progress", header: "진행", cell: (c) => <span style={{ color: "var(--decs-text-secondary)" }}>{progressOf(c) || "—"}</span> },
            { id: "expires", header: "만료", cell: (c) => c.expires },
          ]}
        />
      </Container>
      <Modal visible={confirmIds !== null} onDismiss={() => setConfirmIds(null)} dismissible={!deleting}
        header={`${clusterId} 테스트 Pod 삭제`}
        footer={<>
          <Button disabled={deleting} onClick={() => setConfirmIds(null)}>취소</Button>
          <Button variant="primary" disabled={deleting || !confirmPods.length} loading={deleting} onClick={deleteSelected}
            style={{ background: "var(--decs-status-error)", color: "var(--decs-text-on-color)" }}>
            {confirmPods.length}개 삭제
          </Button>
        </>}>
        <p>선택한 테스트 Pod를 회수합니다. 서버 계정은 유지됩니다. 사용자별로 마지막 컨테이너를 회수하면 홈 디렉터리는 보존 기간이 지난 뒤 삭제됩니다.</p>
        <ul>{confirmPods.map((c) => <li key={c.requestId}>#{c.requestId} · {c.node} · {c.name}</li>)}</ul>
        {confirmIds?.length > confirmPods.length && <p>상태가 바뀐 {confirmIds.length - confirmPods.length}개는 삭제 대상에서 제외했습니다.</p>}
      </Modal>
    </div>
  );
}
