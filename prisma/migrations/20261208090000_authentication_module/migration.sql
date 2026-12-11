CREATE TYPE "UserStatus" AS ENUM ('PENDING_VERIFICATION', 'ACTIVE', 'SUSPENDED', 'CLOSED');
CREATE TYPE "OtpPurpose" AS ENUM ('EMAIL_VERIFICATION', 'PASSWORD_RESET');

-- The initial foundation schema is pre-Module 1. Stop rather than inventing
-- personal data if it already contains accounts that cannot satisfy the new
-- required full-name and phone fields.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM "User") THEN
    RAISE EXCEPTION 'Module 1 migration requires existing User records to be migrated with verified contact details first';
  END IF;
END $$;

ALTER TABLE "User" RENAME TO users;
ALTER INDEX "User_email_key" RENAME TO users_email_key;
ALTER TABLE users RENAME COLUMN "passwordHash" TO password_hash;
ALTER TABLE users RENAME COLUMN "createdAt" TO created_at;
ALTER TABLE users RENAME COLUMN "updatedAt" TO updated_at;
ALTER TABLE users ADD COLUMN full_name TEXT NOT NULL;
ALTER TABLE users ADD COLUMN phone TEXT NOT NULL;
ALTER TABLE users ADD COLUMN status "UserStatus" NOT NULL DEFAULT 'PENDING_VERIFICATION';
ALTER TABLE users ADD COLUMN email_verified_at TIMESTAMPTZ(6);
ALTER TABLE users ADD COLUMN phone_verified_at TIMESTAMPTZ(6);
ALTER TABLE users ALTER COLUMN id TYPE UUID USING id::uuid;
ALTER TABLE users ALTER COLUMN id SET DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX users_phone_key ON users(phone);
CREATE INDEX users_status_created_at_idx ON users(status, created_at);

CREATE TABLE auth_sessions (
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  refresh_token_hash TEXT NOT NULL,
  family_id UUID NOT NULL,
  device_info TEXT,
  ip_address TEXT,
  expires_at TIMESTAMPTZ(6) NOT NULL,
  revoked_at TIMESTAMPTZ(6),
  rotated_at TIMESTAMPTZ(6),
  created_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT auth_sessions_pkey PRIMARY KEY (id),
  CONSTRAINT auth_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX auth_sessions_refresh_token_hash_key ON auth_sessions(refresh_token_hash);
CREATE INDEX auth_sessions_user_id_revoked_at_expires_at_idx ON auth_sessions(user_id, revoked_at, expires_at);
CREATE INDEX auth_sessions_family_id_idx ON auth_sessions(family_id);

CREATE TABLE otp_challenges (
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  user_id UUID,
  destination TEXT NOT NULL,
  purpose "OtpPurpose" NOT NULL,
  code_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ(6) NOT NULL,
  consumed_at TIMESTAMPTZ(6),
  superseded_at TIMESTAMPTZ(6),
  attempt_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT otp_challenges_pkey PRIMARY KEY (id),
  CONSTRAINT otp_challenges_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX otp_challenges_destination_purpose_created_at_idx ON otp_challenges(destination, purpose, created_at);
CREATE INDEX otp_challenges_user_id_purpose_created_at_idx ON otp_challenges(user_id, purpose, created_at);

CREATE TABLE auth_security_events (
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  user_id UUID,
  event_type TEXT NOT NULL,
  ip_address TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT auth_security_events_pkey PRIMARY KEY (id),
  CONSTRAINT auth_security_events_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX auth_security_events_user_id_created_at_idx ON auth_security_events(user_id, created_at);
CREATE INDEX auth_security_events_event_type_created_at_idx ON auth_security_events(event_type, created_at);
