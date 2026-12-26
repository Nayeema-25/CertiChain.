import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

const CertiChainModule = buildModule("CertiChainModule", (m) => {
    const certiChain = m.contract("CertiChain");

    return { certiChain };
});

export default CertiChainModule;