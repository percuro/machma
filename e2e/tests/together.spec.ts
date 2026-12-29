import { expect, test, type Page } from '@playwright/test';
import { addDays, axeViolations, createHousehold, createList, createTask, householdToday, joinByInvite, sheet } from './helpers';

/** A part of "Today" by its label, which ends with how many it holds. */
const section = (page: Page, name: string) => page.getByRole('region', { name: new RegExp(`^${name} \\d+$`) });

test('a task for anyone: one takes it on, the other sees who', async ({ page, request, browser }) => {
  const { group } = await createHousehold(request);
  const today = await householdToday(request, group.id);
  const list = await createList(request, group.id, 'Wohnung');
  await createTask(request, group.id, { list_id: list.id, title: 'Müll raus', due_on: today });
  const sam = await joinByInvite(browser, request, group.id, 'Sam');

  await sam.page.getByRole('button', { name: /^Müll raus.*wer Zeit hat/ }).click();
  await sheet(sam.page).getByRole('button', { name: 'Übernehme ich' }).click();
  await expect(sam.page.getByRole('status').getByText('Du übernimmst das.')).toBeVisible();
  await expect(sam.page.getByRole('button', { name: /^Müll raus.*übernehme ich/ })).toBeVisible();

  await page.goto(`/g/${group.id}/today`);
  await page.getByRole('button', { name: /^Müll raus.*Sam übernimmt/ }).click();
  await sheet(page).getByRole('button', { name: 'Wieder freigeben' }).click();
  await expect(page.getByRole('button', { name: /^Müll raus.*wer Zeit hat/ })).toBeVisible();
  await sam.context.close();
});

test('steps: written with the task, ticked in its sheet, open again the next time', async ({ page, request }) => {
  const { group } = await createHousehold(request);
  await createList(request, group.id, 'Wohnung');
  await page.goto(`/g/${group.id}/tasks/new`);
  await page.getByLabel('Was', { exact: true }).fill('Bad putzen');
  await page.getByRole('group', { name: 'Wie oft' }).getByRole('button', { name: 'Täglich' }).click();
  await page.getByText('ohne Notiz, ohne Schritte, Fester Termin').click();
  const field = page.getByLabel('Neuer Schritt');
  await field.fill('Spiegel');
  await field.press('Enter');
  await expect(field).toHaveValue('');
  await expect(page.getByLabel('Schritt 1')).toHaveValue('Spiegel');
  // One that is still in the field comes along
  await field.fill('Boden');
  await page.getByRole('button', { name: 'Speichern' }).click();

  await page.goto(`/g/${group.id}/today`);
  await page.getByRole('button', { name: /^Bad putzen.*0 von 2 Schritten/ }).click();
  const mirror = sheet(page).getByRole('checkbox', { name: 'Spiegel' });
  await mirror.click();
  await expect(mirror).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(sheet(page)).toBeHidden();
  await expect(page.getByRole('button', { name: /^Bad putzen.*1 von 2 Schritten/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: /^Bad putzen.*1 von 2 Schritten/ })).toBeVisible();
  await page.getByRole('button', { name: 'Bad putzen erledigt' }).click();
  await expect(section(page, 'Bald').getByRole('button', { name: /^Bad putzen.*0 von 2 Schritten/ })).toBeVisible();
});

