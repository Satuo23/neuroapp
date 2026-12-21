history.replaceState(null,"","/"+(location.hash||"#/omega"));
await globalThis.NeuroforgeAccounts.ready;
await import("../modules/app.js?launch=omega");
