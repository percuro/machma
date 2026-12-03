"""Ticking a task off, skipping, postponing, opening a one-off task again, and undo.

Every action needs the version of the task it was made on. If someone else acted on the task
in between, the answer is 409 changed_elsewhere with the latest entry of the log: when that
entry is for the same date, the app knows the task was done already and drops its own tick
instead of counting it twice (frontend/src/lib/task-outbox.ts).

Undo restores the task exactly as it was and deletes the entry. It is only possible for the
latest entry of a task, and only while nothing else changed the task since.
"""

from datetime import date, timedelta

from fastapi import status
from sqlalchemy import func, select

from app.errors import AppError
from app.models.group import Membership
from app.models.task import ASSIGN_ROTATION, KIND_DONE, KIND_SKIPPED, Completion, Task
from app.schemas.tasks import DoneWrite, PostponeWrite, SkipWrite
from app.services import idempotency, recurrence
from app.services.access import GroupContext
from app.services.auth_service import utcnow
from app.services.recurrence import Action, RuleError
from app.services.task_service import (
    changed_elsewhere,
    completion_read,
    current_turn,
    effective_assignee,
    get_task,
    rule_of,
    state_of,
    task_read,
)

# How far back a task can be ticked off ("I did it on Saturday")
DONE_ON_DAYS_BACK = 14
HISTORY = 100


def _jsonable(completion: Completion | None) -> dict | None:
    if completion is None:
        return None
    return {
        key: value.isoformat() if hasattr(value, "isoformat") else value
        for key, value in completion_read(completion).items()
    }


def latest(ctx: GroupContext, task_id: int) -> Completion | None:
    return ctx.db.scalar(
        select(Completion)
        .where(Completion.group_id == ctx.group.id, Completion.task_id == task_id)
        .order_by(Completion.id.desc())
        .limit(1)
    )


def _check_version(ctx: GroupContext, task: Task, version: int) -> None:
    if version != task.version:
        raise changed_elsewhere(task.version, last_completion=_jsonable(latest(ctx, task.id)))


def _result(ctx: GroupContext, task_id: int, today: date, completion: Completion | None) -> dict:
    active = ctx.member_ids(active_only=True)
    return {
        "task": task_read(get_task(ctx, task_id), today, active),
        "completion": completion_read(completion) if completion else None,
    }


def _earlier(ctx: GroupContext, key: str | None, today: date) -> dict | None:
    """The answer to a request sent twice (its answer got lost on a bad connection)."""
    if (earlier := idempotency.previous(ctx, key, "completion")) is None:
        return None

    def load(ctx: GroupContext, completion_id: int) -> Completion:
        completion = ctx.db.get(Completion, completion_id)
        if completion is None or completion.group_id != ctx.group.id or completion.task_id is None:
            raise AppError(status.HTTP_404_NOT_FOUND, "completion_not_found", "This entry does not exist (any more)")
        return completion

    completion = idempotency.load(ctx, earlier, load)
    return _result(ctx, completion.task_id, today, completion)


def _log(ctx: GroupContext, task: Task, kind: str, on: date, done_by: int | None) -> Completion:
    completion = Completion(
        group_id=ctx.group.id,
        task_id=task.id,
        list_id=task.list_id,
        task_title=task.title,
        kind=kind,
        occurrence=task.due_on,
        done_on=on,
        done_at=utcnow(),
        done_by=done_by,
        recorded_by=ctx.user.id,
        prev_series_due=task.series_due,
        prev_due_on=task.due_on,
        prev_last_done_on=task.last_done_on,
        prev_rotation_pos=task.rotation_pos,
        prev_closed_at=task.closed_at,
        version_after=0,
    )
    ctx.db.add(completion)
    return completion


def _apply(task: Task, state: recurrence.State, active: set[int]) -> None:
    task.series_due, task.due_on, task.last_done_on = state.series_due, state.due_on, state.last_done_on
    task.rotation_pos = state.rotation_pos
    if state.closed and task.closed_at is None:
        task.closed_at = utcnow()
    task.version += 1
    if task.assign_mode == ASSIGN_ROTATION:
        task.assignee_id = effective_assignee(task, active)


def _commit(ctx: GroupContext, key: str | None, task: Task, completion: Completion, today: date) -> dict:
    completion.version_after = task.version
    ctx.db.flush()
    completion_id = idempotency.commit(ctx, key, "completion", completion.id)
    if completion_id != completion.id:
        completion = ctx.db.get(Completion, completion_id)
    return _result(ctx, task.id, today, completion)


def done(ctx: GroupContext, task_id: int, data: DoneWrite, today: date, key: str | None = None) -> dict:
    if (earlier := _earlier(ctx, key, today)) is not None:
        return earlier
    task = get_task(ctx, task_id)
    _check_version(ctx, task, data.version)
    if task.closed_at is not None:
        raise AppError(status.HTTP_409_CONFLICT, "task_closed", "This task is done already")
    on = data.done_on or today
    if not today - timedelta(days=DONE_ON_DAYS_BACK) <= on <= today:
        raise AppError(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "done_on_out_of_range",
            "A task can be ticked off for today or up to 14 days back",
            days=DONE_ON_DAYS_BACK,
        )
    active = ctx.member_ids(active_only=True)
    done_by = data.done_by or effective_assignee(task, active) or ctx.user.id
    if done_by not in active:
        raise AppError(status.HTTP_422_UNPROCESSABLE_CONTENT, "not_a_member", "Person is not a member of the group")
    turn = current_turn(task, active)
    # The turn passes on only when the person whose turn it was gets the credit
    rotate = turn is not None and done_by == turn.user_id
    state = state_of(task)
    if rotate:
        state = recurrence.State(
            state.series_due, state.due_on, state.last_done_on, rotation_pos=turn.index, closed=state.closed
        )
    after = recurrence.advance(state, rule_of(task), task.anchor_on, Action("done", on, rotate))
    completion = _log(ctx, task, KIND_DONE, on, done_by)
    _apply(task, after, active)
    return _commit(ctx, key, task, completion, today)


