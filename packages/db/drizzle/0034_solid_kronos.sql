CREATE TABLE "processed_payment" (
	"workspace_id" text NOT NULL,
	"provider" text NOT NULL,
	"payment_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "processed_payment_workspace_id_provider_payment_id_pk" PRIMARY KEY("workspace_id","provider","payment_id")
);
--> statement-breakpoint
INSERT INTO "processed_payment" ("workspace_id", "provider", "payment_id")
SELECT DISTINCT "workspace_id", split_part("source_key", ':', 1), substring("source_key" from position(':' in "source_key") + 1)
FROM "commission"
WHERE "kind" = 'sale' AND position(':' in "source_key") > 0
ON CONFLICT DO NOTHING;
