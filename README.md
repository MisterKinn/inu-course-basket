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
npm run build
```

기획과 구현 근거는 [서비스 개발 문서](./서비스_개발_문서.md)를 참고하세요.
