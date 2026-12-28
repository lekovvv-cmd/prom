"""Retire Service Desk grants without deleting users, groups or audit history."""

from alembic import op
from sqlalchemy import text

revision = "202612280001"
down_revision = "202610080001"


def upgrade() -> None:
    db = op.get_bind()
    # Invalidate sessions for both direct and inherited grants, including mixed roles.
    roles = """SELECT id FROM roles WHERE module_id = 'service-desk'
        OR code IN ('service_desk_manager', 'service_desk_admin')"""
    permissions = """SELECT id FROM permissions WHERE module_id = 'service-desk'
        OR substr(code, 1, 13) = 'service_desk.'"""
    affected = f"""{roles} UNION SELECT role_id FROM role_permissions
        WHERE permission_id IN ({permissions})"""
    db.execute(
        text(f"""
        UPDATE platform_users SET session_version = session_version + 1
        WHERE id IN (SELECT user_id FROM user_role_assignments WHERE role_id IN ({affected})
            UNION SELECT gm.user_id FROM group_memberships gm JOIN group_role_assignments gr
            ON gm.group_id = gr.group_id WHERE gr.role_id IN ({affected}))
    """)
    )
    for table in ("user_role_assignments", "group_role_assignments", "role_permissions"):
        db.execute(text(f"DELETE FROM {table} WHERE role_id IN ({roles})"))
    db.execute(text(f"DELETE FROM role_permissions WHERE permission_id IN ({permissions})"))
    db.execute(text(f"DELETE FROM roles WHERE id IN ({roles})"))
    db.execute(text(f"DELETE FROM permissions WHERE id IN ({permissions})"))
    db.execute(text("DELETE FROM modules WHERE id = 'service-desk'"))
    for suffix, old, new, original, title in (
        ("4", "sd.manager", "analyst", "Менеджер Service Desk", "Аналитик проектов"),
        ("5", "sd.admin", "coordinator", "Администратор Service Desk", "Координатор проектов"),
    ):
        db.execute(
            text("""
            UPDATE platform_users SET email = :email,
                external_subject = CASE WHEN external_subject = :subject
                    THEN :replacement ELSE external_subject END,
                display_name = CASE WHEN display_name = :original THEN :title ELSE display_name END
            WHERE id = :id AND lower(email) = :old
        """),
            {
                "id": "00000000-0000-0000-0000-00000000000" + suffix,
                "old": old + "@utmn.ru",
                "email": new + "@utmn.ru",
                "subject": "local:" + old + "@utmn.ru",
                "replacement": "local:" + new + "@utmn.ru",
                "original": original,
                "title": title,
            },
        )


def downgrade() -> None:
    raise RuntimeError("Restore the pre-upgrade Access backup to recover historical grants.")
