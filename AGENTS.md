# 작업 지침

프로젝트 규칙은 [CLAUDE.md](CLAUDE.md)를 따른다. 기능 개발은 SDD와 EGM 순서(명세 → 설계 → 검토 → 작업 → 검증)로 한다.

- 기능 문서: `docs/features/<기능명>/`의 `spec.md`, `design.md`, `tasks.md`
- EGM artifact directory: `docs/features/<기능명>/reviews`
- 확인: `pnpm test`, `pnpm build`, `pnpm e2e`
