// PlotTag settings. Edit this file, not index.html.
// The anon key is meant to be public. NEVER put a service_role key, an Ollama key or the VAPID private key here.
window.PLOTTAG_CONFIG = {
  SUPABASE_URL: "https://kclhxjflxzaqmyxmfmkg.supabase.co",            // Supabase > Project Settings > API > Project URL
  SUPABASE_ANON_KEY: "sb_publishable_03SG2y0ehS0lP2sHO2Y9lQ_wW25eEYm",   // Supabase > Project Settings > API > anon public key
  VAPID_PUBLIC_KEY: "BN-xuJO1Y9FSxMkPscYbwtMJJ_zyp8wKWFvBosPHPB2DLya8pvzx_kfHH3nxhNXc2_RTRlafcfP1tp0nGSFD3Uk",   // from tools/vapid_keys.html (public half only)
  GOOGLE_LOGIN: false,                          // set true only after you enable Google in Supabase (see docs/SETUP.md)
  PUBLIC_URL: "https://alexos01.github.io/Plottag/",   // live address. QR tags and email links use it, and the phone apps need it

  // Bot check on sign-up. "turnstile" (Cloudflare) or "hcaptcha". Site key is public; the SECRET key goes in Supabase, never here.
  CAPTCHA_PROVIDER: "turnstile",                         // "turnstile" or "hcaptcha". Empty = no captcha shown
  CAPTCHA_SITE_KEY: "0x4AAAAAAHEsot73WtNxaz7V",                         // public site key from Cloudflare / hCaptcha

  // App enquiries shown on the sign-in page, in Settings > About and in the footer.
  CONTACT_NAME: "PlotTag",
  CONTACT_EMAIL: "dlaminilwandile2005@gmail.com",       // public contact address. Change it if you prefer another one
  CONTACT_LINKEDIN: "www.linkedin.com/in/lwandile-dlamini-4a1987274"  // replace YOUR-NAME. The LinkedIn link stays hidden until you do
};
