# INU Courses project

- Next.js App Router와 TypeScript를 사용한다.
- 과목 원본 데이터는 `public/courses.csv`이며, 한글 헤더를 임의로 바꾸지 않는다.
- Supabase 테이블에는 PostgREST 역할별 명시적 GRANT와 RLS를 함께 적용한다.
- 사용자 데이터는 authenticated 사용자가 본인 행만 읽고 쓰도록 정책을 구성한다.
- 서비스 키와 결제 비밀 키는 서버 환경 변수에서만 사용하고 클라이언트에 노출하지 않는다.
- 강의·장바구니·신청내역은 Supabase를 기준으로 저장하며, 인증은 Supabase Auth를 사용한다.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
