import {
  parseAbi,
} from "viem";

export const ERC20_EXECUTION_ABI =
  parseAbi([
    "function allowance(address owner, address spender) view returns (uint256)",
    "function approve(address spender, uint256 amount) returns (bool)",
  ]);
