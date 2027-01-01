"""Audit trail that cannot be rewritten, shared login limits, logins that end with the password

Revision ID: c2e3f4a5b6d7
Revises: b1d2e3f4a5c6
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "c2e3f4a5b6d7"
down_revision = "b1d2e3f4a5c6"
branch_labels = None
depends_on = None

UUID = postgresql.UUID(as_uuid=True)


def upgrade() -> None:
    op.add_column("users", sa.Column("token_version", sa.Integer, nullable=False, server_default="0"))
    op.create_table(
        "login_attempts",
        sa.Column("id", UUID, primary_key=True),
        sa.Column("username", sa.String(50), nullable=False),
        sa.Column("ip_address", sa.String(50), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_login_attempts_username", "login_attempts", ["username"])
    op.create_index("ix_login_attempts_created_at", "login_attempts", ["created_at"])

    op.alter_column("audit_logs", "details", type_=sa.Text)
    op.add_column("audit_logs", sa.Column("entity_type", sa.String(50)))
    op.add_column("audit_logs", sa.Column("entity_id", UUID))
    op.create_index("ix_audit_logs_entity_id", "audit_logs", ["entity_id"])
    # The one change allowed is losing the link to an employee whose account was deleted
    op.execute(
        """
        CREATE FUNCTION protect_audit_logs() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
            IF TG_OP = 'UPDATE' AND NEW.user_id IS NULL
               AND (to_jsonb(NEW) - 'user_id') = (to_jsonb(OLD) - 'user_id') THEN
                RETURN NEW;
            END IF;
            RAISE EXCEPTION 'audit_logs cannot be changed or deleted';
        END $$
        """
    )
    op.execute(
        "CREATE TRIGGER protect_audit_logs BEFORE UPDATE OR DELETE ON audit_logs "
        "FOR EACH ROW EXECUTE FUNCTION protect_audit_logs()"
    )


def downgrade() -> None:
    op.execute("DROP TRIGGER protect_audit_logs ON audit_logs")
    op.execute("DROP FUNCTION protect_audit_logs()")
    op.drop_index("ix_audit_logs_entity_id", "audit_logs")
    op.drop_column("audit_logs", "entity_id")
    op.drop_column("audit_logs", "entity_type")
    op.alter_column("audit_logs", "details", type_=sa.String(1000), postgresql_using="left(details, 1000)")
    op.drop_table("login_attempts")
    op.drop_column("users", "token_version")
