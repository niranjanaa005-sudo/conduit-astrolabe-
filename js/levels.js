// Three-level progression definitions for Conduit Astrolabe.
// Directions: 0 = North (up), 1 = East (right), 2 = South (down), 3 = West (left).
// Each ring has conduit ports (directions it connects through) and an initial rotation (0..3).

const LEVELS = [
  {
    id: 1,
    name: "Solar Alignment",
    targets: [0, 2], // North & South outer nodes
    cells: [
      { ring: 0, dir: 1 },
      { ring: 1, dir: 2 },
      { ring: 1, dir: 3 }
    ],
    polarityBlocks: [
      { ring: 0, dir: 3, type: "pos-s1" },
      { ring: 1, dir: 1, type: "pos-s2" },
      { ring: 1, dir: 0, type: "neg-s1" }
    ],
    rings: [
      { radius: 75, ports: [0, 2], rotation: 1 },
      { radius: 135, ports: [0, 2], rotation: 3 }
    ]
  },
  {
    id: 2,
    name: "Lunar Resonance",
    targets: [0, 1, 2], // North, East, South
    cells: [
      { ring: 0, dir: 2 },
      { ring: 1, dir: 1 },
      { ring: 2, dir: 3 }
    ],
    polarityBlocks: [
      { ring: 0, dir: 0, type: "pos-s1" },
      { ring: 1, dir: 3, type: "pos-s2" },
      { ring: 2, dir: 0, type: "neg-s1" }
    ],
    rings: [
      { radius: 65, ports: [0, 1, 2], rotation: 2 },
      { radius: 115, ports: [0, 1, 2], rotation: 1 },
      { radius: 165, ports: [0, 1, 2], rotation: 3 }
    ]
  },
  {
    id: 3,
    name: "Astral Convergence",
    requiredBridges: 2,
    targets: [0, 1, 2, 3], // All 4 cardinal nodes
    cells: [
      { ring: 1, dir: 1 },
      { ring: 2, dir: 2 },
      { ring: 3, dir: 3 }
    ],
    polarityBlocks: [
      { ring: 0, dir: 2, type: "pos-s1" },
      { ring: 2, dir: 0, type: "pos-s2" },
      { ring: 3, dir: 1, type: "neg-s1" },
      { ring: 3, dir: 3, type: "pos-s1" }
    ],
    obstacles: [
      { ring: 1, dir: 3 },
      { ring: 2, dir: 1 }
    ],
    rings: [
      { radius: 55, ports: [0, 1, 2, 3], rotation: 0 },
      { radius: 100, ports: [0, 1, 2], rotation: 2 },
      { radius: 145, ports: [0, 2, 3], rotation: 1 },
      { radius: 190, ports: [0, 1, 2, 3], rotation: 3 }
    ]
  }
];
