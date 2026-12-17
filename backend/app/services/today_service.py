"""The day of a household for other apps, such as a start page: read only, a key with "read"
reaches it (token_service.TOKEN_ROUTES)."""

from datetime import date, timedelta

from fastapi import status
from sqlalchemy import func, select
from sqlalchemy.orm import selectinload

from app.errors import AppError
from app.models.task import Completion, Task, TaskList
from app.models.user import User
from app.services.access import GroupContext
from app.services.task_service import effective_assignee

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
    """Today: what is due or overdue; tomorrow: what falls due tomorrow."""
    due_filter = Task.due_on <= day if day == today else Task.due_on == day
    tasks = ctx.db.scalars(
        select(Task)
        .join(TaskList, TaskList.id == Task.list_id)
        .where(
            Task.group_id == ctx.group.id,
            Task.closed_at.is_(None),
            TaskList.archived_at.is_(None),
            Task.due_on.is_not(None),
            due_filter,
        )
        .options(selectinload(Task.rotation))
        .order_by(Task.due_on, TaskList.position, Task.id)
    ).all()
    lists = dict(ctx.db.execute(select(TaskList.id, TaskList.name).where(TaskList.group_id == ctx.group.id)).all())
    active = ctx.member_ids(active_only=True)
    shown = tasks[:LIMIT]
    assignees = {effective_assignee(task, active) for task in shown} - {None}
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
                "due_on": task.due_on,
                "overdue_days": max((day - task.due_on).days, 0),
                "turn_name": names.get(effective_assignee(task, active)),
            }
            for task in shown
        ],
        "more": len(tasks) - len(shown),
        "done": done,
    }
