require('@nomicfoundation/hardhat-toolbox');

module.exports = {
  solidity: '0.8.24',
  networks: {
    hardhat: { chainId: 31337 },
    localhost: {
      url: process.env.BLOCKCHAIN_RPC_URL || 'http://127.0.0.1:8545',
      chainId: Number(process.env.BLOCKCHAIN_CHAIN_ID || 31337),
    },
  },
};
