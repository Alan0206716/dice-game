import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { ethers, fhevm } from "hardhat";
import { DiceGame, DiceGame__factory } from "../types";
import { expect } from "chai";
import { FhevmType } from "@fhevm/hardhat-plugin";

type Signers = {
  deployer: HardhatEthersSigner;
  alice: HardhatEthersSigner;
  bob: HardhatEthersSigner;
};

async function deployFixture() {
  const factory = (await ethers.getContractFactory("DiceGame")) as DiceGame__factory;
  const diceGameContract = (await factory.deploy()) as DiceGame;
  const diceGameContractAddress = await diceGameContract.getAddress();

  return { diceGameContract, diceGameContractAddress };
}

describe("DiceGame", function () {
  let signers: Signers;
  let diceGameContract: DiceGame;
  let diceGameContractAddress: string;

  before(async function () {
    const ethSigners: HardhatEthersSigner[] = await ethers.getSigners();
    signers = { deployer: ethSigners[0], alice: ethSigners[1], bob: ethSigners[2] };
  });

  beforeEach(async function () {
    // Check whether the tests are running against an FHEVM mock environment
    if (!fhevm.isMock) {
      console.warn(`This hardhat test suite cannot run on Sepolia Testnet`);
      this.skip();
    }

    ({ diceGameContract, diceGameContractAddress } = await deployFixture());
  });

  it("should initialize with correct default values", async function () {
    const roundInfo = await diceGameContract.getRoundInfo();
    expect(roundInfo.roundNumber).to.eq(0);
    expect(roundInfo.isSettled).to.eq(true);
    
    const admin = await diceGameContract.admin();
    expect(admin).to.eq(signers.deployer.address);
  });

  it("should allow admin to set secret number and start new round", async function () {
    // Set secret number to 7 (large)
    const secretNumber = 7;
    const encryptedSecret = await fhevm
      .createEncryptedInput(diceGameContractAddress, signers.deployer.address)
      .add32(secretNumber)
      .encrypt();

    const tx = await diceGameContract
      .connect(signers.deployer)
      .setSecretNumber(encryptedSecret.handles[0], encryptedSecret.inputProof);
    await tx.wait();

    const roundInfo = await diceGameContract.getRoundInfo();
    expect(roundInfo.roundNumber).to.eq(1);
    expect(roundInfo.isSettled).to.eq(false);
    expect(roundInfo.startTime).to.be.gt(0);
  });

  it("should not allow non-admin to set secret number", async function () {
    const secretNumber = 5;
    const encryptedSecret = await fhevm
      .createEncryptedInput(diceGameContractAddress, signers.alice.address)
      .add32(secretNumber)
      .encrypt();

    await expect(
      diceGameContract
        .connect(signers.alice)
        .setSecretNumber(encryptedSecret.handles[0], encryptedSecret.inputProof)
    ).to.be.revertedWith("Only admin can call this function");
  });

  it("should allow user to guess and return encrypted result", async function () {
    // First, admin sets secret number to 7 (large)
    const secretNumber = 7;
    const encryptedSecret = await fhevm
      .createEncryptedInput(diceGameContractAddress, signers.deployer.address)
      .add32(secretNumber)
      .encrypt();

    let tx = await diceGameContract
      .connect(signers.deployer)
      .setSecretNumber(encryptedSecret.handles[0], encryptedSecret.inputProof);
    await tx.wait();

    // Alice guesses large (1), which should be correct
    const guessLarge = true; // 1 = large
    const encryptedGuess = await fhevm
      .createEncryptedInput(diceGameContractAddress, signers.alice.address)
      .addBool(guessLarge)
      .encrypt();

    tx = await diceGameContract
      .connect(signers.alice)
      .guess(encryptedGuess.handles[0], encryptedGuess.inputProof);
    const receipt = await tx.wait();
    
    // Verify the transaction was successful
    expect(receipt?.status).to.eq(1);

    // Get and decrypt result
    const encryptedResult = await diceGameContract.connect(signers.alice).getMyResult();
    const clearResult = await fhevm.userDecryptEbool(
      encryptedResult,
      diceGameContractAddress,
      signers.alice,
    );

    expect(clearResult).to.eq(true); // Should be correct
  });

  it("should return false when guess is incorrect", async function () {
    // Admin sets secret number to 3 (small)
    const secretNumber = 3;
    const encryptedSecret = await fhevm
      .createEncryptedInput(diceGameContractAddress, signers.deployer.address)
      .add32(secretNumber)
      .encrypt();

    let tx = await diceGameContract
      .connect(signers.deployer)
      .setSecretNumber(encryptedSecret.handles[0], encryptedSecret.inputProof);
    await tx.wait();

    // Alice guesses large (1), which should be incorrect
    const guessLarge = true; // 1 = large
    const encryptedGuess = await fhevm
      .createEncryptedInput(diceGameContractAddress, signers.alice.address)
      .addBool(guessLarge)
      .encrypt();

    tx = await diceGameContract
      .connect(signers.alice)
      .guess(encryptedGuess.handles[0], encryptedGuess.inputProof);
    const receipt = await tx.wait();
    
    // Verify the transaction was successful
    expect(receipt?.status).to.eq(1);

    // Get and decrypt result
    const encryptedResult = await diceGameContract.connect(signers.alice).getMyResult();
    const clearResult = await fhevm.userDecryptEbool(
      encryptedResult,
      diceGameContractAddress,
      signers.alice,
    );

    expect(clearResult).to.eq(false); // Should be incorrect
  });

  it("should not allow user to guess twice in same round", async function () {
    // Set secret number
    const secretNumber = 5;
    const encryptedSecret = await fhevm
      .createEncryptedInput(diceGameContractAddress, signers.deployer.address)
      .add32(secretNumber)
      .encrypt();

    let tx = await diceGameContract
      .connect(signers.deployer)
      .setSecretNumber(encryptedSecret.handles[0], encryptedSecret.inputProof);
    await tx.wait();

    // Alice guesses
    const guessSmall = false; // 0 = small
    const encryptedGuess = await fhevm
      .createEncryptedInput(diceGameContractAddress, signers.alice.address)
      .addBool(guessSmall)
      .encrypt();

    tx = await diceGameContract
      .connect(signers.alice)
      .guess(encryptedGuess.handles[0], encryptedGuess.inputProof);
    await tx.wait();

    // Try to guess again
    await expect(
      diceGameContract
        .connect(signers.alice)
        .guess(encryptedGuess.handles[0], encryptedGuess.inputProof)
    ).to.be.revertedWith("Already guessed in this round");
  });

  it("should allow settling round after duration", async function () {
    // Set secret number
    const secretNumber = 8;
    const encryptedSecret = await fhevm
      .createEncryptedInput(diceGameContractAddress, signers.deployer.address)
      .add32(secretNumber)
      .encrypt();

    let tx = await diceGameContract
      .connect(signers.deployer)
      .setSecretNumber(encryptedSecret.handles[0], encryptedSecret.inputProof);
    await tx.wait();

    // Fast forward time (in mock environment, we can manipulate time)
    // Note: In real testnet, we'd need to wait for actual time
    // For now, we'll test that settleRound can be called
    // In production, you'd use hardhat network helpers to advance time
    
    // Fast forward time using hardhat network helpers
    const { time } = await import("@nomicfoundation/hardhat-network-helpers");
    await time.increase(181); // Increase by 181 seconds to exceed ROUND_DURATION
    
    // Settle the round
    tx = await diceGameContract.settleRound();
    await tx.wait();

    const roundInfo = await diceGameContract.getRoundInfo();
    expect(roundInfo.isSettled).to.eq(true);
  });

  it("should correctly handle small number (1-5)", async function () {
    // Test with number 2 (small)
    const secretNumber = 2;
    const encryptedSecret = await fhevm
      .createEncryptedInput(diceGameContractAddress, signers.deployer.address)
      .add32(secretNumber)
      .encrypt();

    let tx = await diceGameContract
      .connect(signers.deployer)
      .setSecretNumber(encryptedSecret.handles[0], encryptedSecret.inputProof);
    await tx.wait();

    // Alice guesses small (0), should be correct
    const guessSmall = false; // 0 = small
    const encryptedGuess = await fhevm
      .createEncryptedInput(diceGameContractAddress, signers.alice.address)
      .addBool(guessSmall)
      .encrypt();

    tx = await diceGameContract
      .connect(signers.alice)
      .guess(encryptedGuess.handles[0], encryptedGuess.inputProof);
    const receipt = await tx.wait();
    
    // Verify the transaction was successful
    expect(receipt?.status).to.eq(1);

    // Get and decrypt result
    const encryptedResult = await diceGameContract.connect(signers.alice).getMyResult();
    const clearResult = await fhevm.userDecryptEbool(
      encryptedResult,
      diceGameContractAddress,
      signers.alice,
    );

    expect(clearResult).to.eq(true);
  });

  it("should correctly handle large number (6-10)", async function () {
    // Test with number 10 (large)
    const secretNumber = 10;
    const encryptedSecret = await fhevm
      .createEncryptedInput(diceGameContractAddress, signers.deployer.address)
      .add32(secretNumber)
      .encrypt();

    let tx = await diceGameContract
      .connect(signers.deployer)
      .setSecretNumber(encryptedSecret.handles[0], encryptedSecret.inputProof);
    await tx.wait();

    // Alice guesses large (1), should be correct
    const guessLarge = true; // 1 = large
    const encryptedGuess = await fhevm
      .createEncryptedInput(diceGameContractAddress, signers.alice.address)
      .addBool(guessLarge)
      .encrypt();

    tx = await diceGameContract
      .connect(signers.alice)
      .guess(encryptedGuess.handles[0], encryptedGuess.inputProof);
    const receipt = await tx.wait();
    
    // Verify the transaction was successful
    expect(receipt?.status).to.eq(1);

    // Get and decrypt result
    const encryptedResult = await diceGameContract.connect(signers.alice).getMyResult();
    const clearResult = await fhevm.userDecryptEbool(
      encryptedResult,
      diceGameContractAddress,
      signers.alice,
    );

    expect(clearResult).to.eq(true);
  });
});

