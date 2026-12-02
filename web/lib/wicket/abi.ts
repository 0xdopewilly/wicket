export const WICKET_ABI = [
  {
    type: "function",
    name: "enter",
    stateMutability: "nonpayable",
    inputs: [
      { name: "room", type: "bytes32" },
      { name: "pass", type: "bytes32" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "leave",
    stateMutability: "nonpayable",
    inputs: [{ name: "room", type: "bytes32" }],
    outputs: [],
  },
  {
    type: "function",
    name: "check",
    stateMutability: "view",
    inputs: [
      { name: "room", type: "bytes32" },
      { name: "pass", type: "bytes32" },
    ],
    outputs: [
      { name: "holder", type: "address" },
      { name: "valid", type: "bool" },
    ],
  },
  {
    type: "function",
    name: "seats",
    stateMutability: "view",
    inputs: [{ name: "room", type: "bytes32" }],
    outputs: [{ name: "count", type: "uint256" }],
  },
  { type: "function", name: "humans", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "totalSeats", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  {
    type: "event",
    name: "Entered",
    inputs: [
      { name: "room", type: "bytes32", indexed: true },
      { name: "holder", type: "address", indexed: true },
      { name: "pass", type: "bytes32", indexed: false },
    ],
  },
  {
    type: "event",
    name: "Left",
    inputs: [
      { name: "room", type: "bytes32", indexed: true },
      { name: "holder", type: "address", indexed: true },
      { name: "pass", type: "bytes32", indexed: false },
    ],
  },
] as const;
