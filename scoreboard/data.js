/* La Heista '27 — asset game seed.
   Six teams, six rounds, one compounding asset sheet. Replace via the control room. */
window.LH_SEED = {
  version: 6,
  config: {
    fest: "La Heista",
    edition: "'27",
    subtitle: "Management Fest · Live Asset Standings",
    currency: "₹",
    defaultAsset: 1000000,
    purchaseMinutes: 5,
    swapMinutes: 3,
    rulesPdfUrl: "",
    demo: true,
    refreshSeconds: 30,
    ticker: [
      "Six teams. Six rounds. One asset sheet.",
      "Crises cut, hikes lift — every round compounds on the last.",
      "Round 06 opens the mystery boxes: ×2 can flip the board, ÷2 can bury it."
    ]
  },

  teams: [
    { id: "t-01", name: "Team Alpha", short: "ALP", color: "#e2606b", establishment: "Hospital",       startAsset: 1000000, asset: 977500 },
    { id: "t-02", name: "Team Blaze", short: "BLZ", color: "#e0a458", establishment: "Air Force",      startAsset: 1000000, asset: 1100000 },
    { id: "t-03", name: "Team Nova",  short: "NOV", color: "#7fb069", establishment: "Police Station", startAsset: 1000000, asset: 850000 },
    { id: "t-04", name: "Team Ace",   short: "ACE", color: "#6fa8dc", establishment: "Hotel & Restaurant", startAsset: 1000000, asset: 1200000 },
    { id: "t-05", name: "Team Spark", short: "SPK", color: "#f4d35e", establishment: "Garage",         startAsset: 1000000, asset: 800000 },
    { id: "t-06", name: "Team Storm", short: "STM", color: "#9db4c0", establishment: "",               startAsset: 1000000, asset: 1000000 }
  ],

  rounds: [
    {
      id: "r1", number: 1, title: "Buy Round", type: "buy", status: "completed", demoMinsAgo: 210,
      situations: [
        { id: "s1-1", establishment: "Hospital",    title: "Medical Supply Shortage", impact: -15, kind: "crisis" },
        { id: "s1-2", establishment: "Air Force",   title: "New Defence Contract",    impact: 10,  kind: "hike" }
      ]
    },
    {
      id: "r2", number: 2, title: "Swap Round", type: "swap", status: "completed", demoMinsAgo: 150,
      situations: [
        { id: "s2-1", establishment: "Police Station",      title: "Security System Failure",  impact: -15, kind: "crisis" },
        { id: "s2-2", establishment: "Hotel & Restaurant",  title: "Tourism Development",      impact: 20,  kind: "hike" }
      ]
    },
    {
      id: "r3", number: 3, title: "Re-Buy Round", type: "rebuy", status: "completed", demoMinsAgo: 75,
      situations: [
        { id: "s3-1", establishment: "Garage",   title: "Major Equipment Breakdown", impact: -20, kind: "crisis" },
        { id: "s3-2", establishment: "Hospital", title: "New Medical Technology",    impact: 15,  kind: "hike" }
      ]
    },
    {
      id: "r4", number: 4, title: "Swap Round", type: "swap", status: "live",
      situations: [
        { id: "s4-1", establishment: "Air Force", title: "International Defence Support", impact: 15, kind: "hike" },
        { id: "s4-2", establishment: "Garage",    title: "New Business Partnership",      impact: 10, kind: "hike" }
      ]
    },
    {
      id: "r5", number: 5, title: "Sell Round", type: "sell", status: "upcoming",
      situations: [
        { id: "s5-1", establishment: "Hotel & Restaurant", title: "Food Safety Issue",           impact: -20, kind: "crisis" },
        { id: "s5-2", establishment: "Police Station",     title: "Government Security Grant",   impact: 15,  kind: "hike" }
      ]
    },
    {
      id: "r6", number: 6, title: "Mystery Box Challenge", type: "mystery", status: "upcoming",
      situations: []
    }
  ],

  acts: [
    {
      id: "a1", number: 1, kicker: "Act One", title: "The Buy",
      rounds: ["r1", "r2"], purchaseRound: "r1", swapRound: "r2",
      description: "Six establishments enter the room. The first bids set the tone. Buy carefully — the swap window moves the board before the first crisis lands."
    },
    {
      id: "a2", number: 2, kicker: "Act Two", title: "The Re-Buy",
      rounds: ["r3", "r4"], purchaseRound: "r3", swapRound: "r4",
      description: "Second chances cost more. Re-buy into the room, then swap smart before the market turns again."
    },
    {
      id: "a3", number: 3, kicker: "Act Three", title: "The Sell",
      rounds: ["r5"], purchaseRound: "r5", swapRound: null,
      description: "The last window. Sell high, hold your nerve, and survive the final crisis before the boxes open."
    }
  ],

  boxes: [
    { id: "A", title: "Lucky Bonus",        impact: 25,  factor: null, kind: "hike" },
    { id: "B", title: "Financial Crisis",   impact: -20, factor: null, kind: "crisis" },
    { id: "C", title: "Golden Opportunity", impact: 30,  factor: null, kind: "hike" },
    { id: "D", title: "Emergency Repair",   impact: -15, factor: null, kind: "crisis" },
    { id: "E", title: "Double Asset Value", impact: 0,   factor: 2,    kind: "hike" },
    { id: "F", title: "Asset Value Cut",    impact: 0,   factor: 0.5,  kind: "crisis" }
  ],

  ledger: [
    { id: "l-01", roundId: "r1", roundNumber: 1, teamId: "t-01", label: "Medical Supply Shortage", percent: -15, factor: null, before: 1000000, after: 850000,  at: "" },
    { id: "l-02", roundId: "r1", roundNumber: 1, teamId: "t-02", label: "New Defence Contract",    percent: 10,  factor: null, before: 1000000, after: 1100000, at: "" },
    { id: "l-03", roundId: "r2", roundNumber: 2, teamId: "t-03", label: "Security System Failure", percent: -15, factor: null, before: 1000000, after: 850000,  at: "" },
    { id: "l-04", roundId: "r2", roundNumber: 2, teamId: "t-04", label: "Tourism Development",     percent: 20,  factor: null, before: 1000000, after: 1200000, at: "" },
    { id: "l-05", roundId: "r3", roundNumber: 3, teamId: "t-05", label: "Major Equipment Breakdown", percent: -20, factor: null, before: 1000000, after: 800000, at: "" },
    { id: "l-06", roundId: "r3", roundNumber: 3, teamId: "t-01", label: "New Medical Technology",  percent: 15,  factor: null, before: 850000,  after: 977500, at: "" }
  ],

  boxAssignments: { "t-01": "A", "t-02": "C", "t-03": "B", "t-04": "E", "t-05": "D", "t-06": "F" },
  mysteryRevealed: {},
  appliedRounds: { r1: "", r2: "", r3: "" },
  prevRanks: { "t-04": 1, "t-02": 2, "t-06": 3, "t-01": 4, "t-03": 5, "t-05": 6 }
};
