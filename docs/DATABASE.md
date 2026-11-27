# Database Design (SQLite)

Use SQLx migrations and UTC timestamps where timestamps are required. Keep schema simple and evolve it through migrations.

## Tables

### `preferences`
- `id` INTEGER PRIMARY KEY
- `preferred_language` TEXT NOT NULL DEFAULT 'hi-IN'
- `location_name` TEXT
- `latitude` REAL
- `longitude` REAL
- `created_at` TEXT NOT NULL
- `updated_at` TEXT NOT NULL

Prototype may keep a single local preference record; do not imply multi-user account isolation.

### `crop_profiles`
- `id` TEXT PRIMARY KEY
- `name` TEXT NOT NULL
- `region` TEXT
- `planting_date` TEXT
- `notes` TEXT
- `created_at` TEXT NOT NULL

### `diary_entries`
- `id` INTEGER PRIMARY KEY
- `category` TEXT NOT NULL
- `crop` TEXT
- `description` TEXT NOT NULL
- `date` TEXT NOT NULL
- `quantity` REAL
- `unit` TEXT
- `notes` TEXT
- `created_at` TEXT NOT NULL
- `updated_at` TEXT NOT NULL

### `expenses`
- `id` INTEGER PRIMARY KEY
- `amount` REAL NOT NULL CHECK(amount >= 0)
- `currency` TEXT NOT NULL DEFAULT 'INR'
- `category` TEXT NOT NULL
- `description` TEXT NOT NULL
- `date` TEXT NOT NULL
- `crop` TEXT
- `created_at` TEXT NOT NULL

### `calendar_tasks`
- `id` INTEGER PRIMARY KEY
- `crop_id` TEXT
- `title` TEXT NOT NULL
- `due_date` TEXT NOT NULL
- `notes` TEXT
- `completed` INTEGER NOT NULL DEFAULT 0
- `source_template` TEXT
- `created_at` TEXT NOT NULL
- `updated_at` TEXT NOT NULL

### `reminders`
- `id` INTEGER PRIMARY KEY
- `title` TEXT NOT NULL
- `due_at` TEXT NOT NULL
- `crop` TEXT
- `notes` TEXT
- `completed` INTEGER NOT NULL DEFAULT 0
- `created_at` TEXT NOT NULL
- `updated_at` TEXT NOT NULL

### Optional `conversation_sessions`
Only implement if session history is needed and retention is understood.
- `id` TEXT PRIMARY KEY
- `created_at` TEXT NOT NULL
- `updated_at` TEXT NOT NULL

### Optional `conversation_messages`
Only implement if necessary; minimize stored personal content.
- `id` INTEGER PRIMARY KEY
- `session_id` TEXT NOT NULL
- `role` TEXT NOT NULL
- `content` TEXT NOT NULL
- `created_at` TEXT NOT NULL

## Indexes
Consider indexes on date, category, due_date and session_id for filtering.

## Data lifecycle
The demo database is a local persistent SQLite file (no Docker). Provide a reset procedure. Do not store API secrets in the database.
