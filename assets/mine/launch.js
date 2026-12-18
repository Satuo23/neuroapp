history.replaceState(null,"","/"+(location.hash||"#/mine"));
await globalThis.NeuroforgeAccounts.ready;
await import("../modules/app.js?launch=mine");
