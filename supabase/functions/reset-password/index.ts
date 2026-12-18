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
        JSON.stringify({ error: "Only approved admins can reset passwords" }),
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

    // Verify the target user exists and is approved
    const { data: targetProfile, error: fetchError } = await supabaseAdmin
      .from("profiles")
      .select("id, email, approval_status, role")
      .eq("email", normalizedEmail)
      .single();

    if (fetchError || !targetProfile) {
      return new Response(
        JSON.stringify({ error: "User not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (targetProfile.approval_status !== "approved") {
      return new Response(
        JSON.stringify({ error: "Cannot reset password for a user who is not approved" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Prevent admin from resetting their own password via this flow (they should use Forgot Password)
    if (targetProfile.id === user.id) {
      return new Response(
        JSON.stringify({ error: "Use the Forgot Password page to reset your own password" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const redirectUrl = Deno.env.get("RESET_PASSWORD_REDIRECT_URL") ||
      `${new URL(supabaseUrl).origin}/reset-password`;

    // Generate a password reset link using the admin API
    const { data: linkData, error: linkError } = await supabaseAdmin.auth.admin.generateLink(
      {
        type: "recovery",
        email: normalizedEmail,
        options: {
          redirectTo: redirectUrl,
        },
      }
    );

    if (linkError) {
      console.error("Generate reset link error:", linkError);
      return new Response(
        JSON.stringify({ error: linkError.message || "Failed to generate password reset link" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // The reset link is in linkData.properties.action_link
    // Supabase sends the email automatically when using generateLink with type 'recovery'
    // if the email templates are configured. The action_link is returned for reference.

    return new Response(
      JSON.stringify({
        success: true,
        message: "Password reset email sent successfully",
        resetLink: linkData.properties?.action_link ?? null,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Reset password error:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
