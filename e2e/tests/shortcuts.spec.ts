import { expect, test, type Page } from '@playwright/test';
import { createHousehold, createList } from './helpers';

// What a long press on the app's icon offers (vite.config.ts): the addresses start at "/", which knows the household

/** The addresses as the installed app gets them in German. */
async function shortcutUrl(page: Page, name: string): Promise<string> {
  const manifest = (await (await page.request.get('/manifest.de.webmanifest')).json()) as { shortcuts: { name: string; url: string }[] };
  return manifest.shortcuts.find((entry) => entry.name === name)!.url;
}

/** A household with a list, used last on this device. */
async function usedHousehold(page: Page, request: Parameters<typeof createHousehold>[0]) {
  const { group } = await createHousehold(request);
  await createList(request, group.id, 'Wohnung');
  await page.goto(`/g/${group.id}/lists`);
  // Remembered once the household is loaded (components/HouseholdFrame.tsx)
  await expect.poll(() => page.evaluate(() => localStorage.getItem('app:last-group'))).toBe(String(group.id));
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/manifest.de.webmanifest');
  return group;
}

test('the shortcut "Aufgabe hinzufügen" opens the form for a new task', async ({ page, request }) => {
  const group = await usedHousehold(page, request);
  await page.goto(await shortcutUrl(page, 'Aufgabe hinzufügen'));
  await expect(page).toHaveURL(new RegExp(`/g/${group.id}/tasks/new$`));
  await expect(page.getByRole('heading', { level: 1, name: 'Neue Aufgabe' })).toBeVisible();
  // The title field takes the focus (the first text field of the form)
  await expect(page.locator('input[type="text"]').first()).toBeFocused();
});

test('the shortcut "Heute" lands on today of the household used last', async ({ page, request }) => {
  const group = await usedHousehold(page, request);
  await page.goto(await shortcutUrl(page, 'Heute'));
  await expect(page).toHaveURL(new RegExp(`/g/${group.id}/today$`));
  await expect(page.getByRole('heading', { level: 1, name: 'Heute' })).toBeVisible();
});
