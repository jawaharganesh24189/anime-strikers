const hre = require("hardhat");
const fs = require("fs");

async function main() {
  console.log("Deploying AnimeStrikersNFT...");

  const AnimeStrikersNFT = await hre.ethers.getContractFactory("AnimeStrikersNFT");
  const nft = await AnimeStrikersNFT.deploy();
  await nft.waitForDeployment();

  const address = await nft.getAddress();
  console.log("AnimeStrikersNFT deployed to:", address);

  const contractConfig = { contractAddress: address, chainId: 31337 };
  fs.writeFileSync(
    "./frontend/contract-config.json",
    JSON.stringify(contractConfig, null, 2)
  );
  console.log("Contract config saved to frontend/contract-config.json");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
