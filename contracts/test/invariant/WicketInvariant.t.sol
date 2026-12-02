// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {Wicket, IAgentID} from "../../src/Wicket.sol";
import {MockAgentID} from "../mocks/MockAgentID.sol";

/// Drives random enter / leave / Agent ID loss / re-claim sequences over a small world
/// (5 wallets, 2 rooms, 4 passes) so collisions happen often.
contract Handler is Test {
    Wicket public w;
    MockAgentID public reg;
    address[] public actors;
    bytes32[2] public rooms = [keccak256("r0"), keccak256("r1")];
    bytes32[4] public passes = [keccak256("p0"), keccak256("p1"), keccak256("p2"), keccak256("p3")];

    constructor(Wicket w_, MockAgentID reg_) {
        w = w_;
        reg = reg_;
        for (uint256 i; i < 5; ++i) {
            address a = makeAddr(string.concat("actor", vm.toString(i)));
            actors.push(a);
            reg.claim(a, string.concat("h", vm.toString(i)));
        }
    }

    function actorCount() external view returns (uint256) {
        return actors.length;
    }

    uint256 public entered;
    uint256 public takeovers;
    uint256 public left;

    function enter(uint256 a, uint256 r, uint256 p) external {
        bytes32 room = rooms[r % 2];
        bytes32 pass = passes[p % 4];
        address before = w.holderOf(room, pass);
        vm.prank(actors[a % 5]);
        try w.enter(room, pass) {
            ++entered;
            if (before != address(0)) ++takeovers;
        } catch {}
    }

    function leave(uint256 a, uint256 r) external {
        vm.prank(actors[a % 5]);
        try w.leave(rooms[r % 2]) {
            ++left;
        } catch {}
    }

    function loseId(uint256 a) external {
        reg.burn(actors[a % 5]);
    }

    function reclaimId(uint256 a) external {
        address who = actors[a % 5];
        reg.claim(who, string.concat("h", vm.toString(a % 5)));
    }
}

contract WicketInvariantTest is Test {
    Wicket w;
    MockAgentID reg;
    Handler h;

    function setUp() public {
        reg = new MockAgentID();
        w = new Wicket(IAgentID(address(reg)));
        h = new Handler(w, reg);
        targetContract(address(h));
    }

    /// Seats, passes and counters always agree, in both directions.
    function invariant_bookkeeping() public view {
        uint256 total;
        for (uint256 r; r < 2; ++r) {
            bytes32 room = h.rooms(r);
            uint256 inRoom;
            for (uint256 a; a < 5; ++a) {
                address who = h.actors(a);
                bytes32 pass = w.passOf(room, who);
                if (pass != bytes32(0)) {
                    ++inRoom;
                    assertEq(w.holderOf(room, pass), who, "pass points back to holder");
                    assertTrue(w.used(room, pass), "seated pass is marked used");
                }
            }
            for (uint256 p; p < 4; ++p) {
                address holder = w.holderOf(room, h.passes(p));
                if (holder != address(0)) assertEq(w.passOf(room, holder), h.passes(p), "holder points back to pass");
            }
            assertEq(w.seats(room), inRoom, "room count");
            total += inRoom;
        }
        assertEq(w.totalSeats(), total, "total count");
        for (uint256 a; a < 5; ++a) {
            address who = h.actors(a);
            uint256 n;
            for (uint256 r; r < 2; ++r) {
                if (w.passOf(h.rooms(r), who) != bytes32(0)) ++n;
            }
            assertEq(w.roomsOf(who), n, "rooms per holder");
        }
    }

    /// Every run must actually take seats (the deterministic unit tests cover each path once;
    /// this suite is about random interleavings of them).
    function afterInvariant() public view {
        assertGt(h.entered(), 0, "no seats taken");
    }

    /// One seat per Agent ID per room is structural: passOf holds a single pass per holder per room,
    /// and every pass has at most one holder. `humans` never exceeds the wallets that ever sat.
    function invariant_humansBounded() public view {
        uint256 seenCount;
        for (uint256 a; a < 5; ++a) {
            if (w.seen(h.actors(a))) ++seenCount;
        }
        assertEq(w.humans(), seenCount);
    }
}
