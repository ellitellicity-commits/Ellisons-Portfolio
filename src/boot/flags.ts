// The 2D house is the front door (owner, 2026-12-14: "The Loading screen still goes to the MOCKUP,
// which SHOULDN'T be one here" and "2D will be 100% finished"). Every visitor lands in the house;
// the plain view stays underneath for no-JS visitors, crawlers and the failure card, with no toggle
// to it (#40). ?view=plain still reaches it on preview and dev builds, for tests and checking.
export const HOUSE_SHIPPED = true;

// The 3D room (Step 5, #80) is for every visitor on a computer (owner, 2026-12-23: "I don't see why we
// should wait"). false: "See it in 3D" is offered only on preview and dev builds (html[data-preview]).
export const ROOM3D_SHIPPED = true;
