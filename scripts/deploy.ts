import { ethers } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log(`Deployer: ${deployer.address}`);
  
  // 1. Deploy MockERC20 Tokens
  console.log("Deploying MockERC20 tokens...");
  
  const MockERC20 = await ethers.getContractFactory("MockERC20");
  
  const initialMethSupply = ethers.parseUnits("10000000", 18); // 10M METH
  const meth = await MockERC20.deploy(
    "Mock ETH",
    "METH",
    initialMethSupply
  );
  await meth.waitForDeployment();
  console.log(`METH deployed: ${await meth.getAddress()}`);
  
  const initialMbtcSupply = ethers.parseUnits("1000000", 18); // 1M MBTC
  const mbtc = await MockERC20.deploy(
    "Mock BTC",
    "MBTC",
    initialMbtcSupply
  );
  await mbtc.waitForDeployment();
  console.log(`MBTC deployed: ${await mbtc.getAddress()}`);

  const initialUsdtSupply = ethers.parseUnits("1000000000", 18); // 1B USDT
  const usdt = await MockERC20.deploy(
    "USD Tether",
    "USDT",
    initialUsdtSupply
  );
  await usdt.waitForDeployment();
  console.log(`USDT deployed: ${await usdt.getAddress()}`);
  
  
  // 2. Deploy Price Oracle
  console.log("Deploying MultiTokenPriceOracle...");
  const PriceOracle = await ethers.getContractFactory("MultiTokenPriceOracle");
  const priceOracle = await PriceOracle.deploy();
  await priceOracle.waitForDeployment();
  console.log(`PriceOracle deployed: ${await priceOracle.getAddress()}`);
  
  // 3. Deploy AMM
  console.log("Deploying AMM...");
  const AMM = await ethers.getContractFactory("AMM");
  const amm = await AMM.deploy();
  await amm.waitForDeployment();
  console.log(`AMM deployed: ${await amm.getAddress()}`);
  
  // 4. Deploy LendingPool
  console.log("Deploying LendingPool...");
  const LendingPool = await ethers.getContractFactory("LendingPool");
  const lendingPool = await LendingPool.deploy(
    await mbtc.getAddress(),  // Collateral token
    await meth.getAddress(),   // Borrow token
    await priceOracle.getAddress(),
    300,    // 3% APR
    150,    // 150% collateral ratio
    120,    // 120% liquidation threshold
    5       // 5% liquidation bonus
  );
  await lendingPool.waitForDeployment();
  console.log(`LendingPool deployed: ${await lendingPool.getAddress()}`);
  
  // 5. Deploy Staking
  console.log("Deploying Staking...");
  const Staking = await ethers.getContractFactory("Staking");
  const staking = await Staking.deploy(
    await meth.getAddress(),
    await mbtc.getAddress()
  );
  await staking.waitForDeployment();
  console.log(`Staking deployed: ${await staking.getAddress()}`);
  
  // 6. Deploy PortfolioTracker
  console.log("Deploying PortfolioTracker...");
  const PortfolioTracker = await ethers.getContractFactory("PortfolioTracker");
  const portfolioTracker = await PortfolioTracker.deploy();
  await portfolioTracker.waitForDeployment();
  console.log(`PortfolioTracker deployed: ${await portfolioTracker.getAddress()}`);
  
  // --- POST-DEPLOYMENT CONFIGURATION ---
  console.log("\nStarting post-deployment configuration...");
  
  // A. Set prices in Oracle
  console.log("Setting token prices...");
  const mbtcPriceUSD = ethers.parseUnits("120000", 18); // $120,000
  const methPriceUSD = ethers.parseUnits("4000", 18);  // $4,000
  const usdtPriceUSD = ethers.parseUnits("1", 18);     // $1
  
  let tx = await priceOracle.setPrice(
    await mbtc.getAddress(), 
    mbtcPriceUSD
  );
  await tx.wait();
  console.log("Set MBTC price");
  
  tx = await priceOracle.setPrice(
    await meth.getAddress(), 
    methPriceUSD
  );
  await tx.wait();
  console.log("Set METH price");
  
  tx = await priceOracle.setPrice(
    await usdt.getAddress(), 
    usdtPriceUSD
  );
  await tx.wait();
  console.log("Set USDT price");
  
  // B. Fund LendingPool
  console.log("Funding LendingPool...");
  const lendingPoolFunding = ethers.parseUnits("100000", 18);
  tx = await meth.transfer(
    await lendingPool.getAddress(),
    lendingPoolFunding
  );
  await tx.wait();
  console.log(`Transferred ${lendingPoolFunding} METH to LendingPool`);
  
  // C. Fund Staking and set reward rate
  console.log("Configuring Staking contract...");
  const stakingRewardFunding = ethers.parseUnits("50000", 18);
  tx = await mbtc.transfer(
    await staking.getAddress(),
    stakingRewardFunding
  );
  await tx.wait();
  console.log(`Transferred ${stakingRewardFunding} MBTC to Staking`);

  // D. Add Liquidity to AMM
  console.log("Adding liquidity to AMM...");
  
  // Calculate total amounts needed for all liquidity provisions
  // MBTC/METH pair:
  const mbtcMethAmount = ethers.parseUnits("1000", 18); // 1,000 MBTC
  const methMbtcAmount = ethers.parseUnits("30000", 18); // 30,000 METH
  
  // METH/USDT pair:
  const methUsdtAmount = ethers.parseUnits("10000", 18); // 10,000 METH
  const usdtMethAmount = ethers.parseUnits("40000000", 18); // 40,000,000 USDT
  
  // MBTC/USDT pair:
  const mbtcUsdtAmount = ethers.parseUnits("500", 18); // 500 MBTC
  const usdtMbtcAmount = ethers.parseUnits("60000000", 18); // 60,000,000 USDT
  
  // Approve tokens for AMM (approve total amounts needed)
  console.log("Approving tokens for AMM...");
  // For MBTC, we need: mbtcMethAmount + mbtcUsdtAmount = 1,000 + 500 = 1,500
  tx = await mbtc.approve(await amm.getAddress(), ethers.parseUnits("1500", 18));
  await tx.wait();
  console.log(`Approved 1,500 MBTC for AMM`);
  
  // For METH, we need: methMbtcAmount + methUsdtAmount = 30,000 + 10,000 = 40,000
  tx = await meth.approve(await amm.getAddress(), ethers.parseUnits("40000", 18));
  await tx.wait();
  console.log(`Approved 40,000 METH for AMM`);
  
  // For USDT, we need: usdtMethAmount + usdtMbtcAmount = 40,000,000 + 60,000,000 = 100,000,000
  tx = await usdt.approve(await amm.getAddress(), ethers.parseUnits("100000000", 18));
  await tx.wait();
  console.log(`Approved 100,000,000 USDT for AMM`);
  
  // Add liquidity for MBTC/METH pair
  console.log("Adding liquidity for MBTC/METH pair...");
  tx = await amm.addLiquidity(
    await mbtc.getAddress(),
    await meth.getAddress(),
    mbtcMethAmount,
    methMbtcAmount,
    0,
    0,
    deployer.address
  );
  await tx.wait();
  console.log(`Added liquidity: ${mbtcMethAmount} MBTC and ${methMbtcAmount} METH`);
  
  // Add liquidity for METH/USDT pair
  console.log("Adding liquidity for METH/USDT pair...");
  tx = await amm.addLiquidity(
    await meth.getAddress(),
    await usdt.getAddress(),
    methUsdtAmount,
    usdtMethAmount,
    0,
    0,
    deployer.address
  );
  await tx.wait();
  console.log(`Added liquidity: ${methUsdtAmount} METH and ${usdtMethAmount} USDT`);
  
  // Add liquidity for MBTC/USDT pair
  console.log("Adding liquidity for MBTC/USDT pair...");
  tx = await amm.addLiquidity(
    await mbtc.getAddress(),
    await usdt.getAddress(),
    mbtcUsdtAmount,
    usdtMbtcAmount,
    0,
    0,
    deployer.address
  );
  await tx.wait();
  console.log(`Added liquidity: ${mbtcUsdtAmount} MBTC and ${usdtMbtcAmount} USDT`);
  
  console.log("\n=== DEPLOYMENT COMPLETE ===");
  console.log("Contracts:");
  console.log(`METH: ${await meth.getAddress()}`);
  console.log(`MBTC: ${await mbtc.getAddress()}`);
  console.log(`USDT: ${await usdt.getAddress()}`);
  console.log(`PriceOracle: ${await priceOracle.getAddress()}`);
  console.log(`AMM: ${await amm.getAddress()}`);
  console.log(`LendingPool: ${await lendingPool.getAddress()}`);
  console.log(`Staking: ${await staking.getAddress()}`);
  console.log(`PortfolioTracker: ${await portfolioTracker.getAddress()}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});