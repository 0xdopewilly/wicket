// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @notice The SPACE ID Agent ID registry on BNB Chain (ERC-721, one per person, non-transferable).
interface IAgentID {
    function balanceOf(address owner) external view returns (uint256);
    function handleOf(address owner) external view returns (string memory);
    function ownerOfHandle(string calldata handle) external view returns (address);
}

/// @title Wicket
/// @notice A guest list for chat communities where every seat belongs to a unique human, proven by
///         a Binance Agent ID. A community bot gives each member two opaque tags: a `room` tag for
///         the community and a `pass` tag for the member's chat account. The member's own agent
///         calls `enter(room, pass)` from their Agentic Wallet, and the bot admits them once the
///         seat shows up here.
///
///         Rules, all enforced on-chain:
///         - Only an address holding an Agent ID can take a seat.
///         - One seat per Agent ID per room: one human cannot verify a second chat account.
///         - One Agent ID per pass: a chat account cannot be backed by two humans.
///         - A holder can leave a room at any time, which frees the seat and the pass.
///         - A pass remembers that it once held a seat, so a bot can tell "never verified" apart
///           from "verified, then lost the seat" and re-lock an account that was swapped out.
///         - A seat whose holder no longer passes the Agent ID check does not block the pass: the
///           next valid holder who enters with that pass takes it over.
///
///         Tags are HMACs keyed by the bot, so nothing here links a chat account to a wallet.
///         Other contracts can use `isMember(room, who)` to require a verified member of a room.
///
/// @dev    Permissions disclosure: there is no owner, admin, pause, upgrade, mint, fee or withdraw.
///         Every function is non-payable; the contract never holds, moves or approves tokens.
///         The only external calls are read-only views on the Agent ID registry.
contract Wicket {
    IAgentID public immutable AGENT_ID;

    /// @dev Holder and "ever seated" flag share one storage slot.
    struct Seat {
        address holder;
        bool used;
    }

    /// @notice The pass a holder took in a room (zero when the holder has no seat there).
    mapping(bytes32 room => mapping(address holder => bytes32 pass)) public passOf;
    mapping(bytes32 room => mapping(bytes32 pass => Seat)) private _seat;
    /// @notice Seats currently taken in a room.
    mapping(bytes32 room => uint256 count) public seats;
    /// @notice Rooms a holder currently sits in.
    mapping(address holder => uint256 count) public roomsOf;

    /// @notice Seats currently taken across all rooms.
    uint256 public totalSeats;
    /// @notice Distinct Agent IDs that have ever taken a seat.
    uint256 public humans;
    /// @notice Whether a holder has ever taken a seat.
    mapping(address holder => bool) public seen;

    event Entered(bytes32 indexed room, address indexed holder, bytes32 pass);
    event Left(bytes32 indexed room, address indexed holder, bytes32 pass);

    error EmptyTag();
    error NoAgentID();
    error AlreadySeated(bytes32 pass);
    error PassTaken(address holder);
    error NotSeated();

    constructor(IAgentID agentId) {
        AGENT_ID = agentId;
    }

    /// @notice Take a seat in `room` for the chat account behind `pass`.
    function enter(bytes32 room, bytes32 pass) external {
        if (room == bytes32(0) || pass == bytes32(0)) revert EmptyTag();
        if (!isAgent(msg.sender)) revert NoAgentID();
        bytes32 current = passOf[room][msg.sender];
        if (current != bytes32(0)) revert AlreadySeated(current);
        address taken = _seat[room][pass].holder;
        if (taken != address(0)) {
            // A holder who still passes keeps the pass. A holder who no longer does (Agent ID gone
            // or moved) would otherwise lock this chat account out forever, so the seat is freed.
            if (isAgent(taken)) revert PassTaken(taken);
            _vacate(room, taken, pass);
        }

        passOf[room][msg.sender] = pass;
        _seat[room][pass] = Seat(msg.sender, true);
        unchecked {
            ++seats[room];
            ++roomsOf[msg.sender];
            ++totalSeats;
        }
        if (!seen[msg.sender]) {
            seen[msg.sender] = true;
            unchecked {
                ++humans;
            }
        }
        emit Entered(room, msg.sender, pass);
    }

    /// @notice Give up your seat in `room`. The chat account behind it loses its verified status.
    function leave(bytes32 room) external {
        bytes32 pass = passOf[room][msg.sender];
        if (pass == bytes32(0)) revert NotSeated();
        _vacate(room, msg.sender, pass);
    }

    function _vacate(bytes32 room, address holder, bytes32 pass) private {
        delete passOf[room][holder];
        _seat[room][pass].holder = address(0); // `used` stays set
        unchecked {
            --seats[room];
            --roomsOf[holder];
            --totalSeats;
        }
        emit Left(room, holder, pass);
    }

    /// @notice The holder behind a pass in a room (zero when the pass is free).
    function holderOf(bytes32 room, bytes32 pass) external view returns (address) {
        return _seat[room][pass].holder;
    }

    /// @notice Whether a pass has ever held a seat in a room.
    function used(bytes32 room, bytes32 pass) external view returns (bool) {
        return _seat[room][pass].used;
    }

    /// @notice Who holds this pass, and is that address still a valid Agent ID holder.
    function check(bytes32 room, bytes32 pass) external view returns (address holder, bool valid) {
        holder = _seat[room][pass].holder;
        valid = holder != address(0) && isAgent(holder);
    }

    /// @notice `check` plus whether the pass ever held a seat. `used && !valid` means the chat
    ///         account was verified once and has since lost its seat.
    function status(bytes32 room, bytes32 pass) external view returns (address holder, bool valid, bool wasUsed) {
        Seat memory s = _seat[room][pass];
        holder = s.holder;
        valid = holder != address(0) && isAgent(holder);
        wasUsed = s.used;
    }

    /// @notice `check(room, pass).valid` for many passes at once (for periodic re-checks).
    function checkMany(bytes32 room, bytes32[] calldata passes) external view returns (bool[] memory valid) {
        valid = new bool[](passes.length);
        for (uint256 i; i < passes.length; ++i) {
            address holder = _seat[room][passes[i]].holder;
            valid[i] = holder != address(0) && isAgent(holder);
        }
    }

    /// @notice True when `who` holds a seat in `room` and still passes the Agent ID check.
    ///         For other contracts: gate an airdrop, an allowlist or a vote to verified members.
    function isMember(bytes32 room, address who) external view returns (bool) {
        return passOf[room][who] != bytes32(0) && isAgent(who);
    }

    /// @notice True when `who` holds an Agent ID and its handle resolves back to `who`.
    function isAgent(address who) public view returns (bool) {
        if (AGENT_ID.balanceOf(who) == 0) return false;
        string memory handle = AGENT_ID.handleOf(who);
        if (bytes(handle).length == 0) return false;
        return AGENT_ID.ownerOfHandle(handle) == who;
    }
}
