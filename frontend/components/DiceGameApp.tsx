"use client";

import { useFhevm } from "../fhevm/useFhevm";
import { useInMemoryStorage } from "../hooks/useInMemoryStorage";
import { useDiceGame } from "@/hooks/useDiceGame";
import { useEthersSigner } from "@/hooks/useEthersSigner";
import { useAccount, useChainId } from "wagmi";
import { useMemo, useRef, useState, useEffect } from "react";
import { ethers } from "ethers";
import { errorNotDeployed } from "./ErrorNotDeployed";

export const DiceGameApp = () => {
  const { storage: fhevmDecryptionSignatureStorage } = useInMemoryStorage();
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);
  
  const ethersSigner = useEthersSigner({ chainId });
  const ethersReadonlyProvider = useMemo(() => {
    if (!chainId) return undefined;
    if (chainId === 31337) {
      return new ethers.JsonRpcProvider("http://localhost:8545");
    }
    return new ethers.JsonRpcProvider(`https://sepolia.infura.io/v3/${process.env.NEXT_PUBLIC_INFURA_API_KEY || ""}`);
  }, [chainId]);

  const sameChain = useRef((currentChainId: number | undefined) => {
    return currentChainId === chainId;
  });

  const sameSigner = useRef((currentSigner: ethers.JsonRpcSigner | undefined) => {
    return currentSigner === ethersSigner;
  });

  const initialMockChains = useMemo(() => ({ 31337: "http://localhost:8545" }), []);

  const {
    instance: fhevmInstance,
    status: fhevmStatus,
    error: fhevmError,
  } = useFhevm({
    provider: typeof window !== "undefined" ? window.ethereum : undefined,
    chainId,
    initialMockChains,
    enabled: true,
  });

  const diceGame = useDiceGame({
    instance: fhevmInstance,
    fhevmDecryptionSignatureStorage,
    chainId,
    ethersSigner,
    ethersReadonlyProvider,
    sameChain,
    sameSigner,
    userAddress: address,
  });

  const buttonClass =
    "inline-flex items-center justify-center rounded-xl bg-black px-4 py-4 font-semibold text-white shadow-sm " +
    "transition-colors duration-200 hover:bg-blue-700 active:bg-blue-800 " +
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 " +
    "disabled:opacity-50 disabled:pointer-events-none";

  const titleClass = "font-semibold text-black text-lg mt-4";

  // Prevent hydration mismatch by waiting for client-side mount
  if (!mounted) {
    return (
      <div className="grid w-full gap-4">
        <div className="col-span-full mx-20 bg-black text-white">
          <p className="font-semibold text-3xl m-5">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isConnected) {
    return (
      <div className="grid w-full gap-4">
        <div className="col-span-full mx-20 bg-black text-white">
          <p className="font-semibold text-3xl m-5">
            Privacy-Preserving Dice Game -{" "}
            <span className="font-mono font-normal text-gray-400">
              DiceGame.sol
            </span>
          </p>
        </div>
        <div className="col-span-full mx-20 text-center py-10">
          <h2 className="text-2xl font-bold mb-4">Connect Your Wallet</h2>
          <p className="text-gray-600 mb-6">Please connect your wallet to play the dice game</p>
          <p className="text-sm text-gray-500">Use the Connect Wallet button in the top right corner</p>
        </div>
      </div>
    );
  }

  if (diceGame.isDeployed === false) {
    return errorNotDeployed(chainId);
  }

  const formatTime = (seconds: bigint) => {
    const s = Number(seconds);
    if (s <= 0) return "0:00";
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  return (
    <div className="grid w-full gap-4">
      <div className="col-span-full mx-20 bg-black text-white">
        <p className="font-semibold text-3xl m-5">
          Privacy-Preserving Dice Game -{" "}
          <span className="font-mono font-normal text-gray-400">
            DiceGame.sol
          </span>
        </p>
      </div>

      <div className="col-span-full mx-20 mt-4 px-5 pb-4 rounded-lg bg-white border-2 border-black">
        <p className={titleClass}>Round Information</p>
        {diceGame.roundInfo ? (
          <>
            <p className="text-black">
              Round Number:{" "}
              <span className="font-mono font-semibold text-black">
                {diceGame.roundInfo.roundNumber.toString()}
              </span>
            </p>
            <p className="text-black">
              Status:{" "}
              <span className="font-mono font-semibold text-black">
                {diceGame.roundInfo.isSettled ? "Settled" : "Active"}
              </span>
            </p>
            {!diceGame.roundInfo.isSettled && (
              <p className="text-black">
                Time Remaining:{" "}
                <span className="font-mono font-semibold text-black">
                  {formatTime(diceGame.roundInfo.timeRemaining)}
                </span>
              </p>
            )}
            <p className="text-black">
              Has Guessed:{" "}
              <span className="font-mono font-semibold text-black">
                {diceGame.hasGuessed ? "Yes" : "No"}
              </span>
            </p>
          </>
        ) : (
          <p className="text-black">Loading round information...</p>
        )}
      </div>

      {diceGame.roundInfo && !diceGame.roundInfo.isSettled && diceGame.roundInfo.timeRemaining > 0 && (
        <div className="col-span-full mx-20 px-4 pb-4 rounded-lg bg-white border-2 border-black">
          <p className={titleClass}>Make Your Guess</p>
          <p className="text-black mb-4">
            Guess if the secret number (1-10) is Small (1-5) or Large (6-10)
          </p>
          <div className="grid grid-cols-2 gap-4">
            <button
              className={buttonClass}
              disabled={!diceGame.canGuess}
              onClick={() => diceGame.guess(false)}
            >
              {diceGame.canGuess
                ? "Guess Small (1-5)"
                : diceGame.isGuessing
                  ? "Submitting..."
                  : "Cannot guess"}
            </button>
            <button
              className={buttonClass}
              disabled={!diceGame.canGuess}
              onClick={() => diceGame.guess(true)}
            >
              {diceGame.canGuess
                ? "Guess Large (6-10)"
                : diceGame.isGuessing
                  ? "Submitting..."
                  : "Cannot guess"}
            </button>
          </div>
        </div>
      )}

      {diceGame.hasGuessed && diceGame.resultHandle && (
        <div className="col-span-full mx-20 px-4 pb-4 rounded-lg bg-white border-2 border-black">
          <p className={titleClass}>Your Result</p>
          {diceGame.clearResult !== undefined ? (
            <p className="text-black text-xl font-bold">
              {diceGame.clearResult ? "✓ Correct!" : "✗ Incorrect"}
            </p>
          ) : (
            <>
              <p className="text-black mb-4">Your result is encrypted. Decrypt to see if you guessed correctly.</p>
              <button
                className={buttonClass}
                disabled={!diceGame.canDecrypt}
                onClick={diceGame.decryptResult}
              >
                {diceGame.canDecrypt
                  ? "Decrypt Result"
                  : diceGame.isDecrypting
                    ? "Decrypting..."
                    : "Cannot decrypt"}
              </button>
            </>
          )}
        </div>
      )}

      <div className="col-span-full mx-20 px-4 pb-4 rounded-lg bg-white border-2 border-black">
        <p className={titleClass}>Admin Panel</p>
        <p className="text-black mb-4">
          Set a new secret number (1-10) to start a new round
        </p>
        <div className="grid grid-cols-5 gap-2 mb-4">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
            <button
              key={num}
              className="px-4 py-2 bg-gray-200 hover:bg-gray-300 rounded disabled:opacity-50"
              disabled={!diceGame.canSetSecret}
              onClick={() => diceGame.setSecretNumber(num)}
            >
              {num}
            </button>
          ))}
        </div>
        {diceGame.roundInfo && !diceGame.roundInfo.isSettled && diceGame.roundInfo.timeRemaining === 0n && (
          <button
            className={buttonClass}
            disabled={!diceGame.canSettle}
            onClick={diceGame.settleRound}
          >
            {diceGame.canSettle
              ? "Settle Round"
              : diceGame.isSettling
                ? "Settling..."
                : "Cannot settle"}
          </button>
        )}
      </div>

      <div className="col-span-full mx-20 p-4 rounded-lg bg-white border-2 border-black">
        <p className={titleClass}>Status</p>
        <p className="text-black">
          Message: <span className="font-mono font-semibold text-black">{diceGame.message || "Ready"}</span>
        </p>
        <p className="text-black">
          FHEVM Status: <span className="font-mono font-semibold text-black">{fhevmStatus}</span>
        </p>
        {fhevmError && (
          <p className="text-red-500">
            FHEVM Error: <span className="font-mono font-semibold">{fhevmError.message}</span>
          </p>
        )}
      </div>
    </div>
  );
};

