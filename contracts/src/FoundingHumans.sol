// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {WicketGated, IWicket} from "./WicketGated.sol";

interface IAgentIDNames {
    function handleOf(address owner) external view returns (string memory);
}

/// @title Wicket Founding Humans
/// @notice A soulbound badge for the people on the Wicket founding list: one per human, minted by the
///         holder themselves, gated on-chain by Wicket. It is also the reference use of WicketGated:
///         `mint` is `onlyMemberOf(ROOM)` and `oncePerHuman("mint")`, nothing else.
///
///         The artwork and metadata are built on-chain and read live: a badge whose holder loses their
///         Agent ID shows it.
///
/// @dev    Permissions disclosure: no owner, no admin, no pause, no upgrade, no fees, no withdraw. Tokens
///         can't be transferred or approved (ERC-5192 locked). Every function is non-payable.
contract FoundingHumans is WicketGated {
    string public constant name = "Wicket Founding Humans";
    string public constant symbol = "HUMAN";

    /// @notice The Wicket room a minter must sit in: the founding list.
    bytes32 public immutable ROOM;
    /// @notice The Agent ID registry, for the holder's name.
    IAgentIDNames public immutable AGENT_ID;

    uint256 public totalSupply;
    /// @notice A holder's token id (0 when they have none).
    mapping(address holder => uint256 id) public tokenOf;
    /// @notice Block a token was minted in.
    mapping(uint256 id => uint256 blockNumber) public mintedAt;
    mapping(uint256 id => address) private _owner;
    /// @dev Agent ID name at mint, without ".ai".
    mapping(uint256 id => string) private _name;

    event Transfer(address indexed from, address indexed to, uint256 indexed tokenId);
    /// @notice ERC-5192: the token is soulbound from the start.
    event Locked(uint256 tokenId);

    error Soulbound();
    error NoToken();

    constructor(IWicket wicket, IAgentIDNames agentId, bytes32 room) WicketGated(wicket) {
        AGENT_ID = agentId;
        ROOM = room;
    }

    /// @notice Mint your Founding Human badge. You must be on the founding list, once per human.
    function mint() external onlyMemberOf(ROOM) oncePerHuman("mint") returns (uint256 id) {
        id = ++totalSupply;
        _owner[id] = msg.sender;
        tokenOf[msg.sender] = id;
        mintedAt[id] = block.number;
        _name[id] = AGENT_ID.handleOf(msg.sender);
        emit Transfer(address(0), msg.sender, id);
        emit Locked(id);
    }

    // ---- ERC-721 reads -------------------------------------------------------------------------

    function balanceOf(address who) external view returns (uint256) {
        if (who == address(0)) revert NoToken();
        return tokenOf[who] == 0 ? 0 : 1;
    }

    function ownerOf(uint256 id) public view returns (address o) {
        o = _owner[id];
        if (o == address(0)) revert NoToken();
    }

    function getApproved(uint256 id) external view returns (address) {
        ownerOf(id);
        return address(0);
    }

    function isApprovedForAll(address, address) external pure returns (bool) {
        return false;
    }

    /// @notice ERC-5192.
    function locked(uint256 id) external view returns (bool) {
        ownerOf(id);
        return true;
    }

    function supportsInterface(bytes4 i) external pure returns (bool) {
        // ERC-165, ERC-721, ERC-721 Metadata, ERC-5192
        return i == 0x01ffc9a7 || i == 0x80ac58cd || i == 0x5b5e139f || i == 0xb45a3c0e;
    }

    // ---- soulbound -----------------------------------------------------------------------------

    function approve(address, uint256) external pure {
        revert Soulbound();
    }

    function setApprovalForAll(address, bool) external pure {
        revert Soulbound();
    }

    function transferFrom(address, address, uint256) external pure {
        revert Soulbound();
    }

    function safeTransferFrom(address, address, uint256) external pure {
        revert Soulbound();
    }

    function safeTransferFrom(address, address, uint256, bytes calldata) external pure {
        revert Soulbound();
    }

    // ---- metadata, built on-chain --------------------------------------------------------------

    /// @notice The token's metadata as plain JSON (tokenURI is the same, base64-encoded).
    function tokenJSON(uint256 id) public view returns (string memory) {
        bool live = WICKET.isAgent(ownerOf(id));
        string memory n = _str(id);
        string memory who = string.concat(_clean(_name[id]), ".ai");
        return string.concat(
            '{"name":"Founding Human #',
            n,
            '","description":"One of the first humans on Wicket: one per Binance Agent ID, gated on BNB Chain by the Wicket contract. Soulbound.","external_url":"https://getwicket.vercel.app/humans","image":"data:image/svg+xml;base64,',
            _b64(bytes(_svg(n, who, live))),
            '","attributes":[{"trait_type":"Agent ID","value":"',
            who,
            '"},{"trait_type":"Status","value":"',
            live ? "Human" : "Agent ID gone",
            '"},{"display_type":"number","trait_type":"Minted at block","value":',
            _str(mintedAt[id]),
            "}]}"
        );
    }

    function tokenURI(uint256 id) external view returns (string memory) {
        return string.concat("data:application/json;base64,", _b64(bytes(tokenJSON(id))));
    }

    function _svg(string memory n, string memory who, bool live) internal pure returns (string memory) {
        return string.concat(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600"><rect width="600" height="600" fill="#000"/>',
            '<rect x="0" y="0" width="600" height="10" fill="#fcd535"/>',
            '<g font-family="Helvetica,Arial,sans-serif" font-weight="700">',
            '<rect x="52" y="62" width="14" height="52" rx="3" fill="#fcd535"/>',
            '<text x="80" y="108" font-size="48" fill="#fff" letter-spacing="-1">wicket</text>',
            '<text x="52" y="250" font-size="26" fill="#8f8f89" letter-spacing="6">FOUNDING HUMAN</text>',
            '<text x="46" y="400" font-size="150" fill="#fcd535" letter-spacing="-6">#',
            n,
            "</text>",
            '<text x="52" y="470" font-size="40" fill="#fff">',
            who,
            "</text>",
            live
                ? '<rect x="52" y="505" width="190" height="44" rx="22" fill="#fcd535"/><text x="147" y="534" font-size="18" fill="#000" text-anchor="middle" letter-spacing="2">STILL HUMAN</text>'
                : '<rect x="52" y="505" width="230" height="44" rx="22" fill="#f6465d"/><text x="167" y="534" font-size="18" fill="#000" text-anchor="middle" letter-spacing="2">AGENT ID GONE</text>',
            '<text x="548" y="534" font-size="15" fill="#8f8f89" text-anchor="end" letter-spacing="2">ONE PER AGENT ID</text>',
            "</g></svg>"
        );
    }

    /// @dev Names go into JSON and SVG, so only [a-z0-9-_.] get through (anything else becomes "_"),
    ///      cut to 32 characters.
    function _clean(string memory s) internal pure returns (string memory) {
        bytes memory b = bytes(s);
        uint256 len = b.length > 32 ? 32 : b.length;
        bytes memory out = new bytes(len);
        for (uint256 i; i < len; ++i) {
            bytes1 c = b[i];
            bool ok = (c >= "a" && c <= "z") || (c >= "0" && c <= "9") || c == "-" || c == "_" || c == ".";
            out[i] = ok ? c : bytes1("_");
        }
        return string(out);
    }

    function _str(uint256 v) internal pure returns (string memory) {
        if (v == 0) return "0";
        uint256 len;
        for (uint256 x = v; x != 0; x /= 10) ++len;
        bytes memory out = new bytes(len);
        for (; v != 0; v /= 10) out[--len] = bytes1(uint8(48 + (v % 10)));
        return string(out);
    }

    bytes internal constant B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

    function _b64(bytes memory data) internal pure returns (string memory) {
        if (data.length == 0) return "";
        bytes memory out = new bytes(4 * ((data.length + 2) / 3));
        uint256 j;
        for (uint256 i; i < data.length; i += 3) {
            uint256 a = uint8(data[i]);
            uint256 b = i + 1 < data.length ? uint8(data[i + 1]) : 0;
            uint256 c = i + 2 < data.length ? uint8(data[i + 2]) : 0;
            uint256 t = (a << 16) | (b << 8) | c;
            out[j++] = B64[(t >> 18) & 63];
            out[j++] = B64[(t >> 12) & 63];
            out[j++] = i + 1 < data.length ? B64[(t >> 6) & 63] : bytes1("=");
            out[j++] = i + 2 < data.length ? B64[t & 63] : bytes1("=");
        }
        return string(out);
    }
}
