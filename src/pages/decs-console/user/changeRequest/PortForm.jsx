// 추가 포트 변경 폼 — 값은 입력 줄 목록(portRows)이다. 승인 뒤에 열려 있을 추가 포트 전체를 적는다.
import { useTranslation } from "react-i18next";
import { Alert, FormField } from "../../../../design-system";
import PortRowsInput from "../../../../components/PortRowsInput";
import { MAX_EXTRA_PORTS } from "../../../../utils/portRows";
import { readPortChange } from "./changeRequestRules";

function PortForm({ server, value, onChange, showErrors }) {
  const { t } = useTranslation();
  return (
    <>
      <Alert type="info">{t("change.portNotice")}</Alert>
      <FormField label={t("change.portList")} constraintText={t("change.portHelp", { max: MAX_EXTRA_PORTS })}>
        <PortRowsInput rows={value} onChange={onChange} errors={showErrors ? readPortChange(value, server, t).errors : {}} />
      </FormField>
    </>
  );
}
export default PortForm;
