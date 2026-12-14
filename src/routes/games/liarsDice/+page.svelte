<script>
    import { enhance } from "$app/forms";
    import { navigating } from "$app/state";
    import PixelDie from "#lib/components/PixelDie.svelte";

    let { data, form } = $props();
    let pending = $state(null);

    function track(name) {
        return () => {
            pending = name;
            return async ({ update }) => {
                await update();
                pending = null;
            };
        };
    }
</script>

<header class="title-card">
    <span class="die die-left" aria-hidden="true"><PixelDie face={1} size="100%" /></span>
    <h1>LIAR'S<br />DICE</h1>
    <span class="die die-right" aria-hidden="true"><PixelDie face={6} size="100%" /></span>
</header>

<section class="panel">
    <h2>HOW TO PLAY</h2>
    <p>
        Everyone rolls five dice in secret. Take turns bidding on how many dice of one face
        are on the whole table, or call the last bid a lie.
    </p>
    <p>Ones are wild. Lose a challenge and you lose a die. Last player with dice wins!</p>
</section>

{#if navigating.to}
    <p role="status">Loading...</p>
{/if}

{#if !data.user}
    <section class="panel">
        <p>Log in to create or join a room.</p>
        <p><a href="/login">Log in</a> or <a href="/register">Register</a></p>
    </section>
{:else}
    {#if form?.error}
        <p class="panel alert" role="alert">{form.error}</p>
    {/if}

    <div class="actions">
        <section class="panel">
            <h2>NEW ROOM</h2>
            <p>Create a room, then share the code with 2 to 5 friends.</p>
            <form method="POST" action="?/create" use:enhance={track("create")}>
                <button type="submit" disabled={pending !== null}>
                    {pending === "create" ? "Creating..." : "Create room"}
                </button>
            </form>
        </section>

        <section class="panel">
            <h2>JOIN ROOM</h2>
            <form method="POST" action="?/join" class="join-form" use:enhance={track("join")}>
                <label for="room-code">Room code</label>
                <input
                    id="room-code"
                    name="code"
                    autocomplete="off"
                    spellcheck="false"
                    maxlength="6"
                    placeholder="A3F9C2"
                />
                <button type="submit" disabled={pending !== null}>
                    {pending === "join" ? "Joining..." : "Join"}
                </button>
            </form>
        </section>
    </div>
{/if}

<style>
    .title-card {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: clamp(0.75rem, 3vw, 1.5rem);
        margin-top: 0.5rem;
    }

    h1 {
        font-size: clamp(1.5rem, 7vw, 3rem);
        text-align: center;
        letter-spacing: 0.05em;
        color: #ffffff;
        text-shadow: 4px 4px 0 var(--ld-ink);
    }

    .die {
        display: block;
        width: clamp(48px, 14vw, 96px);
        filter: drop-shadow(4px 4px 0 var(--ld-ink));
    }

    /* little hops, two frames each, like an old sprite */
    .die-left {
        rotate: -12deg;
        animation: hop 1.2s steps(2) infinite;
    }

    .die-right {
        rotate: 10deg;
        animation: hop 1.2s steps(2) infinite 0.6s;
    }

    @keyframes hop {
        50% {
            translate: 0 -8px;
        }
    }

    .actions {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
        gap: 1.5rem;
        width: min(100%, 720px);
    }

    .actions .panel {
        width: 100%;
    }

    .join-form {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.75rem;
    }

    .join-form label {
        flex-basis: 100%;
    }

    .join-form input {
        flex: 1 1 8ch;
        min-width: 0;
        text-transform: uppercase;
        letter-spacing: 0.15em;
    }
</style>