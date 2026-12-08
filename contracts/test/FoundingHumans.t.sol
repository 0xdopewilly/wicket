// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {Wicket, IAgentID} from "../src/Wicket.sol";
import {WicketGated, IWicket} from "../src/WicketGated.sol";
import {FoundingHumans, IAgentIDNames} from "../src/FoundingHumans.sol";
import {MockAgentID} from "./mocks/MockAgentID.sol";

/// A one-line "humans only" contract, as a builder would write it.
contract HumansOnly is WicketGated {
    uint256 public pings;

    constructor(IWicket w) WicketGated(w) {}

    function ping() external onlyHuman oncePerHuman("ping") {
        ++pings;
    }
}

contract FoundingHumansTest is Test {
    MockAgentID reg;
    Wicket w;
    FoundingHumans f;
    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    address mallory = makeAddr("mallory");
    bytes32 constant LIST = keccak256("wicket:list:v1:founding");
    bytes32 constant OTHER = keccak256("wicket:list:v1:other");

    function setUp() public {
        reg = new MockAgentID();
        w = new Wicket(IAgentID(address(reg)));
        f = new FoundingHumans(IWicket(address(w)), IAgentIDNames(address(reg)), LIST);
        reg.claim(alice, "alice");
        reg.claim(bob, "bob");
        vm.prank(alice);
        w.enter(LIST, keccak256("pass:alice"));
    }

    function test_mint_byListMember() public {
        vm.prank(alice);
        uint256 id = f.mint();
        assertEq(id, 1);
        assertEq(f.ownerOf(1), alice);
        assertEq(f.balanceOf(alice), 1);
        assertEq(f.tokenOf(alice), 1);
        assertEq(f.totalSupply(), 1);
        assertEq(f.mintedAt(1), block.number);
        assertTrue(f.locked(1));
    }

    function test_mint_rejectsHolderNotOnTheList() public {
        vm.prank(bob);
        vm.expectRevert(abi.encodeWithSelector(WicketGated.NotMember.selector, LIST, bob));
        f.mint();
        // A seat in another room doesn't count.
        vm.prank(bob);
        w.enter(OTHER, keccak256("pass:bob"));
        vm.prank(bob);
        vm.expectRevert(abi.encodeWithSelector(WicketGated.NotMember.selector, LIST, bob));
        f.mint();
    }

    function test_mint_rejectsNonHolder() public {
        vm.prank(mallory);
        vm.expectRevert(abi.encodeWithSelector(WicketGated.NotMember.selector, LIST, mallory));
        f.mint();
    }

    function test_mint_oncePerHuman() public {
        vm.startPrank(alice);
        f.mint();
        vm.expectRevert(abi.encodeWithSelector(WicketGated.AlreadyDone.selector, bytes32("mint"), alice));
        f.mint();
        vm.stopPrank();
        // Leaving and re-entering the list doesn't buy a second badge.
        vm.startPrank(alice);
        w.leave(LIST);
        w.enter(LIST, keccak256("pass:alice:2"));
        vm.expectRevert(abi.encodeWithSelector(WicketGated.AlreadyDone.selector, bytes32("mint"), alice));
        f.mint();
        vm.stopPrank();
        assertTrue(f.done("mint", alice));
    }

    function test_mint_rejectsLostAgentId() public {
        reg.burn(alice);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(WicketGated.NotMember.selector, LIST, alice));
        f.mint();
    }

    function test_soulbound() public {
        vm.prank(alice);
        f.mint();
        vm.startPrank(alice);
        vm.expectRevert(FoundingHumans.Soulbound.selector);
        f.transferFrom(alice, bob, 1);
        vm.expectRevert(FoundingHumans.Soulbound.selector);
        f.safeTransferFrom(alice, bob, 1);
        vm.expectRevert(FoundingHumans.Soulbound.selector);
        f.safeTransferFrom(alice, bob, 1, "");
        vm.expectRevert(FoundingHumans.Soulbound.selector);
        f.approve(bob, 1);
        vm.expectRevert(FoundingHumans.Soulbound.selector);
        f.setApprovalForAll(bob, true);
        vm.stopPrank();
        assertEq(f.ownerOf(1), alice);
        assertEq(f.getApproved(1), address(0));
        assertFalse(f.isApprovedForAll(alice, bob));
    }

    function test_reads_revertForMissingToken() public {
        vm.expectRevert(FoundingHumans.NoToken.selector);
        f.ownerOf(1);
        vm.expectRevert(FoundingHumans.NoToken.selector);
        f.tokenURI(1);
        vm.expectRevert(FoundingHumans.NoToken.selector);
        f.balanceOf(address(0));
        assertEq(f.balanceOf(bob), 0);
    }

    function test_interfaces() public view {
        assertTrue(f.supportsInterface(0x01ffc9a7)); // ERC-165
        assertTrue(f.supportsInterface(0x80ac58cd)); // ERC-721
        assertTrue(f.supportsInterface(0x5b5e139f)); // ERC-721 Metadata
        assertTrue(f.supportsInterface(0xb45a3c0e)); // ERC-5192
        assertFalse(f.supportsInterface(0xffffffff));
    }

    function test_metadata_isLive() public {
        vm.prank(alice);
        f.mint();
        string memory json = f.tokenJSON(1);
        assertGt(vm.indexOf(json, '"name":"Founding Human #1"'), 0);
        assertGt(vm.indexOf(json, '"value":"alice.ai"'), 0);
        assertGt(vm.indexOf(json, '"value":"Human"'), 0);
        assertEq(vm.indexOf(f.tokenURI(1), "data:application/json;base64,"), 0);
        // The holder loses their Agent ID: the badge says so.
        reg.burn(alice);
        assertGt(vm.indexOf(f.tokenJSON(1), '"value":"Agent ID gone"'), 0);
    }

    function test_metadata_cleansNames() public {
        address eve = makeAddr("eve");
        reg.claim(eve, 'ev"e<script>');
        vm.startPrank(eve);
        w.enter(LIST, keccak256("pass:eve"));
        f.mint();
        vm.stopPrank();
        string memory json = f.tokenJSON(1);
        assertGt(vm.indexOf(json, '"value":"ev_e_script_.ai"'), 0);
        assertEq(vm.indexOf(json, "<script>"), type(uint256).max);
    }

    function test_gated_onlyHuman_oncePerHuman() public {
        HumansOnly h = new HumansOnly(IWicket(address(w)));
        vm.prank(bob); // holds an Agent ID, no seat needed
        h.ping();
        vm.prank(bob);
        vm.expectRevert(abi.encodeWithSelector(WicketGated.AlreadyDone.selector, bytes32("ping"), bob));
        h.ping();
        vm.prank(mallory);
        vm.expectRevert(abi.encodeWithSelector(WicketGated.NotHuman.selector, mallory));
        h.ping();
        assertEq(h.pings(), 1);
    }

    function test_base64_matchesTheStandard() public {
        vm.prank(alice);
        f.mint();
        // Decode-free check: the encoding of the JSON equals forge's own base64 of the same bytes.
        string memory json = f.tokenJSON(1);
        assertEq(f.tokenURI(1), string.concat("data:application/json;base64,", vm.toBase64(bytes(json))));
    }
}

