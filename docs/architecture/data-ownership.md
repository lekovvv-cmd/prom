# Data ownership

Access owns `prom_access`, including users, groups, assignments, sessions and
module permissions. Projects owns `project_showcase`, including profiles,
projects, responses, team links, tasks, reports, attachments, history and outbox.
File content is in `projects_storage`. The platform UUID links a product profile
to the identity. Email is mutable. Foreign keys stay within the owning database.

Each service maintains credentials, migrations and runtime connections. Direct
cross-database SQL, product ORM imports and joins are forbidden. Integration uses
published HTTP contracts or transactional outbox events.
