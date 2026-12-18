import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: {
        ...corsHeaders,
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Max-Age": "86400",
      },
    });
  }

  try {
    // Get the authorization header
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Create Supabase client with service role key (for admin operations)
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    // Create client with user's JWT to verify identity
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      {
        global: {
          headers: { Authorization: authHeader },
        },
      }
    );

    // Verify the caller is authenticated
    const { data: { user }, error: authError } = await supabaseClient.auth.getUser();
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Verify the caller is an approved admin
    const { data: profile, error: profileError } = await supabaseAdmin
      .from("profiles")
      .select("role, approval_status")
      .eq("id", user.id)
      .single();

    if (profileError || !profile) {
      return new Response(
        JSON.stringify({ error: "Profile not found" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (profile.role !== "admin" || profile.approval_status !== "approved") {
      return new Response(
        JSON.stringify({ error: "Only approved admins can send invitations" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Parse request body
    const { email } = await req.json();
    if (!email || typeof email !== "string") {
      return new Response(
        JSON.stringify({ error: "Email is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(normalizedEmail)) {
      return new Response(
        JSON.stringify({ error: "Invalid email format" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check if a profile already exists for this email
    const { data: existingProfile } = await supabaseAdmin
      .from("profiles")
      .select("id, email, approval_status, invited_by")
      .eq("email", normalizedEmail)
      .single();

    if (existingProfile) {
      if (existingProfile.approval_status === "approved") {
        return new Response(
          JSON.stringify({ error: "User already exists and is approved", code: "USER_EXISTS" }),
          { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (existingProfile.invited_by !== null) {
        return new Response(
          JSON.stringify({ error: "Invitation already sent to this email", code: "ALREADY_INVITED" }),
          { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      // Pending self-signup (not invited) - treat as user exists
      return new Response(
        JSON.stringify({ error: "User already exists and is pending approval", code: "USER_PENDING" }),
        { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check if an auth user already exists (not yet in profiles)
    const { data: existingAuthUsers } = await supabaseAdmin.auth.admin.listUsers();
    const existingAuthUser = existingAuthUsers.users.find(u => u.email === normalizedEmail);
    if (existingAuthUser) {
      return new Response(
        JSON.stringify({ error: "User already exists", code: "USER_EXISTS" }),
        { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get the redirect URL from environment or use default
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const redirectUrl = Deno.env.get("INVITE_REDIRECT_URL") ||
      `${new URL(supabaseUrl).origin}/accept-invitation`;

    // Send invitation using Supabase Admin API
    const { data: inviteData, error: inviteError } = await supabaseAdmin.auth.admin.inviteUserByEmail(
      normalizedEmail,
      {
        redirectTo: redirectUrl,
        data: {
          invited_by: user.id,
          invited_at: new Date().toISOString(),
          role: 'viewer',
        },
      }
    );

    if (inviteError) {
      console.error("Invite error:", inviteError);

      if (inviteError.message.includes("already been registered")) {
        return new Response(
          JSON.stringify({ error: "User already exists", code: "USER_EXISTS" }),
          { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (inviteError.message.includes("already invited")) {
        return new Response(
          JSON.stringify({ error: "Invitation already sent to this email", code: "ALREADY_INVITED" }),
          { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      return new Response(
        JSON.stringify({ error: inviteError.message || "Failed to send invitation", code: "INVITE_FAILED" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Create the profile record so the invited user appears in User Management immediately
    const invitedAt = new Date();
    const expiresAt = new Date(invitedAt.getTime() + 24 * 60 * 60 * 1000); // 24 hours

    const { error: profileInsertError } = await supabaseAdmin
      .from("profiles")
      .insert({
        id: inviteData.user?.id,
        email: normalizedEmail,
        full_name: null,
        role: 'viewer',
        approval_status: 'pending',
        invited_by: user.id,
        invitation_token: inviteData.user?.id ?? null,
        invitation_expires: expiresAt.toISOString(),
        created_at: invitedAt.toISOString(),
        updated_at: invitedAt.toISOString(),
      });

    if (profileInsertError) {
      console.error("Profile insert error:", profileInsertError);
      // The invitation was sent but profile creation failed. We still report success
      // but log the error. The user can be invited again or the profile can be created manually.
      return new Response(
        JSON.stringify({
          success: true,
          message: "Invitation sent, but profile record creation failed. Please contact support.",
          userId: inviteData.user?.id,
          warning: profileInsertError.message,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Success
    return new Response(
      JSON.stringify({
        success: true,
        message: "Invitation sent successfully",
        userId: inviteData.user?.id,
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
