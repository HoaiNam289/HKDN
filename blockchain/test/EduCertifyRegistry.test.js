const { expect } = require('chai');
const { ethers } = require('hardhat');

describe('EduCertifyRegistry', function () {
  async function deployed() {
    const Registry = await ethers.getContractFactory('EduCertifyRegistry');
    const registry = await Registry.deploy();
    await registry.waitForDeployment();
    return registry;
  }

  it('registers a certificate hash once and exposes its record', async function () {
    const registry = await deployed();
    const hash = ethers.keccak256(ethers.toUtf8Bytes('certificate-content'));

    await expect(registry.registerHash(hash, 1, 0))
      .to.emit(registry, 'HashRegistered')
      .withArgs(hash, 1, 0, (await ethers.getSigners())[0].address, await ethers.provider.getBlock('latest').then((b) => b.timestamp + 1));

    expect(await registry.isRegistered(hash)).to.equal(true);
    const record = await registry.getRecord(hash);
    expect(record.registered).to.equal(true);
    expect(record.kind).to.equal(1);
    expect(record.version).to.equal(0);

    await expect(registry.registerHash(hash, 1, 0)).not.to.emit(registry, 'HashRegistered');
  });

  it('allows only the original issuer to revoke a record', async function () {
    const [issuer, other] = await ethers.getSigners();
    const registry = await deployed();
    const hash = ethers.keccak256(ethers.toUtf8Bytes('material-version'));
    await registry.registerHash(hash, 2, 3);

    await expect(registry.connect(other).revokeHash(hash)).to.be.revertedWith('not original issuer');
    await expect(registry.connect(issuer).revokeHash(hash)).to.emit(registry, 'HashRevoked');
    expect((await registry.getRecord(hash)).revoked).to.equal(true);
  });
});
