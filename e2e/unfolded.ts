import { test as base } from '@playwright/test'

export { expect, type Page } from '@playwright/test'
/** 첫 화면의 접어 둔 곳을 모두 편 사람으로 연다. 접힌 모습은 path.spec.ts가 본다. */
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.addInitScript(() => { try { sessionStorage.setItem('ai-nunchi.folds', '["plays","answers"]') } catch { /* 막혀 있으면 접힌 채로 둔다. */ } })
    await use(page)
  },
})
