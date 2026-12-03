// Drives wicket-mcp through a real MCP client over stdio, against the live site and BNB Chain (read-only;
// wicket_make_list makes a throwaway list, which stores nothing). SITE=http://localhost:3131 to test a local app.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { fileURLToPath } from "node:url";
const SITE = process.env.SITE || "https://getwicket.vercel.app";
const FOUNDING = "MXwyOWw2Y298MHwwfGpybmZjd3UzfFdpY2tldCBmb3VuZGluZyBodW1hbnM";
const FOUNDING_ROOM = "0x2e164d70";
let fails = 0;
const check = (n, ok, d = "") => { if (!ok) fails++; console.log((ok ? "PASS" : "FAIL") + "  " + n + (d ? "  · " + d : "")); };
const c = new Client({ name: "wicket-smoke", version: "0.0.0" });
await c.connect(new StdioClientTransport({ command: process.execPath, args: [fileURLToPath(new URL("../index.mjs", import.meta.url))], env: { PATH: process.env.PATH, WICKET_SITE: SITE } }));
const call = async (name, args = {}) => { const r = await c.callTool({ name, arguments: args }); return { err: !!r.isError, text: r.content[0].text, s: r.structuredContent ?? {} }; };

const { tools } = await c.listTools();
const names = tools.map((t) => t.name);
check("lists all seven tools", ["wicket_check", "wicket_make_list", "wicket_list", "wicket_ticket", "wicket_seat", "wicket_member", "wicket_stats"].every((n) => names.includes(n)), names.join(", "));

const ready = await call("wicket_check", { who: "dopewilly.ai" });
check("setup check: a real Agent ID with gas is ready", !ready.err && ready.s.ready === true && ready.s.checks.length === 5, ready.text.split("\n")[0]);
const zh = await call("wicket_check", { who: "dopewilly.ai", lang: "zh" });
check("setup check answers in Chinese", /[一-鿿]/.test(zh.s.checks?.[0]?.label ?? ""), zh.s.checks?.[0]?.label);
const nobody = await call("wicket_check", { who: "zz-no-such-agent-id-zz.ai" });
check("an unknown name stops at the first check", nobody.s.ready === false && nobody.s.checks[0].ok === false, nobody.s.checks?.[0]?.label);
const onList = await call("wicket_check", { who: "dopewilly.ai", list: `${SITE}/l/${FOUNDING}` });
check("list check: already on the founding list", onList.s.ready === false && /already on this list/i.test(onList.text), onList.text.split("\n").find((l) => l.startsWith("✕")));

const list = await call("wicket_list", { list: `${SITE}/l/${FOUNDING}` });
check("reads the founding list", !list.err && list.s.onList >= 1 && list.s.room.startsWith(FOUNDING_ROOM), list.text.split("\n").slice(0, 2).join(" | "));

const ticket = await call("wicket_ticket", { list: FOUNDING, label: "@smoke_test" });
check("ticket: the call targets Wicket with value 0", !ticket.err && ticket.s.to === "0xf455725efd0DfcD4FbBf97CD756850e2168E4A10" && ticket.s.value === "0" && /^0x[0-9a-f]+$/.test(ticket.s.inputData), ticket.s.inputData?.slice(0, 20));
check("ticket: says how to send it and to preview first", /baw contract-call preview/.test(ticket.text) && /confirm/.test(ticket.text));

const member = await call("wicket_member", { who: "dopewilly.ai", room: FOUNDING });
check("on-chain: dopewilly.ai holds an Agent ID and is a member of the founding list", member.s.isAgent === true && member.s.isMember === true, member.text.replace(/\n/g, " | "));
const stranger = await call("wicket_member", { who: "0x000000000000000000000000000000000000dEaD", room: FOUNDING });
check("on-chain: a random wallet is neither", stranger.s.isAgent === false && stranger.s.isMember === false);

const stats = await call("wicket_stats");
check("stats come from the contract", !stats.err && stats.s.humans >= 1 && stats.s.totalSeats >= 2, stats.text.split(".")[0]);

const made = await call("wicket_make_list", { title: "wicket-mcp smoke test", closes_in_hours: 24, winners: 1 });
check("makes a list with a closing time and a draw", !made.err && made.s.url?.startsWith(`${SITE}/l/`) && made.s.winners === 1, made.s.url?.slice(0, 60));
const badLink = await call("wicket_list", { list: "https://example.com/not-a-list!" });
check("a bad list link is a clear error", badLink.err && /isn't a Wicket list/.test(badLink.text));
const badSeat = await call("wicket_seat", { link: `${SITE}/v/tmzzzz.zz.zz.zz.zzzzzzzzzzzzzzzzzzzzzz` });
check("a forged verify link is refused", badSeat.err, badSeat.text.slice(0, 80));

await c.close();
console.log("\n" + (fails ? fails + " FAILED" : "ALL PASSED"));
process.exit(fails ? 1 : 0);
