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
///
///         Tags are HMACs keyed by the bot, so nothing here links a chat account to a wallet.
///
/// @dev    Permissions disclosure: there is no owner, admin, pause, upgrade, mint, fee or withdraw.
///         Every function is non-payable; the contract never holds, moves or approves tokens.
///         The only external calls are read-only views on the Agent ID registry.
contract Wicket {
    IAgentID public immutable AGENT_ID;

    /// @notice The pass a holder took in a room (zero when the holder has no seat there).
    mapping(bytes32 room => mapping(address holder => bytes32 pass)) public passOf;
    /// @notice The holder behind a pass in a room (zero when the pass is free).
    mapping(bytes32 room => mapping(bytes32 pass => address holder)) public holderOf;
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
        address taken = holderOf[room][pass];
        if (taken != address(0)) revert PassTaken(taken);

        passOf[room][msg.sender] = pass;
        holderOf[room][pass] = msg.sender;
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
        delete passOf[room][msg.sender];
        delete holderOf[room][pass];
        unchecked {
            --seats[room];
            --roomsOf[msg.sender];
            --totalSeats;
        }
        emit Left(room, msg.sender, pass);
    }

    /// @notice What a bot asks before admitting a member: who holds this pass, and is that
    ///         address still a valid Agent ID holder.
    function check(bytes32 room, bytes32 pass) external view returns (address holder, bool valid) {
        holder = holderOf[room][pass];
        valid = holder != address(0) && isAgent(holder);
    }

    /// @notice True when `who` holds an Agent ID and its handle resolves back to `who`.
    function isAgent(address who) public view returns (bool) {
        if (AGENT_ID.balanceOf(who) == 0) return false;
        string memory handle = AGENT_ID.handleOf(who);
        if (bytes(handle).length == 0) return false;
        return AGENT_ID.ownerOfHandle(handle) == who;
    }
}
