// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// Test-only stand-in for the SPACE ID Agent ID registry. Never deployed on mainnet.
contract MockAgentID {
    mapping(address => string) internal _handle;
    mapping(string => address) internal _owner;
    mapping(address => uint256) internal _bal;

    function claim(address who, string calldata h) external {
        _handle[who] = h;
        _owner[h] = who;
        _bal[who] = 1;
    }

    function burn(address who) external {
        delete _owner[_handle[who]];
        delete _handle[who];
        _bal[who] = 0;
    }

    /// Simulate a broken registry state: balance without a resolving handle.
    function setBalanceOnly(address who) external {
        _bal[who] = 1;
    }

    function balanceOf(address who) external view returns (uint256) {
        return _bal[who];
    }

    function handleOf(address who) external view returns (string memory) {
        return _handle[who];
    }

    function ownerOfHandle(string calldata h) external view returns (address) {
        return _owner[h];
    }
}
