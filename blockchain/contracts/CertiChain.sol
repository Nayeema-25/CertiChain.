
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

contract CertiChain {
    address public owner;

    mapping(address => bool) public authorizedIssuers;

    struct Certificate {
        address issuedBy;
        uint256 issuedAt;
        bool exists;
        bool revoked;
    }

    mapping(bytes32 => Certificate) private certificates;

    event CertificateIssued(
        bytes32 indexed certificateHash,
        address indexed issuer,
        uint256 issuedAt
    );

    event CertificateRevoked(bytes32 indexed certificateHash);

    constructor() {
        owner = msg.sender;
        authorizedIssuers[msg.sender] = true;
    }

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner");
        _;
    }

    modifier onlyIssuer() {
        require(authorizedIssuers[msg.sender], "Not authorized");
        _;
    }

    function addIssuer(address issuer) external onlyOwner {
        require(issuer != address(0), "Invalid address");
        authorizedIssuers[issuer] = true;
    }

    function issueCertificate(bytes32 certificateHash)
        external
        onlyIssuer
    {
        require(certificateHash != bytes32(0), "Invalid hash");
        require(!certificates[certificateHash].exists, "Already exists");

        certificates[certificateHash] = Certificate(
            msg.sender,
            block.timestamp,
            true,
            false
        );

        emit CertificateIssued(
            certificateHash,
            msg.sender,
            block.timestamp
        );
    }

    function revokeCertificate(bytes32 certificateHash)
        external
        onlyIssuer
    {
        require(certificates[certificateHash].exists, "Not found");
        require(!certificates[certificateHash].revoked, "Already revoked");

        certificates[certificateHash].revoked = true;

        emit CertificateRevoked(certificateHash);
    }

    function verifyCertificate(bytes32 certificateHash)
        external
        view
        returns (bool valid, address issuedBy, uint256 issuedAt)
    {
        Certificate memory cert = certificates[certificateHash];

        return (
            cert.exists && !cert.revoked,
            cert.issuedBy,
            cert.issuedAt
        );
    }
}
