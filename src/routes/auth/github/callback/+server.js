import { redirect } from "@sveltejs/kit";
import { dev } from "$app/env";
import { api } from "#lib/server/api.js";

export async function GET({ url, cookies }) {
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");
    const savedState = cookies.get("oauth_state");
    cookies.delete("oauth_state", { path: "/" });

    if (!code || !state || !savedState || state !== savedState) {
        redirect(303, "/login?error=github");
    }

    const { ok, data } = await api("/auth/github", {
        method: "POST",
        body: { code, redirectUri: `${url.origin}/auth/github/callback` },
    });
    if (!ok) {
        redirect(303, "/login?error=github");
    }

    cookies.set("session", data.token, {
        path: "/",
        httpOnly: true,
        sameSite: "lax",
        secure: !dev,
        expires: new Date(data.expiresAt),
    });
    redirect(303, "/");
}