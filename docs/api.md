# Keys for other apps

Other apps can read a household's day with a key: a start page for the household such as vorzimma, Home Assistant or a shortcut shows what is due today and whose turn it is. A key can do nothing else. It cannot log in, tick anything off, change tasks or lists, see the account or the household's settings, or create other keys.

## Creating a key

In the profile, under **Keys for other apps**: give it a name ("Start page"), choose the household and how long it is valid (30, 90 or 365 days, or until revoked). The key is shown once; copy it into the other app. The server keeps only a hash of it.

| May | Allows |
|---|---|
| read | `GET /api/v1/groups/{id}/today` |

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
    { "title": "Fenster putzen", "list": "Wohnung", "due_on": "2026-11-28", "overdue_days": 3, "turn_name": "Emma" },
    { "title": "Müll rausbringen", "list": "Wohnung", "due_on": "2026-12-01", "overdue_days": 0, "turn_name": null }
  ],
  "more": 0,
  "done": 2
}
```

`turn_name` is whom the task is for now: the person it is assigned to, or whose turn it is when the household takes turns; `null` when anyone can do it. `done` counts the tasks ticked off on that day.

## Stability

`GET /health` and `GET …/today` are stable: fields are only added, never removed or changed, and a test compares them with the first release on every change. Everything else under `/api/v1` serves the web app and may change in any release; a key cannot reach it anyway.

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
