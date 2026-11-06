-- DMARC-Reports: Tabelle für den n8n-Workflow
-- Ausführen mit einem Benutzer, der Schemata und Tabellen anlegen darf.

CREATE SCHEMA IF NOT EXISTS mail;

CREATE TABLE mail.n8n_dmarc (
  id                    INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_name              VARCHAR(255),
  domain                VARCHAR(255),
  date_range_begin      TIMESTAMP,
  date_range_end        TIMESTAMP,
  source_ip             VARCHAR(45),
  mail_count            INTEGER,
  evaluated_disposition VARCHAR(50),
  evaluated_dkim        VARCHAR(20),
  evaluated_spf         VARCHAR(20),
  policy_published      JSONB,
  identifiers           JSONB,
  auth_results          JSONB,
  full_data             JSONB,
  created_at            TIMESTAMP DEFAULT NOW()
);
