"""The day of a household for other apps (GET /groups/{id}/today): stable until 1.0 changes it,
see app/api/contract.py."""

from datetime import date

from pydantic import BaseModel


class TodayTask(BaseModel):
    # Its page in the app: /g/{group}/tasks/{id}
    id: int
    title: str
    # The name of its list
    list: str
    due_on: date
    # Days past due_on on the asked day; 0 = due that day
    overdue_days: int
    # Whom it is for now: the person or whose turn it is; None = anyone
    turn_name: str | None


class TodayWeek(BaseModel):
    """Monday to Sunday around the asked day."""

    # Ticked off in that week so far
    done: int
    # Those, and what is still due by its Sunday (overdue included; what repeats counts once, with its next date)
    total: int


class Today(BaseModel):
    date: date
    # Today: what is due today or overdue; tomorrow: what falls due tomorrow. Soonest first
    due: list[TodayTask]
    # Further tasks that did not fit into `due`
    more: int
    # Tasks ticked off on that day
    done: int
    week: TodayWeek
