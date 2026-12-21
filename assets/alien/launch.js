history.replaceState(null,"","/"+(location.hash||"#/alien"));
await globalThis.NeuroforgeAccounts.ready;
await import("../modules/app.js?launch=alien");
