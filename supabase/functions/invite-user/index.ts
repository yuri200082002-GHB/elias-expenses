// Supabase Edge Function: invite-user
// Sends an invitation email to a new user via Supabase Auth Admin API
// Validates that the caller is an approved Admin before sending

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface InviteRequest {
  email: string;
  redirectTo?: string;
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
      // Get environment variables
      const supabaseUrl = Deno.env.get("SUPABASE_PROJECT_URL") || Deno.env.get("SUPABASE_URL");
      const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
      const supabaseServiceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  
      if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceRoleKey) {
        return new Response(
          JSON.stringify({ error: "Server configuration error" }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
  
      // Get the authorization header
      const authHeader = req.headers.get("Authorization");
      if (!authHeader) {
        return new Response(
          JSON.stringify({ error: "Missing authorization header" }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
  
      // Create a client with the user's JWT to verify their identity
      const supabaseUser = createClient(supabaseUrl, supabaseAnonKey, {
        global: { headers: { Authorization: authHeader } },
      });
  
      // Get the current user
      const { data: { user }, error: userError } = await supabaseUser.auth.getUser();
      if (userError || !user) {
        return new Response(
          JSON.stringify({ error: "Invalid authentication" }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
  
      // Create admin client with service role key
      const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey, {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      });
  
      // Verify the caller is an approved Admin
      const { data: profile, error: profileError } = await supabaseAdmin
        .from("profiles")
        .select("role, approval_status")
        .eq("id", user.id)
        .single();

    if (profileError || !profile) {
      return new Response(
        JSON.stringify({ error: "User profile not found" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (profile.role !== "admin" || profile.approval_status !== "approved") {
      return new Response(
        JSON.stringify({ error: "Only approved Admins can send invitations" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Parse request body
    const { email, redirectTo }: InviteRequest = await req.json();

    if (!email || typeof email !== "string") {
      return new Response(
        JSON.stringify({ error: "Email is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return new Response(
        JSON.stringify({ error: "Invalid email address" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check if user already exists in profiles
    const { data: existingProfile } = await supabaseAdmin
      .from("profiles")
      .select("id, email, approval_status")
      .eq("email", email.toLowerCase())
      .maybeSingle();

    if (existingProfile) {
      if (existingProfile.approval_status === "approved") {
        return new Response(
          JSON.stringify({ 
            error: "User already exists and is approved",
            code: "user_exists"
          }),
          { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } else {
        return new Response(
          JSON.stringify({ 
            error: "User already exists and is pending approval",
            code: "user_pending"
          }),
          { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // Check if user exists in auth.users (might be invited but not yet accepted)
    const { data: existingUsers } = await supabaseAdmin.auth.admin.listUsers();
    const authUserExists = existingUsers?.users?.some(
      (u) => u.email?.toLowerCase() === email.toLowerCase()
    );

    if (authUserExists) {
      return new Response(
        JSON.stringify({ 
          error: "An invitation has already been sent to this email",
          code: "invite_exists"
        }),
        { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Determine redirect URL
    const appUrl = redirectTo || Deno.env.get("APP_URL") || "http://localhost:8080";
    const acceptInviteUrl = `${appUrl}/accept-invite`;

    // Send invitation using Supabase Auth Admin API
    const { data: inviteData, error: inviteError } = await supabaseAdmin.auth.admin.inviteUserByEmail(
      email.toLowerCase(),
      {
        redirectTo: acceptInviteUrl,
        data: {
          invited_by: user.id,
          invited_at: new Date().toISOString(),
        },
      }
    );

    if (inviteError) {
      console.error("Invite error:", inviteError);
      
      // Handle specific error cases
      if (inviteError.message.includes("already been registered")) {
        return new Response(
          JSON.stringify({ 
            error: "User already exists",
            code: "user_exists"
          }),
          { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      return new Response(
        JSON.stringify({ 
          error: inviteError.message || "Failed to send invitation",
          code: "invite_failed"
        }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Success
    return new Response(
      JSON.stringify({ 
        success: true,
        message: "Invitation sent successfully",
        userId: inviteData.user?.id
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Edge function error:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});