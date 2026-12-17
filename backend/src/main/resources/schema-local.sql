CREATE ALIAS IF NOT EXISTS UUID_TO_BIN FOR "com.focalmedia.config.H2Functions.uuidToBin";
CREATE ALIAS IF NOT EXISTS BIN_TO_UUID FOR "com.focalmedia.config.H2Functions.binToUuid";
CREATE TABLE IF NOT EXISTS group_streak (
  id TINYINT PRIMARY KEY CHECK (id = 1),
  current_streak INT NOT NULL DEFAULT 0,
  longest_streak INT NOT NULL DEFAULT 0,
  last_completed_day DATE
);
INSERT INTO group_streak(id, current_streak, longest_streak) SELECT 1, 0, 0 WHERE NOT EXISTS (SELECT 1 FROM group_streak WHERE id = 1);
CREATE TABLE IF NOT EXISTS daily_participation (
  id UUID PRIMARY KEY,
  member_id UUID NOT NULL,
  group_day DATE NOT NULL,
  snap_id UUID NOT NULL UNIQUE,
  CONSTRAINT uq_local_participation UNIQUE(member_id, group_day)
);
