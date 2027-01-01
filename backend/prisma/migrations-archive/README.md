The prior migration files are archived because the repository did not contain an initial migration. The new active migration creates the current complete schema for fresh databases.

For an existing database that already has the schema and the archived migration history, do not run the new baseline against it. Mark the baseline as applied after verifying the schema matches:

  npx prisma migrate resolve --applied 20260101000000_initial_schema

Then continue using the active migrations for future changes.
