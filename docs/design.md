# Design notes

Why mochma works the way it does. The parts every household app needs (accounts, households, links, offline start) come from its sibling [fahrma](https://github.com/percuro/fahrma); this file grows with the tasks.

## What it is for

One household shares the chores that come back, and the ones that come up once: what is due today, whose turn it is, and who did what. It is a calm place to see that, not a game: no points, no streaks, no ranking.

## Why a web app and no native apps

A web app runs on every phone and laptop the household owns, installs to the home screen, starts without a connection and needs no app store. One code base keeps a small project maintainable.

## One container, SQLite

A household app has a handful of people writing a few rows a day. One process with one SQLite file is enough for that, is trivial to back up (one dump) and to move, and has nothing to operate besides itself.

## Households

Everything belongs to a household, not to a person: whoever leaves keeps nothing, whoever joins sees everything. Each person has their own login, so the audit log can say who changed what. A person can be in several households (their own and their parents', say) and switches on the profile page. Other households are invisible: a foreign ID answers 404, not 403.

## Languages and errors with codes

The interface is German and English. The API never sends interface text: an error carries a stable code and its parameters, and the app turns them into a sentence in the person's language. The texts for every code are checked against the server by a test.

## Deleting an account

Deleting removes the login, the devices and the name. What the account entered stays in households that have other members, under an anonymous name; a household without anyone else goes with it. Where the account was the last admin of a household, the longest-standing member takes over.

## E-mail is optional

Everything works with one-time links that people pass on themselves. With a mail server set up, the same links can be mailed, a forgotten password can be reset, and addresses are confirmed before they are used.

## Links that do not leak

The token of a one-time link sits in the URL fragment (`/invite#<token>`), which browsers never send to a server: it appears in no access log and no Referer header. The server stores only its hash, and the first use wins.

## Starting without a connection

The app's files are kept by a service worker, the account and the household by the app itself, so it starts in a cellar without a signal. Changes made offline (ticking off) are queued with an Idempotency-Key, so a request whose answer got lost is never saved twice.

## Accessibility

See [accessibility.md](accessibility.md): keyboard, screen readers, contrast and text size are part of every view, and checked automatically.

