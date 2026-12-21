import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`site_settings\` ADD \`primary_color\` text DEFAULT '#0e5a6b';`)
  await db.run(sql`ALTER TABLE \`site_settings\` ADD \`accent_color\` text DEFAULT '#e8711a';`)
  await db.run(sql`ALTER TABLE \`site_settings\` ADD \`brand_story\` text;`)
  await db.run(sql`ALTER TABLE \`site_settings\` ADD \`brand_image_id\` integer REFERENCES media(id);`)
  await db.run(sql`CREATE INDEX \`site_settings_brand_image_idx\` ON \`site_settings\` (\`brand_image_id\`);`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`PRAGMA foreign_keys=OFF;`)
  await db.run(sql`CREATE TABLE \`__new_site_settings\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`brand_name\` text DEFAULT '旅行社名稱' NOT NULL,
  	\`tagline\` text,
  	\`logo_id\` integer,
  	\`default_description\` text,
  	\`company_name\` text DEFAULT '○○旅行社股份有限公司' NOT NULL,
  	\`license_no\` text,
  	\`quality_assurance_no\` text,
  	\`tax_id\` text,
  	\`representative\` text,
  	\`contact_person\` text,
  	\`insurance\` text,
  	\`phone\` text,
  	\`fax\` text,
  	\`email\` text,
  	\`address\` text,
  	\`business_hours\` text DEFAULT '週一至週五 09:00–18:00',
  	\`line_url\` text,
  	\`facebook_url\` text,
  	\`instagram_url\` text,
  	\`notify_emails\` text,
  	\`updated_at\` text,
  	\`created_at\` text,
  	FOREIGN KEY (\`logo_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`INSERT INTO \`__new_site_settings\`("id", "brand_name", "tagline", "logo_id", "default_description", "company_name", "license_no", "quality_assurance_no", "tax_id", "representative", "contact_person", "insurance", "phone", "fax", "email", "address", "business_hours", "line_url", "facebook_url", "instagram_url", "notify_emails", "updated_at", "created_at") SELECT "id", "brand_name", "tagline", "logo_id", "default_description", "company_name", "license_no", "quality_assurance_no", "tax_id", "representative", "contact_person", "insurance", "phone", "fax", "email", "address", "business_hours", "line_url", "facebook_url", "instagram_url", "notify_emails", "updated_at", "created_at" FROM \`site_settings\`;`)
  await db.run(sql`DROP TABLE \`site_settings\`;`)
  await db.run(sql`ALTER TABLE \`__new_site_settings\` RENAME TO \`site_settings\`;`)
  await db.run(sql`PRAGMA foreign_keys=ON;`)
  await db.run(sql`CREATE INDEX \`site_settings_logo_idx\` ON \`site_settings\` (\`logo_id\`);`)
}
