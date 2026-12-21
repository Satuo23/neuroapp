history.replaceState(null,"","/"+(location.hash||"#/other"));
await globalThis.NeuroforgeAccounts.ready;
await import("../modules/app.js?launch=other");
