import apiClient from "./api.js";
import { tokenStorage } from "./tokenStorage";

// 토큰 헤더는 apiClient가 붙인다. 여기서는 토큰이 없을 때 요청 전에 막기만 한다.
function requireAccessToken() {
  if (!tokenStorage.getAccessToken()) {
    throw new Error("인증 토큰이 없습니다.");
  }
}

// 인증 관련 API 서비스
export const authService = {
  // 토큰 관리
  setTokens: tokenStorage.setTokens,
  getAccessToken: tokenStorage.getAccessToken,
  getRefreshToken: tokenStorage.getRefreshToken,
  clearTokens: tokenStorage.clear,

  // 관리자 위키 열람 쿠키 받기. 쿠키는 HttpOnly라 화면에서 다루지 않는다.
  openWikiSession: () => apiClient.post("/api/admin/wiki-session"),

  // 위키 쿠키 지우기. 로그아웃을 막지 않도록 실패해도 넘어간다(쿠키는 8시간 뒤 스스로 만료된다).
  closeWikiSession: () => apiClient
    .delete("/api/auth/wiki-session", { skipSessionExpiredCheck: true })
    .catch(() => {}),

  // 이메일 인증번호 발송
  sendEmailVerification: async (email) => {
    try {
      const response = await apiClient.post("/api/auth/email/send", {
        email,
      });
      return response;
    } catch (error) {
      if (error.status) throw error; // API 에러는 status 보존 위해 원본 유지
      throw new Error(error.message || "인증번호 전송에 실패했습니다.");
    }
  },

  // 이메일 인증번호 검증
  verifyEmailCode: async (email, code) => {
    try {
      const response = await apiClient.post("/api/auth/email/verify", {
        email,
        code,
      });
      return response;
    } catch (error) {
      if (error.status) throw error; // API 에러는 status 보존 위해 원본 유지
      throw new Error(error.message || "인증번호 검증에 실패했습니다.");
    }
  },

  // 비밀번호 재설정 인증번호 발송. 가입되지 않은 주소에도 성공으로 답한다(가입 여부를 알려 주지 않는다).
  sendPasswordResetCode: async (email) => {
    try {
      return await apiClient.post("/api/auth/password-reset-codes", { email });
    } catch (error) {
      if (error.status) throw error; // API 에러는 status 보존 위해 원본 유지
      throw new Error(error.message || "인증번호 전송에 실패했습니다.");
    }
  },

  // 비밀번호 재설정 신청. 접수만 되고(202), 관리자가 승인해야 적용된다.
  requestPasswordReset: async (email, code, newPassword) => {
    try {
      return await apiClient.post("/api/auth/password-resets", { email, code, newPassword });
    } catch (error) {
      if (error.status) throw error; // API 에러는 status 보존 위해 원본 유지
      throw new Error(error.message || "비밀번호 재설정 신청에 실패했습니다.");
    }
  },

  // 회원가입
  register: async (userData) => {
    try {
      const response = await apiClient.post("/api/auth/register", {
        email: userData.email,
        password: userData.password,
        name: userData.name,
        department: userData.department,
        studentId: userData.studentId,
        phone: userData.phone,
        ubuntuUsername: userData.ubuntuUsername,
        contactEmail: userData.contactEmail || null,
        expectedGraduationDate: userData.expectedGraduationDate,
      });
      return response;
    } catch (error) {
      if (error.status) throw error; // API 에러는 status 보존 위해 원본 유지
      throw new Error(error.message || "회원가입에 실패했습니다.");
    }
  },

  // 로그인
  login: async (email, password) => {
    try {
      const response = await apiClient.request("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          password,
        }),
        skipSessionExpiredCheck: true, // 로그인 요청은 세션 만료 체크 제외
      });
      return response;
    } catch (error) {
      if (error.status) throw error; // API 에러는 status 보존 위해 원본 유지
      throw new Error(error.message || "로그인에 실패했습니다.");
    }
  },

  // 사용자 정보 조회
  getUserInfo: async () => {
    try {
      requireAccessToken();
      const response = await apiClient.get("/api/users/me");
      return response;
    } catch (error) {
      if (error.status) throw error; // API 에러는 status 보존 위해 원본 유지
      throw new Error(error.message || "사용자 정보 조회에 실패했습니다.");
    }
  },

  // 휴대폰 번호 변경
  updatePhone: async (newPhone) => {
    try {
      requireAccessToken();
      const response = await apiClient.patch("/api/users/me/phone", { newPhone });
      return response;
    } catch (error) {
      if (error.status) throw error; // API 에러는 status 보존 위해 원본 유지
      throw new Error(error.message || "휴대폰 번호 변경에 실패했습니다.");
    }
  },

  // 지금 신청하면 Slack 가입 확인에 걸리는지 — MEMBER / NOT_MEMBER / UNCHECKED
  getSlackMembership: async () => {
    requireAccessToken();
    const response = await apiClient.get("/api/users/me/slack-membership");
    return response.data?.data?.status;
  },

  // 졸업 예정일 입력 — 이 날짜 + 30일이 지나면 계정이 비활성화된다 (YYYY-MM-DD)
  updateExpectedGraduationDate: async (expectedGraduationDate) => {
    requireAccessToken();
    return apiClient.patch("/api/users/me/graduation", { expectedGraduationDate });
  },

  // 자주 사용하는 이메일 변경 (비우면 지운다)
  updateContactEmail: async (contactEmail) => {
    try {
      requireAccessToken();
      const response = await apiClient.patch("/api/users/me/contact-email", { contactEmail });
      return response;
    } catch (error) {
      if (error.status) throw error; // API 에러는 status 보존 위해 원본 유지
      throw new Error(error.message || "자주 사용하는 이메일 변경에 실패했습니다.");
    }
  },

  // 우분투 유저네임 등록 (가입 시 못 정한 기존 계정 전용, 1회성 — 이미 등록돼 있으면 실패)
  registerUbuntuUsername: async (ubuntuUsername) => {
    try {
      requireAccessToken();
      const response = await apiClient.patch("/api/users/me/ubuntu-username", { ubuntuUsername });
      return response;
    } catch (error) {
      if (error.status) throw error; // API 에러는 status 보존 위해 원본 유지
      throw new Error(error.message || "서버 계정 이름 등록에 실패했습니다.");
    }
  },
};
