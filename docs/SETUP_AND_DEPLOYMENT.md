# Restricted Engagement Register — Setup, Deployment & Admin Guide

## 1. Local Development Setup

1. **Start PostgreSQL (Docker):**
   ```bash
   docker compose up -d postgres
   ```
2. **Configure Environment:**
   Copy `.env.example` to `.env` and set strong random values for `APP_SECRET` and `FILE_ENCRYPTION_KEY` (64 hex chars = 32 bytes).
3. **Push Schema & Seed Fictional Data:**
   ```bash
   npx prisma db push
   npm run db:seed
   ```
4. **Run Tests & Start App:**
   ```bash
   npm test
   npm run dev
   ```

### Fictional Seed Accounts (Password: `Register@2026!`)
- **Super Admin:** `admin@register.internal`
- **Reviewer 1:** `ananya.mehta@register.internal`
- **Reviewer 2:** `devika.rao@register.internal`
- **Case Officer:** `karthik.nair@register.internal`
- **Recruiter:** `priya.sharma@register.internal`

---

## 2. Production Deployment (India Region)

1. **Region & Networking:** Deploy the Docker container and managed PostgreSQL in an India region (`asia-south1` Mumbai or `asia-south2` Delhi / `ap-south-1` Mumbai) behind a private VPN or Zero-Trust IAP proxy.
2. **Indexing & Headers:** `next.config.ts` enforces `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet`, `X-Frame-Options: DENY`, and `Referrer-Policy: no-referrer`.
3. **Append-Only Audit Log Trigger (PostgreSQL):**
   Run once in production SQL to prevent `UPDATE` or `DELETE` on `AuditLog`:
   ```sql
   CREATE OR REPLACE FUNCTION prevent_audit_mutation()
   RETURNS trigger AS $$
   BEGIN
     RAISE EXCEPTION 'AuditLog is append-only';
   END;
   $$ LANGUAGE plpgsql;

   CREATE TRIGGER audit_no_update_delete
   BEFORE UPDATE OR DELETE ON "AuditLog"
   FOR EACH ROW EXECUTE FUNCTION prevent_audit_mutation();
   ```
4. **Tested Daily Backups:**
   Schedule a daily `pg_dump --format=custom` encrypted with GPG/KMS to India-region private object storage, and verify restoration weekly into a staging DB.

---

## 3. Admin & Compliance Operations Guide

- **Configurable Branding:** Super Admins can update the application name, session timeout, and response window in **Users & Settings**.
- **Two-Factor Authentication:** Every user can enroll TOTP 2FA and store one-time backup codes under **Users & Settings**.
- **Server-Enforced Separation of Duties:**
  - Case Officers create drafts and upload encrypted evidence, but cannot approve cases.
  - Reviewers cannot approve cases they created, and appeals are automatically routed to a Reviewer who did not approve the original case.
  - Recruiters only receive screening outcomes (`Restricted`, `Possible match`, `Watch`, `Clear`)—never evidence, reporter names, or reasons.