/// Against the live Wicket contract and the real founding list on a BNB Chain fork.
contract FoundingHumansForkTest is Test {
    IWicket constant WICKET = IWicket(0xf455725efd0DfcD4FbBf97CD756850e2168E4A10);
    IAgentIDNames constant REG = IAgentIDNames(0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F);
    // keccak256("wicket:list:v1:" + the founding list id on getwicket.vercel.app)
    bytes32 constant FOUNDING = 0x2e164d707aa7006f3cef0467549662f4aa8e6e701df65e867b3b68fdec996e8e;
    address constant DOPEWILLY = 0x8D6B01892B9e5c3738a9d86e2051E3Dee41500a2;

    function test_fork_foundingListMemberMints() public {
        try vm.createSelectFork("bsc") {}
        catch {
            vm.skip(true);
        }
        FoundingHumans f = new FoundingHumans(WICKET, REG, FOUNDING);
        assertTrue(WICKET.isMember(FOUNDING, DOPEWILLY), "dopewilly.ai is on the founding list");
        vm.prank(DOPEWILLY);
        assertEq(f.mint(), 1);
        string memory json = f.tokenJSON(1);
        assertGt(vm.indexOf(json, '"value":"dopewilly.ai"'), 0);
        assertGt(vm.indexOf(json, '"value":"Human"'), 0);
        vm.prank(address(0xBEEF));
        vm.expectRevert(abi.encodeWithSelector(WicketGated.NotMember.selector, FOUNDING, address(0xBEEF)));
        f.mint();
    }
}
