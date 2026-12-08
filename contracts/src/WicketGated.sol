// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @notice The part of Wicket (0xf455725efd0DfcD4FbBf97CD756850e2168E4A10 on BNB Chain) other contracts use.
interface IWicket {
    /// True when `who` holds a seat in `room` and still passes the Agent ID check.
    function isMember(bytes32 room, address who) external view returns (bool);
    /// True when `who` holds a Binance Agent ID whose name resolves back to `who`.
    function isAgent(address who) external view returns (bool);
}

/// @title WicketGated
/// @notice "Humans only" for any contract on BNB Chain, in one line. Inherit it and put a modifier on a
///         function:
///
///         - `onlyHuman`              the caller holds a working Binance Agent ID (one per Binance user,
///                                    not transferable), checked live on every call.
///         - `onlyMemberOf(room)`     the caller is a verified member of a Wicket room: a Telegram group,
///                                    a Discord server, a Wicket List or an API's key room.
///         - `oncePerHuman(action)`   the caller may do `action` once. An Agent ID lives in one wallet and
///                                    can't move, so once per Agent ID wallet is once per human.
///
///         Example: a claim only the people on a Wicket List can make, once each.
///
///             contract Drop is WicketGated {
///                 bytes32 constant LIST = 0x...; // keccak256("wicket:list:v1:" + list id)
///                 constructor() WicketGated(IWicket(0xf455725efd0DfcD4FbBf97CD756850e2168E4A10)) {}
///                 function claim() external onlyMemberOf(LIST) oncePerHuman("claim") { ... }
///             }
abstract contract WicketGated {
    IWicket public immutable WICKET;

    mapping(bytes32 action => mapping(address human => bool)) private _done;

    error NotHuman(address who);
    error NotMember(bytes32 room, address who);
    error AlreadyDone(bytes32 action, address who);

    constructor(IWicket wicket) {
        WICKET = wicket;
    }

    modifier onlyHuman() {
        if (!WICKET.isAgent(msg.sender)) revert NotHuman(msg.sender);
        _;
    }

    modifier onlyMemberOf(bytes32 room) {
        if (!WICKET.isMember(room, msg.sender)) revert NotMember(room, msg.sender);
        _;
    }

    modifier oncePerHuman(bytes32 action) {
        if (_done[action][msg.sender]) revert AlreadyDone(action, msg.sender);
        _done[action][msg.sender] = true;
        _;
    }

    /// @notice Whether `who` already did `action`.
    function done(bytes32 action, address who) public view returns (bool) {
        return _done[action][who];
    }
}
