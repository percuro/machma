# machma

> **machma** (MOCH-mah): Austrian for "let's do it".

A small, self-hosted web app for a household's chores: what comes back every day, week, month or quarter, who does it, and what is due today. Share lists with the people you live with, hand tasks to one person or take turns, and tick things off with one tap, also without a connection.

> Status: **1.0.0-rc.1**, the last trial before 1.0.0, in the author's household. Everything on this page works and is tested. What other apps build on, the settings, the export and the data volume stay compatible until 2.0; see [Stability](docs/api.md#stability).

## What it does

- **Recurring tasks** daily, weekly on chosen days, every few weeks, monthly (the 15th, the last day, the second Tuesday), quarterly or yearly. Each task follows either a **fixed calendar** (bins out every Tuesday, rent on the 1st) or comes back **counted from when it was done** (the filter three months after the last change).
- **Missed is one item, not a pile:** a fixed task that was not done shows once as overdue, not three times.
- **One-off tasks** in the same lists, and **steps** within a task, ticked one by one.
- **Who does it:** one person, **taking turns** (after each time the next one), or open to anyone. What was done and by whom is noted either way, also when several did it together. A task for anyone can be taken on, so the others know.
- **Members without an account,** such as children: tasks can be theirs, others tick them off for them, and the work counts for them. Later they can take their place over with a personal link.
- **Today at a glance:** overdue, today, soon; mine, everyone's or open to anyone. One line adds a task, a tap on a task offers done, another day or skip, and what was done today stays in sight and can be taken back.
- **Starting afresh:** when much was left undone, it is spread over the next days, a few a day, instead of a wall of overdue tasks.
- **The week ahead,** day by day, with the later dates of what repeats and whose turn it will be.
- **Pauses and holidays:** a task rests until a day of your choice (the lawn in winter); a person or the whole household is entered as away, and nothing becomes overdue meanwhile, turns pass over whoever is away, and afterwards there is nothing to catch up on.
- **Search** over all lists, by title and note.
- **Suggestions to start with:** typical chores with their usual rhythm, taken over with a tap.
- **Who did what** over the last weeks, as an overview, not a ranking: no points, no streaks.
- **A reminder on your phone** once a day with what is due, also for a child without a login if you like, and when someone gives you a task (optional, per person).
- **Your tasks in your calendar:** an address your calendar app subscribes to, with what repeats eight weeks ahead.
- **Works without a connection:** tick off on the way, it catches up afterwards; a task done by two people at once is never counted twice.
- **Households with roles:** every person has their own login; admins invite others with a one-time link. A person can be in several households.
- **Login through your own provider** (optional): Authelia, Authentik, Pocket ID, Keycloak or any other OpenID Connect provider, next to passwords or instead of them. See [docs/oidc.md](docs/oidc.md).
- **Optional e-mail:** forgot password, confirmed addresses, invitations by mail. Without it, everything works with links.
- **Keys for other apps:** a start page such as [vorzimma](https://github.com/percuro/vorzimma), Home Assistant or a shortcut can read what is due today, with a key that can do nothing else. See [docs/api.md](docs/api.md).
- **Your data stays yours:** see and log out your devices, download what is stored about your account, or delete it.
- **German and English**, light and dark, installable on iPhone, Android and desktop.
- **Small footprint:** one container, one SQLite file, no external services.

## Roadmap

- **1.0** recurring and one-off tasks in lists, with steps; assignment by person, in turns or open; members without an account; today's view, who did what, pauses and absences; a daily reminder, also for a child without a login; a calendar feed; ticking off without a connection; keys for other apps
- **later** who looks after which list, and what a household misses once it has lived with this

## Documentation

- [Self-hosting](docs/self-hosting.md): install, reverse proxy, updates, backup and restore
- [Configuration](docs/configuration.md): all environment variables
- [Recurring tasks](docs/recurrence.md): when a task is due, fixed or counted from when it was done, missed dates, taking turns
- [Login through your own provider](docs/oidc.md)
- [Keys for other apps](docs/api.md): what another app can read, and how
- [Development](docs/development.md): running and testing from source
- [Design notes](docs/design.md): why it works the way it does
- [Design language](docs/design-language.md): the look, and the rules behind it
- [Accessibility](docs/accessibility.md)
- [Manual checks](docs/manual-checks.md): what is tried by hand on an iPhone before a release
- [Renaming](docs/renaming.md)

## Sibling projects

[vorzimma](https://github.com/percuro/vorzimma) (the household's overview), [kochma](https://github.com/percuro/kochma) (kitchen), [pomale](https://github.com/percuro/pomale) (habits), [fahrma](https://github.com/percuro/fahrma) (shared cars), [rennma](https://github.com/percuro/rennma) (training), [leistma](https://github.com/percuro/leistma) (money and pension) and [teilma](https://github.com/percuro/teilma) (shared expenses) are by the same author: hosted the same way, under the same license, and built with the same [design language](docs/design-language.md) in a different character. Each works on its own; together they show the day in vorzimma ([how to set them up](https://github.com/percuro/vorzimma/blob/main/docs/suite.md)). machma started from the accounts and households of its siblings.

## License

Source-available under the [PolyForm Noncommercial License 1.0.0](LICENSE) with an [addendum](LICENSE-ADDENDUM.md):

- **Free** for personal use and for non-profit organisations, including clubs and associations, also when they host it for their members.
- **Commercial use requires a license**: for example offering it as a paid hosted service or using it inside a company. See [COMMERCIAL.md](COMMERCIAL.md).

Contributions are welcome under the [Contributor License Agreement](CLA.md); see [CONTRIBUTING.md](CONTRIBUTING.md).
