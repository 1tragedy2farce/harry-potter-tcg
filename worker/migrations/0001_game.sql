CREATE TABLE players (
  uid TEXT PRIMARY KEY,
  alias TEXT NOT NULL UNIQUE,
  wins INTEGER NOT NULL DEFAULT 0,
  losses INTEGER NOT NULL DEFAULT 0,
  revision INTEGER NOT NULL DEFAULT 0,
  content TEXT NOT NULL DEFAULT '{"inventory":{},"premium":{},"decks":{},"games":{}}'
);
CREATE INDEX ranking ON players(wins DESC, losses, alias);

CREATE TABLE rooms (
  code TEXT PRIMARY KEY,
  host TEXT NOT NULL REFERENCES players(uid) ON DELETE CASCADE,
  guest TEXT REFERENCES players(uid) ON DELETE CASCADE,
  restricted INTEGER NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1,
  expires INTEGER NOT NULL,
  content TEXT NOT NULL,
  winner INTEGER CHECK(winner IN (0,1))
);
CREATE INDEX hosting ON rooms(host, winner);
CREATE INDEX visiting ON rooms(guest, winner);
CREATE INDEX expiry ON rooms(expires);

-- Score once, atomically with the final move. Solo saves never enter this table.
CREATE TRIGGER score AFTER UPDATE OF winner ON rooms
WHEN OLD.winner IS NULL AND NEW.winner IS NOT NULL
BEGIN
  UPDATE players SET wins=wins+1 WHERE uid=CASE NEW.winner WHEN 0 THEN NEW.host ELSE NEW.guest END;
  UPDATE players SET losses=losses+1 WHERE uid=CASE NEW.winner WHEN 0 THEN NEW.guest ELSE NEW.host END;
END;
