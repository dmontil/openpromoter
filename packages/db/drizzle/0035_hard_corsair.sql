CREATE TABLE "wls_commission_claim" (
	"workspace_id" text NOT NULL,
	"tenant_id" text NOT NULL,
	"payment_id" text NOT NULL,
	"test" boolean DEFAULT false NOT NULL,
	CONSTRAINT "wls_commission_claim_workspace_id_tenant_id_test_pk" PRIMARY KEY("workspace_id","tenant_id","test")
);
--> statement-breakpoint
CREATE TABLE "wls_customer_identity" (
	"workspace_id" text NOT NULL,
	"provider" text NOT NULL,
	"customer_id" text NOT NULL,
	"tenant_id" text NOT NULL,
	"test" boolean DEFAULT false NOT NULL,
	CONSTRAINT "wls_customer_identity_workspace_id_provider_customer_id_test_pk" PRIMARY KEY("workspace_id","provider","customer_id","test")
);
