CREATE INDEX idx_snaps_member_id ON snaps (member_id);
ALTER TABLE snaps DROP INDEX uq_member_snap_day;
