// ============================================
// GIRL, the Butler - Supabase Configuration
// ============================================

// Initialize Supabase client (available globally)
window.supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
    }
});
