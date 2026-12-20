// 추가 포트 입력 — 줄마다 번호와 용도를 적는다. "포트 하나 더 추가"는 빈 줄을 늘릴 뿐이고, 적은 줄은 그대로 신청된다.
import { useTranslation } from "react-i18next";
import { Button, Input } from "../design-system";
import { MAX_EXTRA_PORTS, emptyPortRow, removePortRow } from "../utils/portRows";

function PortRowsInput({ rows, onChange, errors = {} }) {
  const { t } = useTranslation();

  function update(id, change) {
    onChange(rows.map((row) => (row.id === id ? { ...row, ...change } : row)));
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--decs-space-xs)" }}>
      {rows.map((row, index) => (
        <div key={row.id}>
          <div style={{ display: "flex", gap: "var(--decs-space-xs)", alignItems: "center" }}>
            {/* 첫 줄의 번호 칸은 FormField 라벨과 이어진다. 나머지는 칸마다 이름을 붙인다. */}
            <Input value={row.port} onChange={(port) => update(row.id, { port })} type="number" min={1} max={65535} step={1} placeholder={t("wizard.portPlaceholder")} ariaLabel={index > 0 ? `${t("wizard.port")} ${index + 1}` : undefined} invalid={!!errors[row.id]} style={{ flex: "0 1 130px", minWidth: 0 }} />
            <Input value={row.purpose} onChange={(purpose) => update(row.id, { purpose })} placeholder={t("wizard.portPurposePlaceholder")} ariaLabel={`${t("wizard.portPurpose")} ${index + 1}`} style={{ flex: "1 1 0", minWidth: 0 }} />
            <Button variant="icon" iconName="trash" onClick={() => onChange(removePortRow(rows, row.id))} ariaLabel={t("wizard.removePortAria", { port: row.port || index + 1 })} />
          </div>
          {errors[row.id] ? (
            <div role="alert" style={{ fontSize: "var(--decs-fs-body-s)", color: "var(--decs-status-error)", marginTop: "var(--decs-space-xxs)" }}>{errors[row.id]}</div>
          ) : null}
        </div>
      ))}
      <div>
        <Button iconName="plus" disabled={rows.length >= MAX_EXTRA_PORTS} onClick={() => onChange([...rows, emptyPortRow()])}>{t("wizard.addPortRow")}</Button>
      </div>
    </div>
  );
}
export default PortRowsInput;
