"use client";

import { ConnectButton } from "@rainbow-me/rainbowkit";
import Image from "next/image";

export function Navbar() {
  return (
    <nav className="flex w-full px-3 md:px-0 h-fit py-10 justify-between items-center">
      <Image
        src="/dice-logo.svg"
        alt="Dice Game Logo"
        width={120}
        height={120}
      />
      <div className="flex items-center">
        <ConnectButton />
      </div>
    </nav>
  );
}



