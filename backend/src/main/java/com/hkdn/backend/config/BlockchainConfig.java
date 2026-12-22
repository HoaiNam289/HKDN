package com.hkdn.backend.config;

import com.hkdn.backend.service.BlockchainGateway;
import com.hkdn.backend.service.UnavailableBlockchainGateway;
import com.hkdn.backend.service.Web3jBlockchainGateway;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.math.BigInteger;

@Configuration
public class BlockchainConfig {
    @Bean
    @ConditionalOnProperty(name = "blockchain.enabled", havingValue = "true")
    BlockchainGateway web3jBlockchainGateway(
            @Value("${blockchain.rpc-url:}") String rpcUrl,
            @Value("${blockchain.contract-address:}") String contractAddress,
            @Value("${blockchain.signer-private-key:}") String signerPrivateKey,
            @Value("${blockchain.network:local}") String network,
            @Value("${blockchain.chain-id:31337}") long chainId,
            @Value("${blockchain.gas-price-wei:1000000000}") BigInteger gasPriceWei,
            @Value("${blockchain.gas-limit:500000}") BigInteger gasLimit,
            @Value("${blockchain.receipt-poll-interval-ms:1000}") int pollIntervalMs,
            @Value("${blockchain.receipt-poll-attempts:60}") int pollAttempts) {
        return new Web3jBlockchainGateway(rpcUrl, contractAddress, signerPrivateKey, network,
                chainId, gasPriceWei, gasLimit, pollIntervalMs, pollAttempts);
    }

    @Bean
    @org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean(BlockchainGateway.class)
    BlockchainGateway unavailableBlockchainGateway() {
        return new UnavailableBlockchainGateway();
    }
}
