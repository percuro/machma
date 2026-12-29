# Keys for other apps

Other apps can read a household's day with a key: a start page for the household such as vorzimma, Home Assistant or a shortcut shows what is due today or this week and whose turn it is, and, if the key may, ticks it off. A key made by hand can do nothing else. vorzimma can also be [connected](#connecting-vorzimma) and then enters and changes tasks as well. No key can log in, delete tasks, change lists, see the account or the household's settings, or create other keys.

## Creating a key

In the profile, under **Keys for other apps**: give it a name ("Start page"), choose the household, whether it may also tick off, and how long it is valid (30, 90 or 365 days, or until revoked). The key is shown once; copy it into the other app. The server keeps only a hash of it.

| May | Allows |
|---|---|
| read | `GET /api/v1/groups/{id}/today`, `GET /api/v1/groups/{id}/days` |
| tick | `PUT` and `DELETE /api/v1/groups/{id}/tasks/{task}/ticks/{date}` (see [Ticking off](#ticking-off), from 0.1.0-rc.10) |
| tasks | `GET …/board`, `POST …/tasks`, `PATCH …/tasks/{task}`, `POST …/tasks/{task}/skip`, `…/postpone` and `…/done`, `POST …/completions/{id}/undo`; only by [connecting](#connecting-vorzimma), from 0.1.0-rc.12 |
| calendar | `GET /api/v1/groups/{id}/tasks.ics` (see [The tasks as a calendar](#the-tasks-as-a-calendar)) |

A key made in the profile has **read**, **read** and **tick**, or **calendar** alone. What a key may do is fixed when it is created: for more, create a new one and revoke the old one.

A key belongs to its person and one household. When the person leaves the household, is deactivated or deletes the account, the key stops working. Revoking it in the profile takes effect at once. The profile lists when each key was used last; creating and revoking appear in the person's security log, and a wrong key appears among the failed attempts of the instance.

Each person can have up to 20 keys.

## Using a key

Send it as a bearer token, without a cookie:

```sh
curl -H "Authorization: Bearer ak_…" https://chores.example.org/api/v1/groups/1/today
curl -H "Authorization: Bearer ak_…" "https://chores.example.org/api/v1/groups/1/today?date=2026-12-02"
```

The household's number is in the address of the app (`/g/1/…`).

`GET …/today` answers for today in the household's time zone (after the household's end of the day, if it has one), or with `?date=` for tomorrow; any other day is refused. For today it lists what is due today or overdue, for tomorrow what falls due tomorrow, the soonest first, at most 20, with the number of the rest in `more`. Tasks without a date, closed tasks and tasks in archived lists are left out.

```json
{
  "date": "2026-12-01",
  "due": [
    { "id": 14, "title": "Fenster putzen", "list": "Wohnung", "due_on": "2026-11-28", "overdue_days": 3, "turn_name": "Emma", "mine": false },
    { "id": 3, "title": "Müll rausbringen", "list": "Wohnung", "due_on": "2026-12-01", "overdue_days": 0, "turn_name": null, "mine": false }
  ],
  "more": 0,
  "done": 2,
  "week": { "done": 9, "total": 14 },
  "people": [{ "id": 1, "name": "Anna" }, { "id": 2, "name": "Emma" }]
}
```

`turn_name` is whom the task is for now: the person it is assigned to, or whose turn it is when the household takes turns; `null` when anyone can do it. `mine` (from 1.0.0-rc.1) says whether that is the person whose key asks. `done` counts the tasks ticked off on that day.

From 0.1.0-rc.8: `id` is the number of the task, for a link to its page in the app (`/g/<household>/tasks/<id>`). `week` is the week of the asked day, Monday to Sunday: `done` is what was ticked off in it so far, `total` is that and what is still due by its Sunday, overdue tasks included. A task that repeats counts once, with its next date; what is paused or rests because of an absence beyond the week is left out, and so is what was skipped.

From 0.1.0-rc.10: `people` are the members of the household, whom a tick can count for.

## Ticking off

From 0.1.0-rc.10, with a key that has **tick**:

```sh
curl -X PUT -H "Authorization: Bearer ak_…" -H "Content-Type: application/json" -d '{"done_by": 2}' \
  https://chores.example.org/api/v1/groups/1/tasks/14/ticks/2026-11-28
```

```json
{ "id": 14, "due_on": "2026-11-28", "done": true, "name": "Emma" }
```

The address names the task and its `due_on` from `/today`: "the task that was due on this day is done". It is a state, not a step: sent twice, or after someone ticked it off in the app, it counts once, and the answer says for whom.

- `done_by` is a person from `people`. Without it the tick counts for whom the task is for, or whose turn it is (`{}` as the body). A task open to anyone needs the person: the owner of the key is not necessarily who did it.
- It counts for today. Only what is due today or overdue can be ticked off.
- `DELETE` on the same address takes a tick made today back, whoever made it, as long as nothing changed the task since. Without a tick it changes nothing.
- The log of the app names the owner of the key as the one who entered it.

## Several days at once

From 0.1.0-rc.9, `GET …/days?from=2026-12-07&to=2026-12-13` answers for a week or a month. `from` and `to` are both included, at most 62 days at once, past days too; without them it is this week, Monday to Sunday, and with `from` alone the seven days from it. `today` is the household's today.

```json
{
  "today": "2026-12-09", "start": "2026-12-07", "end": "2026-12-13",
  "due": [
    { "day": "2026-12-09", "id": 14, "title": "Fenster putzen", "list": "Wohnung", "due_on": "2026-12-08", "overdue_days": 1, "turn_name": "Emma", "mine": false, "expected": false },
    { "day": "2026-12-12", "id": 5, "title": "Bad putzen", "list": "Wohnung", "due_on": "2026-12-12", "overdue_days": 0, "turn_name": "Ben", "mine": false, "expected": true }
  ],
  "done": [{ "day": "2026-12-07", "id": 3, "title": "Müll rausbringen", "name": "Anna" }]
}
```

- `due`: what falls due from today on, on the day it stands on (`day`): the day it is due, or today when it is overdue. `expected` is false for a task's next date and true for the further dates of one that repeats, worked out as if it were done on each of its days, as in the [calendar](#the-tasks-as-a-calendar). A task that comes every single day has only its next date, unless it goes in turns.
- `done`: what was ticked off on each day, with whom it counts for. `id` is `null` when the task was deleted since. Skipped tasks are not in it.

A key with **read** created before this release can read it as well.

## Tasks

With **tasks**, which only a connected start page gets. The fields are in the API description of your instance; what the app keeps together with them:

- `assignee_id` is whom the task is for now, `null` when anyone can do it. From 1.0.0-rc.1, `taken_by` names the person who took on a task open to anyone, for this date only; `assignee_id` then names them too. Taking on is done in the app.
- `steps` (from 1.0.0-rc.1) are lines within a task: `{"id", "title", "done"}`. `POST …/tasks` takes `steps: [{"title"}]`, at most 20. `PATCH …/tasks/{task}` takes the whole new list; a step sent with its `id` keeps its tick, a missing one goes, and without the field nothing changes. They are ticked in the app and are open again when the task comes back.
- `POST …/tasks/{task}/done` takes `done_with` (from 1.0.0-rc.1), further people it counts for besides `done_by`. It stays one entry; `done_with` is in it.

## The tasks as a calendar

In the profile, under **Calendar**, a person creates an address their calendar app subscribes to. The calendar then shows each of their tasks as an all-day event on the day it is due and fetches changes by itself (it is asked to look once an hour).

```
https://chores.example.org/api/v1/groups/1/tasks.ics?key=ak_…&lang=en
```

- **Whose tasks:** those of the person who created the address: assigned to them, or their turn. Tasks open to anyone and tasks of others are not in it.
- **Which days:** the day a task is due; what is overdue stands on today, with "Overdue since …" in its description. A task that repeats also shows its further dates for eight weeks, worked out as if it were done on each of its days, as the week in the app does; a task in turns only on the days that are theirs. A task that comes every single day shows only its next day. Pauses and absences are taken into account.
- **The key:** a calendar app cannot send a header, so on this one address the key may be part of the address (`?key=`). It is a key of its own kind (`calendar`) that opens this feed and nothing else, is listed in the profile with the other keys and is revoked there. The server keeps it out of its access log; a proxy in front of it may log it.
- `lang` is `de` or `en`; without it the language of the account is used, else English.

## Connecting vorzimma

From 0.1.0-rc.12. With `VORZIMMA_URL` set, vorzimma can ask for its key itself instead of having one copied over. The person starts in vorzimma, machma opens, says in words what vorzimma may do, and asks which household; one tap later both are connected. The key is an ordinary one: listed in the profile under the host of `VORZIMMA_URL`, bound to the person and the household, revoked there or in vorzimma.

How it works, for the curious and for other start pages:

1. The start page opens `/connect#state=…&code_challenge=…&scopes=read,tick,tasks` in the browser: `state` is random (16 to 128 characters of `A–Z a–z 0–9 _ -`), `code_challenge` the base64url SHA-256 of a secret it keeps (as in PKCE, `S256`). Both are in the fragment, so no server and no log sees them. With `?via=provider` before the `#`, someone logged out goes straight to the login provider.
2. The person agrees. The browser goes to `VORZIMMA_URL/connected#code=…&state=…`, or with `#error=declined&state=…`. The address is the configured one, never one from the request.
3. The start page's server collects the key, once and within two minutes:

```sh
curl -X POST https://chores.example.org/api/v1/connect/token -H "Content-Type: application/json" \
  -d '{"code": "…", "code_verifier": "…"}'
# 201 {"token": "ak_…", "scopes": ["read", "tick", "tasks"], "group_id": 1, "group_name": "Home", "account": "Alex"}
```

A wrong secret uses the code up. Scopes this version does not know are left out, so an older machma can be connected with a newer start page. `DELETE /api/v1/connect/token` with the key itself revokes it: that is how a start page ends the connection from its side.

### Inviting somebody from there

From 1.0.0-rc.1. An admin of a household can let the start page bring others into it: then one invitation, made there, is enough for all the apps of the household.

1. The start page also asks for `invite`. machma says so in words, and only to an admin of the household chosen; for everybody else the scope is left out of the answer. A key made by hand never has it.
2. When the invited person gets to machma, the start page's server fetches a one-time link for them with the admin's key. It leads into the household of the key, as a member, and is valid for half an hour:

```sh
curl -X POST https://chores.example.org/api/v1/connect/invitations -H "Authorization: Bearer ak_…"
# 201 {"token": "…", "expires_at": "2026-12-29T10:30:00"}
```

   If they need another one (the half hour is over, or they broke off), send the earlier link along: `{"instead_of": "<token>"}`. That one stops working, so nobody ever holds two. If somebody already came in with it, there is no other one: the answer is 409 `invite_used`, and they come to `/connect` without a link and log in.

3. It opens `/connect` for them as above, with `&invite=<token>` and, if it likes, `&name=…&username=…` as suggestions. machma shows one page: which household, what the start page may do, and one button that makes the account (with the login provider or a password), joins and connects. Somebody with an account joins with that one.

At most 20 links a day for each key. It stops working as soon as the owner of the key is no admin of the household any more, or the key is revoked; what it made stands in the security log.

## Stability

From 1.0 on, machma follows [Semantic Versioning](https://semver.org/) for everything you can build on. **Stable until 2.0** are:

- **The API you can reach with a key:** `GET …/today` and `…/days`, `PUT` and `DELETE …/ticks/{date}`, `GET …/tasks.ics` and the addresses of **tasks** ([what a key may do](#creating-a-key)), how [vorzimma is connected](#connecting-vorzimma) and lets others in (`POST` and `DELETE /api/v1/connect/token`, `POST /api/v1/connect/invitations`), and `GET /api/health`. They are marked `x-stability: stable` in the API description.
- **The error format and the codes** [below](#errors).
- **The settings** in [configuration](configuration.md): names, meaning and defaults.
- **The export of a household:** the JSON document names its format, `household-export/1`, and only gets new fields.
- **The data volume:** every 1.x starts on the data of an earlier one, also of a 0.1.0-rc, and migrates it.

Within 1.x nothing of this is removed or renamed, no request field becomes required, no limit becomes stricter and no field that always had a value becomes null. What may be added: operations, optional request fields, response fields, error codes and values of an enum (another scope of a key, for example). So **ignore fields and values you do not know** instead of failing on them. A test in every build compares the stable API with the one of 1.0.0.

**Internal** are all other operations under `/api/v1`. They serve the web app and may change in any release; a key cannot reach them.

**Not part of the promise** are the texts for people (`message`).

## Errors

Errors come as `{"detail": {"code": "…", "params": {…}, "message": "…"}}`.

| Status | Code | Meaning |
|---|---|---|
| 400 | `connect_code_invalid` | Wrong, used or expired code, or the wrong secret for it: start again |
| 401 | `token_invalid` | Unknown, revoked or expired key, or the account is deactivated |
| 403 | `token_not_allowed` | A key cannot use this address |
| 403 | `token_missing_scope` | The key may not do this (`params.scope`) |
| 403 | `token_other_group` | The key is for another household |
| 403 | `admin_only` | Only an admin of the household can invite: the owner of the key is none (any more) |
| 404 | `connect_off` | `VORZIMMA_URL` is not set |
| 404 | `group_not_found` | The person is not (any more) in this household |
| 404 | `task_not_found` | There is no such task (any more) |
| 409 | `changed_elsewhere` | The task is not due on this day (any more): read the day again |
| 409 | `not_due_yet` | The task is due later |
| 409 | `invite_used` | `POST /connect/invitations`: somebody already came in with the link that should be replaced |
| 409 | `undo_too_late` | The task changed since the tick, or the tick was not made today |
| 422 | `connect_nothing_known` | None of the scopes asked for exists here |
| 422 | `person_missing` | Anyone can do the task: send `done_by` |
| 422 | `not_a_member` | `done_by` is not in the household |
| 422 | `date_out_of_range` | `date` is neither today nor tomorrow (`params.today`) |
| 422 | `invalid_range` | `to` is before `from` |
| 422 | `range_too_long` | More than 62 days at once |
| 429 | `too_many_attempts` | Too many wrong keys from this address (valid ones go on): wait a quarter of an hour. With `POST /connect/invitations`: 20 links in a day |
