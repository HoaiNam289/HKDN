package com.hkdn.backend.service;

import org.web3j.abi.FunctionEncoder;
import org.web3j.abi.FunctionReturnDecoder;
import org.web3j.abi.TypeReference;
import org.web3j.abi.datatypes.Address;
import org.web3j.abi.datatypes.Bool;
import org.web3j.abi.datatypes.Function;
import org.web3j.abi.datatypes.Type;
import org.web3j.abi.datatypes.generated.Bytes32;
import org.web3j.abi.datatypes.generated.Uint8;
import org.web3j.abi.datatypes.generated.Uint256;
import org.web3j.crypto.Hash;
import org.web3j.crypto.Credentials;
import org.web3j.protocol.core.DefaultBlockParameterName;
import org.web3j.protocol.Web3j;
import org.web3j.protocol.core.methods.response.EthLog;
import org.web3j.protocol.core.methods.response.Log;
import org.web3j.protocol.core.methods.request.Transaction;
import org.web3j.protocol.core.methods.request.EthFilter;
import org.web3j.protocol.core.methods.response.EthCall;
import org.web3j.protocol.core.methods.response.EthSendTransaction;
import org.web3j.protocol.core.methods.response.TransactionReceipt;
import org.web3j.protocol.http.HttpService;
import org.web3j.tx.RawTransactionManager;
import org.web3j.tx.TransactionManager;
import org.web3j.tx.response.PollingTransactionReceiptProcessor;
import org.web3j.utils.Numeric;

import java.math.BigInteger;
import java.time.Instant;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

/**
 * Ethereum-compatible implementation backed by the EduCertifyRegistry contract.
 * It intentionally uses low-level ABI calls so the backend does not depend on a
 * generated wrapper tied to one particular deployment artifact.
 */
public final class Web3jBlockchainGateway implements BlockchainGateway {
    private static final String REGISTER_HASH = "registerHash";
    private static final String REVOKE_HASH = "revokeHash";
    private static final String GET_RECORD = "getRecord";
    private static final String HASH_REGISTERED_EVENT = "HashRegistered(bytes32,uint8,uint256,address,uint256)";

    private final String rpcUrl;
    private final String contractAddress;
    private final String network;
    private final long chainId;
    private final BigInteger gasPriceWei;
    private final BigInteger gasLimit;
    private final Web3j web3j;
    private final Credentials credentials;
    private final TransactionManager transactionManager;
    private final PollingTransactionReceiptProcessor receiptProcessor;

    public Web3jBlockchainGateway(String rpcUrl, String contractAddress, String signerPrivateKey,
                                  String network, long chainId, BigInteger gasPriceWei,
                                  BigInteger gasLimit, int pollIntervalMs, int pollAttempts) {
        this.rpcUrl = trim(rpcUrl);
        this.contractAddress = trim(contractAddress);
        this.network = trim(network).isBlank() ? "ethereum-compatible" : trim(network);
        this.chainId = chainId;
        this.gasPriceWei = gasPriceWei;
        this.gasLimit = gasLimit;
        this.web3j = this.rpcUrl.isBlank() ? null : Web3j.build(new HttpService(this.rpcUrl));
        this.credentials = trim(signerPrivateKey).isBlank() ? null : Credentials.create(trim(signerPrivateKey));
        this.transactionManager = this.web3j == null || this.credentials == null
                ? null : new RawTransactionManager(this.web3j, this.credentials, this.chainId);
        this.receiptProcessor = this.web3j == null
                ? null : new PollingTransactionReceiptProcessor(this.web3j, pollIntervalMs, pollAttempts);
    }

    @Override
    public boolean available() {
        if (web3j == null || transactionManager == null || contractAddress.isBlank()) return false;
        try {
            BigInteger actualChainId = web3j.ethChainId().send().getChainId();
            return actualChainId != null && actualChainId.longValueExact() == chainId;
        } catch (Exception exception) {
            return false;
        }
    }

    @Override
    public Optional<BlockchainSubmission> recordHashDetailed(String contentHash, int kind, int version) {
        return send(
                new Function(
                        REGISTER_HASH,
                        Arrays.asList(hashValue(contentHash), new Uint8(BigInteger.valueOf(kind)),
                                new Uint256(BigInteger.valueOf(version))),
                        Collections.emptyList()));
    }

    @Override
    public Optional<BlockchainSubmission> revokeDetailed(String contentHash) {
        return send(new Function(REVOKE_HASH, List.of(hashValue(contentHash)), Collections.emptyList()));
    }