test('done together: one entry, and it counts for both', async ({ page, request, browser }) => {
  const { group, me } = await createHousehold(request);
  const today = await householdToday(request, group.id);
  const list = await createList(request, group.id, 'Wohnung');
  await createTask(request, group.id, { list_id: list.id, title: 'Fenster putzen', due_on: today });
  const sam = await joinByInvite(browser, request, group.id, 'Sam');
  await sam.context.close();

  await page.goto(`/g/${group.id}/today`);
  await page.getByRole('button', { name: /^Fenster putzen einmalig/ }).click();
  await sheet(page).getByRole('button', { name: 'Für jemand anderen' }).click();
  await sheet(page).getByRole('button', { name: 'Gemeinsam erledigt' }).click();
  await expect(sheet(page).getByRole('button', { name: 'Erledigt', exact: true })).toBeDisabled();
  await sheet(page).getByRole('checkbox', { name: 'Sam' }).check();
  await sheet(page).getByRole('button', { name: 'Erledigt', exact: true }).click();
  await expect(page.getByRole('status').getByText(/^Erledigt von .* und Sam/)).toBeVisible();
  await expect
    .poll(async () => {
      const answer = await (await request.get(`/api/v1/groups/${group.id}/distribution`)).json();
      return answer.completions.map((c: { done_by: number; done_with: number[] }) => [c.done_by, c.done_with.length]);
    })
    .toEqual([[me, 1]]);
});

test('starting afresh: what was left undone is spread over the next days', async ({ page, request }) => {
  const { group } = await createHousehold(request);
  const today = await householdToday(request, group.id);
  const list = await createList(request, group.id, 'Wohnung');
  for (let i = 1; i <= 5; i += 1) await createTask(request, group.id, { list_id: list.id, title: `Liegen geblieben ${i}`, due_on: addDays(today, -i) });

  await page.goto(`/g/${group.id}/today`);
  await expect(section(page, 'Überfällig').getByRole('listitem')).toHaveCount(5);
  await expect(page.getByText('5 Aufgaben sind liegen geblieben.')).toBeVisible();
  await page.getByRole('button', { name: 'Neu anfangen' }).click();
  await expect(sheet(page).getByRole('listitem')).toHaveCount(5);
  expect(await axeViolations(page, 'fresh start')).toEqual([]);
  await sheet(page).getByRole('button', { name: 'So verteilen' }).click();
  await expect(page.getByRole('status').getByText('5 Aufgaben verteilt.')).toBeVisible();
  await expect(section(page, 'Überfällig')).toBeHidden();
  await expect(section(page, 'Heute').getByRole('listitem')).toHaveCount(3);
  await expect(section(page, 'Bald').getByRole('listitem')).toHaveCount(2);
});

test('"Not now" stays on this device', async ({ page, request }) => {
  const { group } = await createHousehold(request);
  const today = await householdToday(request, group.id);
  const list = await createList(request, group.id, 'Wohnung');
  for (let i = 1; i <= 5; i += 1) await createTask(request, group.id, { list_id: list.id, title: `Alt ${i}`, due_on: addDays(today, -i) });
  await page.goto(`/g/${group.id}/today`);
  await page.getByRole('button', { name: 'Nicht jetzt' }).click();
  await expect(page.getByRole('button', { name: 'Neu anfangen' })).toBeHidden();
  await page.reload();
  await expect(section(page, 'Überfällig').getByRole('listitem')).toHaveCount(5);
  await expect(page.getByRole('button', { name: 'Neu anfangen' })).toBeHidden();
});

test('an invitation ends on Today, with what to do first', async ({ request, browser }) => {
  const { group } = await createHousehold(request);
  const today = await householdToday(request, group.id);
  const list = await createList(request, group.id, 'Wohnung');
  await createTask(request, group.id, { list_id: list.id, title: 'Blumen gießen', due_on: today });
  const sam = await joinByInvite(browser, request, group.id, 'Sam');
  await expect(sam.page).toHaveURL(new RegExp(`/g/${group.id}/today\\?joined=1$`));
  const note = sam.page.getByRole('region', { name: 'Schön, dass du dabei bist' });
  await note.getByRole('button', { name: '1 offene Aufgabe ansehen' }).click();
  await expect(note).toBeHidden();
  await expect(sam.page.getByRole('combobox', { name: 'Zeigen' })).toHaveValue('open');
  await expect(sam.page.getByRole('button', { name: /^Blumen gießen einmalig/ })).toBeVisible();
  await sam.context.close();
});
