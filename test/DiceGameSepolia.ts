import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { ethers, fhevm, deployments } from "hardhat";
import { DiceGame } from "../types";
import { expect } from "chai";
import { FhevmType } from "@fhevm/hardhat-plugin";

type Signers = {
  deployer: HardhatEthersSigner;
  alice: HardhatEthersSigner;
};

describe("DiceGameSepolia", function () {
  let signers: Signers;
  let diceGameContract: DiceGame;
  let diceGameContractAddress: string;
  let step: number;
  let steps: number;

  function progress(message: string) {
    console.log(`${++step}/${steps} ${message}`);
  }

  before(async function () {
    if (fhevm.isMock) {
      console.warn(`This hardhat test suite can only run on Sepolia Testnet`);
      this.skip();
    }

    try {
      const DiceGameDeployment = await deployments.get("DiceGame");
      diceGameContractAddress = DiceGameDeployment.address;
      diceGameContract = await ethers.getContractAt("DiceGame", diceGameContractAddress);
    } catch (e) {
      (e as Error).message += ". Call 'npx hardhat deploy --network sepolia'";
      throw e;
    }

    const ethSigners: HardhatEthersSigner[] = await ethers.getSigners();
    signers = { deployer: ethSigners[0], alice: ethSigners[1] };
  });

  beforeEach(async () => {
    step = 0;
    steps = 0;
  });

  it("should allow admin to set secret number and user to guess", async function () {
    steps = 15;

    this.timeout(4 * 60000);

    progress("Getting round info...");
    let roundInfo = await diceGameContract.getRoundInfo();
    const initialRound = roundInfo.roundNumber;

    progress("Encrypting secret number '7' (large)...");
    const secretNumber = 7;
    const encryptedSecret = await fhevm
      .createEncryptedInput(diceGameContractAddress, signers.deployer.address)
      .add32(secretNumber)
      .encrypt();

    progress(
      `Call setSecretNumber(7) DiceGame=${diceGameContractAddress} handle=${ethers.hexlify(encryptedSecret.handles[0])} signer=${signers.deployer.address}...`,
    );
    let tx = await diceGameContract
      .connect(signers.deployer)
      .setSecretNumber(encryptedSecret.handles[0], encryptedSecret.inputProof);
    await tx.wait();

    progress("Getting updated round info...");
    roundInfo = await diceGameContract.getRoundInfo();
    expect(roundInfo.roundNumber).to.eq(initialRound + 1);
    expect(roundInfo.isSettled).to.eq(false);

    progress("Encrypting guess 'large' (true)...");
    const guessLarge = true; // 1 = large
    const encryptedGuess = await fhevm
      .createEncryptedInput(diceGameContractAddress, signers.alice.address)
      .addBool(guessLarge)
      .encrypt();

    progress(
      `Call guess(large) DiceGame=${diceGameContractAddress} handle=${ethers.hexlify(encryptedGuess.handles[0])} signer=${signers.alice.address}...`,
    );
    tx = await diceGameContract
      .connect(signers.alice)
      .guess(encryptedGuess.handles[0], encryptedGuess.inputProof);
    await tx.wait();

    progress("Getting encrypted result...");
    const encryptedResult = await diceGameContract.getMyResult();

    progress(`Decrypting result=${ethers.hexlify(encryptedResult)}...`);
    const clearResult = await fhevm.userDecryptEbool(
      encryptedResult,
      diceGameContractAddress,
      signers.alice,
    );
    progress(`Clear result=${clearResult}`);

    expect(clearResult).to.eq(true); // Should be correct since 7 > 5
  });

  it("should return false for incorrect guess", async function () {
    steps = 15;

    this.timeout(4 * 60000);

    progress("Encrypting secret number '3' (small)...");
    const secretNumber = 3;
    const encryptedSecret = await fhevm
      .createEncryptedInput(diceGameContractAddress, signers.deployer.address)
      .add32(secretNumber)
      .encrypt();

    progress("Setting secret number...");
    let tx = await diceGameContract
      .connect(signers.deployer)
      .setSecretNumber(encryptedSecret.handles[0], encryptedSecret.inputProof);
    await tx.wait();

    progress("Encrypting guess 'large' (true)...");
    const guessLarge = true; // 1 = large, but secret is 3 (small)
    const encryptedGuess = await fhevm
      .createEncryptedInput(diceGameContractAddress, signers.alice.address)
      .addBool(guessLarge)
      .encrypt();

    progress("Submitting guess...");
    tx = await diceGameContract
      .connect(signers.alice)
      .guess(encryptedGuess.handles[0], encryptedGuess.inputProof);
    await tx.wait();

    progress("Getting and decrypting result...");
    const encryptedResult = await diceGameContract.getMyResult();
    const clearResult = await fhevm.userDecryptEbool(
      encryptedResult,
      diceGameContractAddress,
      signers.alice,
    );

    expect(clearResult).to.eq(false); // Should be incorrect
  });
});