    @Override
    public Optional<BlockchainLookup> lookup(String contentHash) {
        if (!available()) return Optional.empty();
        try {
            Function function = new Function(
                    GET_RECORD,
                    List.of(hashValue(contentHash)),
                    Arrays.asList(
                            new TypeReference<Bool>() {},
                            new TypeReference<Uint8>() {},
                            new TypeReference<Uint256>() {},
                            new TypeReference<Bool>() {},
                            new TypeReference<Address>() {},
                            new TypeReference<Uint256>() {}));
            String encoded = FunctionEncoder.encode(function);
            EthCall response = web3j.ethCall(
                    Transaction.createEthCallTransaction(credentials.getAddress(), contractAddress, encoded),
                    DefaultBlockParameterName.LATEST).send();
            if (response.hasError()) return Optional.empty();
            List<Type> values = FunctionReturnDecoder.decode(response.getValue(), function.getOutputParameters());
            if (values.size() != 6) return Optional.empty();
            return Optional.of(new BlockchainLookup(
                    (Boolean) values.get(0).getValue(),
                    ((BigInteger) values.get(1).getValue()).intValue(),
                    ((BigInteger) values.get(2).getValue()).intValue(),
                    (Boolean) values.get(3).getValue(),
                    (String) values.get(4).getValue(),
                    (BigInteger) values.get(5).getValue()));
        } catch (Exception exception) {
            return Optional.empty();
        }
    }

    @Override
    public Optional<BlockchainSubmission> findExistingRegistration(String contentHash, int kind, int version) {
        if (!available()) return Optional.empty();
        try {
            Optional<BlockchainLookup> existing = lookup(contentHash);
            if (existing.isEmpty() || !existing.get().registered()
                    || existing.get().kind() != kind || existing.get().version() != version) {
                return Optional.empty();
            }

            EthFilter filter = new EthFilter(
                    DefaultBlockParameterName.EARLIEST,
                    DefaultBlockParameterName.LATEST,
                    contractAddress);
            filter.addSingleTopic(Hash.sha3(HASH_REGISTERED_EVENT));
            filter.addOptionalTopics(topicHash(contentHash));
            EthLog logs = web3j.ethGetLogs(filter).send();
            for (int index = logs.getLogs().size() - 1; index >= 0; index--) {
                EthLog.LogResult<?> result = logs.getLogs().get(index);
                if (!(result.get() instanceof Log log) || log.isRemoved()
                        || log.getTopics() == null || log.getTopics().size() < 2
                        || !topicHash(contentHash).equalsIgnoreCase(log.getTopics().get(1))) {
                    continue;
                }
                BigInteger gasUsed = web3j.ethGetTransactionReceipt(log.getTransactionHash()).send()
                        .getTransactionReceipt()
                        .map(receipt -> receipt.getGasUsed())
                        .orElse(null);
                return Optional.of(new BlockchainSubmission(
                        log.getTransactionHash(),
                        log.getBlockNumber().longValueExact(),
                        gasUsed,
                        network,
                        contractAddress,
                        existing.get().recordedAt() == null
                                ? Instant.now()
                                : Instant.ofEpochSecond(existing.get().recordedAt().longValue())));
            }
        } catch (Exception ignored) {
            // A failed recovery lookup must not make the gateway pretend that a
            // registration was recovered. The caller can then report/retry safely.
        }
        return Optional.empty();
    }

    @Override
    public String network() {
        return network;
    }

    @Override
    public String contractAddress() {
        return contractAddress;
    }

    private Optional<BlockchainSubmission> send(Function function) {
        if (!available()) return Optional.empty();
        try {
            String data = FunctionEncoder.encode(function);
            EthSendTransaction sent = transactionManager.sendTransaction(
                    gasPriceWei, gasLimit, contractAddress, data, BigInteger.ZERO);
            if (sent.hasError() || sent.getTransactionHash() == null) return Optional.empty();
            TransactionReceipt receipt = receiptProcessor.waitForTransactionReceipt(sent.getTransactionHash());
            if (!receipt.isStatusOK()) return Optional.empty();
            return Optional.of(new BlockchainSubmission(
                    sent.getTransactionHash(),
                    receipt.getBlockNumber().longValueExact(),
                    receipt.getGasUsed(),
                    network,
                    contractAddress,
                    Instant.now()));
        } catch (Exception exception) {
            throw new IllegalStateException("Blockchain transaction failed: " + safeMessage(exception), exception);
        }
    }

    private Bytes32 hashValue(String hash) {
        String normalized = trim(hash).toLowerCase();
        if (!normalized.matches("[0-9a-f]{64}")) {
            throw new IllegalArgumentException("Expected a 32-byte SHA-256 hash");
        }
        return new Bytes32(Numeric.hexStringToByteArray("0x" + normalized));
    }

    private String topicHash(String hash) {
        return Numeric.toHexStringWithPrefixZeroPadded(Numeric.toBigInt(hashValue(hash).getValue()), 64);
    }

    private static String trim(String value) {
        return value == null ? "" : value.trim();
    }

    private static String safeMessage(Exception exception) {
        return exception.getMessage() == null ? exception.getClass().getSimpleName() : exception.getMessage();
    }
}
