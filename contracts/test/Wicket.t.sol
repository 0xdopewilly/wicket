// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {Wicket, IAgentID} from "../src/Wicket.sol";
import {MockAgentID} from "./mocks/MockAgentID.sol";

contract WicketTest is Test {
    MockAgentID reg;
    Wicket w;
    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    address mallory = makeAddr("mallory");
    bytes32 constant ROOM = keccak256("room:lounge");
    bytes32 constant ROOM2 = keccak256("room:other");
    bytes32 constant PASS_A = keccak256("pass:a");
    bytes32 constant PASS_B = keccak256("pass:b");

    event Entered(bytes32 indexed room, address indexed holder, bytes32 pass);
    event Left(bytes32 indexed room, address indexed holder, bytes32 pass);

    function setUp() public {
        reg = new MockAgentID();
        w = new Wicket(IAgentID(address(reg)));
        reg.claim(alice, "alice");
        reg.claim(bob, "bob");
    }

    function test_enter_seatsHolder() public {
        vm.expectEmit(true, true, false, true);
        emit Entered(ROOM, alice, PASS_A);
        vm.prank(alice);
        w.enter(ROOM, PASS_A);
        assertEq(w.passOf(ROOM, alice), PASS_A);
        assertEq(w.holderOf(ROOM, PASS_A), alice);
        assertEq(w.seats(ROOM), 1);
        assertEq(w.roomsOf(alice), 1);
        assertEq(w.totalSeats(), 1);
        assertEq(w.humans(), 1);
        (address h, bool ok) = w.check(ROOM, PASS_A);
        assertEq(h, alice);
        assertTrue(ok);
    }

    function test_enter_rejectsNonHolder() public {
        vm.prank(mallory);
        vm.expectRevert(Wicket.NoAgentID.selector);
        w.enter(ROOM, PASS_A);
    }

    function test_enter_rejectsBalanceWithoutResolvingHandle() public {
        reg.setBalanceOnly(mallory);
        vm.prank(mallory);
        vm.expectRevert(Wicket.NoAgentID.selector);
        w.enter(ROOM, PASS_A);
    }

    function test_enter_rejectsEmptyTags() public {
        vm.startPrank(alice);
        vm.expectRevert(Wicket.EmptyTag.selector);
        w.enter(bytes32(0), PASS_A);
        vm.expectRevert(Wicket.EmptyTag.selector);
        w.enter(ROOM, bytes32(0));
        vm.stopPrank();
    }

    function test_oneSeatPerHumanPerRoom() public {
        vm.startPrank(alice);
        w.enter(ROOM, PASS_A);
        vm.expectRevert(abi.encodeWithSelector(Wicket.AlreadySeated.selector, PASS_A));
        w.enter(ROOM, PASS_B);
        // a different room is fine
        w.enter(ROOM2, PASS_B);
        vm.stopPrank();
        assertEq(w.roomsOf(alice), 2);
        assertEq(w.humans(), 1);
    }

    function test_onePassPerHuman() public {
        vm.prank(alice);
        w.enter(ROOM, PASS_A);
        vm.prank(bob);
        vm.expectRevert(abi.encodeWithSelector(Wicket.PassTaken.selector, alice));
        w.enter(ROOM, PASS_A);
    }

    function test_leave_freesSeatAndPass() public {
        vm.prank(alice);
        w.enter(ROOM, PASS_A);
        vm.expectEmit(true, true, false, true);
        emit Left(ROOM, alice, PASS_A);
        vm.prank(alice);
        w.leave(ROOM);
        assertEq(w.passOf(ROOM, alice), bytes32(0));
        assertEq(w.holderOf(ROOM, PASS_A), address(0));
        assertEq(w.seats(ROOM), 0);
        assertEq(w.totalSeats(), 0);
        assertEq(w.humans(), 1, "humans is cumulative");
        // pass is free for someone else, and alice can switch accounts
        vm.prank(bob);
        w.enter(ROOM, PASS_A);
        vm.prank(alice);
        w.enter(ROOM, PASS_B);
        assertEq(w.seats(ROOM), 2);
        assertEq(w.humans(), 2);
    }

    function test_leave_requiresSeat() public {
        vm.prank(alice);
        vm.expectRevert(Wicket.NotSeated.selector);
        w.leave(ROOM);
    }

    function test_check_invalidAfterIdGone() public {
        vm.prank(alice);
        w.enter(ROOM, PASS_A);
        reg.burn(alice);
        (address h, bool ok) = w.check(ROOM, PASS_A);
        assertEq(h, alice);
        assertFalse(ok);
        (h, ok) = w.check(ROOM, PASS_B);
        assertEq(h, address(0));
        assertFalse(ok);
    }

    function test_noValueAccepted() public {
        vm.deal(alice, 1 ether);
        vm.prank(alice);
        (bool ok,) = address(w).call{value: 1}(abi.encodeCall(Wicket.enter, (ROOM, PASS_A)));
        assertFalse(ok, "enter is non-payable");
        vm.prank(alice);
        (ok,) = address(w).call{value: 1}("");
        assertFalse(ok, "no receive/fallback");
        assertEq(address(w).balance, 0);
    }

    function test_status_remembersUsedPassAfterLeave() public {
        (address h, bool ok, bool wasUsed) = w.status(ROOM, PASS_A);
        assertEq(h, address(0));
        assertFalse(ok);
        assertFalse(wasUsed, "never seated");
        vm.prank(alice);
        w.enter(ROOM, PASS_A);
        (h, ok, wasUsed) = w.status(ROOM, PASS_A);
        assertEq(h, alice);
        assertTrue(ok);
        assertTrue(wasUsed);
        vm.prank(alice);
        w.leave(ROOM);
        (h, ok, wasUsed) = w.status(ROOM, PASS_A);
        assertEq(h, address(0));
        assertFalse(ok);
        assertTrue(wasUsed, "a swapped-out account stays marked");
        assertTrue(w.used(ROOM, PASS_A));
        assertFalse(w.used(ROOM2, PASS_A), "per room");
    }

    function test_status_usedButIdGone() public {
        vm.prank(alice);
        w.enter(ROOM, PASS_A);
        reg.burn(alice);
        (address h, bool ok, bool wasUsed) = w.status(ROOM, PASS_A);
        assertEq(h, alice);
        assertFalse(ok);
        assertTrue(wasUsed);
    }

    function test_staleHolderDoesNotLockThePass() public {
        vm.prank(alice);
        w.enter(ROOM, PASS_A);
        reg.burn(alice); // alice's Agent ID is gone (or moved to another wallet)
        address alice2 = makeAddr("alice2");
        reg.claim(alice2, "alice2");
        vm.expectEmit(true, true, false, true);
        emit Left(ROOM, alice, PASS_A);
        vm.expectEmit(true, true, false, true);
        emit Entered(ROOM, alice2, PASS_A);
        vm.prank(alice2);
        w.enter(ROOM, PASS_A);
        assertEq(w.holderOf(ROOM, PASS_A), alice2);
        assertEq(w.passOf(ROOM, alice), bytes32(0));
        assertEq(w.roomsOf(alice), 0);
        assertEq(w.seats(ROOM), 1);
        assertEq(w.totalSeats(), 1);
        assertEq(w.humans(), 2);
        // and alice's stale wallet cannot seat anything
        vm.prank(alice);
        vm.expectRevert(Wicket.NoAgentID.selector);
        w.enter(ROOM, PASS_B);
    }

    function test_validHolderKeepsThePass() public {
        vm.prank(alice);
        w.enter(ROOM, PASS_A);
        vm.prank(bob);
        vm.expectRevert(abi.encodeWithSelector(Wicket.PassTaken.selector, alice));
        w.enter(ROOM, PASS_A);
        assertEq(w.holderOf(ROOM, PASS_A), alice);
    }

    function test_checkMany() public {
        vm.prank(alice);
        w.enter(ROOM, PASS_A);
        vm.prank(bob);
        w.enter(ROOM, PASS_B);
        reg.burn(bob);
        bytes32[] memory passes = new bytes32[](4);
        passes[0] = PASS_A;
        passes[1] = PASS_B;
        passes[2] = keccak256("pass:never");
        passes[3] = PASS_A;
        bool[] memory ok = w.checkMany(ROOM, passes);
        assertEq(ok.length, 4);
        assertTrue(ok[0]);
        assertFalse(ok[1], "holder lost the Agent ID");
        assertFalse(ok[2], "never seated");
        assertTrue(ok[3]);
        assertEq(w.checkMany(ROOM2, passes)[0], false, "per room");
        assertEq(w.checkMany(ROOM, new bytes32[](0)).length, 0);
    }

    function test_isMember() public {
        assertFalse(w.isMember(ROOM, alice));
        vm.prank(alice);
        w.enter(ROOM, PASS_A);
        assertTrue(w.isMember(ROOM, alice));
        assertFalse(w.isMember(ROOM2, alice));
        assertFalse(w.isMember(ROOM, bob));
        reg.burn(alice);
        assertFalse(w.isMember(ROOM, alice), "re-checks the Agent ID");
        reg.claim(alice, "alice");
        assertTrue(w.isMember(ROOM, alice));
        vm.prank(alice);
        w.leave(ROOM);
        assertFalse(w.isMember(ROOM, alice));
    }

    function testFuzz_seatBookkeeping(bytes32 room, bytes32 passA, bytes32 passB) public {
        vm.assume(room != 0 && passA != 0 && passB != 0 && passA != passB);
        vm.prank(alice);
        w.enter(room, passA);
        vm.prank(bob);
        w.enter(room, passB);
        assertEq(w.seats(room), 2);
        vm.prank(alice);
        w.leave(room);
        assertEq(w.seats(room), 1);
        assertEq(w.holderOf(room, passB), bob);
        assertEq(w.passOf(room, alice), bytes32(0));
    }
}

