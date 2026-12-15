// 그룹 변경 요청의 값(DB 그룹 ID 배열 또는 그 JSON 문자열)을 그룹명 목록으로 바꾼다.
// 배포 전 저장된 변경 요청은 GID 배열이므로 ID로 못 찾은 값은 GID로 한 번 더 찾는다.
export function formatGroupValue(value, groupOptions = []) {
  let ids = value;
  if (typeof ids === "string") {
    try {
      ids = JSON.parse(ids);
    } catch {
      return value;
    }
  }
  if (!Array.isArray(ids)) return value;
  const nameById = new Map(groupOptions.map((g) => [String(g.groupId), g.groupName]));
  const nameByGid = new Map(
    groupOptions.filter((g) => g.ubuntuGid != null).map((g) => [String(g.ubuntuGid), g.groupName])
  );
  return ids.map((id) => nameById.get(String(id)) ?? nameByGid.get(String(id)) ?? `그룹 ID ${id}`).join(", ");
}
