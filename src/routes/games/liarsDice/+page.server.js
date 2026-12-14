import { fail, redirect } from "@sveltejs/kit";
import { api } from "#lib/server/api.js";

export const actions = {
    create: async ({ locals }) => {
        if (!locals.token) {
            return fail(401, { error: "Log in to create a game" });
        }
        const { ok, status, data } = await api("/rooms", { method: "POST", token: locals.token });
        if (!ok) {
            return fail(status, { error: data?.error ?? "Could not create the game" });
        }
        redirect(303, `/games/liarsDice/${data.room.id}`);
    },
  
    join: async ({ request, locals }) => {
        if (!locals.token) {
            return fail(401, { error: "Log in to join a game" });
        }
        const form = await request.formData();
        const code = String(form.get("code") ?? "").trim().toUpperCase();
        if(!code){
            return fail(400, {error:"Enter a room code"});
        }
        const { ok, status, data } = await api(`/rooms/${encodeURIComponent(code)}/join`, {
            method: "POST",
            token: locals.token,
        });
        if (!ok) {
            return fail(status, { error: data?.error ?? "Could not join the game" });
        }
        redirect(303, `/games/liarsDice/${code}`);
    },
};