import { api } from "#lib/server/api.js";
import { API_URL } from "$app/env/private";

export async function POST({ locals }) {
    if (!locals.token){
        return Response.json({error: "Not logged in"}, {status:401});
    }
    const {ok, status, data} = await api("/auth/ticket", { method: "POST", token: locals.token });
    if(!ok){
        return Response.json({error: data?.error??"Could not get a ticket"}, {status});
    }
    const wsUrl = API_URL.replace(/^http/, "ws")+"/ws";
    return Response.json({ticket: data.ticket, wsUrl});
}