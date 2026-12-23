// The parts gallery's working demos. Astro islands need inline scripts, which the host's
// policy blocks, so the demos mount from a bundled file instead.
void import("../components/PartsLive").then(({ mountLiveDemos }) => mountLiveDemos());
