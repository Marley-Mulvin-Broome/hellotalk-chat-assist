<script lang="ts">
  import Settings from '../../lib/Settings.svelte'
  import '../../assets/tailwind.css'
</script>

<main class="min-w-[400px] min-h-[500px] bg-white">
  <header class="bg-gradient-to-r from-blue-500 to-blue-600 text-white p-4">
    <h1 class="text-lg font-semibold">HelloTalk Assistant</h1>
    <p class="text-sm text-blue-100">AI-powered chat suggestions</p>
  </header>
  
  <Settings />
</main>

<style>
  :global(body) {
    margin: 0;
    padding: 0;
  }
</style>
