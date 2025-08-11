// Type definitions for hardhat ethers import
declare module "hardhat" {
  import type { HardhatEthersHelpers } from "@nomicfoundation/hardhat-ethers/types";
  import type { ethers } from "ethers";
  
  export { ethers };
  export const ethers: typeof import("ethers") & HardhatEthersHelpers;
}