-- WARNING: This schema is for context only and is not meant to be run.
-- Table order and constraints may not be valid for execution.

CREATE TABLE public.invite_codes (
  code text NOT NULL,
  is_active boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  limit_normal_local numeric DEFAULT 50.00,
  limit_normal_connected numeric DEFAULT 100.00,
  limit_deep_search numeric DEFAULT 200.00,
  limit_code_level_1 numeric DEFAULT 500.00,
  access_normal_local boolean DEFAULT true,
  access_normal_connected boolean DEFAULT true,
  access_deep_search boolean DEFAULT false,
  access_code_level_1 boolean DEFAULT false,
  tier text DEFAULT 'FREE'::text,
  uses integer DEFAULT 0,
  CONSTRAINT invite_codes_pkey PRIMARY KEY (code)
);
CREATE TABLE public.user_usage_limits (
  id uuid NOT NULL,
  total_tokens_input bigint DEFAULT 0,
  total_tokens_output bigint DEFAULT 0,
  updated_at timestamp with time zone DEFAULT now(),
  access_deep_search boolean DEFAULT false,
  access_code_level_1 boolean DEFAULT false,
  access_normal_local boolean DEFAULT true,
  access_normal_connected boolean DEFAULT true,
  access_code_pro boolean DEFAULT false,
  spend_normal_local numeric DEFAULT 0.0000,
  spend_normal_connected numeric DEFAULT 0.0000,
  spend_deep_search numeric DEFAULT 0.0000,
  spend_code_level_1 numeric DEFAULT 0.0000,
  spend_code_pro numeric DEFAULT 0.0000,
  access_diagnostics boolean DEFAULT false,
  limit_normal_local numeric DEFAULT 50.0000,
  limit_normal_connected numeric DEFAULT 30.0000,
  limit_deep_search numeric DEFAULT 20.0000,
  limit_code_level_1 numeric DEFAULT 20.0000,
  display_name text DEFAULT 'Agent Node'::text,
  tier text DEFAULT 'FREE'::text,
  CONSTRAINT user_usage_limits_pkey PRIMARY KEY (id)
);
CREATE TABLE public.account_data (
  id uuid NOT NULL,
  creation_date timestamp with time zone DEFAULT now(),
  CONSTRAINT account_data_pkey PRIMARY KEY (id),
  CONSTRAINT account_data_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id)
);
CREATE TABLE public.system_notifications (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  message text NOT NULL,
  trigger_event text NOT NULL,
  recipient_id uuid,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT system_notifications_pkey PRIMARY KEY (id),
  CONSTRAINT system_notifications_recipient_id_fkey FOREIGN KEY (recipient_id) REFERENCES auth.users(id)
);
CREATE TABLE public.user_inbox (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid,
  notification_id uuid,
  first_viewed_at timestamp with time zone DEFAULT now(),
  CONSTRAINT user_inbox_pkey PRIMARY KEY (id),
  CONSTRAINT user_inbox_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id),
  CONSTRAINT user_inbox_notification_id_fkey FOREIGN KEY (notification_id) REFERENCES public.system_notifications(id)
);