def skip(ctx: GroupContext, task_id: int, data: SkipWrite, today: date, key: str | None = None) -> dict:
    """Skip the date that is due: the next date comes, nothing counts as done, the turn stays."""
    if (earlier := _earlier(ctx, key, today)) is not None:
        return earlier
    task = get_task(ctx, task_id)
    _check_version(ctx, task, data.version)
    try:
        after = recurrence.advance(state_of(task), rule_of(task), task.anchor_on, Action("skip", today))
    except RuleError as error:
        raise AppError(status.HTTP_422_UNPROCESSABLE_CONTENT, error.code, "A one-off task cannot be skipped") from None
    completion = _log(ctx, task, KIND_SKIPPED, today, None)
    _apply(task, after, ctx.member_ids(active_only=True))
    return _commit(ctx, key, task, completion, today)


def postpone(ctx: GroupContext, task_id: int, data: PostponeWrite, today: date) -> dict:
    """Show the task on another day; a fixed series keeps its dates."""
    task = get_task(ctx, task_id)
    _check_version(ctx, task, data.version)
    if data.due_on < today:
        raise AppError(status.HTTP_422_UNPROCESSABLE_CONTENT, "postpone_in_past", "Pick today or a later day")
    if task.freq == "once":
        task.series_due = data.due_on
    task.due_on = data.due_on
    task.version += 1
    ctx.db.commit()
    return _result(ctx, task.id, today, None)


def reopen(ctx: GroupContext, task_id: int, version: int, today: date) -> dict:
    task = get_task(ctx, task_id)
    _check_version(ctx, task, version)
    if task.freq != "once":
        raise AppError(
            status.HTTP_422_UNPROCESSABLE_CONTENT, "reopen_once_only", "Only a one-off task can be opened again"
        )
    if task.closed_at is not None:
        task.closed_at = None
        task.version += 1
        ctx.db.commit()
    return _result(ctx, task.id, today, None)


def undo(ctx: GroupContext, completion_id: int, today: date) -> dict:
    completion = ctx.db.scalar(
        select(Completion).where(Completion.group_id == ctx.group.id, Completion.id == completion_id)
    )
    if completion is None:
        raise AppError(status.HTTP_404_NOT_FOUND, "completion_not_found", "This entry does not exist (any more)")
    task = ctx.db.get(Task, completion.task_id) if completion.task_id else None
    newest = latest(ctx, task.id) if task else None
    if task is None or newest is None or newest.id != completion.id or task.version != completion.version_after:
        raise AppError(
            status.HTTP_409_CONFLICT, "undo_too_late", "The task has changed since; undo is no longer possible"
        )
    task.series_due, task.due_on = completion.prev_series_due, completion.prev_due_on
    task.last_done_on, task.rotation_pos = completion.prev_last_done_on, completion.prev_rotation_pos
    task.closed_at = completion.prev_closed_at
    task.version += 1
    active = ctx.member_ids(active_only=True)
    if task.assign_mode == ASSIGN_ROTATION:
        task.assignee_id = effective_assignee(get_task(ctx, task.id), active)
    ctx.db.delete(completion)
    ctx.db.commit()
    return _result(ctx, task.id, today, None)


def history(ctx: GroupContext, task_id: int) -> list[dict]:
    task = get_task(ctx, task_id)
    rows = ctx.db.scalars(
        select(Completion)
        .where(Completion.group_id == ctx.group.id, Completion.task_id == task.id)
        .order_by(Completion.done_at.desc(), Completion.id.desc())
        .limit(HISTORY)
    )
    return [completion_read(row) for row in rows]


def distribution(ctx: GroupContext, today: date, days: int, list_id: int | None, user_id: int | None = None) -> dict:
    """Who did what in the last ``days`` days: a count per member in the order of the
    household (never ranked), and the entries themselves (only those of ``user_id``, if given)."""
    start = today - timedelta(days=days - 1)
    scope = [Completion.group_id == ctx.group.id, Completion.done_on >= start, Completion.done_on <= today]
    if list_id is not None:
        scope.append(Completion.list_id == list_id)
    counts = dict(
        ctx.db.execute(
            select(Completion.done_by, func.count())
            .where(*scope, Completion.kind == KIND_DONE)
            .group_by(Completion.done_by)
        ).all()
    )
    members = ctx.db.execute(
        select(Membership.user_id, Membership.active)
        .where(Membership.group_id == ctx.group.id)
        .order_by(Membership.active.desc(), Membership.created_at, Membership.id)
    ).all()
    shares = [
        {"user_id": user_id, "done": counts.get(user_id, 0)}
        for user_id, active in members
        if active or counts.get(user_id)
    ]
    if user_id is not None:
        scope.append(Completion.done_by == user_id)
    rows = ctx.db.scalars(
        select(Completion).where(*scope).order_by(Completion.done_at.desc(), Completion.id.desc()).limit(HISTORY)
    )
    return {"start": start, "end": today, "shares": shares, "completions": [completion_read(row) for row in rows]}
