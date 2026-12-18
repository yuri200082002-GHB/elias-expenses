import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

serve(async (req) => {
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
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: authError } = await supabaseClient.auth.getUser();
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("role, approval_status")
      .eq("id", user.id)
      .single();

    if (!profile || profile.role !== "admin" || profile.approval_status !== "approved") {
      return new Response(
        JSON.stringify({ error: "Only approved admins can resend invitations" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { email } = await req.json();
    if (!email || typeof email !== "string") {
      return new Response(
        JSON.stringify({ error: "Email is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Find the pending invited profile
    const { data: invitedProfile, error: fetchError } = await supabaseAdmin
      .from("profiles")
      .select("id, email, approval_status, invited_by, invitation_expires")
      .eq("email", normalizedEmail)
      .single();

    if (fetchError || !invitedProfile) {
      return new Response(
        JSON.stringify({ error: "No pending invitation found for this email" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (invitedProfile.approval_status !== "pending" || invitedProfile.invited_by === null) {
      return new Response(
        JSON.stringify({ error: "No pending invitation found for this email" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check if the auth user still exists (may have been deleted)
    const { data: authUsers } = await supabaseAdmin.auth.admin.listUsers();
    const existingAuthUser = authUsers.users.find(u => u.email === normalizedEmail);

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const redirectUrl = Deno.env.get("INVITE_REDIRECT_URL") ||
      `${new URL(supabaseUrl).origin}/accept-invitation`;

    const invitedAt = new Date();
    const expiresAt = new Date(invitedAt.getTime() + 24 * 60 * 60 * 1000);

    if (existingAuthUser) {
      // Re-send invitation to existing auth user
      const { error: inviteError } = await supabaseAdmin.auth.admin.inviteUserByEmail(
        normalizedEmail,
        {
          redirectTo: redirectUrl,
          data: {
            invited_by: user.id,
            invited_at: invitedAt.toISOString(),
            role: 'viewer',
          },
        }
      );

      if (inviteError) {
        console.error("Resend invite error:", inviteError);
        return new Response(
          JSON.stringify({ error: inviteError.message || "Failed to resend invitation" }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    } else {
      // Auth user was deleted; create a fresh invitation
      const { data: inviteData, error: inviteError } = await supabaseAdmin.auth.admin.inviteUserByEmail(
        normalizedEmail,
        {
          redirectTo: redirectUrl,
          data: {
            invited_by: user.id,
            invited_at: invitedAt.toISOString(),
            role: 'viewer',
          },
        }
      );

      if (inviteError) {
        console.error("Resend invite error:", inviteError);
        return new Response(
          JSON.stringify({ error: inviteError.message || "Failed to resend invitation" }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Update the profile to reference the new auth user
      const { error: updateError } = await supabaseAdmin
        .from("profiles")
        .update({
          id: inviteData.user?.id,
          invitation_token: inviteData.user?.id ?? null,
          invitation_expires: expiresAt.toISOString(),
          updated_at: invitedAt.toISOString(),
        })
        .eq("id", invitedProfile.id);

      if (updateError) {
        console.error("Profile update error:", updateError);
      }
    }

    // Update invitation timestamp on the profile
    await supabaseAdmin
      .from("profiles")
      .update({
        invitation_expires: expiresAt.toISOString(),
        updated_at: invitedAt.toISOString(),
      })
      .eq("email", normalizedEmail);

    return new Response(
      JSON.stringify({
        success: true,
        message: "Invitation resent successfully",
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Resend invitation error:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
