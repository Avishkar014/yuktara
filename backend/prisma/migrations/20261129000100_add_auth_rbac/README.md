# Additive authentication and RBAC migration

This migration creates new authentication, role, permission, and refresh-session
tables and links a user to an optional employee profile.

It is intentionally additive: it does not drop tables, alter or rewrite existing
business rows, truncate data, or seed default accounts. Apply it only after
reviewing the generated SQL and backing up the target database.

For the complete migration sequence, baseline considerations, and recovery
guidance, see the [database guide](../../../../docs/DATABASE.md).
