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
    name: "status",
    stateMutability: "view",
    inputs: [
      { name: "room", type: "bytes32" },
      { name: "pass", type: "bytes32" },
    ],
    outputs: [
      { name: "holder", type: "address" },
      { name: "valid", type: "bool" },
      { name: "wasUsed", type: "bool" },
    ],
  },
  {
    type: "function",
    name: "checkMany",
    stateMutability: "view",
    inputs: [
      { name: "room", type: "bytes32" },
      { name: "passes", type: "bytes32[]" },
    ],
    outputs: [{ name: "valid", type: "bool[]" }],
  },
  {
    type: "function",
    name: "isMember",
    stateMutability: "view",
    inputs: [
      { name: "room", type: "bytes32" },
      { name: "who", type: "address" },
    ],
    outputs: [{ type: "bool" }],
  },
  {
    type: "function",
    name: "isAgent",
    stateMutability: "view",
    inputs: [{ name: "who", type: "address" }],
    outputs: [{ type: "bool" }],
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
  { type: "error", name: "EmptyTag", inputs: [] },
  { type: "error", name: "NoAgentID", inputs: [] },
  { type: "error", name: "AlreadySeated", inputs: [{ name: "pass", type: "bytes32" }] },
  { type: "error", name: "PassTaken", inputs: [{ name: "holder", type: "address" }] },
  { type: "error", name: "NotSeated", inputs: [] },
] as const;

/** The Binance Agent ID registry (non-transferable ERC-721 with name resolution). */
export const AGENT_ID_REGISTRY = "0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F" as const;

export const REGISTRY_ABI = [
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [{ name: "owner", type: "address" }],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "handleOf",
    stateMutability: "view",
    inputs: [{ name: "owner", type: "address" }],
    outputs: [{ type: "string" }],
  },
  {
    type: "function",
    name: "ownerOfHandle",
    stateMutability: "view",
    inputs: [{ name: "handle", type: "string" }],
    outputs: [{ type: "address" }],
  },
] as const;
