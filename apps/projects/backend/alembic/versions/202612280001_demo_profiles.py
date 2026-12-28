"""Keep project identity links and custom fields when retiring Service Desk."""

from alembic import op
from sqlalchemy import text

revision = "202612280001"
down_revision = "202609060004"


def upgrade() -> None:
    db = op.get_bind()
    for suffix, old, new, original, title in (
        ("4", "sd.manager", "analyst", "Менеджер Service Desk", "Аналитик проектов"),
        ("5", "sd.admin", "coordinator", "Администратор Service Desk", "Координатор проектов"),
    ):
        params = {
            "id": "00000000-0000-0000-0000-00000000000" + suffix,
            "old": old + "@utmn.ru",
            "email": new + "@utmn.ru",
            "original": original,
            "title": title,
        }
        changed = db.execute(
            text("""
            UPDATE users SET email = :email,
                full_name = CASE WHEN full_name = :original THEN :title ELSE full_name END,
                position = CASE WHEN position = :original THEN :title ELSE position END,
                department = CASE WHEN department = 'Service Desk' THEN 'ШПИУ' ELSE department END,
                about = CASE WHEN about = 'Создаёт заявки и участвует в работе Service Desk.'
                    THEN 'Анализирует данные проектов.' ELSE about END
            WHERE replace(CAST(id AS VARCHAR), '-', '') = replace(:id, '-', '') AND lower(email) = :old
        """),
            params,
        )
        if changed.rowcount:
            db.execute(
                text("""
                UPDATE projects SET contact_email = :email WHERE lower(contact_email) = :old
                AND replace(CAST(responsible_user_id AS VARCHAR), '-', '') = replace(:id, '-', '')
            """),
                params,
            )
            db.execute(
                text("""
                UPDATE project_responses SET email = :email,
                    full_name = CASE WHEN full_name = :original THEN :title ELSE full_name END
                WHERE replace(CAST(user_id AS VARCHAR), '-', '') = replace(:id, '-', '')
                AND lower(email) = :old
            """),
                params,
            )


def downgrade() -> None:
    # Renamed profiles are valid on both schemas. Never overwrite subsequent user edits.
    pass
