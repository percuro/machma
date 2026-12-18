import { expect, test, type Page } from '@playwright/test';
import { addChild, anonymousPage, axeViolations, createHousehold, createList, createTask, householdToday } from './helpers';

// design.spec.ts scans every page of a household as it loads; this covers what appears after a
// click (also on the task pages), the administration, the pages without an account, the English interface and the change of page.

async function heading(page: Page) {
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.waitForLoadState('networkidle');
}

const ADMIN_TABS = ['Zugänge', 'Einladungen', 'Sicherheit'];

for (const scheme of ['light', 'dark'] as const) {
  test(`administration, forms and dialogs without violations in the ${scheme} scheme`, async ({ page, request }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    const found: string[] = [];
    const { group } = await createHousehold(request);

    // Every tab of the instance administration
    await page.goto('/admin');
    await heading(page);
    for (const tab of ADMIN_TABS) {
      await page.getByRole('tab', { name: tab }).click();
      await expect(page.getByRole('tab', { name: tab })).toHaveAttribute('aria-selected', 'true');
      await page.waitForLoadState('networkidle');
      found.push(...(await axeViolations(page, `/admin ${tab}`)));
    }

    // The household page with an invitation link, a person without an account and the opened part for deleting
    await page.goto(`/g/${group.id}/household`);
    await heading(page);
    await page.getByRole('button', { name: 'Einladungslink erstellen' }).click();
    await expect(page.locator('input[readonly]')).toBeVisible();
    await page.getByText('Person ohne Zugang hinzufügen').click();
    await page.locator('details', { has: page.getByRole('heading', { name: 'Haushalt löschen' }) }).getByText('Haushalt löschen').click();
    found.push(...(await axeViolations(page, 'household with a link and the delete form')));

    // The confirmation dialog, e.g. before logging out
    await page.goto('/profile');
    await heading(page);
    await expect(page.getByRole('heading', { name: 'Letzte Sicherheitsereignisse' })).toBeVisible();
    found.push(...(await axeViolations(page, '/profile with the security log')));
    // The devices above have buttons of the same name; logging out is the last one
    await page.getByRole('button', { name: 'Abmelden', exact: true }).last().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    found.push(...(await axeViolations(page, 'confirmation dialog')));
    await dialog.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(dialog).toBeHidden();
    expect(found).toEqual([]);
  });

  test(`what a click opens on the task pages without violations in the ${scheme} scheme`, async ({ page, request }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    const found: string[] = [];
    const { group } = await createHousehold(request);
    const emma = await addChild(request, group.id, 'Emma');
    const today = await householdToday(request, group.id);
    const list = await createList(request, group.id, 'Kinder');
    const child = { list_id: list.id, due_on: today, assign_mode: 'person', assignee_id: emma };
    await createTask(request, group.id, { ...child, title: 'Zimmer aufräumen' });
    await createTask(request, group.id, { ...child, title: 'Hausübung' });

    // The message after a tick, with its buttons
    await page.goto(`/g/${group.id}/lists/${list.id}`);
    await heading(page);
    const toast = page.getByRole('status').filter({ has: page.getByRole('button') });
    await page.getByRole('button', { name: 'Zimmer aufräumen für Emma erledigt' }).click();
    await expect(toast).toContainText('Erledigt für Emma');
    found.push(...(await axeViolations(page, 'message after a tick')));

    // The sheet that asks who it counts for; the message goes away by itself, so a second tick opens it
    await page.getByRole('button', { name: 'Hausübung für Emma erledigt' }).click();
    await toast.getByRole('button', { name: 'Ändern' }).click();
    const credit = page.getByRole('dialog', { name: 'Für wen zählt es?' });
    await expect(credit).toBeVisible();
    found.push(...(await axeViolations(page, 'who it counts for')));
    await page.keyboard.press('Escape');
    await expect(credit).toBeHidden();

    // The sheet of a list
    await page.getByRole('button', { name: 'Liste bearbeiten' }).click();
    const edit = page.getByRole('dialog', { name: 'Liste bearbeiten' });
    await expect(edit).toBeVisible();
    found.push(...(await axeViolations(page, 'the sheet of a list')));
    await page.keyboard.press('Escape');
    await expect(edit).toBeHidden();

    // Today with what was done, the line for a new task with its choices, and the sheet of a task
    await createTask(request, group.id, {
      list_id: list.id, title: 'Bad putzen', rule: { freq: 'week' }, anchor_on: today, note: 'Mittel unter der Spüle: https://example.org/putzplan',
    });
    await page.goto(`/g/${group.id}/today`);
    await heading(page);
    await expect(page.getByRole('region', { name: /^Heute erledigt/ }).getByRole('listitem')).toHaveCount(2);
    await page.getByLabel('Neue Aufgabe').fill('Altglas wegbringen');
    await expect(page.getByRole('group', { name: 'Wann' })).toBeVisible();
    found.push(...(await axeViolations(page, 'today with what was done and the choices of the line')));
    await page.getByLabel('Neue Aufgabe').fill('');
    await page.getByRole('button', { name: /^Bad putzen.*jeden/ }).click();
    const taskSheet = page.getByRole('dialog', { name: 'Bad putzen' });
    await expect(taskSheet.getByRole('link', { name: 'https://example.org/putzplan' })).toBeVisible();
    found.push(...(await axeViolations(page, 'the sheet of a task')));
    await page.keyboard.press('Escape');
    await expect(taskSheet).toBeHidden();

    // The week, with a day that has nothing and the later dates of what repeats
    await page.getByRole('tab', { name: 'Woche' }).click();
    await expect(page.getByRole('region', { name: /^Morgen · / })).toBeVisible();
    found.push(...(await axeViolations(page, 'the week')));

    // The suggestions in an empty list, one chosen
    const empty = await createList(request, group.id, 'Keller');
    await page.goto(`/g/${group.id}/lists/${empty.id}`);
    await heading(page);
    await page.getByRole('button', { name: 'Vorschläge ansehen' }).click();
    const suggestions = page.getByRole('dialog', { name: 'Vorschläge' });
    await suggestions.getByRole('button', { name: /^Bad putzen/ }).click();
    found.push(...(await axeViolations(page, 'the suggestions')));
    await page.keyboard.press('Escape');
    await expect(suggestions).toBeHidden();

    // What the search over all lists found
    await page.goto(`/g/${group.id}/lists`);
    await heading(page);
    await page.getByLabel('Aufgaben suchen').fill('putzen');
    await expect(page.getByRole('region', { name: '1 Treffer' })).toBeVisible();
    found.push(...(await axeViolations(page, 'what the search found')));

    // A new task with every part of its form open: a weekday of the month, in turns
    await page.goto(`/g/${group.id}/tasks/new?list=${list.id}`);
    await heading(page);
    await page.getByRole('group', { name: 'Wie oft' }).getByRole('button', { name: 'Monatlich' }).click();
    await page.getByRole('group', { name: 'Welcher Tag' }).getByRole('button', { name: 'Wochentag im Monat' }).click();
    await page.getByRole('group', { name: 'Wer es macht' }).getByRole('button', { name: 'Reihum' }).click();
    await expect(page.getByRole('list', { name: 'Reihenfolge' }).getByRole('listitem')).toHaveCount(2);
    await expect(page.getByRole('list', { name: 'Nächste Termine' }).getByRole('listitem')).toHaveCount(3);
    found.push(...(await axeViolations(page, 'a new task, monthly and in turns')));
    expect(found).toEqual([]);
  });

  test(`pages without an account without violations in the ${scheme} scheme`, async ({ browser }) => {
    const { context, page } = await anonymousPage(browser);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    const found: string[] = [];
    for (const path of ['/register', '/forgot-password', '/invite']) {
      await page.goto(path);
      await heading(page);
      found.push(...(await axeViolations(page, path)));
    }
    await context.close();
    expect(found).toEqual([]);
  });
}

