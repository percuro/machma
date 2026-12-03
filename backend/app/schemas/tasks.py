from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field

Freq = Literal["once", "day", "week", "month", "year"]
Base = Literal["fixed", "floating"]
AssignMode = Literal["person", "rotation", "open"]
Status = Literal["overdue", "today", "soon", "later", "someday", "closed"]


# --- Lists --------------------------------------------------------------------


class ListCreate(BaseModel):
    name: str = Field(min_length=1, max_length=60)


class ListUpdate(BaseModel):
    version: int
    name: str | None = Field(default=None, min_length=1, max_length=60)
    archived: bool | None = None


class ListOrder(BaseModel):
    list_ids: list[int] = Field(max_length=200)


class ListRead(BaseModel):
    id: int
    name: str
    position: int
    archived: bool
    version: int


# --- Tasks --------------------------------------------------------------------


class RuleWrite(BaseModel):
    freq: Freq = "once"
    interval: int = Field(default=1, ge=1, le=365)
    weekdays: int = Field(default=0, ge=0, le=127)
    month_day: int | None = Field(default=None, ge=-1, le=31)
    nth: int | None = Field(default=None, ge=-1, le=4)
    nth_weekday: int | None = Field(default=None, ge=0, le=6)
    month: int | None = Field(default=None, ge=1, le=12)
    base: Base = "fixed"


class RuleRead(RuleWrite):
    pass


class TaskCreate(BaseModel):
    list_id: int
    title: str = Field(min_length=1, max_length=120)
    note: str | None = Field(default=None, max_length=1000)
    rule: RuleWrite = RuleWrite()
    # The day the series starts; default today
    anchor_on: date | None = None
    # A one-off task: its date (None = some day). A recurring task starts at the first date of
    # its rule on or after anchor_on.
    due_on: date | None = None
    assign_mode: AssignMode = "open"
    # assign_mode person: who
    assignee_id: int | None = None
    # assign_mode rotation: the order, and optionally whose turn it is first
    rotation: list[int] | None = Field(default=None, max_length=50)
    next_user_id: int | None = None


class TaskUpdate(BaseModel):
    """Only the fields sent change. A new rule or anchor_on starts the series again from
    anchor_on (default today)."""

    version: int
    list_id: int | None = None
    title: str | None = Field(default=None, min_length=1, max_length=120)
    note: str | None = Field(default=None, max_length=1000)
    rule: RuleWrite | None = None
    anchor_on: date | None = None
    # A one-off task: its date; send null with clear_due_on for "some day"
    due_on: date | None = None
    clear_due_on: bool = False
    assign_mode: AssignMode | None = None
    assignee_id: int | None = None
    rotation: list[int] | None = Field(default=None, max_length=50)
    next_user_id: int | None = None


class TaskRead(BaseModel):
    id: int
    list_id: int
    title: str
    note: str | None
    rule: RuleRead
    anchor_on: date
    series_due: date | None
    due_on: date | None
    last_done_on: date | None
    closed: bool
    assign_mode: AssignMode
    # Who it is for now: the person, whose turn it is, or None (anyone)
    assignee_id: int | None
    rotation: list[int]
    rotation_pos: int
    status: Status
    overdue_days: int
    # Further dates of a fixed series that passed since the one that is due (a hint)
    missed: int
    version: int


# --- Ticking off --------------------------------------------------------------


class DoneWrite(BaseModel):
    version: int
    # The date the client saw as due; a conflict with the same date means someone else did it
    occurrence: date | None = None
    # Default today; at most 14 days back
    done_on: date | None = None
    # Whom it counts for; default the person it is for, or whoever taps
    done_by: int | None = None


class SkipWrite(BaseModel):
    version: int
    occurrence: date | None = None


class PostponeWrite(BaseModel):
    version: int
    due_on: date


class VersionWrite(BaseModel):
    version: int


class CompletionRead(BaseModel):
    id: int
    task_id: int | None
    list_id: int | None
    task_title: str
    kind: Literal["done", "skipped"]
    occurrence: date | None
    done_on: date
    done_at: datetime
    done_by: int | None
    recorded_by: int | None


class TaskActionRead(BaseModel):
    """The task after an action, and the entry in the log it wrote (for undo)."""

    task: TaskRead
    completion: CompletionRead | None = None


class BoardRead(BaseModel):
    today: date
    lists: list[ListRead]
    tasks: list[TaskRead]
    # The latest entries of the log, newest first
    recent: list[CompletionRead]


class ShareRead(BaseModel):
    user_id: int
    done: int


class DistributionRead(BaseModel):
    start: date
    end: date
    # Every member in the order of the household, also those with nothing done
    shares: list[ShareRead]
    completions: list[CompletionRead]
