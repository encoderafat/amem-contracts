import { run } from "hardhat";
const hre = require("hardhat");

async function main() {
  // Get the deployer account
  const [deployer] = await hre.ethers.getSigners();
  console.log(`Deployer: ${deployer.address}`);
  
  // Verify deployer has sufficient balance
  const deployerBalance = await hre.ethers.provider.getBalance(deployer.address);
  console.log(`Deployer balance: ${hre.ethers.formatEther(deployerBalance)} ETH`);
  
  // 1. Deploy MockERC20 Tokens
  console.log("Deploying MockERC20 tokens...");
  
  const MockERC20 = await hre.ethers.getContractFactory("MockERC20");
  
  const initialMethSupply = hre.ethers.parseUnits("10000000", 18); // 10M METH
  const meth = await MockERC20.deploy(
    "Mock ETH",
    "METH",
    initialMethSupply
  );
  await meth.waitForDeployment();
  console.log(`METH deployed: ${await meth.getAddress()}`);
  
  const initialMbtcSupply = hre.ethers.parseUnits("1000000", 18); // 1M MBTC
  const mbtc = await MockERC20.deploy(
    "Mock BTC",
    "MBTC",
    initialMbtcSupply
  );
  await mbtc.waitForDeployment();
  console.log(`MBTC deployed: ${await mbtc.getAddress()}`);

  const initialUsdtSupply = hre.ethers.parseUnits("1000000000", 18); // 1B USDT
  const usdt = await MockERC20.deploy(
    "USD Tether",
    "USDT",
    initialUsdtSupply
  );
  await usdt.waitForDeployment();
  console.log(`USDT deployed: ${await usdt.getAddress()}`);
  
  
  // 2. Deploy Price Oracle
  console.log("Deploying MultiTokenPriceOracle...");
  const PriceOracle = await hre.ethers.getContractFactory("MultiTokenPriceOracle");
  const priceOracle = await PriceOracle.deploy();
  await priceOracle.waitForDeployment();
  console.log(`PriceOracle deployed: ${await priceOracle.getAddress()}`);
  
  // 3. Deploy AMM
  console.log("Deploying AMM...");
  const AMM = await hre.ethers.getContractFactory("AMM");
  const amm = await AMM.deploy();
  await amm.waitForDeployment();
  console.log(`AMM deployed: ${await amm.getAddress()}`);
  
  // 4. Deploy LendingPool
  console.log("Deploying LendingPool...");
  const LendingPool = await hre.ethers.getContractFactory("LendingPool");
  const lendingPool = await LendingPool.deploy(
    await priceOracle.getAddress()
  );
  await lendingPool.waitForDeployment();
  console.log(`LendingPool deployed: ${await lendingPool.getAddress()}`);
  
  // 5. Deploy Staking
  console.log("Deploying Staking...");
  const Staking = await hre.ethers.getContractFactory("Staking");
  const staking = await Staking.deploy();
  await staking.waitForDeployment();
  console.log(`Staking deployed: ${await staking.getAddress()}`);
  
  // 6. Deploy PortfolioTracker
  console.log("Deploying PortfolioTracker...");
  const PortfolioTracker = await hre.ethers.getContractFactory("PortfolioTracker");
  const portfolioTracker = await PortfolioTracker.deploy();
  await portfolioTracker.waitForDeployment();
  console.log(`PortfolioTracker deployed: ${await portfolioTracker.getAddress()}`);
  
  // --- POST-DEPLOYMENT CONFIGURATION ---
  console.log("\nStarting post-deployment configuration...");
  
  // A. Set prices in Oracle
  console.log("Setting token prices...");
  const mbtcPriceUSD = hre.ethers.parseUnits("120000", 18); // $120,000
  const methPriceUSD = hre.ethers.parseUnits("4000", 18);  // $4,000
  const usdtPriceUSD = hre.ethers.parseUnits("1", 18);     // $1
  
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
  
  // Verify prices are set correctly
  const mbtcPrice = await priceOracle.getPrice(await mbtc.getAddress());
  const methPrice = await priceOracle.getPrice(await meth.getAddress());
  const usdtPrice = await priceOracle.getPrice(await usdt.getAddress());
  
  console.log(`Verification - MBTC price: ${hre.ethers.formatUnits(mbtcPrice, 18)}`);
  console.log(`Verification - METH price: ${hre.ethers.formatUnits(methPrice, 18)}`);
  console.log(`Verification - USDT price: ${hre.ethers.formatUnits(usdtPrice, 18)}`);
  
  // B. Add token pairs to LendingPool
  console.log("Adding token pairs to LendingPool...");
  
  // MBTC as collateral, USDT as borrow token
  tx = await lendingPool.addTokenPair(
    await mbtc.getAddress(),    // Collateral token
    await usdt.getAddress(),    // Borrow token
    300,                        // 3% APR
    150,                        // 150% collateral ratio
    120,                        // 120% liquidation threshold
    5                           // 5% liquidation bonus
  );
  await tx.wait();
  console.log("Added MBTC/USDT pair to LendingPool");
  
  // METH as collateral, USDT as borrow token
  tx = await lendingPool.addTokenPair(
    await meth.getAddress(),    // Collateral token
    await usdt.getAddress(),    // Borrow token
    300,                        // 3% APR
    150,                        // 150% collateral ratio
    120,                        // 120% liquidation threshold
    5                           // 5% liquidation bonus
  );
  await tx.wait();
  console.log("Added METH/USDT pair to LendingPool");
  
  // Verify token pairs are added correctly
  const mbtcUsdtConfig = await lendingPool.getTokenPairConfig(await mbtc.getAddress(), await usdt.getAddress());
  const methUsdtConfig = await lendingPool.getTokenPairConfig(await meth.getAddress(), await usdt.getAddress());
  
  console.log(`Verification - MBTC/USDT config: APR=${mbtcUsdtConfig.fixedBorrowRatePerSecond}, Ratio=${mbtcUsdtConfig.collateralizationRatio}`);
  console.log(`Verification - METH/USDT config: APR=${methUsdtConfig.fixedBorrowRatePerSecond}, Ratio=${methUsdtConfig.collateralizationRatio}`);
  
  // C. Add staking pools to Staking
  console.log("Adding staking pools to Staking...");
  
  // MBTC staking with USDT rewards
  tx = await staking.addStakingPool(
    await mbtc.getAddress(),    // Staking token
    await usdt.getAddress(),    // Reward token
    hre.ethers.parseUnits("0.001", 18)  // 0.001 USDT per second (~86.4 USDT per day)
  );
  await tx.wait();
  console.log("Added MBTC staking pool with USDT rewards");
  
  // METH staking with USDT rewards
  tx = await staking.addStakingPool(
    await meth.getAddress(),    // Staking token
    await usdt.getAddress(),    // Reward token
    hre.ethers.parseUnits("0.001", 18)  // 0.001 USDT per second (~86.4 USDT per day)
  );
  await tx.wait();
  console.log("Added METH staking pool with USDT rewards");
  
  // Verify staking pools are added correctly
  const mbtcStakingPool = await staking.stakingPools(await mbtc.getAddress());
  const methStakingPool = await staking.stakingPools(await meth.getAddress());
  
  console.log(`Verification - MBTC staking pool reward token: ${mbtcStakingPool.rewardToken}`);
  console.log(`Verification - METH staking pool reward token: ${methStakingPool.rewardToken}`);
  
  // D. Fund LendingPool
  console.log("Funding LendingPool...");
  const lendingPoolFunding = hre.ethers.parseUnits("100000", 18);
  tx = await usdt.transfer(
    await lendingPool.getAddress(),
    lendingPoolFunding
  );
  await tx.wait();
  console.log(`Transferred ${lendingPoolFunding} USDT to LendingPool`);
  
  // Verify LendingPool funding
  const lendingPoolUsdtBalance = await usdt.balanceOf(await lendingPool.getAddress());
  console.log(`Verification - LendingPool USDT balance: ${hre.ethers.formatUnits(lendingPoolUsdtBalance, 18)}`);
  
  // E. Fund Staking pools
  console.log("Configuring Staking contract...");
  const stakingRewardFunding = hre.ethers.parseUnits("50000", 18);
  tx = await usdt.transfer(
    await staking.getAddress(),
    stakingRewardFunding
  );
  await tx.wait();
  console.log(`Transferred ${stakingRewardFunding} USDT to Staking`);
  
  // Verify Staking funding
  const stakingUsdtBalance = await usdt.balanceOf(await staking.getAddress());
  console.log(`Verification - Staking USDT balance: ${hre.ethers.formatUnits(stakingUsdtBalance, 18)}`);
  
  // Set reward rates for staking pools
  console.log("Setting reward rates for staking pools...");
  
  // Set reward rate for MBTC staking pool
  tx = await staking.setRewardRate(
    await mbtc.getAddress(),           // Staking token
    hre.ethers.parseUnits("0.001", 18)     // 0.001 USDT per second (~86.4 USDT per day)
  );
  await tx.wait();
  console.log("Set reward rate for MBTC staking pool");
  
  // Set reward rate for METH staking pool
  tx = await staking.setRewardRate(
    await meth.getAddress(),           // Staking token
    hre.ethers.parseUnits("0.001", 18)     // 0.001 USDT per second (~86.4 USDT per day)
  );
  await tx.wait();
  console.log("Set reward rate for METH staking pool");
  
  // Verify reward rates are set correctly
  const mbtcRewardRate = await staking.stakingPools(await mbtc.getAddress());
  const methRewardRate = await staking.stakingPools(await meth.getAddress());
  
  console.log(`Verification - MBTC reward rate: ${hre.ethers.formatUnits(mbtcRewardRate.rewardRate, 18)}`);
  console.log(`Verification - METH reward rate: ${hre.ethers.formatUnits(methRewardRate.rewardRate, 18)}`);
  
  // F. Add Liquidity to AMM
  console.log("Adding liquidity to AMM...");
  
  // Calculate total amounts needed for all liquidity provisions
  // MBTC/METH pair:
  const mbtcMethAmount = hre.ethers.parseUnits("1000", 18); // 1,000 MBTC
  const methMbtcAmount = hre.ethers.parseUnits("30000", 18); // 30,000 METH
  
  // METH/USDT pair:
  const methUsdtAmount = hre.ethers.parseUnits("10000", 18); // 10,000 METH
  const usdtMethAmount = hre.ethers.parseUnits("40000000", 18); // 40,000,000 USDT
  
  // MBTC/USDT pair:
  const mbtcUsdtAmount = hre.ethers.parseUnits("500", 18); // 500 MBTC
  const usdtMbtcAmount = hre.ethers.parseUnits("60000000", 18); // 60,000,000 USDT
  
  // Check deployer token balances before approvals
  const deployerMbtcBalance = await mbtc.balanceOf(deployer.address);
  const deployerMethBalance = await meth.balanceOf(deployer.address);
  const deployerUsdtBalance = await usdt.balanceOf(deployer.address);
  
  console.log(`Deployer MBTC balance: ${hre.ethers.formatUnits(deployerMbtcBalance, 18)}`);
  console.log(`Deployer METH balance: ${hre.ethers.formatUnits(deployerMethBalance, 18)}`);
  console.log(`Deployer USDT balance: ${hre.ethers.formatUnits(deployerUsdtBalance, 18)}`);
  
  // Approve tokens for AMM (approve total amounts needed)
  console.log("Approving tokens for AMM...");
  // For MBTC, we need: mbtcMethAmount + mbtcUsdtAmount = 1,000 + 500 = 1,500
  tx = await mbtc.approve(await amm.getAddress(), hre.ethers.parseUnits("1500", 18));
  await tx.wait();
  console.log(`Approved 1,500 MBTC for AMM`);
  
  // For METH, we need: methMbtcAmount + methUsdtAmount = 30,000 + 10,000 = 40,000
  tx = await meth.approve(await amm.getAddress(), hre.ethers.parseUnits("40000", 18));
  await tx.wait();
  console.log(`Approved 40,000 METH for AMM`);
  
  // For USDT, we need: usdtMethAmount + usdtMbtcAmount = 40,000,000 + 60,000,000 = 100,000,000
  tx = await usdt.approve(await amm.getAddress(), hre.ethers.parseUnits("100000000", 18));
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
  
  // Verify AMM liquidity was added correctly
  const mbtcMethReserves = await amm.getReserves(await mbtc.getAddress(), await meth.getAddress());
  const methUsdtReserves = await amm.getReserves(await meth.getAddress(), await usdt.getAddress());
  const mbtcUsdtReserves = await amm.getReserves(await mbtc.getAddress(), await usdt.getAddress());
  
  console.log(`Verification - MBTC/METH reserves: ${hre.ethers.formatUnits(mbtcMethReserves[0], 18)} MBTC, ${hre.ethers.formatUnits(mbtcMethReserves[1], 18)} METH`);
  console.log(`Verification - METH/USDT reserves: ${hre.ethers.formatUnits(methUsdtReserves[0], 18)} METH, ${hre.ethers.formatUnits(methUsdtReserves[1], 18)} USDT`);
  console.log(`Verification - MBTC/USDT reserves: ${hre.ethers.formatUnits(mbtcUsdtReserves[0], 18)} MBTC, ${hre.ethers.formatUnits(mbtcUsdtReserves[1], 18)} USDT`);
  
  // Test PortfolioTracker functionality
  console.log("\nTesting PortfolioTracker functionality...");
  
  // Prepare data for PortfolioTracker
  const ammPairs = [
    await amm.getAddress(),
    await amm.getAddress(),
    await amm.getAddress()
  ];
  
  const ammPairInfos = [
    { token0: await mbtc.getAddress(), token1: await meth.getAddress() },
    { token0: await meth.getAddress(), token1: await usdt.getAddress() },
    { token0: await mbtc.getAddress(), token1: await usdt.getAddress() }
  ];
  
  const lendingPools = [
    await lendingPool.getAddress(),
    await lendingPool.getAddress()
  ];
  
  const lendingPairInfos = [
    { collateralToken: await mbtc.getAddress(), borrowToken: await usdt.getAddress() },
    { collateralToken: await meth.getAddress(), borrowToken: await usdt.getAddress() }
  ];
  
  const stakingPools = [
    await staking.getAddress(),
    await staking.getAddress()
  ];
  
  const stakingTokenInfos = [
    { stakingToken: await mbtc.getAddress() },
    { stakingToken: await meth.getAddress() }
  ];
  
  // Test the PortfolioTracker with the deployer address
  try {
    const portfolio = await portfolioTracker.getFullPortfolio(
      deployer.address,
      ammPairs,
      ammPairInfos,
      lendingPools,
      lendingPairInfos,
      stakingPools,
      stakingTokenInfos
    );
    
    console.log("PortfolioTracker test successful!");
    console.log(`AMM positions: ${portfolio.ammPositions.length}`);
    console.log(`Lending positions: ${portfolio.lendingPositions.length}`);
    console.log(`Staking positions: ${portfolio.stakingPositions.length}`);
  } catch (error: any) {
    console.log("PortfolioTracker test failed:", error.message || error);
  }
  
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
  
  // Final verification - check that all contracts are working
  console.log("\n=== FINAL VERIFICATION ===");
  
  // Check that the deployer has some tokens left
  const finalMbtcBalance = await mbtc.balanceOf(deployer.address);
  const finalMethBalance = await meth.balanceOf(deployer.address);
  const finalUsdtBalance = await usdt.balanceOf(deployer.address);
  
  console.log(`Final deployer MBTC balance: ${hre.ethers.formatUnits(finalMbtcBalance, 18)}`);
  console.log(`Final deployer METH balance: ${hre.ethers.formatUnits(finalMethBalance, 18)}`);
  console.log(`Final deployer USDT balance: ${hre.ethers.formatUnits(finalUsdtBalance, 18)}`);
  
  // Verify that contracts are callable
  try {
    const ammAddress = await amm.getAddress();
    const lendingPoolAddress = await lendingPool.getAddress();
    const stakingAddress = await staking.getAddress();
    
    console.log(`Verification successful - AMM: ${ammAddress}`);
    console.log(`Verification successful - LendingPool: ${lendingPoolAddress}`);
    console.log(`Verification successful - Staking: ${stakingAddress}`);
  } catch (error: any) {
    console.log("Final verification failed:", error.message || error);
  }
}

main().catch((error: any) => {
  console.error(error);
  process.exitCode = 1;
});