-- Phase 5A migration draft: add tenant ownership columns.
-- Run only after choosing a real Clerk test user id for existing local data.
-- Do not reset volumes or delete data for this migration.

ALTER TABLE customers
  ADD COLUMN user_id VARCHAR(255) NULL AFTER id;

ALTER TABLE brand_profiles
  ADD COLUMN user_id VARCHAR(255) NULL AFTER id;

ALTER TABLE posts
  ADD COLUMN user_id VARCHAR(255) NULL AFTER id;

CREATE INDEX idx_customers_user_id ON customers(user_id);
CREATE INDEX idx_brand_profiles_user_id ON brand_profiles(user_id);
CREATE INDEX idx_posts_user_id ON posts(user_id);
CREATE INDEX idx_workflow_logs_user_id ON workflow_logs(user_id);

-- Manual backfill example. Replace the value with a real Clerk user id.
-- UPDATE customers SET user_id = 'user_xxx' WHERE user_id IS NULL;
-- UPDATE brand_profiles bp
-- JOIN customers c ON c.id = bp.customer_id
-- SET bp.user_id = c.user_id
-- WHERE bp.user_id IS NULL;
-- UPDATE posts p
-- JOIN customers c ON c.id = p.customer_id
-- SET p.user_id = c.user_id
-- WHERE p.user_id IS NULL;

-- Run these only after app and n8n workflows always write user_id.
-- ALTER TABLE customers MODIFY user_id VARCHAR(255) NOT NULL;
-- ALTER TABLE brand_profiles MODIFY user_id VARCHAR(255) NOT NULL;
-- ALTER TABLE posts MODIFY user_id VARCHAR(255) NOT NULL;
-- ALTER TABLE workflow_logs MODIFY user_id VARCHAR(255) NOT NULL;

-- Review the actual unique index name before changing email uniqueness.
-- ALTER TABLE customers DROP INDEX email;
-- ALTER TABLE customers ADD UNIQUE KEY unique_customers_user_email (user_id, email);
