// 사용자 등급. 관리 권한은 ADMIN(서버 관리자)만 가진다. LAB_ADMIN(LAB 관리자)은 이름만 구분하고 권한은 USER와 같다.
export const USER_ROLES = [
  { value: "ADMIN", label: "서버 관리자", badgeColor: "brand", labelKey: "account.roleAdmin" },
  { value: "LAB_ADMIN", label: "LAB 관리자", badgeColor: "blue", labelKey: "account.roleLabAdmin" },
  { value: "USER", label: "사용자", badgeColor: "grey", labelKey: "account.roleUser" },
];

// 모르는 값은 권한이 없는 사용자로 본다.
export function findUserRole(role) {
  return USER_ROLES.find((entry) => entry.value === role) ?? USER_ROLES.find((entry) => entry.value === "USER");
}
