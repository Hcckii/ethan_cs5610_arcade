<script>
    let { children } = $props();
</script>

<svelte:head>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
    <link
        href="https://fonts.googleapis.com/css2?family=Press+Start+2P&family=VT323&display=swap"
        rel="stylesheet"
    />
</svelte:head>

<div class="ld-page">
    <main class="ld-main">
        {@render children()}
    </main>
    <footer>
        <p>&copy; 2026 Chang Chi (Ethan) Hua</p>
    </footer>
    <div class="ground" aria-hidden="true"></div>
</div>

<style>
    .ld-page {
        /* palette */
        --ld-sky: #3c64e8;
        --ld-ink: #1b1b1b;
        --ld-cream: #fcefc8;
        --ld-red: #d82800;
        --ld-link: #a81000;
        --ld-yellow: #f8b800;
        --ld-brick: #c84c0c;
        --ld-tan: #f0d098;
        --ld-die: #fffaf0;
        --ld-die-shade: #d8c8a8;
        /* type */
        --ld-font-title: "Press Start 2P", monospace;
        --ld-font-body: "VT323", monospace;

        display: flex;
        flex-direction: column;
        width: 100%;
        min-height: 100dvh;
        align-self: stretch;
        box-sizing: border-box;
        background-color: var(--ld-sky);
        color: #ffffff;
        font-family: var(--ld-font-body);
    }

    .ld-main {
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 1.5rem;
        padding: 1.5rem 1rem 2rem;
        box-sizing: border-box;
    }

    footer {
        text-align: center;
        padding: 0.5rem 1rem 1rem;
    }

    footer p {
        margin: 0;
        color: #ffffff;
        font-size: 1.3rem;
    }

    /* checkered ground strip along the bottom */
    .ground {
        height: 40px;
        border-top: 4px solid var(--ld-ink);
        background: repeating-conic-gradient(var(--ld-brick) 0 25%, var(--ld-tan) 0 50%) 0 0 / 20px 20px;
    }

    /* ---------- shared theme for every Liar's Dice page ---------- */

    .ld-page :global(h1),
    .ld-page :global(h2),
    .ld-page :global(h3) {
        font-family: var(--ld-font-title);
        line-height: 1.3;
        margin: 0;
    }

    .ld-page :global(h2) {
        font-size: clamp(0.85rem, 2.5vw, 1rem);
        margin-bottom: 0.75rem;
    }

    .ld-page :global(p) {
        font-size: 1.45rem;
        line-height: 1.15;
        margin: 0 0 0.5rem;
    }

    /* cream "block" panel with a hard shadow */
    .ld-page :global(.panel) {
        width: min(100%, 720px);
        box-sizing: border-box;
        padding: 1.25rem;
        color: var(--ld-ink);
        background: var(--ld-cream);
        border: 4px solid var(--ld-ink);
        box-shadow: 6px 6px 0 var(--ld-ink);
    }

    .ld-page :global(.panel.alert) {
        border-color: var(--ld-red);
        box-shadow: 6px 6px 0 var(--ld-red);
    }

    .ld-page :global(a) {
        color: var(--ld-link);
        font-weight: bold;
    }

    .ld-page :global(button) {
        font-family: var(--ld-font-title);
        font-size: 0.8rem;
        text-transform: uppercase;
        padding: 0.9rem 1.1rem;
        color: #ffffff;
        background: var(--ld-red);
        border: 4px solid var(--ld-ink);
        box-shadow: 4px 4px 0 var(--ld-ink);
        cursor: pointer;
    }

    .ld-page :global(button:hover:not(:disabled)) {
        color: var(--ld-ink);
        background: var(--ld-yellow);
    }

    /* "pressed" look: the button drops into its own shadow */
    .ld-page :global(button:active:not(:disabled)) {
        transform: translate(4px, 4px);
        box-shadow: none;
    }

    .ld-page :global(button:disabled) {
        opacity: 0.6;
        cursor: not-allowed;
    }

    .ld-page :global(:focus-visible) {
        outline: 4px dashed var(--ld-ink);
        outline-offset: 3px;
    }

    .ld-page :global(label) {
        font-family: var(--ld-font-title);
        font-size: 0.7rem;
    }

    .ld-page :global(input) {
        font-family: var(--ld-font-body);
        font-size: 1.6rem;
        padding: 0.35rem 0.6rem;
        color: var(--ld-ink);
        background: #ffffff;
        border: 4px solid var(--ld-ink);
        box-sizing: border-box;
    }

    @media (prefers-reduced-motion: reduce) {
        .ld-page :global(*) {
            animation: none !important;
            transition: none !important;
        }
    }
</style>