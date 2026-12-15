import { redirect } from "@sveltejs/kit";
import { dev } from "$app/env";
import { GITHUB_CLIENT_ID, API_URL } from "$app/env/private";
import { randomBytes } from "node:crypto";

export function GET({ cookies, url }) {
    const state = randomBytes(16).toString("hex");

    cookies.set("oauth_state", state, {
        path: "/",
        httpOnly: true,
        sameSite: "lax",
        secure: !dev,
        maxAge: 600,
    });

    const params = new URLSearchParams({
        client_id: GITHUB_CLIENT_ID,
        redirect_uri: `${url.origin}/auth/github/callback`,
        scope: "read:user user:email",
        state,
    });

    redirect(303, `https://github.com/login/oauth/authorize?${params}`, { external: true });
}