-- Ретеншн login_attempts и IP-лимит по БД (F11).
CREATE INDEX "login_attempts_createdAt_idx" ON "login_attempts"("createdAt");
CREATE INDEX "login_attempts_ip_createdAt_idx" ON "login_attempts"("ip", "createdAt");
