-- Kisan Sathi initial schema (see DATABASE.md).
-- UTC timestamps stored as TEXT (RFC 3339). Keep simple; evolve via new migrations.

CREATE TABLE IF NOT EXISTS preferences (
    id INTEGER PRIMARY KEY,
    preferred_language TEXT NOT NULL DEFAULT 'hi-IN',
    location_name TEXT,
    latitude REAL,
    longitude REAL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS crop_profiles (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    region TEXT,
    planting_date TEXT,
    notes TEXT,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS diary_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT NOT NULL,
    crop TEXT,
    description TEXT NOT NULL,
    date TEXT NOT NULL,
    quantity REAL,
    unit TEXT,
    notes TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_diary_entries_date ON diary_entries(date);
CREATE INDEX IF NOT EXISTS idx_diary_entries_category ON diary_entries(category);

CREATE TABLE IF NOT EXISTS expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    amount REAL NOT NULL CHECK(amount >= 0),
    currency TEXT NOT NULL DEFAULT 'INR',
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    date TEXT NOT NULL,
    crop TEXT,
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(date);
CREATE INDEX IF NOT EXISTS idx_expenses_category ON expenses(category);

CREATE TABLE IF NOT EXISTS calendar_tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    crop_id TEXT,
    title TEXT NOT NULL,
    due_date TEXT NOT NULL,
    notes TEXT,
    completed INTEGER NOT NULL DEFAULT 0,
    source_template TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_calendar_tasks_due_date ON calendar_tasks(due_date);

CREATE TABLE IF NOT EXISTS reminders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    due_at TEXT NOT NULL,
    crop TEXT,
    notes TEXT,
    completed INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_reminders_due_at ON reminders(due_at);

-- Conversation sessions (P1+): only if session history is needed; minimize stored content.
CREATE TABLE IF NOT EXISTS conversation_sessions (
    id TEXT PRIMARY KEY,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS conversation_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (session_id) REFERENCES conversation_sessions(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_conversation_messages_session ON conversation_messages(session_id);

-- Single-row preference seed (prototype keeps one local preference record).
INSERT INTO preferences (id, preferred_language, created_at, updated_at)
SELECT 1, 'hi-IN', datetime('now'), datetime('now')
WHERE NOT EXISTS (SELECT 1 FROM preferences WHERE id = 1);
