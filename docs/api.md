# Keys for other apps

Other apps can read a household's day with a key: a start page for the household such as vorzimma, Home Assistant or a shortcut shows what is due today and whose turn it is. A key can do nothing else. It cannot log in, tick anything off, change tasks or lists, see the account or the household's settings, or create other keys.

## Creating a key

In the profile, under **Keys for other apps**: give it a name ("Start page"), choose the household and how long it is valid (30, 90 or 365 days, or until revoked). The key is shown once; copy it into the other app. The server keeps only a hash of it.

| May | Allows |
|---|---|
| read | `GET /api/v1/groups/{id}/today` |
| calendar | `GET /api/v1/groups/{id}/tasks.ics` (see [The tasks as a calendar](#the-tasks-as-a-calendar)) |

A key has one of the two.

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
    { "id": 14, "title": "Fenster putzen", "list": "Wohnung", "due_on": "2026-11-28", "overdue_days": 3, "turn_name": "Emma" },
    { "id": 3, "title": "Müll rausbringen", "list": "Wohnung", "due_on": "2026-12-01", "overdue_days": 0, "turn_name": null }
  ],
  "more": 0,
  "done": 2,
  "week": { "done": 9, "total": 14 }
}
```

`turn_name` is whom the task is for now: the person it is assigned to, or whose turn it is when the household takes turns; `null` when anyone can do it. `done` counts the tasks ticked off on that day.

From 0.1.0-rc.8: `id` is the number of the task, for a link to its page in the app (`/g/<household>/tasks/<id>`). `week` is the week of the asked day, Monday to Sunday: `done` is what was ticked off in it so far, `total` is that and what is still due by its Sunday, overdue tasks included. A task that repeats counts once, with its next date; what is paused or rests because of an absence beyond the week is left out, and so is what was skipped.

## The tasks as a calendar

In the profile, under **Tasks in your calendar**, a person creates an address their calendar app subscribes to. The calendar then shows each of their tasks as an all-day event on the day it is due and fetches changes by itself (it is asked to look once an hour).

```
https://chores.example.org/api/v1/groups/1/tasks.ics?key=ak_…&lang=en
```

- **Whose tasks:** those of the person who created the address: assigned to them, or their turn. Tasks open to anyone and tasks of others are not in it.
- **Which days:** the day a task is due; what is overdue stands on today, with "Overdue since …" in its description. A task that repeats also shows its further dates for eight weeks, worked out as if it were done on each of its days, as the week in the app does; a task in turns only on the days that are theirs. A task that comes every single day shows only its next day. Pauses and absences are taken into account.
- **The key:** a calendar app cannot send a header, so on this one address the key may be part of the address (`?key=`). It is a key of its own kind (`calendar`) that opens this feed and nothing else, is listed in the profile with the other keys and is revoked there. The server keeps it out of its access log; a proxy in front of it may log it.
- `lang` is `de` or `en`; without it the language of the account is used, else English.

## Stability

`GET /health`, `GET …/today` and `GET …/tasks.ics` are stable: fields are only added, never removed or changed, and a test compares them with the first release on every change. Everything else under `/api/v1` serves the web app and may change in any release; a key cannot reach it anyway.

## Errors

Errors come as `{"detail": {"code": "…", "params": {…}, "message": "…"}}`.

| Status | Code | Meaning |
|---|---|---|
| 401 | `token_invalid` | Unknown, revoked or expired key, or the account is deactivated |
| 403 | `token_not_allowed` | A key cannot use this address |
| 403 | `token_missing_scope` | The key may not do this (`params.scope`) |
| 403 | `token_other_group` | The key is for another household |
| 404 | `group_not_found` | The person is not (any more) in this household |
| 422 | `date_out_of_range` | `date` is neither today nor tomorrow (`params.today`) |
| 429 | `too_many_attempts` | Too many wrong keys from this address; wait a quarter of an hour |
