// AssetHub AI Authentication Handler
// Standardizes user profile state for local fallback and Supabase authentication

const authService = {
  // Check if Supabase variables are set in configuration (retrieved from server)
  isSupabaseConfigured: false,
  
  // Local default developer user (Priya)
  mockUser: {
    id: "dev-user-id",
    email: "priya.designs@gmail.com",
    name: "Priya",
    role: "Freelance Interior Designer",
    plan: "free", // 'free' or 'pro'
    searches_this_month: 12,
    search_limit: 30
  },

  async init(config) {
    if (config && config.supabaseUrl && config.supabaseKey) {
      this.isSupabaseConfigured = true;
      console.log("Auth: Supabase configured as the primary auth provider.");
      // Standard Supabase initialization would go here in client-side JS:
      // this.supabaseClient = supabase.createClient(config.supabaseUrl, config.supabaseKey);
    } else {
      this.isSupabaseConfigured = false;
      console.log("Auth: Running in Local Fallback Mock Auth mode.");
    }
  },

  async getCurrentUser() {
    if (this.isSupabaseConfigured) {
      try {
        // Query Supabase User Session
        // const { data: { user } } = await this.supabaseClient.auth.getUser();
        // For demonstration, map Supabase details, or fallback
        return {
          id: "supabase-user-id",
          email: "active.user@assethub.ai",
          name: "Collaborator",
          plan: "pro",
          searches_this_month: 45,
          search_limit: 99999
        };
      } catch (err) {
        console.warn("Auth: Failed loading Supabase session. Defaulting to mock profile.");
        return this.mockUser;
      }
    } else {
      // Load user details from localStorage to maintain search limit increments
      const cached = localStorage.getItem('assethub_user_profile');
      if (cached) {
        try {
          return JSON.parse(cached);
        } catch (e) {
          return this.mockUser;
        }
      }
      this.saveUserLocally(this.mockUser);
      return this.mockUser;
    }
  },

  saveUserLocally(user) {
    localStorage.setItem('assethub_user_profile', JSON.stringify(user));
  },

  // Simulate search limits locally
  async incrementSearchCount() {
    const user = await this.getCurrentUser();
    if (!this.isSupabaseConfigured) {
      user.searches_this_month += 1;
      this.saveUserLocally(user);
    }
    return user;
  },

  async togglePlan() {
    const user = await this.getCurrentUser();
    if (!this.isSupabaseConfigured) {
      user.plan = user.plan === 'free' ? 'pro' : 'free';
      user.search_limit = user.plan === 'pro' ? 99999 : 30;
      this.saveUserLocally(user);
    }
    return user;
  }
};

window.authService = authService;
