# 프로젝트 인수인계

## 2026-12-03 제출 점검 및 Git 반영

- 아래 11월 기록은 당시 상태입니다. 리팩토링 코드·테스트·개발 문서를 GitHub main에 반영하는 제출용 커밋에 이 기록을 포함합니다.
- 이번 로컬 검증: Vitest 41/41, 프로덕션 빌드 기반 Playwright 18/18, lint/build/diff-check 통과. 외부 인증·결제는 모의 테스트이며 실제 로그인·실결제를 다시 실행하지 않았습니다.
- CSV와 실제 Supabase: 526행, 누락·추가·필드 값 불일치 0건. 운영 PC·모바일 과목/상세 정상, JS 오류·가로 넘침 없음.
- 푸시 전 운영 배포는 `inu-course-basket-kpac9s3on-kinn.vercel.app` (Ready), 운영 필수 환경변수 7개 등록 확인. 운영 관리자 로그인 성공 여부는 미검증입니다.
- 원본 요구사항 문서는 로컬 관리자 비밀번호와 일치하는 문자열을 포함하므로 `.gitignore`로 제외합니다. 원본 파일과 비공개 백업은 제출하거나 공개하지 않습니다.
- 로컬 Toss 키 2개는 미설정입니다. 운영에는 등록돼 있으며 로컬 결제 재현에는 별도 비공개 설정이 필요합니다.

## 2026-11-25 리팩토링 인수인계 — 아래 과거 기록보다 우선

- 백업: 프로젝트 옆 `inu_courses-backup-20261125-96BIRc/`. 작업 파일 아카이브와 Git 이력 번들이 있으며 비공개 설정이 포함될 수 있으므로 공유 금지.
- 변경: 상태/서비스 분리, 관리자 인증·입력 검증 공통화, 결제 상태·재시도·멱등성 검증, 주문 직접 쓰기 차단, 장바구니 경쟁 상태, 관리자 최신 요청 처리, CSV·모달·모바일 보완. 상세는 `REFACTORING.md`.
- 검증: 최종 소스의 Vitest 41/41, Playwright desktop+Pixel 7 18/18, lint/build/diff-check 통과. E2E는 외부 서비스를 모의하며 실제 결제를 생성하지 않음.
- DB: 원격 `fxlywgbcwmdrtsijsqsh`에 `20261125090000_payment_permissions.sql` 적용 완료. 기존 데이터 삭제 없음. 익명 RPC 거부와 서버 입력 검증 확인.
- Git: 커밋·푸시하지 않음. 사용자의 기존 제출 문서 수정과 미추적 원본 요구사항 문서 보존. 아래 과거 기록의 GitHub main 완료는 이번 리팩토링에 적용되지 않음.
- 최신 배포: `inu-course-basket-k8bc753au-kinn.vercel.app` → `https://inu-course-basket.vercel.app`. 로컬 소스 CLI 직접 배포이며 Vercel 원격 빌드 성공. 이후 Git 배포가 이전 코드를 덮지 않도록 커밋·푸시 여부를 먼저 확인할 것.
- 배포 후 확인: 주요 공개 페이지 200, 미인증 관리자/결제 API 401, 실제 공개 과목·상세 모달 desktop/mobile 정상, JS 오류·가로 넘침 없음. 실제 로그인/실결제는 재실행하지 않음.
- 다음 결정: 결제 시작 시 불변 주문, 주문 삭제와 분리된 멱등성 원장/개인정보 보관 정책, 승인 후 저장 실패 재조정. 새 보관 정책·실거래·추가 외부 변경은 별도 승인 필요.
- 개발 의존성 moderate 취약점 7건, 프로덕션 의존성 0건. 강제 업그레이드 미실행.
- 다음 단계는 새 세션에서 이 파일과 `REFACTORING.md`를 읽고 시작하는 것을 권장. 테스트·배포 결과를 다시 추정하지 말고 아래 최신 배포 기록을 확인할 것.

---

## 과거 작업 기록 (이번 리팩토링 이전)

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
