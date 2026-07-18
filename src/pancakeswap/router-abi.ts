import {
  parseAbi,
} from "viem";

import type {
  Address,
} from "../types.js";

export const PANCAKE_V2_ROUTER: Address =
  (
    process.env.PANCAKE_V2_ROUTER_ADDRESS ??
    "0x10ED43C718714eb63d5aA57B78B54704E256024E"
  ) as Address;

export const PANCAKE_V2_ROUTER_ABI =
  parseAbi([
    "function getAmountsOut(uint256 amountIn, address[] path) view returns (uint256[] amounts)",
    "function getAmountsIn(uint256 amountOut, address[] path) view returns (uint256[] amounts)",

    "function swapExactETHForTokensSupportingFeeOnTransferTokens(uint256 amountOutMin, address[] path, address to, uint256 deadline) payable",

    "function swapExactTokensForTokensSupportingFeeOnTransferTokens(uint256 amountIn, uint256 amountOutMin, address[] path, address to, uint256 deadline)",

    "function swapExactTokensForETHSupportingFeeOnTransferTokens(uint256 amountIn, uint256 amountOutMin, address[] path, address to, uint256 deadline)",
  ]);
