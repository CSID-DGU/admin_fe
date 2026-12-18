export function changeRequestError(error) {
  const data = error?.response?.data ?? error?.data;
  const code = data?.code ?? error?.code;
  if (code === "PASSWORD_RESET_ALREADY_CLOSED") return "이미 완료되거나 거절된 비밀번호 변경 요청입니다.";
  if (code === "PASSWORD_RESET_IN_PROGRESS") return data?.message || error?.message || "비밀번호 변경이 진행 중입니다. 완료될 때까지 기다려 주세요.";
  return data?.message || error?.message || "변경 요청 처리에 실패했습니다. 잠시 후 다시 확인해 주세요.";
}
