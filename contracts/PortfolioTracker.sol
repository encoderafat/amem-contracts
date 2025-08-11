// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "./AMM.sol";
import "./LendingPool.sol";
import "./Staking.sol";

contract PortfolioTracker {

    struct AMMPosition {
        address ammPair;
        uint256 lpBalance;
        address token0;
        address token1;
        uint256 reserve0;
        uint256 reserve1;
    }

    struct LendingPosition {
        address lendingPool;
        address collateralToken;
        uint256 collateralAmount;
        address borrowToken;
        uint256 borrowedAmount;
    }

    struct StakingPosition {
        address stakingPool;
        address stakingToken;
        uint256 stakedAmount;
        address rewardToken;
        uint256 pendingRewards;
    }

    struct FullPortfolio {
        AMMPosition[] ammPositions;
        LendingPosition[] lendingPositions;
        StakingPosition[] stakingPositions;
    }

    // Updated struct to include token pair information for AMM positions
    struct AMMPairInfo {
        address token0;
        address token1;
    }

    function getFullPortfolio(
        address _user,
        address[] calldata _ammPairs,
        AMMPairInfo[] calldata _ammPairInfos,
        address[] calldata _lendingPools,
        address[] calldata _stakingPools
    ) external view returns (FullPortfolio memory) {
        
        AMMPosition[] memory amms = new AMMPosition[](_ammPairs.length);
        for(uint i = 0; i < _ammPairs.length; i++) {
            amms[i] = getAMMPosition(_user, _ammPairs[i], _ammPairInfos[i].token0, _ammPairInfos[i].token1);
        }
        
        LendingPosition[] memory lendings = new LendingPosition[](_lendingPools.length);
        for(uint i = 0; i < _lendingPools.length; i++) {
            lendings[i] = getLendingPosition(_user, _lendingPools[i]);
        }

        StakingPosition[] memory stakings = new StakingPosition[](_stakingPools.length);
        for(uint i = 0; i < _stakingPools.length; i++) {
            stakings[i] = getStakingPosition(_user, _stakingPools[i]);
        }
        
        return FullPortfolio(amms, lendings, stakings);
    }

    function getAMMPosition(address _user, address _ammPair, address _token0, address _token1) public view returns (AMMPosition memory) {
        AMM amm = AMM(payable(_ammPair));
        
        // Get reserves for the specific token pair
        (uint256 reserve0, uint256 reserve1) = amm.getReserves(_token0, _token1);
        
        // Get LP balance for the user
        uint256 lpBalance = amm.getLPBalance(_user, _token0, _token1);
        
        return AMMPosition({
            ammPair: _ammPair,
            lpBalance: lpBalance,
            token0: _token0,
            token1: _token1,
            reserve0: reserve0,
            reserve1: reserve1
        });
    }

    function getLendingPosition(address _user, address _lendingPool) public view returns (LendingPosition memory) {
        LendingPool lending = LendingPool(payable(_lendingPool));
        return LendingPosition({
            lendingPool: _lendingPool,
            collateralToken: address(lending.collateralToken()),
            collateralAmount: lending.collateralDeposits(_user),
            borrowToken: address(lending.borrowToken()),
            borrowedAmount: lending.getBorrowBalance(_user)
        });
    }

    function getStakingPosition(address _user, address _stakingPool) public view returns (StakingPosition memory) {
        Staking staking = Staking(payable(_stakingPool));
        return StakingPosition({
            stakingPool: _stakingPool,
            stakingToken: address(staking.stakingToken()),
            stakedAmount: staking.stakedBalance(_user),
            rewardToken: address(staking.rewardToken()),
            pendingRewards: staking.earned(_user)
        });
    }
}