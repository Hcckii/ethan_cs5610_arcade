<script>
    import { untrack } from "svelte";
    import { liarsDice } from "@ethanhua/arcade-core";
    import PixelDie from "#lib/components/PixelDie.svelte";
    import BidBadge from "#lib/components/BidBadge.svelte";

    let { data } = $props();

    // Must match MIN_PLAYERS in arcade-api's room.js
    const MIN_PLAYERS = 3;
    const FACES = [2, 3, 4, 5, 6];

    // ================= connection (F3) =================

    let room = $state(data.room);
    let reveal = $state(null);
    // "connecting" | "connected" | "reconnecting" | "disconnected"
    let status = $state("connecting");
    let lastError = $state(null);
    let ws = null;

    // auto-reconnect
    let leaving = false;        // true once the user leaves this page
    let retryTimer = null;
    let attempts = 0;           // failed attempts in a row

    function sendMsg(type, payload = {}) {
        if (ws?.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type, payload }));
        }
    }

    function handleMessage(msg) {
        switch (msg.type) {
            case "authed":
                status = "connected";
                attempts = 0;   // connected again: next failure starts from 1 second
                sendMsg("join", { roomID: room.id });
                return;
            case "room":
                room = msg.payload.room;
                return;
            case "reveal":
                reveal = msg.payload.reveal;
                playRevealSequence(reveal);
                return;
            case "error":
                lastError = msg.payload.message;
                return;
        }
    }

    // Try again later: 1s, 2s, 4s, 8s, then every 10s
    function scheduleReconnect() {
        if (leaving) {
            return;
        }
        const delay = Math.min(1000 * 2 ** attempts, 10000);
        attempts += 1;
        status = "reconnecting";
        clearTimeout(retryTimer);
        retryTimer = setTimeout(connect, delay);
    }

    async function connect() {
        status = "connecting";

        let res;
        try {
            res = await fetch("/api/ticket", { method: "POST" });
        } catch {
            // our own SvelteKit server is unreachable (e.g. the network is down)
            scheduleReconnect();
            return;
        }

        if (res.status === 401) {
            // session expired: retrying will not help
            status = "disconnected";
            lastError = "Your session has expired. Please log in again.";
            return;
        }
        if (!res.ok) {
            // e.g. 503: the game server is asleep or restarting
            scheduleReconnect();
            return;
        }

        const { ticket, wsUrl } = await res.json();

        // the user may have left the page while we were waiting
        if (leaving) {
            return;
        }

        ws = new WebSocket(wsUrl);
        ws.onopen = () => {
            sendMsg("auth", { ticket });
        };
        ws.onmessage = (event) => {
            handleMessage(JSON.parse(event.data));
        };
        ws.onclose = (event) => {
            status = "disconnected";
            if (event.code === 4002) {
                // another tab took over this seat: do not fight it
                lastError = "This game is open in another tab.";
                return;
            }
            scheduleReconnect();
        };
    }

    $effect(() => {
        connect();
        return () => {
            leaving = true;
            clearTimeout(retryTimer);
            ws?.close();
            clearSequence();
        };
    });
    // ================= values derived from the room =================

    const me = $derived(data.user.id);
    const game = $derived(room.game);
    const isHost = $derived(room.hostId === me);
    const myTurn = $derived(room.status === "playing" && game?.currentTurnId === me);
    const totalDice = $derived(room.players.reduce((sum, p) => sum + (p.diceCount ?? 0), 0));
    const allConnected = $derived(room.players.every((p) => p.connected));
    const canStart = $derived(
        isHost && room.status === "waiting" && room.players.length >= MIN_PLAYERS && allConnected
    );
    const currentPlayer = $derived(
        room.status === "playing" ? room.players.find((p) => p.id === game.currentTurnId) : null
    );

    // first half of the players sit on the left, the rest on the right
    const half = $derived(Math.ceil(room.players.length / 2));
    const leftSeats = $derived(room.players.slice(0, half));
    const rightSeats = $derived(room.players.slice(half));

    const statusLabel = $derived(
        {
            connecting: "Connecting...",
            connected: "Online",
            reconnecting: "Connection lost - reconnecting...",
            disconnected: "Disconnected",
        }[status]
    );

    function nameOf(id) {
        if (id === me) return "You";
        const p = room.players.find((p) => p.id === id);
        return p ? p.email.split("@")[0] : "Someone";
    }

    function possessive(id) {
        return id === me ? "your" : `${nameOf(id)}'s`;
    }

    // ================= challenge animation sequence =================

    // null | "challenge" | "result" | "out" | "turn"
    let phase = $state(null);
    // the reveal currently being shown in the sequence
    let shown = $state(null);
    let timers = [];

    function clearSequence() {
        for (const t of timers) clearTimeout(t);
        timers = [];
    }

    function playRevealSequence(r) {
        // a new challenge interrupts any sequence that is still running
        clearSequence();
        shown = r;

        const steps = [
            ["challenge", 1200],
            ["result", 2800],
        ];
        const loserHand = r.hands.find((h) => h.id === r.loserId);
        if (loserHand && loserHand.dice.length === 1) {
            steps.push(["out", 1600]);
        }
        steps.push(["turn", 1600]);

        let at = 0;
        for (const [name, duration] of steps) {
            timers.push(setTimeout(() => (phase = name), at));
            at += duration;
        }
        timers.push(setTimeout(() => (phase = null), at));
    }

    // while revealing, every seat shows that player's dice
    const revealing = $derived(phase === "challenge" || phase === "result" || phase === "out");

    function handOf(id) {
        return shown?.hands.find((h) => h.id === id)?.dice ?? [];
    }

    function countsForBid(face) {
        return Boolean(shown) && (face === shown.bid.face || face === 1);
    }

    const loserIsOut = $derived(
        shown ? shown.hands.find((h) => h.id === shown.loserId)?.dice.length === 1 : false
    );

    // ================= bid controls =================

    let bidAmount = $state(1);
    let bidFace = $state(2);

    // Changes only when the bid on the table changes (not on presence updates)
    const bidKey = $derived(
        game ? `${game.round}-${game.previousBid?.face ?? 0}-${game.previousBid?.amount ?? 0}` : "none"
    );

    // When the table bid changes, preset the controls to the smallest legal raise
    $effect(() => {
        bidKey;
        untrack(() => {
            const prev = game?.previousBid;
            if (!prev) {
                bidAmount = 1;
                bidFace = 2;
            // } else if (prev.face < 6) {
            //     bidAmount = prev.amount;
            //     bidFace = prev.face + 1;
            // } else {
            //     bidAmount = prev.amount + 1;
            //     bidFace = 2;
            // }
            }else{
                bidAmount = prev.amount + 1;
                bidFace = prev.face;
            }
        });
    });

    const myBid = $derived({ face: Number(bidFace), amount: Number(bidAmount) });

    // Same rule the server uses, from the shared package
    const bidIsLegal = $derived(game ? liarsDice.isHigherBid(myBid, game.previousBid) : false);

    function act(type, payload) {
        lastError = null;
        sendMsg(type, payload);
    }

    function submitBid(event) {
        event.preventDefault();
        if (bidIsLegal) {
            act("bid", myBid);
        }
    }

    // ================= screen reader announcements =================

    const announcement = $derived.by(() => {
        if (phase && phase !== "turn" && shown) {
            const lose = shown.loserId === me ? "lose" : "loses";
            const out = loserIsOut ? ` ${nameOf(shown.loserId)} ${shown.loserId === me ? "are" : "is"} out.` : "";
            return (
                `${nameOf(shown.challengerId)} challenged ${possessive(shown.bidderId)} bid of ` +
                `${shown.bid.amount} ${shown.bid.face}s. The table had ${shown.matchingCount}. ` +
                `${nameOf(shown.loserId)} ${lose} a die.${out}`
            );
        }
        if (room.status === "finished") {
            return game.winnerId === me ? "You won the game!" : `${nameOf(game.winnerId)} won the game.`;
        }
        if (room.status !== "playing") return "";
        const bidText = game.previousBid
            ? `${nameOf(game.lastBidderId)} bid ${game.previousBid.amount} ${game.previousBid.face}s.`
            : "No bid yet.";
        const turnText = myTurn ? "Your turn." : `${nameOf(game.currentTurnId)}'s turn.`;
        return `Round ${game.round}. ${bidText} ${turnText}`;
    });

    // ================= share link =================

    let copied = $state(false);

    async function copyLink() {
        try {
            await navigator.clipboard.writeText(window.location.href);
            copied = true;
            setTimeout(() => (copied = false), 2000);
        } catch {
            lastError = "Could not copy the link. Share the room code instead.";
        }
    }
