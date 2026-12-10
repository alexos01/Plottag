// PlotTag settings. Edit this file, not index.html.
// The anon key is meant to be public. NEVER put a service_role key, Anthropic key or VAPID private key here.
window.PLOTTAG_CONFIG = {
  SUPABASE_URL: "PASTE_PROJECT_URL",            // Supabase > Project Settings > API > Project URL
  SUPABASE_ANON_KEY: "PASTE_ANON_PUBLIC_KEY",   // Supabase > Project Settings > API > anon public key
  VAPID_PUBLIC_KEY: "PASTE_VAPID_PUBLIC_KEY",   // from tools/vapid_keys.html (public half only)
  GOOGLE_LOGIN: false,                          // set true only after you enable Google in Supabase (see docs/SETUP.md)
  PUBLIC_URL: ""                                // optional, e.g. "https://yourname.github.io/Plottag/" so QR codes always use the live address
};
