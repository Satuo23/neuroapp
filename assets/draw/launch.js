history.replaceState(null,"","/"+(location.hash||"#/draw"));
await globalThis.NeuroforgeAccounts.ready;
await import("../modules/app.js?launch=draw");
