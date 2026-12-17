/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_COMMUNITY_MODE?: string;
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  readonly VITE_ENABLE_TEST_SMS_AUTH?: string;
  readonly VITE_SMS_TEST_PHONE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
