// Give shared links a fresh router even if a previous edition is still open.
history.replaceState(null,"","/"+(location.hash || "#/heist"));
await globalThis.NeuroforgeAccounts.ready;
await import("../modules/app.js?launch=heist");
