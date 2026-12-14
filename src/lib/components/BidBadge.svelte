<!--
  BidBadge: shows a bid as [die face] × amount
  face:   2–6
  amount: how many dice
  size:   die size in px
-->
<script>
    import PixelDie from "./PixelDie.svelte";

    let { face, amount, size = 40 } = $props();
</script>

<span
    class="bid-badge"
    role="img"
    aria-label="{amount} {amount === 1 ? 'die' : 'dice'} showing {face}"
>
    <PixelDie {face} {size} />
    <span class="times" aria-hidden="true">× {amount}</span>
</span>

<style>
    .bid-badge {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        vertical-align: middle;
    }

    .times {
        font-family: var(--ld-font-title, monospace);
        font-size: 1.1rem;
        white-space: nowrap;
    }
</style>