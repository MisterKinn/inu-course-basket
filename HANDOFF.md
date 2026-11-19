# 프로젝트 인수인계

## 현재 상태

- 핵심 서비스, Supabase, Google 로그인, 관리자 기능, 토스페이먼츠 테스트 SDK 연동을 구현했습니다.
- 관리자 진입은 환경 변수 비밀번호와 서명된 HttpOnly 쿠키 인증을 유지하면서 모달 UI로 통일했습니다.
- 교과목 추가·수정·삭제, 주문 상태 변경, 사용자 신청내역 삭제에 공통 확인 모달을 적용했습니다.
- GitHub `main`과 Vercel 프로덕션에 배포했습니다: https://inu-course-basket.vercel.app

## 변경 위치

- `components/admin-access-button.tsx`, `components/account-sidebar.tsx`
- `components/confirm-dialog.tsx`, `components/confirm-dialog.module.css`
- `app/admin/courses/page.tsx`, `app/admin/orders/page.tsx`, `app/orders/page.tsx`

## 검증

- `npm run lint`: 통과
- `npm run build`: 통과
- Playwright: 관리자 로그인·교과목 수정·삭제 확인 모달 표시 및 취소 흐름 통과
- 프로덕션 `/`, `/admin/login`: HTTP 200
- 프로덕션 관리자 인증 모달 표시 확인

## 다음 작업

1. 과제 제출용 개발문서를 실제 구현 기준으로 작성합니다.
2. 로그인한 테스트 사용자로 토스 샌드박스 결제를 최종 승인하여 성공 페이지 이동과 Supabase 주문 저장을 확인합니다.

## 제약 및 결정

- 개발 문서에 적힌 하드코딩 비밀번호와 `sessionStorage` 인증은 보안상 적용하지 않았습니다. 서버 환경 변수와 서명 쿠키 방식으로 대체했습니다.
- 토스 테스트 결제창과 승인 API 구현은 확인했지만, 최종 승인 테스트는 테스트 주문 데이터를 생성하므로 아직 실행하지 않았습니다.
- 저장소 루트의 원본 개발 문서는 사용자 파일이므로 현재 Git에 포함하지 않았습니다.
