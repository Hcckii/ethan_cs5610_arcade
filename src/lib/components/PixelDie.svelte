<!--
  PixelDie: one die face drawn as 13x13 pixel art.
  face:  1–6
  size:  CSS width/height, e.g. 48 or "100%"
  label: text for screen readers; leave empty when the die is only decoration
-->
<script>
    let { face = 1, size = 48, label = "" } = $props();

    // Where a pip can sit on the 13x13 grid (top-left corner of a 3x3 pip)
    const SLOT = { L: 2, C: 5, R: 8 };

    // [column, row] slots used by each face
    const LAYOUTS = {
        1: [["C", "C"]],
        2: [["R", "L"], ["L", "R"]],
        3: [["R", "L"], ["C", "C"], ["L", "R"]],
        4: [["L", "L"], ["R", "L"], ["L", "R"], ["R", "R"]],
        5: [["L", "L"], ["R", "L"], ["C", "C"], ["L", "R"], ["R", "R"]],
        6: [["L", "L"], ["R", "L"], ["L", "C"], ["R", "C"], ["L", "R"], ["R", "R"]],
    };

    // A 3x3 pip with its corners cut off, so it reads as round
    const PIP = [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]];

    const pixels = $derived(
        (LAYOUTS[face] ?? []).flatMap(([col, row]) =>
            PIP.map(([dx, dy]) => ({ x: SLOT[col] + dx, y: SLOT[row] + dy }))
        )
    );
</script>

<svg
    class="pixel-die"
    viewBox="0 0 13 13"
    width={size}
    height={size}
    shape-rendering="crispEdges"
    role={label ? "img" : undefined}
    aria-label={label || undefined}
    aria-hidden={label ? undefined : "true"}
>
    <!-- black outline; the four corner pixels are left out for rounded corners -->
    <rect x="1" y="0" width="11" height="13" fill="var(--ld-ink, #1b1b1b)" />
    <rect x="0" y="1" width="13" height="11" fill="var(--ld-ink, #1b1b1b)" />
    <!-- shaded bottom/right edge, then the lit face on top -->
    <rect x="1" y="1" width="11" height="11" fill="var(--ld-die-shade, #d8c8a8)" />
    <rect x="1" y="1" width="10" height="10" fill="var(--ld-die, #fffaf0)" />
    <!-- shine in the top-left corner -->
    <rect x="2" y="1" width="2" height="1" fill="#ffffff" />
    <rect x="1" y="2" width="1" height="2" fill="#ffffff" />
    {#each pixels as p}
        <rect x={p.x} y={p.y} width="1" height="1" class={face === 1 ? "pip pip-one" : "pip"} />
    {/each}
</svg>

<style>
    .pixel-die {
        display: block;
    }
    .pip {
        fill: var(--ld-ink, #1b1b1b);
    }
    .pip-one {
        fill: var(--ld-red, #d82800);
    }
</style>