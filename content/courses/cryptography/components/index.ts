// Course instruments for Criptografie (docs/AUTHORING.md, "Course-specific instruments").
// Logic lives in ../lib with tests; these components only present it.
export { KeyspaceCalculator } from "./KeyspaceCalculator";
export { AvalancheDemo } from "./AvalancheDemo";
// Module 2 (classical-ciphers): logic in ../lib/classical.
export { TranspositionTable, KeySquare, SubstitutionTable, TabulaRecta, VigenereTable } from "./ClassicalGrids";
export { EuclidSteps, PlayfairSteps, AdfgxSteps } from "./ClassicalSteppers";
export { CardanoGrille } from "./CardanoGrille";
export { CipherWheel } from "./CipherWheel";
export { FrequencyHistogram } from "./FrequencyHistogram";
// Module 3 (stream-ciphers): logic in ../lib/stream.
export { LfsrStepper } from "./LfsrStepper";
export { TriviumRegisters, TriviumIterationSteps, SalsaState, QuarterroundSteps, SalsaRounds } from "./TriviumSalsa";
export { A51Steps, Rc4KsaSteps, Rc4PrgaSteps } from "./StreamSteppers";
// Module 4 (block-ciphers), DES: logic in ../lib/block/des.
export { DesRoundSteps, DesRoundsSteps, SboxTable, KeyScheduleSteps, DesDiff } from "./DesSteppers";
// Module 4a (block-ciphers: concept, SP, Feistel): logic in ../lib/block.
export { FeistelSteps } from "./BlockSteppers";
export { AesState, AesRoundSteps, AesCipherRounds, AesKeyExpansionSteps, AesRoundKeys, AesSbox } from "./AesSteppers";
// Module 4c (block-ciphers: 3DES, DES-X, modes of operation): logic in ../lib/block/triple and ../lib/block/modes.
export { TripleSteps, DesxGrid, ModeSteps, ModeDiagram, ErrorTable, EcbCbcPicture } from "./ModeSteppers";
// Module 5a (public-key: key distribution, trapdoors): logic in ../lib/pk/keycount.
export { KeyNetwork, HybridScene, FactorDemo, TrapdoorMap } from "./KeyDistribution";
// Module 5b (public-key: knapsack, Merkle–Hellman): logic in ../lib/pk/knapsack.
export { BackpackBars, FiveBitCode, GreedySteps, MhKeySteps, MhDecryptSteps, MhAttackScene } from "./Knapsack";
// Module 5d (public-key: RSA-OAEP, Miller–Rabin): logic in ../lib/pk/oaep and ../lib/pk/miller-rabin.
export { OaepDiagram, OaepEncodeSteps, OaepDecodeSteps, Mgf1Grid, MillerRabinSteps } from "./OaepPrimality";
// Module 5e (public-key: Elgamal, elliptic curves): logic in ../lib/pk/elgamal and ../lib/pk/curve.
export { PowerScatter, ElgamalScene, ElgamalSteps, RealCurve, CurveGrid, ScalarSteps, EcElgamalSteps, EncodeSteps, MvSteps } from "./CurveInstruments";
// Module 5c (public-key: RSA, modular exponentiation): logic in ../lib/pk/rsa and ../lib/pk/square-multiply.
export { RsaKeySteps, RsaFlow, SquareMultiplySteps } from "./RsaInstruments";
export { LaneGrid, SpongeDiagram, SpongeSteps, KeccakRoundSteps, HmacDiagram, HmacSteps, ExtensionSteps, CbcMacForgerySteps, CmacCases, CmacSubkeySteps, CmacSteps } from "./Sha3Mac";
// Module 6d (hash-functions: SHA-1, SHA-2): logic in ../lib/hash/sha1 and ../lib/hash/sha2.
export { Sha1ScheduleTable, Sha1ExpansionSteps, Sha1RoundSteps, Sha256ScheduleTable, Sha256ExpansionSteps, Sha256RoundSteps, ChMajInspector } from "./ShaInstruments";
// Module 6b (hash-functions: Merkle–Damgård, block-cipher hashing): logic in ../lib/hash/md and ../lib/hash/blockhash.
export { PaddingCalculator, ToyChainSteps, IvCollisionTable, LengthExtensionDemo, SchemesDiagram, SchemeSteps, FeedforwardDemo, DoubleLengthSteps } from "./HashChains";
// Module 6a (hash-functions: integrity, security properties): logic in ../lib/hash/birthday and ../lib/hash/truncated.
export { IntegrityFlow, ToyHash, BirthdayCalculator, CollisionSearch } from "./HashProperties";
// Module 6c (hash-functions: MD4 and MD5): logic in ../lib/hash/md4 and ../lib/hash/md5.
export { HashVectors, RoundTable, SineConstants, LengthField, PaddedWords, Md5StepDiagram, Md5Steps } from "./Md4Md5";
// Module 7c (user-authentication: challenge–response): logic in ../lib/auth/protocols.
export { SequenceDiagram, AuthSequence, AuthSteps } from "./ProtocolDiagrams";
// Module 7b (user-authentication: one-time passwords, zero knowledge): logic in ../lib/auth.
export { LamportSteps, CaveDrawing, FiatShamirRound } from "./AuthProofs";
// Module 7a (user-authentication: basics, passwords and salt): logic in ../lib/auth/passwords.
export { AuthFactors, ErrorRatesDemo, PasswordSpaceCalculator, SaltedVerifierDiagram, DictionaryAttackScene } from "./Passwords";
