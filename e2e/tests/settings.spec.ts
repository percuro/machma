import { expect, test } from '@playwright/test';
import { confirmDialog, createHousehold, joinByInvite } from './helpers';

test('switch the interface to English and back', async ({ page, request }) => {
  const { group } = await createHousehold(request);
  await page.goto('/profile');
  await page.getByLabel('Sprache').selectOption('en');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Profile' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');

  await page.goto(`/g/${group.id}/today`);
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Sections' }).getByRole('link')).toHaveText(['Today', 'Lists', 'Shares', 'Household']);

  await page.goto('/profile');
  await page.getByLabel('Language').selectOption('');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Profil' })).toBeVisible();
  // Saved on the server, not only shown: the tests after this one read German
  await expect.poll(async () => ((await (await request.get('/api/v1/auth/me')).json()) as { locale: string | null }).locale).toBeNull();
});

test('household settings: name, time zone and end of the day', async ({ page, request }) => {
  const { group } = await createHousehold(request);
  await page.goto(`/g/${group.id}/household`);
  await page.getByLabel('Name des Haushalts').fill(`${group.name} neu`);
  await page.getByLabel('Zeitzone').selectOption('Europe/Vienna');
  await page.getByLabel('Der Tag endet um').selectOption('2');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Gespeichert' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: `${group.name} neu` })).toBeVisible();
  const saved = (await (await request.get(`/api/v1/groups/${group.id}`)).json()) as { timezone: string; day_end_hour: number };
  expect([saved.timezone, saved.day_end_hour]).toEqual(['Europe/Vienna', 2]);

  // The profile lists the household under its new name and leads back to its members
  await page.goto('/profile');
  const row = page.locator('li', { hasText: `${group.name} neu` });
  await row.getByRole('link', { name: 'Mitglieder' }).click();
  await expect(page.getByRole('heading', { name: 'Mitglieder' })).toBeVisible();
});

test('administration tabs work with the keyboard', async ({ page }) => {
  await page.goto('/admin');
  const accounts = page.getByRole('tab', { name: 'Zugänge' });
  await accounts.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Einladungen' })).toBeFocused();
  await expect(page.getByRole('tab', { name: 'Einladungen' })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('End');
  await expect(page.getByRole('tab', { name: 'Sicherheit' })).toHaveAttribute('aria-selected', 'true');
});

test('removing a member asks for confirmation', async ({ page, request, browser }) => {
  const { group } = await createHousehold(request);
  const sam = await joinByInvite(browser, request, group.id, 'Sam');
  await sam.context.close();
  await page.goto(`/g/${group.id}/household`);
  const row = page.locator('li', { hasText: 'Sam' });
  await row.getByRole('button', { name: 'Austragen' }).click();
  await confirmDialog(page, 'Abbrechen');
  await expect(row).not.toContainText('ausgetreten');
  await row.getByRole('button', { name: 'Austragen' }).click();
  await confirmDialog(page, 'Austragen');
  await expect(row).toContainText('ausgetreten');
});

test('a person without an account: add, rename and a personal link', async ({ page, request }) => {
  const { group } = await createHousehold(request);
  await page.goto(`/g/${group.id}/household`);
  await page.getByText('Person ohne Zugang hinzufügen').click();
  await page.getByLabel('Name', { exact: true }).last().fill('Emma');
  await page.getByRole('button', { name: 'Hinzufügen' }).click();
  const row = page.locator('li', { hasText: 'Emma' });
  await expect(row).toContainText('ohne Zugang');
  await row.getByRole('button', { name: 'Umbenennen' }).click();
  await row.getByLabel('Name').fill('Emmi');
  await row.getByRole('button', { name: 'Speichern' }).click();
  const renamed = page.locator('li', { hasText: 'Emmi' });
  await expect(renamed).toBeVisible();
  await renamed.getByRole('button', { name: 'Link zum Übernehmen' }).click();
  await renamed.getByRole('button', { name: 'Einladungslink erstellen' }).click();
  await expect(renamed.locator('input[readonly]')).toHaveValue(/\/invite#/);
});
