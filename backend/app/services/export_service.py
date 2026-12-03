"""Everything a household keeps, as one JSON document."""

from app import __version__
from app.services.access import GroupContext
from app.services.auth_service import utcnow

EXPORT_FORMAT = "household-export/1"


def _plain(value):
    """Dates and times as ISO text."""
    if isinstance(value, dict):
        return {key: _plain(item) for key, item in value.items()}
    if isinstance(value, list):
        return [_plain(item) for item in value]
    if hasattr(value, "isoformat"):
        return value.isoformat()
    return value


def household(ctx: GroupContext) -> dict:
    group = ctx.group
    return _plain(
        {
            "format": EXPORT_FORMAT,
            "app_version": __version__,
            "exported_at": utcnow(),
            "household": {"name": group.name, "timezone": group.timezone},
            "members": [
                {
                    "id": membership.user_id,
                    "name": membership.user.display_name,
                    "role": membership.role,
                    "active": membership.active,
                    # A person without an account, e.g. a child
                    "placeholder": membership.user.placeholder,
                }
                for membership in sorted(group.memberships, key=lambda m: (m.created_at, m.id))
            ],
        }
    )
