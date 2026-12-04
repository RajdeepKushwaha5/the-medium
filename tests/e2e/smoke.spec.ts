import { expect, test } from '@playwright/test'

test('the app opens and has its title', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle('Planchette, a talking board')
})
