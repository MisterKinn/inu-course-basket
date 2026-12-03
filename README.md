# INU Course Market

인천대학교 교양과목 526개를 검색하고 비교해 장바구니에 담을 수 있는 웹 서비스입니다. 제공된 `courses.csv`와 INU 마스코트 이미지를 실제 서비스 데이터와 자산으로 사용했습니다.

배포 주소: https://inu-course-basket.vercel.app

## 주요 기능

- 교과목명·담당교수 검색
- 기초교양·핵심교양·심화교양 및 12개 영역 필터
- 24개 단위 페이지네이션
- 전체 과목 정보 상세 모달
- 로그인 사용자 장바구니, 학점·수강가격 합계
- 토스페이먼츠 결제 승인 후 수강신청 저장
- 신청내역 확인·상세 조회·삭제
- Supabase Google OAuth 로그인
- 관리자 대시보드, 교과목 CRUD, 주문·회원·매출 관리
- 모바일 사이드 메뉴와 반응형 카드

## 실행

```bash
npm install
cp .env.example .env.local
npm run dev
```

과목·장바구니·신청내역은 Supabase에 저장됩니다. 환경 변수가 없으면 데이터 조회와 로그인 기능을 사용할 수 없습니다.

## 환경 변수

```text
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
NEXT_PUBLIC_TOSS_CLIENT_KEY=
TOSS_SECRET_KEY=
ADMIN_PASSWORD=
ADMIN_SESSION_SECRET=
```

공개 URL, anon 키, 토스 클라이언트 키만 브라우저에서 사용합니다. service role 키와 토스 비밀 키는 서버에서만 사용하며 클라이언트 코드에 노출하면 안 됩니다. `ADMIN_PASSWORD`는 관리자 비밀번호, `ADMIN_SESSION_SECRET`은 32자 이상의 임의 문자열로 설정합니다. Supabase Authentication의 Redirect URL에는 로컬 주소와 Vercel 배포 주소를 등록해야 합니다.

## 데이터

- `public/courses.csv`: 원본 교과목 데이터
- `public/Mascot.jpg`: 로그인 화면 INU 마스코트
- `supabase/migrations/20261112050000_initial_schema.sql`: 실제 적용한 테이블·RLS·수강신청 함수
- `supabase/migrations/20261112070000_payments_and_order_delete.sql`: 결제 정보·주문 삭제·결제 완료 함수
- `supabase/schema.sql`: 새 프로젝트에서 직접 실행할 수 있는 동일 스키마
- `scripts/import-courses.mjs`: CSV 데이터를 Supabase에 업로드하는 스크립트

```bash
npm run db:import
```

## 확인 명령

```bash
npm run lint
npm test
npm run build
E2E_PRODUCTION=1 npm run test:e2e
```

브라우저 테스트를 처음 실행할 때 `npx playwright install chromium`이 필요합니다. E2E는 Supabase·Toss 응답을 모의 처리하며 실제 결제나 운영 데이터 생성은 하지 않습니다. SQL 권한 테스트는 PGlite에서 실행합니다.

## 데이터 접근 경계

- `AppProvider`는 화면 컨텍스트를 제공하고, `useCourses`와 `useAccount`가 조회·인증·동기화를 담당합니다.
- 브라우저는 공개 과목과 본인 장바구니·주문을 RLS 범위에서 조회하고, 본인 장바구니 변경·주문 삭제만 직접 수행합니다.
- 결제 주문 생성은 서버의 공급자 검증과 `complete_paid_checkout_for_user` RPC를 거칩니다. 관리자 API는 서명 쿠키 확인 후 서버 전용 service role을 사용합니다.
- `20261125090000_payment_permissions.sql`은 직접 주문 쓰기를 차단하고 결제 저장의 스냅샷·멱등성을 강화합니다. 기존 데이터는 삭제하지 않습니다.
- 통계는 페이지별로 읽어 서버에서 집계합니다. 대용량 DB 집계 전환과 결제 전 불변 주문 스냅샷은 후속 과제입니다.

검증 근거와 남은 위험은 [리팩토링 기록](./REFACTORING.md)을 참고하세요.

기획과 구현 근거는 [서비스 개발 문서](./서비스_개발_문서.md)를 참고하세요.
