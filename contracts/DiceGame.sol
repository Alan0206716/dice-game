// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, euint32, ebool, externalEuint32, externalEbool} from "@fhevm/solidity/lib/FHE.sol";

/// @title Dice Game Contract with FHE Encryption
/// @notice A privacy-preserving dice game where users guess if the secret number (1-10) is small (1-5) or large (6-10)
/// @dev The secret number is encrypted and never revealed. Only comparison results are returned.
/// @dev For local development (Hardhat), this contract works without SepoliaConfig (uses mock FHEVM)
/// @dev For Sepolia deployment, import and inherit SepoliaConfig from "@fhevm/solidity/config/ZamaConfig.sol"
contract DiceGame {
    // Encrypted secret number (1-10)
    euint32 private _secretNumber;
    
    // Current round number
    uint256 private _roundNumber;
    
    // Timestamp when current round started
    uint256 private _roundStartTime;
    
    // Round duration in seconds (3 minutes = 180 seconds)
    uint256 public constant ROUND_DURATION = 180;
    
    // Whether current round is settled
    bool private _isSettled;
    
    // Admin address who can set new secret numbers
    address public admin;
    
    // Mapping from user address to their encrypted guess result for current round
    mapping(address => ebool) private _userResults;
    
    // Mapping from user address to whether they have guessed in current round
    mapping(address => bool) private _hasGuessed;
    
    event RoundStarted(uint256 roundNumber, uint256 startTime);
    event RoundSettled(uint256 roundNumber);
    event GuessSubmitted(address indexed user, uint256 roundNumber);
    event ResultDecrypted(address indexed user, bool isCorrect);
    
    modifier onlyAdmin() {
        require(msg.sender == admin, "Only admin can call this function");
        _;
    }
    
    modifier roundActive() {
        require(!_isSettled && block.timestamp < _roundStartTime + ROUND_DURATION, "Round not active");
        _;
    }
    
    constructor() {
        admin = msg.sender;
        _roundNumber = 0;
        _isSettled = true;
    }
    
    /// @notice Set a new encrypted secret number for a new round
    /// @param encryptedSecret The encrypted secret number (must be 1-10)
    /// @param inputProof The proof for the encrypted input
    /// @dev Only admin can call this. Starts a new round.
    function setSecretNumber(externalEuint32 encryptedSecret, bytes calldata inputProof) external onlyAdmin {
        euint32 secret = FHE.fromExternal(encryptedSecret, inputProof);
        
        // For MVP, we trust admin to provide valid range (1-10)
        // In production, add proper range verification
        // Note: Range checks would be done here in production
        
        _secretNumber = secret;
        _roundNumber++;
        _roundStartTime = block.timestamp;
        _isSettled = false;
        
        // Note: In production, you might want to keep history
        // We don't clear user data here as it's per-round and will be overwritten
        
        FHE.allowThis(_secretNumber);
        
        emit RoundStarted(_roundNumber, _roundStartTime);
    }
    
    /// @notice Submit a guess (0 = small, 1 = large)
    /// @param encryptedGuess The encrypted guess bit (0 for small 1-5, 1 for large 6-10)
    /// @param inputProof The proof for the encrypted input
    /// @return encryptedResult The encrypted result (true if correct, false otherwise)
    function guess(externalEbool encryptedGuess, bytes calldata inputProof) 
        external 
        roundActive 
        returns (ebool encryptedResult) 
    {
        require(!_hasGuessed[msg.sender], "Already guessed in this round");
        
        ebool guessBit = FHE.fromExternal(encryptedGuess, inputProof);
        
        // Calculate if secret is large (6-10), i.e., secret > 5
        euint32 five = FHE.asEuint32(5);
        ebool isSecretLarge = FHE.gt(_secretNumber, five);
        
        // XNOR operation: result is true if guess matches reality
        // XNOR(a, b) = NOT(XOR(a, b)) = (a AND b) OR (NOT a AND NOT b)
        // We can use equality: result = (guess == isSecretLarge)
        ebool result = FHE.eq(guessBit, isSecretLarge);
        
        _userResults[msg.sender] = result;
        _hasGuessed[msg.sender] = true;
        
        // Allow user to decrypt their result
        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        
        emit GuessSubmitted(msg.sender, _roundNumber);
        
        return result;
    }
    
    /// @notice Get the encrypted result for the caller
    /// @return The encrypted result (true if guess was correct)
    function getMyResult() external view returns (ebool) {
        require(_hasGuessed[msg.sender], "No guess submitted");
        return _userResults[msg.sender];
    }
    
    /// @notice Settle the current round (can be called by anyone after round duration)
    /// @dev Marks the round as settled and allows admin to start a new round
    function settleRound() external {
        require(!_isSettled, "Round already settled");
        require(block.timestamp >= _roundStartTime + ROUND_DURATION, "Round not finished");
        
        _isSettled = true;
        
        emit RoundSettled(_roundNumber);
    }
    
    /// @notice Get current round information
    /// @return roundNumber Current round number
    /// @return startTime Round start timestamp
    /// @return isSettled Whether round is settled
    /// @return timeRemaining Seconds remaining in current round (0 if settled or expired)
    function getRoundInfo() external view returns (
        uint256 roundNumber,
        uint256 startTime,
        bool isSettled,
        uint256 timeRemaining
    ) {
        roundNumber = _roundNumber;
        startTime = _roundStartTime;
        isSettled = _isSettled;
        
        if (_isSettled || block.timestamp >= _roundStartTime + ROUND_DURATION) {
            timeRemaining = 0;
        } else {
            timeRemaining = (_roundStartTime + ROUND_DURATION) - block.timestamp;
        }
    }
    
    /// @notice Check if user has guessed in current round
    /// @param user The user address to check
    /// @return Whether the user has guessed
    function hasUserGuessed(address user) external view returns (bool) {
        return _hasGuessed[user];
    }
    
    /// @notice Get the encrypted secret number (for admin verification, still encrypted)
    /// @return The encrypted secret number
    function getSecretNumber() external view returns (euint32) {
        return _secretNumber;
    }
}

