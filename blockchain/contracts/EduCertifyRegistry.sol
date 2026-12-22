// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * Stores only SHA-256 content hashes and technical verification metadata.
 * kind: 1 = certificate, 2 = material version.
 */
contract EduCertifyRegistry {
    struct Record {
        bool registered;
        uint8 kind;
        uint256 version;
        bool revoked;
        address issuer;
        uint256 recordedAt;
    }

    mapping(bytes32 => Record) private records;

    event HashRegistered(
        bytes32 indexed contentHash,
        uint8 indexed kind,
        uint256 version,
        address indexed issuer,
        uint256 recordedAt
    );
    event HashRevoked(bytes32 indexed contentHash, address indexed issuer, uint256 revokedAt);

    function registerHash(bytes32 contentHash, uint8 kind, uint256 version) external returns (bool) {
        require(contentHash != bytes32(0), "hash required");
        require(kind == 1 || kind == 2, "invalid kind");

        if (records[contentHash].registered) {
            return false;
        }

        records[contentHash] = Record(true, kind, version, false, msg.sender, block.timestamp);
        emit HashRegistered(contentHash, kind, version, msg.sender, block.timestamp);
        return true;
    }

    function isRegistered(bytes32 contentHash) external view returns (bool) {
        return records[contentHash].registered;
    }

    function getRecord(bytes32 contentHash)
        external
        view
        returns (bool registered, uint8 kind, uint256 version, bool revoked, address issuer, uint256 recordedAt)
    {
        Record memory record = records[contentHash];
        return (record.registered, record.kind, record.version, record.revoked, record.issuer, record.recordedAt);
    }

    function revokeHash(bytes32 contentHash) external returns (bool) {
        Record storage record = records[contentHash];
        require(record.registered, "hash not registered");
        require(record.issuer == msg.sender, "not original issuer");
        if (record.revoked) {
            return false;
        }
        record.revoked = true;
        emit HashRevoked(contentHash, msg.sender, block.timestamp);
        return true;
    }
}
