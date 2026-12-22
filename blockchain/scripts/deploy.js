const hre = require('hardhat');
const fs = require('node:fs');
const path = require('node:path');

async function main() {
  const Registry = await hre.ethers.getContractFactory('EduCertifyRegistry');
  const registry = await Registry.deploy();
  await registry.waitForDeployment();

  const address = await registry.getAddress();
  const network = await hre.ethers.provider.getNetwork();
  const output = {
    contractAddress: address,
    chainId: Number(network.chainId),
    deployer: (await hre.ethers.getSigners())[0].address,
    rpcUrl: process.env.BLOCKCHAIN_RPC_URL || 'http://127.0.0.1:8545',
  };
  const outputPath = path.resolve(__dirname, '..', 'deployments', `${network.chainId}.json`);
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, `${JSON.stringify(output, null, 2)}\n`);
  console.log(JSON.stringify(output, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
