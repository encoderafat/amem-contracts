// Type definitions for hardhat ethers import
declare module "hardhat" {
  import { HardhatEthersHelpers } from "@nomicfoundation/hardhat-ethers/types";
  import { ethers } from "ethers";
  
  export { ethers };
  export const ethers: typeof import("ethers") & HardhatEthersHelpers;
}