/// Runs against the real Agent ID registry on a BNB Chain fork.
contract WicketForkTest is Test {
    IAgentID constant REG = IAgentID(0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F);
    address constant DOPEWILLY = 0x8D6B01892B9e5c3738a9d86e2051E3Dee41500a2;

    function test_fork_realRegistry() public {
        try vm.createSelectFork("bsc") {}
        catch {
            vm.skip(true);
        }
        Wicket w = new Wicket(REG);
        assertTrue(w.isAgent(DOPEWILLY), "dopewilly.ai should pass");
        assertFalse(w.isAgent(address(0xBEEF)), "random address should fail");
        vm.prank(DOPEWILLY);
        w.enter(keccak256("room"), keccak256("pass"));
        (address h, bool ok) = w.check(keccak256("room"), keccak256("pass"));
        assertEq(h, DOPEWILLY);
        assertTrue(ok);
        (h, ok,) = w.status(keccak256("room"), keccak256("pass"));
        assertTrue(ok);
        assertTrue(w.isMember(keccak256("room"), DOPEWILLY));
        bytes32[] memory passes = new bytes32[](2);
        passes[0] = keccak256("pass");
        passes[1] = keccak256("other");
        bool[] memory many = w.checkMany(keccak256("room"), passes);
        assertTrue(many[0]);
        assertFalse(many[1]);
    }
}
