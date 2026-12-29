# Changelog

## 1.0.0 (2026-12-29)

The first stable release. Tried as 1.0.0-rc.1 in the author's household; since then only the version and the docs have changed.

- **One invitation for all apps:** an admin of a household who connects vorzimma can let it invite others into this household. Whoever gets an invitation in vorzimma then comes to a single page here: it says which household it is and what vorzimma may do, makes the account and connects, in one go. Before, that was a link of its own, an account and connecting, one after the other. See [docs/api.md](docs/api.md#inviting-somebody-from-there).
- **An invitation with an account that is there:** opened with the login provider, a link into a household no longer says that this login already belongs to an account; it joins with that account.
- After logging in with the provider, the page that was asked for opens, not always today's.
- **Today starts with the tasks:** whose tasks are shown is one small choice beside *Today* and *Week*, and how far the day is stands below the tasks, no longer above them.
- **I'll do it:** a task open to anyone can be taken on, in its sheet. Everybody sees who does it, it is in that person's reminder and calendar, and it is open to anyone again the next time. Anyone in the household can leave it open again.
- **Steps in a task:** up to twenty lines such as "mirror, floor, shower", ticked one by one, with *1 of 3 steps* in the list. They are open again when the task comes back. Ticking a step needs a connection.
- **Done together:** *For someone else* now also takes several people. It is one entry, and it counts for each of them; in turns, the turn passes when the person whose turn it was took part.
- **Start afresh:** from five overdue tasks on, Today offers to spread them over the next days, at most three a day for each person. It shows the plan first. Nothing counts as done by it, and fixed dates keep their rhythm.
- **Repeat in the line on Today:** a new task can come daily, weekly or monthly right away.
- **A shorter form:** a new task asks for what, where, when and who. Note, steps and what the next date counts from are under *More*, with a line on what holds there. For *Weekly*, the first weekday tapped replaces today's instead of joining it.
- **The number on the app's icon** says how many tasks are due for you, where the device shows one (on an iPhone with notifications allowed). The morning reminder brings it up to date.
- **An invitation ends on Today,** with how to put the app on the home screen, the morning reminder, and what is open to take on.
- **The same words in all apps of the household,** and one way to share a link, as a QR code too.
- A long press on the app's icon opens a new task or today (Android and desktop).
- **What stays until 2.0** is written down in [docs/api.md](docs/api.md#stability): what a key can read and tick off, how a start page connects, the settings, the data.
- For other apps: `/today` and `/days` say with `mine` whether a task is for the person whose key asks, a task has `taken_by` and `steps`, an entry of the log `done_with`; creating, changing and ticking off take `steps` and `done_with`. See [docs/api.md](docs/api.md#tasks).
- Database migration 0004: three new tables for who took a task on, the steps, and who did something together. Nothing that is there is changed. **Going back to 0.1.0-rc.13** needs the backup made before the update.
- Fixed: an admin who was removed from a household and came back with a link was an admin again. Now they are an ordinary member, and an admin decides about the rest.
- Fixed: when somebody else logs in on a shared device, the notifications of the person before no longer arrive there.

## 0.1.0-rc.13 (2026-12-28)

- Fixed: *Connect* said that the household was not found when this device still remembered the account from before the household was made, until the page was loaded again. The same for new keys and calendar links.
- No migration.

## 0.1.0-rc.12 (2026-12-28)

- **Connected with a tap:** with `VORZIMMA_URL` set, vorzimma no longer needs a key copied over. It opens machma, machma says in words what vorzimma may do and for which household, and after *Connect* it goes back. The connection is listed in the profile under the keys for other apps and can be ended there or in vorzimma.
- **Tasks from vorzimma:** connected like this, vorzimma may also enter, change, put off and skip tasks, and tick off what is not due yet. Deleting tasks, the lists, the household and the account stay closed. Keys made by hand can do what they could before, no more.
- For other start pages: [docs/api.md](docs/api.md#connecting-vorzimma) describes the way.
- Fixed: in Safari, a tap on a link that leads out of the app could be undone by the app loading itself again.
- Fixed: a key that was withdrawn but is still in use elsewhere could lock out the valid keys that come from the same address, for a quarter of an hour at a time.
- **The first version to install without building it:** the image is `ghcr.io/percuro/machma`, for amd64 and arm64, signed; see [Installation](docs/self-hosting.md).
- Updated packages, among them FastAPI 0.168, SQLAlchemy 2.1.10, cryptography 51, Python 3.13.18 in the image, React Query and Vite 8.4. What every page needs is now a file of its own, so an update of the app loads less anew.
- No migration.

## 0.1.0-rc.11 (2026-12-23)

- **Settings that say what is set:** profile, household and administration are groups of rows, each with its present state: the language, how many devices are logged in, who is away. A row opens a sheet with that one thing; a choice of a few is saved at once. Everything that could be set before still can.
- **One row per person:** in the household and in the administration, what can be done for someone is in their sheet, no longer as a row of buttons beside every name. Removing and deleting are the last thing in it and say what follows.
- **Addresses for settings:** every sheet has its own (`/profile?open=notifications`), so a reload keeps it and another page can lead there. After confirming with a login provider the same sheet is open again.
- **Without a connection** the typeface is there as well; it was missing from the offline copy.
- No migration; nothing changes for other apps.

## 0.1.0-rc.10 (2026-12-22)

- **A new look:** panes of glass with an edge of light, a bar that floats above the lower edge of the screen, and sheets that follow the finger and are pulled down to close. In light and in dark, each worked out for itself; the typeface is Instrument Sans, delivered by the app itself.
- **Light, dark or like the device:** chosen in the profile, for this device.
- **Today shows how far it is:** two tiles, today as a row of segments and this week as one small column per day. A tap on the week opens it.
- **Ticking off from another app:** a key may now also tick off, when that is chosen as it is created (*May also tick off*). With it, vorzimma marks a task of the household as done and takes it back: `PUT` and `DELETE /api/v1/groups/{id}/tasks/{task}/ticks/{due_on}`. It counts for whose turn it is, or for the member named; one date counts once, however often it is sent. Keys created before keep reading only. `/today` also names the members a tick can count for (`people`). See [docs/api.md](docs/api.md).
- No migration.

## 0.1.0-rc.9 (2026-12-21)

- **Several days for other apps:** `GET /api/v1/groups/{id}/days?from=&to=` answers for up to 62 days: what was ticked off on each of them, and what falls due, with the further dates of what repeats. vorzimma, the household's overview, shows the week and the month with it. A key that may read can read it as well, also one created before; it sees nothing that every member of the household does not see in the app. Only added: earlier answers stay as they were. See [docs/api.md](docs/api.md).
- No migration.

## 0.1.0-rc.8 (2026-12-20)

- **The day for other apps names its tasks and counts the week:** in `GET /api/v1/groups/{id}/today`, every task carries its `id`, and `week` says how many tasks were ticked off from Monday to Sunday and of how many (those, and what is still due by Sunday). vorzimma, the household's overview, opens the task itself with the number and shows the week as a row of segments. Only added: keys and answers of earlier versions stay valid. See [docs/api.md](docs/api.md).
- No migration.

## 0.1.0-rc.7 (2026-12-18)

- **Tasks in your calendar:** in the profile, a person creates an address their calendar app subscribes to. Each of their tasks is an all-day event on the day it is due; what repeats shows its dates for eight weeks, what is done in turns only on their days, and pauses and absences are taken into account. The address contains a key that opens this calendar and nothing else; it is listed with the other keys and revoked there (`GET /api/v1/groups/{id}/tasks.ics`, stable from now on; see [docs/api.md](docs/api.md)).
- **Also remind me for Emma:** the daily reminder can include what is due for a member without a login, named with the person ("Emma: tidy room"). Chosen per person in the profile; once such a member has a login of their own, they are left out again.
- **Out of the access log:** the key in a calendar address and the one-time code a login provider sends the browser back with are no longer written to the server's access log.
- No migration; nothing changes for other apps.

## 0.1.0-rc.6 (2026-12-18)

- **Pause a task:** from its sheet, for a week, two weeks, a month or until a day of one's choice. While it rests it is not overdue and reminds nobody; it stands in a part of its own (*Paused*), and goes on by itself on the day chosen, without anything to catch up on. *Go on now* ends the pause.
- **Away:** on the page of the household, a person or the whole household is entered as away from a day to a day. Someone away is passed over where a task goes in turns, and their own tasks rest; with the household away, everything rests. Today says so, the week shows the days as free, and the daily reminder stays silent for whoever is away.
- **Nothing is written into the tasks.** Pauses and absences are only taken into account when the dates are shown. Deleting an absence, or ending a pause, puts everything back where it was. What is ticked off before or during an absence counts for the date it was due.
- The rules exist twice as before, on the server and on the device, against one list of cases worked out by hand (`backend/tests/fixtures/pause_cases.json`); a tick made without a connection gives the same next date and the same turn.
- The export of a household contains its absences.
- The sheets for a new list and for editing one, and the page that sets an instance up, are loaded when first opened, which keeps the start of the app as small as before.
- **Migration 0003** adds the table `absences` and the column `tasks.resume_on`; nothing existing is changed. A board kept for offline use by an older version is read as before.
- Nothing changes for other apps: the day read with a key (`/today`) has the same shape, and leaves out what rests.

## 0.1.0-rc.5 (2026-12-18)

- **The week:** next to Today, the next seven days, day by day: what is due, and for tasks that repeat also their later dates in that week, with whose turn it will be then ("Thursday: bins, Lena's turn"). The later dates are a preview, worked out as if everything were done on its day; they cannot be ticked. What comes every day stands on its next day only, unless it is in turns. It is worked out on the device, so it also shows without a connection.
- **Suggestions to start with:** a household without a list, and every empty list, offers typical chores with their usual rhythm. What is chosen becomes ordinary tasks for anyone: daily ones start today, weekly ones are spread over the next days so they are not all due at once, rarer ones start in a week.
- The sheet of a task is loaded on the first tap, which keeps the start of the app as small as before.
- No migration; nothing changes for other apps.

## 0.1.0-rc.4 (2026-12-18)

- **A line on Today:** type what needs doing, press Enter, and it is there, for today and for yourself. Once something is typed, chips offer tomorrow or some day, anyone instead of yourself, and the list (the one used last is offered again).
- **A tap on a task opens its sheet** instead of its form: the note, with web addresses as links, and what is done with a task most often one tap away: done, done for someone else, tomorrow, in three days, on Saturday or on a day from the calendar, skip. *Edit* leads to the task's page as before, *Copy* starts a new task with the same rule, people and note.
- **Done today:** what was ticked off or skipped today stays at the end of Today, with who it counts for, and can be taken back there all day, not only for the six seconds of the message. Ticks still waiting for a connection show there too. A quiet line says how far the day is ("2 of 5 done"); there are still no points and no streaks.
- **A list in parts:** due, later, some day, done, each with its number, instead of one long row.
- **Search** on the page of the lists: finds tasks of all lists by words of the title or the note, without minding case or accents, and ticking off works from what it found.
- Fixed: the labels *Overdue*, *Today* and *Soon* sat right on the card above them.
- No migration; nothing changes for other apps.

## 0.1.0-rc.3 (2026-12-18)

- **Fixed:** opened with `?via=provider` by someone already signed in, the start page stayed blank: taking the parameter off the address undid the start's redirect. The marks of another app now leave the address before the app starts.
- **The way back to vorzimma:** with `VORZIMMA_URL` set, a tab that vorzimma opened (`from=home` in the address) shows *vorzimma* with an arrow before the word mark, a link to that address. It stays while the tab stays in machma, also through a login at the provider. Opened on its own, machma shows no such link, and the address of the link only ever comes from the setting. See [Opened from another app](docs/oidc.md#opened-from-another-app-viaprovider).
- Design language v5.
- No migration.

## 0.1.0-rc.2 (2026-12-17)

- **Keys for other apps:** in the profile, a person creates a key that reads one household's day: what is due today or overdue, whose turn it is, and how much was done (`GET /api/v1/groups/{id}/today`, or tomorrow with `?date=`). It can do nothing else. vorzimma, the household's overview, shows its card *Tasks* with it. Revoking takes effect at once; creating and revoking appear in the security log. See [Keys for other apps](docs/api.md).
- The OpenAPI document marks what is stable for other apps; a test keeps it compatible.
- Database: migration 0002 adds the keys.
- **Opened from another app, logged in:** with `?via=provider` in the address, machma starts the login at the provider right away instead of showing its login page, and comes back to the page that was asked for. vorzimma, the household's overview, opens machma this way. A failed login ends on the login page with its message, once. See [Login through your own provider](docs/oidc.md#opened-from-another-app-viaprovider).
- A login at the provider now always comes back to the page it started from, not to the start page.
- The product is called machma (before: mochma). Only the name changes; data, sessions and installed web apps of the old name keep working, see `docs/renaming.md`. The theme and the icons still come from the design language under the old name until its next version.

## 0.1.0-rc.1 (2026-12-08)

- The skeleton: accounts, sessions, login through an OpenID Connect provider, households with roles and invitation links, members without an account (added by an admin, taken over with a personal link whose page says whose place it is), the hour a household's day ends, Web Push, optional e-mail, the instance administration and the security log. Taken over from the sibling projects.
- Lists and tasks: one-off (with a date or for some day) or repeating daily, weekly on chosen days, monthly on a day or a weekday ("the last Friday"), yearly; on a fixed date or counted from when it was done (see [docs/recurrence.md](docs/recurrence.md)). Missed dates run together into one overdue task.
- Who does it: one person, in turns, or anyone. Ticked off for a child, it counts for the child; the turn passes on only when the person whose turn it was gets the credit.
- Today shows what is overdue, due today and soon, for everyone or only for oneself. Ticking off works without a connection: the tick waits on the device and is sent once; if another device was quicker, it counts once and the person is told. Undo, skip, postpone, done on an earlier day.
- The distribution: who did how much in the last 4 weeks or 3 months, in the order of the household, never ranked. A tap on a person shows only their entries.
- Reminders by Web Push: once a day at the hour each person chooses, what is due or overdue for them (and, if they like, what is open to anyone); and at once when someone gives them a task. Nothing due, no message; members without an account get none.
