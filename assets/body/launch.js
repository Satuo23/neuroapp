// Leave the code in the fragment and resolve future relative URLs at the arcade root.
history.replaceState(null, "", "/" + (location.hash || "#/body"));
await globalThis.NeuroforgeAccounts.ready;
await import("../modules/app.js?launch=body");