test('the administration and the pages without an account fit 320 px', async ({ page, browser }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const overflow = (target: Page) =>
    target.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  await page.goto('/admin');
  await heading(page);
  for (const tab of ADMIN_TABS) {
    await page.getByRole('tab', { name: tab }).click();
    await page.waitForLoadState('networkidle');
    expect(await overflow(page), tab).toBeLessThanOrEqual(0);
  }
  const { context, page: anonymous } = await anonymousPage(browser);
  await anonymous.setViewportSize({ width: 320, height: 640 });
  for (const path of ['/register', '/forgot-password', '/invite']) {
    await anonymous.goto(path);
    await heading(anonymous);
    expect(await overflow(anonymous), path).toBeLessThanOrEqual(0);
  }
  await context.close();
});

test('the English interface without violations', async ({ page, request }) => {
  const { group } = await createHousehold(request);
  expect((await request.patch('/api/v1/auth/me', { data: { locale: 'en' } })).status()).toBe(200);
  try {
    const found: string[] = [];
    const g = `/g/${group.id}`;
    // A new task twice: before there is a list it only says so, with one it is the form
    const paths = [`${g}/today`, `${g}/lists`, `${g}/tasks/new`, `${g}/distribution`, `${g}/household`, '/profile', '/admin'];
    for (const path of paths) {
      await page.goto(path);
      await heading(page);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      found.push(...(await axeViolations(page, `en ${path}`)));
    }
    await createList(request, group.id, 'Flat');
    await page.goto(`${g}/tasks/new`);
    await expect(page.getByRole('heading', { level: 1, name: 'New task' })).toBeVisible();
    await page.waitForLoadState('networkidle');
    found.push(...(await axeViolations(page, 'en the form of a new task')));
    expect(found).toEqual([]);
  } finally {
    await request.patch('/api/v1/auth/me', { data: { locale: null } });
  }
});

test('after a change of page the focus is at the content and the page is announced', async ({ page, request }) => {
  const { group } = await createHousehold(request);
  await page.goto(`/g/${group.id}/today`);
  await heading(page);
  // Not on the first load: the browser announces the page itself
  await expect(page.locator('#page-announcer')).toHaveText('');

  await page.getByRole('navigation', { name: 'Bereiche' }).getByRole('link', { name: 'Listen' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Listen' })).toBeVisible();
  await expect(page.locator('main#content')).toBeFocused();
  await expect(page.locator('#page-announcer')).toHaveText('Listen');

  // A page loaded on first use (its own chunk) is announced too
  await page.goto('/profile');
  await heading(page);
  await page.getByRole('link', { name: 'Verwaltung der Instanz' }).click();
  await expect(page.locator('#page-announcer')).toHaveText('Verwaltung der Instanz');
  await expect(page.locator('main#content')).toBeFocused();
  // The next Tab goes to the first control of the page, not back to the navigation
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => document.getElementById('content')?.contains(document.activeElement))).toBe(true);
});
