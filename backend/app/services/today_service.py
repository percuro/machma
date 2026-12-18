"""The day of a household for other apps, such as a start page: read only, a key with "read"
reaches it (token_service.TOKEN_ROUTES)."""

from datetime import date, timedelta

from fastapi import status
from sqlalchemy import func, select
from sqlalchemy.orm import selectinload

from app.errors import AppError
from app.models.task import Completion, Task, TaskList
from app.models.user import User
from app.services import task_service
from app.services.access import GroupContext
from app.services.task_service import assignee_now, resting, shown_of

# Enough for a card; the rest is counted
LIMIT = 20


def check_day(day: date | None, today: date) -> date:
    """The asked day: today (the default) or tomorrow in the household's time zone."""
    if day is None:
        return today
    if day not in (today, today + timedelta(days=1)):
        raise AppError(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "date_out_of_range",
            "Only today or tomorrow",
            today=today.isoformat(),
        )
    return day


def day_of(ctx: GroupContext, day: date, today: date) -> dict:
    """Today: what is due or overdue; tomorrow: what falls due tomorrow. With pauses and
    absences as the app shows them: what rests on that day is left out, dates are the moved ones."""
    candidates = ctx.db.scalars(
        select(Task)
        .join(TaskList, TaskList.id == Task.list_id)
        .where(
            Task.group_id == ctx.group.id,
            Task.closed_at.is_(None),
            TaskList.archived_at.is_(None),
            Task.due_on.is_not(None),
            # A rest only ever moves a date later
            Task.due_on <= day,
        )
        .options(selectinload(Task.rotation))
        .order_by(Task.due_on, TaskList.position, Task.id)
    ).all()
    lists = dict(ctx.db.execute(select(TaskList.id, TaskList.name).where(TaskList.group_id == ctx.group.id)).all())
    here = task_service.presence(ctx, day)
    tasks = []
    for task in candidates:
        due_on = shown_of(task, here).due_on
        if due_on is None or due_on > day or (day != today and due_on != day) or resting(task, here):
            continue
        tasks.append((task, due_on))
    # Stable: within a day the order of the lists stays
    tasks.sort(key=lambda found: found[1])
    shown = [(task, due_on, assignee_now(task, here)) for task, due_on in tasks[:LIMIT]]
    assignees = {assignee for _task, _due_on, assignee in shown} - {None}
    names = (
        dict(ctx.db.execute(select(User.id, User.display_name).where(User.id.in_(assignees))).all())
        if assignees
        else {}
    )
    done = ctx.db.scalar(
        select(func.count())
        .select_from(Completion)
        .where(Completion.group_id == ctx.group.id, Completion.kind == "done", Completion.done_on == day)
    )
    return {
        "date": day,
        "due": [
            {
                "title": task.title,
                "list": lists[task.list_id],
                "due_on": due_on,
                "overdue_days": max((day - due_on).days, 0),
                "turn_name": names.get(assignee),
            }
            for task, due_on, assignee in shown
        ],
        "more": len(tasks) - len(shown),
        "done": done,
    }
