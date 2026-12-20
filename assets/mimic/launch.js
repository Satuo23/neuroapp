history.replaceState(null,"","/"+(location.hash||"#/mimic"));
await globalThis.NeuroforgeAccounts.ready;
await import("../modules/app.js?launch=mimic");
