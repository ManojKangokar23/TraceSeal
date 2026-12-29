// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

contract ProductRegistry {
    address public owner;

    struct SupplyChainStep {
        string stage;
        address handledBy;
        string location;
        uint256 timestamp;
        string notes;
    }

    struct Product {
        string productId;
        string name;
        address manufacturer;
        string batchNo;
        uint256 timestamp;
        bool isRegistered;
        SupplyChainStep[] history;
    }

    mapping(string => Product) private products;
    mapping(address => bool) public approvedManufacturers;

    event ProductRegistered(string productId, string name, address manufacturer, uint256 timestamp);
    event SupplyChainUpdated(string productId, string stage, address handledBy, string location, uint256 timestamp);
    event ManufacturerApproved(address manufacturer);
    event ManufacturerRevoked(address manufacturer);

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner can perform this action");
        _;
    }

    modifier onlyManufacturer() {
        require(approvedManufacturers[msg.sender] || msg.sender == owner, "Not an approved manufacturer");
        _;
    }

    constructor() {
        owner = msg.sender;
        approvedManufacturers[msg.sender] = true;
    }

    function approveManufacturer(address _manufacturer) public onlyOwner {
        approvedManufacturers[_manufacturer] = true;
        emit ManufacturerApproved(_manufacturer);
    }

    function revokeManufacturer(address _manufacturer) public onlyOwner {
        approvedManufacturers[_manufacturer] = false;
        emit ManufacturerRevoked(_manufacturer);
    }

    function registerProduct(
        string memory _productId,
        string memory _name,
        string memory _batchNo,
        uint256 _timestamp
    ) public onlyManufacturer {
        require(!products[_productId].isRegistered, "Product already registered");

        Product storage newProduct = products[_productId];
        newProduct.productId = _productId;
        newProduct.name = _name;
        newProduct.manufacturer = msg.sender;
        newProduct.batchNo = _batchNo;
        newProduct.timestamp = _timestamp;
        newProduct.isRegistered = true;

        // Add initial supply chain step
        newProduct.history.push(SupplyChainStep({
            stage: "manufactured",
            handledBy: msg.sender,
            location: "Factory",
            timestamp: _timestamp,
            notes: "Product created and registered on blockchain"
        }));

        emit ProductRegistered(_productId, _name, msg.sender, _timestamp);
    }

    function updateSupplyChain(
        string memory _productId,
        string memory _stage,
        string memory _location,
        string memory _notes
    ) public {
        require(products[_productId].isRegistered, "Product not registered");
        // In a real scenario, we might want to restrict who can update specific stages
        
        products[_productId].history.push(SupplyChainStep({
            stage: _stage,
            handledBy: msg.sender,
            location: _location,
            timestamp: block.timestamp,
            notes: _notes
        }));

        emit SupplyChainUpdated(_productId, _stage, msg.sender, _location, block.timestamp);
    }

    function verifyProduct(string memory _productId) public view returns (
        bool isRegistered,
        address manufacturer,
        uint256 timestamp,
        string memory name,
        string memory batchNo
    ) {
        Product storage p = products[_productId];
        return (p.isRegistered, p.manufacturer, p.timestamp, p.name, p.batchNo);
    }

    function getProductHistory(string memory _productId) public view returns (SupplyChainStep[] memory) {
        require(products[_productId].isRegistered, "Product not registered");
        return products[_productId].history;
    }
}
