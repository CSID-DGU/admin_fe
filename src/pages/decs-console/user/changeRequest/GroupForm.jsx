// 공유 그룹 추가 폼 — 값은 추가할 그룹 목록(groupOptions 항목)
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Badge, Button, FormField, Input, Select } from "../../../../design-system";
import { requestService } from "../../../../services/requestService";
import { toGroupOption } from "../../../../utils/groupOption";

const GROUP_NAME_PATTERN = /^[a-z_][a-z0-9_-]*$/;

function GroupForm({ server, groupOptions = [], value, onChange }) {
  const { t } = useTranslation();
  const [selectedGroupId, setSelectedGroupId] = useState("");
  const [createdGroups, setCreatedGroups] = useState([]);
  const [newGroupName, setNewGroupName] = useState("");
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [groupCreateError, setGroupCreateError] = useState(null);
  const clusterId = String(server.clusterId ?? "").toUpperCase();

  const currentIds = new Set((server.groups ?? []).map((group) => String(group.groupId)));
  const addedIds = new Set(value.map((group) => group.value));
  const options = [...groupOptions, ...createdGroups]
    .filter((group, index, groups) => groups.findIndex((item) => item.value === group.value) === index)
    .filter((group) => String(group.serverName).toUpperCase() === clusterId)
    .filter((group) => !currentIds.has(String(group.groupId)))
    .map((group) => ({ ...group, disabled: addedIds.has(group.value) }));

  function addGroup() {
    const group = options.find((option) => option.value === selectedGroupId);
    if (!group || group.disabled) return;
    onChange([...value, group]);
    setSelectedGroupId("");
  }

  async function createNewGroup() {
    const groupName = newGroupName.trim();
    if (!GROUP_NAME_PATTERN.test(groupName) || groupName.length > 32) {
      setGroupCreateError(t("wizard.errGroupName"));
      return;
    }
    setCreatingGroup(true);
    setGroupCreateError(null);
    try {
      const response = await requestService.createGroup(groupName, clusterId);
      const dto = response.data?.data ?? response.data;
      if (dto?.groupId == null) throw new Error(t("wizard.errGroupCreate"));
      const group = toGroupOption(dto);
      setCreatedGroups((current) => [...current, group]);
      // 새 그룹 생성과 기존 그룹 추가는 config-server 작업이 달라 한 변경 요청에 섞지 않는다.
      onChange([group]);
      setSelectedGroupId("");
      setNewGroupName("");
    } catch (failure) {
      setGroupCreateError(failure.response?.data?.message || failure.message || t("wizard.errGroupCreate"));
    } finally {
      setCreatingGroup(false);
    }
  }

  return (
    <>
      <Alert type="info" header={t("container.groupDelayTitle")}>
        {t("container.groupDelayBody")}
      </Alert>
      <FormField label={t("container.currentGroups")}>
        {(server.groups ?? []).length > 0 ? (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--decs-space-xs)" }}>
            {server.groups.map((group) => (
              <Badge key={group.groupId} color="grey">{group.groupName}</Badge>
            ))}
          </div>
        ) : (
          <span style={{ color: "var(--decs-text-secondary)", fontSize: "var(--decs-fs-body-m)" }}>{t("common.none")}</span>
        )}
      </FormField>
      <FormField label={t("container.groupsToAdd")}>
        <div style={{ display: "flex", gap: "var(--decs-space-xs)" }}>
          <Select selectedValue={selectedGroupId} onChange={setSelectedGroupId} options={options} placeholder={t("wizard.pickGroup")} style={{ flex: 1 }} />
          <Button iconName="plus" onClick={addGroup} disabled={!selectedGroupId || addedIds.has(selectedGroupId)} ariaLabel={t("container.addGroupAria")}>{t("common.add")}</Button>
        </div>
        {value.length > 0 ? (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--decs-space-xs)", marginTop: "var(--decs-space-xs)" }}>
            {value.map((group) => (
              <span key={group.value} style={{ display: "inline-flex", alignItems: "center", gap: "var(--decs-space-xxxs)" }}>
                <Badge color="blue">{group.label}</Badge>
                <Button variant="icon" iconName="x-mark" onClick={() => onChange(value.filter((g) => g.value !== group.value))} ariaLabel={t("container.removeGroupAria", { name: group.label })} />
              </span>
            ))}
          </div>
        ) : null}
      </FormField>
      <FormField label={t("wizard.newGroup")} errorText={groupCreateError} constraintText={t("container.newGroupChangeHelp")}>
        <div style={{ display: "flex", gap: "var(--decs-space-xs)" }}>
          <Input
            value={newGroupName}
            onChange={(next) => { setNewGroupName(next); setGroupCreateError(null); }}
            placeholder={t("wizard.newGroupPlaceholder")}
            invalid={!!groupCreateError}
            disabled={creatingGroup}
            style={{ flex: 1 }}
          />
          <Button onClick={createNewGroup} disabled={!newGroupName.trim() || creatingGroup} loading={creatingGroup} ariaLabel={t("wizard.newGroupAria")}>
            {t("wizard.createNew")}
          </Button>
        </div>
      </FormField>
    </>
  );
}
export default GroupForm;
