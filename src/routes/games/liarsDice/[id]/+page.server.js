import { error, redirect } from "@sveltejs/kit";
import { api } from "#lib/server/api.js";


export async function load({ params, locals }) {
    const roomId = params.id.toUpperCase();
    if (!locals.token) {
        redirect(303, '/login');
    }
    const { ok, status, data } = await api(`/rooms/${encodeURIComponent(roomId)}/join`, {
        method: "POST",
        token: locals.token,
    });
    
    if (!ok) {
        error(status, data?.error ?? "Could not open this room");
    }
    return { room: data.room };
}