</script>

<p class="sr-only" aria-live="polite">{announcement}</p>

<!-- ============ header ============ -->
<header class="panel room-header">
    <div class="room-title">
        <h1>ROOM {room.id}</h1>
        {#if status !== "connected"}
        <p role="status">{statusLabel}</p>
        {/if}
    </div>
    {#if room.status === "waiting"}
        <div class="share">
            <p>Share the code <strong>{room.id}</strong> or the link with your friends.</p>
            <button type="button" onclick={copyLink}>{copied ? "Copied!" : "Copy link"}</button>
        </div>
    {/if}
</header>

{#if lastError}
    <p class="panel alert" role="alert">{lastError}</p>
{/if}

<div class="game-grid">
    <!-- ============ seats ============ -->
    <div class="seats">
        <ul class="seat-list left" aria-label="Players">
            {#each leftSeats as p (p.id)}
                {@render seat(p)}
            {/each}
        </ul>
        <ul class="seat-list right" aria-label="More players">
            {#each rightSeats as p (p.id)}
                {@render seat(p)}
            {/each}
        </ul>
    </div>

    <!-- ============ table ============ -->
    <section class="table" aria-label="Table">
        {#if room.status === "waiting"}
            <p class="table-label">WAITING FOR PLAYERS</p>
            <p class="table-big">{room.players.length} / {MIN_PLAYERS}+</p>
            <p>Everyone must be online to start.</p>
            {#if isHost}
                <button type="button" onclick={() => act("start")} disabled={!canStart}>Start game</button>
            {:else}
                <p>Waiting for {nameOf(room.hostId)} to start...</p>
            {/if}
        {:else if room.status === "playing" || phase}
            <p class="table-label">ROUND {game.round}</p>  
            <p class="table-label">{totalDice} DICE ON THE TABLE</p>
            {#if game.previousBid}
                <BidBadge face={game.previousBid.face} amount={game.previousBid.amount} size={64} />
                <p>bid by {nameOf(game.lastBidderId)}</p>
            {:else}
                <p class="table-big">NO BID YET</p>
            {/if}
            {#if room.status === "playing"}
                <p class="turn-line">
                    {myTurn ? "\u25B6 YOUR TURN" : `${nameOf(game.currentTurnId)}'s turn`}
                </p>
                {#if currentPlayer && !currentPlayer.connected}
                    <p>{nameOf(currentPlayer.id)} is away. The computer will play for them soon.</p>
                {/if}
            {/if}
        {:else}
            <p class="table-label">GAME OVER</p>
            <p class="table-big">
                {game.winnerId === me ? "YOU WIN!" : `${nameOf(game.winnerId).toUpperCase()} WINS!`}
            </p>
            <a class="table-link" href="/games/liarsDice">Back to the lobby</a>
        {/if}

        <!-- pop-up banners during a challenge -->
        {#if phase}
            <div class="banner-layer" aria-hidden="true">
                {#key phase}
                    <div class="banner banner-{phase}">
                        {#if phase === "challenge"}
                            <p class="banner-word">CHALLENGE!</p>
                        {:else if phase === "result"}
                            <p>{nameOf(shown.challengerId)} challenged {nameOf(shown.bidderId)}</p>
                            <p>
                                Table had
                                <BidBadge face={shown.bid.face} amount={shown.matchingCount} size={28} />
                                (bid was &times; {shown.bid.amount})
                            </p>
                            <p class="banner-word lose">
                                {nameOf(shown.loserId).toUpperCase()}
                                {shown.loserId === me ? "LOSE" : "LOSES"} 1 DIE!
                            </p>
                        {:else if phase === "out"}
                            <p class="banner-word">
                                {nameOf(shown.loserId).toUpperCase()}
                                {shown.loserId === me ? "ARE" : "IS"} OUT!
                            </p>
                        {:else if phase === "turn"}
                            {#if room.status === "finished"}
                                <p class="banner-word">GAME OVER</p>
                            {:else}
                                <p>ROUND {game.round}</p>
                                <p class="banner-word">
                                    {myTurn ? "YOUR TURN!" : `${nameOf(game.currentTurnId).toUpperCase()}'S TURN`}
                                </p>
                            {/if}
                        {/if}
                    </div>
                {/key}
            </div>
        {/if}
    </section>

    <!-- ============ your dice and controls ============ -->
    <div class="controls">
        {#if room.status === "playing"}
            <section class="panel">
                <h2>YOUR DICE</h2>
                {#if game.myDice.length === 0}
                    <p>You are out of dice. Watch the rest of the game!</p>
                {:else}
                    <ul class="dice-row" aria-label="Your dice">
                        {#each game.myDice as face, i (i)}
                            <li><PixelDie {face} size={56} label="Die showing {face}" /></li>
                        {/each}
                    </ul>
                {/if}
            </section>

            {#if myTurn}
                <section class="panel">
                    <h2>YOUR MOVE</h2>
                    <form class="bid-form" onsubmit={submitBid}>
                        <fieldset class="faces">
                            <legend>Face</legend>
                            {#each FACES as f (f)}
                                <label class="face-option">
                                    <input type="radio" name="face" value={f} bind:group={bidFace} />
                                    <PixelDie face={f} size={40} />
                                    <span class="sr-only">{f}</span>
                                </label>
                            {/each}
                        </fieldset>

                        <div class="amount">
                            <label for="bid-amount">How many</label>
                            <input id="bid-amount" type="number" min="1" bind:value={bidAmount} />
                        </div>

                        <p class="bid-preview">
                            Your bid: <BidBadge face={myBid.face} amount={myBid.amount} size={32} />
                        </p>
                        {#if !bidIsLegal}
                            <p class="hint">Raise the amount, or keep the amount and pick a higher face.</p>
                        {/if}

                        <div class="move-buttons">
                            <button type="submit" disabled={!bidIsLegal}>Bid</button>
                            <button
                                type="button"
                                class="liar"
                                onclick={() => act("challenge")}
                                disabled={!game.previousBid}
                            >
                                Liar!
                            </button>
                        </div>
                    </form>
                </section>
            {/if}
        {/if}

        {#if reveal && !phase}
            <details class="panel last-result">
                <summary>Last challenge</summary>
                <p>
                    {nameOf(reveal.challengerId)} challenged {possessive(reveal.bidderId)} bid of
                    <BidBadge face={reveal.bid.face} amount={reveal.bid.amount} size={24} />.
                    The table had
                    <BidBadge face={reveal.bid.face} amount={reveal.matchingCount} size={24} />.
                    {nameOf(reveal.loserId)} lost a die.
                </p>
            </details>
        {/if}
    </div>
</div>

<!-- one player's square, used for both the left and the right side -->
{#snippet seat(p)}
    {@const isTurn = room.status === "playing" && !revealing && game?.currentTurnId === p.id}
    {@const isLoser = revealing && shown?.loserId === p.id}
    <li class="seat" class:turn={isTurn} class:out={p.diceCount === 0 && !revealing} class:loser={isLoser}>
        <span class="seat-name">{p.email.split("@")[0]}</span>
        <span class="seat-tags">
            {#if p.id === me}<span class="tag">YOU</span>{/if}
            {#if p.id === room.hostId}<span class="tag">HOST</span>{/if}
        </span>
        <span class="presence" class:online={p.connected}>
            <span class="dot" aria-hidden="true"></span>
            {p.connected ? "Online" : room.status === "playing" ? "Away (AI)" : "Away"}
        </span>

        {#if revealing}
            <span class="seat-hand">
                {#each handOf(p.id) as face, i (i)}
                    <span class="mini" class:counts={countsForBid(face)}>
                        <PixelDie {face} size={20} label="{face}{countsForBid(face) ? ', counts' : ''}" />
                    </span>
                {/each}
            </span>
            {#if isLoser}
                <span class="minus-one" aria-hidden="true">-1</span>
            {/if}
        {:else if p.diceCount !== null}
            <span class="seat-dice">
                {p.diceCount === 0 ? "OUT" : `${p.diceCount} ${p.diceCount === 1 ? "die" : "dice"}`}
            </span>
        {/if}

        {#if isTurn}<span class="turn-tag">&#9654; TURN</span>{/if}
    </li>
{/snippet}

<style>
    .sr-only {
        position: absolute;
        width: 1px;
        height: 1px;
        padding: 0;
        margin: -1px;
        overflow: hidden;
        clip: rect(0 0 0 0);
        white-space: nowrap;
        border: 0;
    }

    h1 {
        font-size: clamp(1rem, 5vw, 1.6rem);
    }

    .room-header {
        width: min(100%, 1100px);
    }

    .room-title {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
    }

    .share {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.75rem;
        margin-top: 0.75rem;
    }

    .share p {
        flex: 1 1 200px;
        margin: 0;
    }

    .conn {
        margin: 0;
    }
    
    /* status dots: the text next to them always says the same thing */
    .dot {
        display: inline-block;
        width: 0.7rem;
        height: 0.7rem;
        margin-right: 0.35rem;
        border: 2px solid var(--ld-ink);
        background: #9a9a9a;
        vertical-align: middle;
    }

    .conn-connecting .dot,
    .conn-reconnecting .dot {
        background: var(--ld-yellow);
    }
    .presence.online .dot {
        background: #00a800;
    }

    .conn-connecting .dot {
        background: var(--ld-yellow);
    }

    .conn-disconnected .dot {
        background: var(--ld-red);
    }

    /* ================= layout ================= */

    /* phones: table, then controls, then the seats at the bottom */
    .game-grid {
        width: min(100%, 1100px);
        display: grid;
        gap: 1.25rem;
        grid-template-columns: minmax(0, 1fr);
        grid-template-areas:
            "table"
            "controls"
            "seats";
    }

    .table {
        grid-area: table;
    }

    .controls {
        grid-area: controls;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 1.25rem;
    }

    .seats {
        grid-area: seats;
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 0.75rem;
    }

    .seat-list {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 0.75rem;
    }

    /* computers: seats on the left and right of the table */
    @media (min-width: 900px) {
        .game-grid {
            grid-template-columns: 160px minmax(0, 1fr) 160px;
            grid-template-areas:
                "left table right"
                "left controls right";
            align-items: start;
        }

        .seats {
            display: contents;
        }

        .seat-list {
            flex-direction: column;
            flex-wrap: nowrap;
            align-items: stretch;
        }

        .seat-list.left {
            grid-area: left;
        }

        .seat-list.right {
            grid-area: right;
        }
    }

    /* ================= seats ================= */

    .seat {
        position: relative;
        width: 130px;
        min-height: 110px;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        gap: 0.15rem;
        padding: 0.5rem;
        color: var(--ld-ink);
        background: var(--ld-cream);
        border: 4px solid var(--ld-ink);
        box-shadow: 4px 4px 0 var(--ld-ink);
        font-size: 1.2rem;
    }

    @media (min-width: 900px) {
        .seat {
            width: 100%;
        }
    }

    .seat.turn {
        background: var(--ld-yellow);
    }

    .seat.out {
        opacity: 0.55;
    }

    .seat.loser {
        animation: shake 0.4s steps(4) 2;
    }

    .seat-name {
        font-weight: bold;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .seat-tags {
        display: flex;
        flex-wrap: wrap;
        gap: 0.25rem;
    }

    .seat-hand {
        display: flex;
        flex-wrap: wrap;
        gap: 2px;
        margin-top: 0.2rem;
    }

    .tag,
    .turn-tag {
        font-family: var(--ld-font-title);
        font-size: 0.5rem;
        padding: 0.15rem 0.3rem;
        color: #ffffff;
        background: var(--ld-ink);
        align-self: flex-start;
    }

    .minus-one {
        position: absolute;
        top: -14px;
        right: -10px;
        font-family: var(--ld-font-title);
        font-size: 0.8rem;
        padding: 0.2rem 0.35rem;
        color: #ffffff;
        background: var(--ld-red);
        border: 3px solid var(--ld-ink);
        animation: pop 0.45s cubic-bezier(0.2, 1.6, 0.4, 1) both;
    }

    .mini {
        padding: 1px;
        border: 2px solid transparent;
    }

    .mini.counts {
        border-color: var(--ld-ink);
        background: var(--ld-yellow);
    }

    /* ================= table ================= */

    .table {
        position: relative;
        min-height: 300px;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 0.6rem;
        padding: 1.5rem 1rem;
        text-align: center;
        color: #ffffff;
        background: #00783c;
        border: 6px solid var(--ld-ink);
        /* hard outer shadow + a wooden rim inside the border */
        box-shadow:
            6px 6px 0 var(--ld-ink),
            inset 0 0 0 6px #8b4a1c;
        overflow: hidden;
    }

    .table p {
        margin: 0;
        font-size:15px;
    }

    .table-label {
        font-family: var(--ld-font-title);
        font-size: 0.65rem;
        letter-spacing: 0.05em;
    }

    .table-big {
        font-family: var(--ld-font-title);
        font-size: clamp(1.1rem, 4vw, 1.8rem);
    }

    .turn-line {
        font-family: var(--ld-font-title);
        font-size: 0.85rem;
    }

    .table .table-link {
        color: #ffffff;
    }

    /* ================= pop-up banners ================= */

    .banner-layer {
        position: absolute;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 1rem;
        background: rgba(27, 27, 27, 0.6);
    }

    .banner {
        max-width: 92%;
        padding: 1rem 1.25rem;
        color: var(--ld-ink);
        background: var(--ld-cream);
        border: 4px solid var(--ld-ink);
        box-shadow: 6px 6px 0 var(--ld-ink);
        animation: pop 0.45s cubic-bezier(0.2, 1.6, 0.4, 1) both;
    }

    .banner p {
        margin: 0.3rem 0;
    }

    .banner-word {
        font-family: var(--ld-font-title);
        font-size: clamp(1rem, 4.5vw, 1.8rem);
        line-height: 1.3;
    }

    .banner-challenge {
        color: #ffffff;
        background: var(--ld-red);
    }

    .banner-out {
        color: #ffffff;
        background: var(--ld-ink);
        box-shadow: 6px 6px 0 var(--ld-red);
    }

    .banner .lose {
        color: var(--ld-link);
    }

    @keyframes pop {
        0% {
            transform: scale(0.2);
            opacity: 0;
        }
        70% {
            transform: scale(1.12);
            opacity: 1;
        }
        100% {
            transform: scale(1);
        }
    }

    @keyframes shake {
        0%,
        100% {
            translate: 0 0;
        }
        25% {
            translate: -4px 0;
        }
        75% {
            translate: 4px 0;
        }
    }

    /* ================= controls ================= */

    .controls .panel {
        width: 100%;
    }

    .dice-row {
        display: flex;
        flex-wrap: wrap;
        gap: 0.6rem;
        list-style: none;
        margin: 0;
        padding: 0;
    }

    .bid-form {
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
    }

    .faces {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
        border: 0;
        margin: 0;
        padding: 0;
    }

    .faces legend {
        font-family: var(--ld-font-title);
        font-size: 0.7rem;
        margin-bottom: 0.5rem;
    }

    /* the radio is hidden visually but still focusable and readable */
    .face-option input {
        position: absolute;
        opacity: 0;
        width: 1px;
        height: 1px;
    }

    .face-option {
        padding: 0.3rem;
        border: 4px solid transparent;
        cursor: pointer;
    }

    .face-option:has(input:checked) {
        border-color: var(--ld-ink);
        background: var(--ld-yellow);
    }

    .face-option:has(input:focus-visible) {
        outline: 4px dashed var(--ld-ink);
        outline-offset: 2px;
    }

    .amount {
        display: flex;
        align-items: center;
        gap: 0.75rem;
    }

    .amount input {
        width: 6ch;
    }

    .bid-preview {
        margin: 0;
    }

    .hint {
        font-size: 1.25rem;
        color: var(--ld-link);
    }

    .move-buttons {
        display: flex;
        flex-wrap: wrap;
        gap: 1rem;
    }

    .liar {
        background: var(--ld-ink);
    }
</style>