import { task } from "hardhat/config";
import type { TaskArguments } from "hardhat/types";

task("dicegame:info", "Get DiceGame contract information")
  .addParam("address", "The address of the DiceGame contract")
  .setAction(async (taskArgs: TaskArguments, { ethers }) => {
    const diceGameAddress = taskArgs.address;
    const diceGameFactory = await ethers.getContractFactory("DiceGame");
    const diceGame = diceGameFactory.attach(diceGameAddress);

    const roundInfo = await diceGame.getRoundInfo();
    console.log("Round Information:");
    console.log(`  Round Number: ${roundInfo.roundNumber}`);
    console.log(`  Start Time: ${roundInfo.startTime}`);
    console.log(`  Is Settled: ${roundInfo.isSettled}`);
    console.log(`  Time Remaining: ${roundInfo.timeRemaining} seconds`);
    
    const admin = await diceGame.admin();
    console.log(`  Admin: ${admin}`);
  });

