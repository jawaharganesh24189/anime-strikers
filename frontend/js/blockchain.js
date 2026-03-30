let provider = null;
let signer = null;
let contract = null;
let userAddress = null;

const CONTRACT_ABI = [
  "function mintStarterPack() external",
  "function mintCharacter(uint256 _characterId) external payable",
  "function getOwnedCharacterIds(address _owner) external view returns (uint256[])",
  "function hasStarterPack(address) view returns (bool)",
  "function balanceOf(address owner) view returns (uint256)",
  "function MINT_PRICE() view returns (uint256)",
  "function TOTAL_CHARACTERS() view returns (uint256)",
  "event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)"
];

let contractAddress = null;

async function loadContractConfig() {
  try {
    const res = await fetch("./contract-config.json");
    const config = await res.json();
    contractAddress = config.contractAddress;
    return config;
  } catch (e) {
    console.warn("No contract config found. Run deploy script first.");
    return null;
  }
}

export async function isMetaMaskAvailable() {
  return typeof window.ethereum !== "undefined" && window.ethereum.isMetaMask;
}

export async function connectWallet() {
  if (!await isMetaMaskAvailable()) {
    throw new Error("MetaMask not detected. Please install MetaMask.");
  }

  await window.ethereum.request({ method: "eth_requestAccounts" });

  provider = new ethers.BrowserProvider(window.ethereum);
  signer = await provider.getSigner();
  userAddress = await signer.getAddress();

  const config = await loadContractConfig();
  if (config && contractAddress) {
    contract = new ethers.Contract(contractAddress, CONTRACT_ABI, signer);
  }

  return userAddress;
}

export function getAddress() {
  return userAddress;
}

export function isConnected() {
  return userAddress !== null;
}

export async function getOwnedCharacters() {
  if (!contract || !userAddress) return [];
  try {
    const ids = await contract.getOwnedCharacterIds(userAddress);
    return ids.map(id => Number(id));
  } catch (e) {
    console.error("Error fetching owned characters:", e);
    return [];
  }
}

export async function hasStarterPack() {
  if (!contract || !userAddress) return false;
  try {
    return await contract.hasStarterPack(userAddress);
  } catch (e) {
    return false;
  }
}

export async function mintStarterPack() {
  if (!contract) throw new Error("Contract not connected");
  const tx = await contract.mintStarterPack();
  await tx.wait();
  return await getOwnedCharacters();
}

export async function mintCharacter(characterId) {
  if (!contract) throw new Error("Contract not connected");
  const mintPrice = await contract.MINT_PRICE();
  const tx = await contract.mintCharacter(characterId, { value: mintPrice });
  await tx.wait();
  return await getOwnedCharacters();
}

export async function getNetworkInfo() {
  if (!provider) return null;
  const network = await provider.getNetwork();
  return {
    chainId: Number(network.chainId),
    name: network.name
  };
}

export async function switchToLocalNetwork() {
  if (!window.ethereum) return;
  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: "0x7A69" }]
    });
  } catch (switchError) {
    if (switchError.code === 4902) {
      await window.ethereum.request({
        method: "wallet_addEthereumChain",
        params: [{
          chainId: "0x7A69",
          chainName: "Hardhat Local",
          nativeCurrency: { name: "Ethereum", symbol: "ETH", decimals: 18 },
          rpcUrls: ["http://127.0.0.1:8545"]
        }]
      });
    }
  }
}

window.ethereum?.on?.("accountsChanged", (accounts) => {
  if (accounts.length === 0) {
    userAddress = null;
    signer = null;
    contract = null;
  } else {
    userAddress = accounts[0];
  }
  window.dispatchEvent(new CustomEvent("walletChanged", { detail: { address: accounts[0] || null } }));
});
