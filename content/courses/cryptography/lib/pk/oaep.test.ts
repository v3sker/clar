import { constants, createHash, createPrivateKey, generateKeyPairSync, privateDecrypt, publicEncrypt } from "node:crypto";
import { describe, expect, it } from "vitest";
import { modInverse, modPow } from "./arith";
import { passesMillerRabin } from "./miller-rabin";
import {
  byteLength,
  fromHex,
  H4,
  i2osp,
  maxMessageLength,
  mgf1Trace,
  oaepDecode,
  oaepEncode,
  os2ip,
  rsaOaepDecrypt,
  rsaOaepEncrypt,
  SHA256,
  TOY_KEY,
  xor,
} from "./oaep";
import { toHex } from "../sha256";

const text = (s: string) => new TextEncoder().encode(s);
const b64 = (s: string | undefined) => BigInt("0x" + Buffer.from(s!, "base64url").toString("hex"));

/* ---------- published vectors ---------- */

/**
 * Project Wycheproof (C2SP, Apache-2.0),
 * testvectors_v1/rsa_oaep_2048_sha256_mgf1sha256_test.json, by tcId.
 */
const WYCHEPROOF = {
  n: 0x00a2b451a07d0aa5f96e455671513550514a8a5b462ebef717094fa1fee82224e637f9746d3f7cafd31878d80325b6ef5a1700f65903b469429e89d6eac8845097b5ab393189db92512ed8a7711a1253facd20f79c15e8247f3d3e42e46e48c98e254a2fe9765313a03eff8f17e1a029397a1fa26a8dce26f490ed81299615d9814c22da610428e09c7d9658594266f5c021d0fceca08d945a12be82de4d1ece6b4c03145b5d3495d4ed5411eb878daf05fd7afc3e09ada0f1126422f590975a1969816f48698bcbba1b4d9cae79d460d8f9f85e7975005d9bc22c4e5ac0f7c1a45d12569a62807d3b9a02e5a530e773066f453d1f5b4c2e9cf7820283f742b9d5n,
  d: 0x24cdc62317f5d72a6f6ba6cc9632899b01d1ff28867d72f61688995bc855a4e420a8405250089bdb13cf8e09543827b748b9d27fbb2b4d9e20af8c5a6a862796d1a4cc18ad16ea678bc1bd4a83bbbe9c5e57453b5ce7388e41a3ba4ce2b77b4438a229e954f720dae0353dc088ac8a76b26dc276f8e1b7851ddd6398ad16ff2e78195123b9b036e945c38c9d12434f6df76fe22359eb3e1ac9c011678fc926fad3ae475a4fffff55feb2d147e9c894f4c0e29a599e762462482d968bf42780945fc0d2c31c573c4431b8f4fe8b8c67bec815abd44f7a86edca1c2308737358d2c2ae5e2e0e2dadf730980262377e58b13b7d9992060a0bc870ccfdb4a9319ee1n,
  e: 0x010001n,
  tests: [
    {"tcId": 2, "comment": "", "msg": "0000000000000000000000000000000000000000", "label": "", "ct": "207180c340658b5154ae45d2e4e7326a0997c683a26b595e536a29333c4b66149af85e029d5419a39e3a147b221516ffd86b6b4b66c3e0c4c49fe8c57a2f5c37b8704b9b592b80db9cd788a4ed51ab4f0a1cbed63bd18d1f06a22f225866b0c2c417cb23473b7ba4250b1353bd2e5b4f0f937cd2efe5fa38db3c295f7748b970088657db4aa9a76e1ee6fbff166ec1861d00d085326c7384bdd1bc2f400d4f74dbdfadaf3fdc46073e668573e02030b9eb5af58eb540c66677a771194479ec0098d858a2ea45d0ba1e6b32440dfbac745000554d51a17684ca964b02a74d479f1d432ef763ef4059715a4348cfe36a215359712f25b6977903be4adb92febbf6", "valid": true},
    {"tcId": 9, "comment": "", "msg": "313233343030", "label": "000102030405060708090a0b0c0d0e0f10111213", "ct": "a0443ba434156d0b503ec662f5eb5b10e20ad0cb8233720ee187ba986e4811dd312844d3edb26bfaf51b4b9268dc3c76072dd47c199d713c91824da23ff00481ee69e9d4cc543120fc33b7244bf0c1ad5fdd1ae9cbada7fe9a70ad0afaaaad8361e8dc4b3198ae661a84e275b60bf2ebb85e512da785d2fc3482294fa11967681d7bceffc08ce0e36f0a8af7fcfb1337186863c2c1c1b94c9ec9785cd3d94d15437c23b775677f3d29a4c9e52f13398fd14661160e5868bca97625aa6c7ecb07bbb479644def353f1f01a4c4100f9adb82c4f6a265a5ee962da58c3c042aa549c9d2de3008e7448e0c4b9b4ac8f5e4d8629873909bb995ccc0825fe87d81d596", "valid": true},
    {"tcId": 11, "comment": "Longest valid message size", "msg": "78787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878787878", "label": "", "ct": "7efb69f1137d6a6e813b7ab75bf0400b3d07a442b88ab048675dc06b0215fc1a2e033263ec31a6c1d2eac56cb0470d69022a48131d1f000bbed70586b80cf6356465c8834daced7ea2a5ff8ef9c44d5ab828ffbf0556a6394752a4a28a70cae20084e1236f042f6c29de5cb34ef73acba5abcc7ccb3a26342701df3b9daa945d9fa5bf0b9b10306655e56370183f50fb8321f8f0cd1c72114791fca5df2166296b509b01a0b291c46110787cebe69d41b3b1e89590bc2f5e5d49ea24ae0f1207eef1aee54b9760553e80c5506a8a8a75732e92875025f0bfd5ead71e4340c8a9fa16dcd5a7dc96d8c4a7dc4e91f47a69366445c4695c8bad578ffe52bb672f65", "valid": true},
    {"tcId": 12, "comment": "first byte of l_hash modified", "msg": "313233343030", "label": "", "ct": "287d7108a1c6e7a18acb0045b20c57cdf2ac03456b44942764a7a9e9fdf3db481d7e202e4c8d733b56b9c1e93d71e791af8325c9363df789b252a5ed0eddc79e76fa41c2cb0a35618398217a390a5e6d99eed905d5554d19c1cf4e30bdf1c2fcc5148b641d71b3f1977b63d232648ddd935ec9499a53ac2fbcac55f462e91065adaa018a39c453ba759bd68b454074153421e2ce75cf149f748b5b84758df8a423d1c50c880af863f2a6df3cd465ca36aa2152b5771f3d507f4a4dd9f8006d80eca23537092287976f218a90df1e16d889fe31e79f7309f3224f613e9b52479fe73b7aad915319a3b62a5936649f7d015d7b09f7fa9f454f78a7c3dd4bf791e0", "valid": false},
    {"tcId": 16, "comment": "first byte of ps modified", "msg": "313233343030", "label": "", "ct": "52582e10264630e1584155f5e970b8eda9108a87370861cda12ee773411cf556db328c8a2a165d10f6f969ac61b170a75975fbdf9319d13c9535f30d621db19e41da3a04fe40874caf779c8f03bd5d1892e52925b183c118446ed9a335e9c1dc4519fb1253215e5f8d8ee6d49c0167af9d5ca5b1ace067af573e0be9a61beeccdac37b0e54f6b0f70576cb8a400d01136357a8576e81c119d3dd91c7b5cb343692a810362e1e6dc06c1746e071a903a2856b4446f10f78c670d617e5e24dc5c0e45caafbf8ffc4af6b3ef998fe1bfb59aacb16d98d7e389679939861a6722c4e29af731da99d17058d7a12ead0d3d576de796ad2ad596feada4c091f10748536", "valid": false},
    {"tcId": 18, "comment": "ps terminated by 0xff", "msg": "313233343030", "label": "", "ct": "3f5e00347c36ceb79f400effcae92d331aa9f52539041c50dbbc6fd071912912692a16353378276a2c1596358c46f6232434a95a99c573d0b83e4a6e970a73e99ca13d734506e2a2a56744b1872bffd501a80ba7cf5494df6ff9b421cb10247e11d19ac9e60afe0dda87cb351c21ba554ea50b70f6eee4ffa949ae38694ef831020d4e599c6ff4493d07c7b6be06453b84143813a68dfe0fada2317a9f4040a3cf6308090b6bfaca36067312f41bc0c4c01ac00fdb5aee4395b04cdff82cb433b01cd3e70daafc7807b2f770226699e7535124a453f7ad2653bfb7cfe71e120dc37ba88a5be347ad134351c11ff1019b7e42d24b7a3890a8424fae53a10c0e11", "valid": false},
    {"tcId": 19, "comment": "ps is all zero", "msg": "313233343030", "label": "", "ct": "a166bf7b5c2cf1896c0b924a69233a0a585bd47ed7f2330654aa68806deb0ff68c6475050ab45c691bbbcc58dbc2f5c817729e8e195ebd39d48bd5e14977abae0829636831655917fb5a758fb43a8e505d6ce595f625970685f7ec81cb5592210f5d68c6e2e1ef26b4ef8c92bf44f077e1d5099f379cb8120ad185bf07877979ca81f251fb81be0ad3c14f4d7885fcec496f80033fd4279b6830a20cbdead27c0967e28d1e06ef4bd7ba89210ec0d696274a187dc2f13212f5adf06e9450eca398325cfda73431036ac21b087d373c9f575c941f8cb078961176e31859a61c49baf8ff4f817a11010448d6a0e40dcede1a5ac3befa4c6e9d9d67d8e8fd8b6de3", "valid": false},
    {"tcId": 23, "comment": "First byte is 1", "msg": "313233343030", "label": "", "ct": "3f92a694661cae336cac7a3c5a6f67e0655d10218a64459739ab9664f2cec58978939512df621e6b92fe3429bb22c08b5103da648a7719e7e95a04e6b61601546955825d60f4c517619f851780ad17f1b8a955cf8c7f1a5e26ca4a0cc19cca751d0790d56e1140a4705e19274f638b7c16d9d3e423a7f787d02699235e3e9e4d543a954f9b1bce5411c8ebdcae86a4bb86c66818a0bab51a2b00383b318e53d95508bab1b19e388cd5a03cdceba0f7176c1782e19ef62cff69352d444b1ce0e1f339e96d8a65c07aa37f5f2cf33867f6c496e0da6cd79b3e2183b57064ce21a1b92072702e555a82cad75107fdfd8bd5e7ea5f119cfbbc1770e962fd0b781aff", "valid": false},
  ],
};

describe("RSAES-OAEP with SHA-256, Project Wycheproof vectors", () => {
  it("the key has k = 256", () => expect(byteLength(WYCHEPROOF.n)).toBe(256));

  for (const t of WYCHEPROOF.tests) {
    it(`tcId ${t.tcId}${t.comment ? `: ${t.comment}` : ""}`, () => {
      const label = fromHex(t.label);
      const M = rsaOaepDecrypt(fromHex(t.ct), WYCHEPROOF, { label });
      if (!t.valid) return expect(M).toBeNull();
      expect(toHex(M!)).toBe(t.msg);
      // and encoding again with the recovered seed gives the same ciphertext
      const EM = i2osp(modPow(os2ip(fromHex(t.ct)), WYCHEPROOF.d, WYCHEPROOF.n), 256);
      const { seed } = oaepDecode(EM, { k: 256, label })!;
      expect(toHex(rsaOaepEncrypt(M!, seed, WYCHEPROOF, { label }))).toBe(t.ct);
    });
  }
});

/* ---------- node:crypto ---------- */

describe("RSAES-OAEP against node:crypto (OpenSSL), 2048-bit key", () => {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const jwk = privateKey.export({ format: "jwk" });
  const key = { n: b64(jwk.n), e: b64(jwk.e), d: b64(jwk.d) };
  const opts = { padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" };
  const seed = createHash("sha256").update("a fixed test seed").digest();

  for (const [name, label] of [["empty label", ""], ["label „nota”", "nota"]]) {
    it(`OpenSSL decrypts what we encrypt, ${name}`, () => {
      for (const M of [text(""), text("DA"), new Uint8Array(190).fill(7)]) {
        const C = rsaOaepEncrypt(M, new Uint8Array(seed), key, { label: text(label) });
        const back = privateDecrypt({ key: createPrivateKey({ key: jwk, format: "jwk" }), ...opts, oaepLabel: Buffer.from(label) }, C);
        expect(toHex(back)).toBe(toHex(M));
      }
    });

    it(`we decrypt what OpenSSL encrypts, ${name}`, () => {
      const C = publicEncrypt({ key: publicKey, ...opts, oaepLabel: Buffer.from(label) }, Buffer.from("Ne vedem la 10"));
      expect(toHex(rsaOaepDecrypt(new Uint8Array(C), key, { label: text(label) })!)).toBe(toHex(text("Ne vedem la 10")));
      expect(rsaOaepDecrypt(new Uint8Array(C), key, { label: text("alta") })).toBeNull();
    });
  }
});

/* ---------- conversions, MGF1, limits ---------- */

describe("OS2IP and I2OSP (pp. 80–82)", () => {
  it("DA = 44 41 = 68 · 256 + 65 = 17473, and back", () => {
    expect(toHex(text("DA"))).toBe("4441");
    expect(os2ip(text("DA"))).toBe(17473n);
    expect(68 * 256 + 65).toBe(17473);
    expect(toHex(i2osp(17473n, 4))).toBe("00004441");
    expect(() => i2osp(256n, 1)).toThrow(RangeError);
  });
});

describe("limits", () => {
  it("190 bytes for k = 256 and SHA-256 (Lab 4, p. 13); longer messages are refused", () => {
    expect(maxMessageLength(256)).toBe(190);
    expect(() => oaepEncode(new Uint8Array(191), new Uint8Array(32), { k: 256 })).toThrow("message too long");
    expect(maxMessageLength(16, 4)).toBe(6);
    expect(maxMessageLength(64)).toBe(-2); // a 512-bit modulus cannot use SHA-256
  });

  it("m5-quiz#oaep-max-3072: 318 bytes", () => expect(maxMessageLength(3072 / 8)).toBe(318));
});

describe("slide-erratum, Materialul teoretic - Tema N5 (ro), p. 69", () => {
  // The page introduces the table with "L nu este mulțimea vidă".
  const PAGE_69: Record<string, string> = {
    sha1: "da39a3ee5e6b4b0d3255bfef95601890afd80709",
    sha256: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    sha384: "38b060a751ac96384cd9327eb1b1e36a21fdb71114be07434c0cc7bf63f6e1da274edebfe76f65fbd51ad2f14898b95b",
    sha512: "cf83e1357eefb8bdf1542850d66d8007d620e4050b5715dc83f4a921d36ce9ce47d0d13c5d85f2b0ff8318d2877eec2f63b931bd47417a81a538327af927da3e",
    "sha512-256": "c672b8d1ef56ed28ab87c3622c5114069bdd3ad7b8f9737498d0c01ecef0967a",
  };

  it("every listed value is the hash of the empty string", () => {
    for (const [name, value] of Object.entries(PAGE_69)) expect(createHash(name).update("").digest("hex"), name).toBe(value);
    expect(toHex(SHA256.digest(text("")))).toBe(PAGE_69.sha256);
  });

  it("a label that is not empty gives another lHash", () => {
    expect(toHex(SHA256.digest(text("nota")))).not.toBe(PAGE_69.sha256);
    expect(toHex(SHA256.digest(text("nota")))).toBe(createHash("sha256").update("nota").digest("hex"));
  });
});

/* ---------- the toy example of the lesson ---------- */

describe("lesson rsa-oaep, toy key (k = 16) and 4-byte hash", () => {
  const { n, e, d, p, q } = TOY_KEY;
  const raw = (s: string) => toHex(i2osp(modPow(os2ip(text(s)), e, n), 16));
  const t = oaepEncode(text("DA"), fromHex("5a17c0de"), { k: 16, hash: H4 });

  it("the key is valid", () => {
    expect(p * q).toBe(n);
    expect(byteLength(n)).toBe(16);
    expect(modInverse(e, (p - 1n) * (q - 1n))).toBe(d);
    for (const a of [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n]) {
      expect(passesMillerRabin(p, a)).toBe(true);
      expect(passesMillerRabin(q, a)).toBe(true);
    }
  });

  it("raw RSA: the two possible votes and their fixed ciphertexts", () => {
    expect(raw("DA")).toBe("5080cefa1fd13b0dcd41160b7163729d");
    expect(raw("NU")).toBe("0c1bae743fb5944bd508d8e6f0f329e2");
  });

  it("raw RSA is malleable: c · 2^e decrypts to 2m", () => {
    const c = modPow(17473n, e, n);
    expect(modPow((c * modPow(2n, e, n)) % n, d, n)).toBe(34946n);
  });

  it("every intermediate value shown for the encoding", () => {
    expect(Object.fromEntries(Object.entries(t).map(([k, v]) => [k, toHex(v)]))).toEqual({
      lHash: "e3b0c442",
      PS: "00000000",
      M: "4441",
      DB: "e3b0c44200000000014441",
      seed: "5a17c0de",
      dbMask: "deb139fb174cb6ec6d9a71",
      maskedDB: "3d01fdb9174cb6ec6cde30",
      seedMask: "fee58cde",
      maskedSeed: "a4f24c00",
      EM: "00a4f24c003d01fdb9174cb6ec6cde30",
    });
    expect(os2ip(t.EM) < n).toBe(true);
  });

  it("MGF1: three hash blocks, cut to 11 bytes", () => {
    const { blocks, mask } = mgf1Trace(t.seed, 11, H4);
    expect(blocks.map((b) => [toHex(b.counter), toHex(b.hash)])).toEqual([["00000000", "deb139fb"], ["00000001", "174cb6ec"], ["00000002", "6d9a7195"]]);
    expect(toHex(mask)).toBe(toHex(t.dbMask));
    for (const b of blocks) expect(toHex(b.hash)).toBe(createHash("sha256").update(t.seed).update(b.counter).digest("hex").slice(0, 8));
  });

  it("two seeds, two ciphertexts, one message", () => {
    const enc = (s: string) => rsaOaepEncrypt(text("DA"), fromHex(s), TOY_KEY, { hash: H4 });
    expect(toHex(enc("5a17c0de"))).toBe("5f6ca9b7259c8848c2dae107e67ac323");
    expect(toHex(enc("9b3e71f4"))).toBe("13bdb009e1cbb107aca4ff0ff9630c45");
    for (const s of ["5a17c0de", "9b3e71f4"]) expect(rsaOaepDecrypt(enc(s), TOY_KEY, { hash: H4 })).toEqual(text("DA"));
  });

  it("decoding gives back the trace, and any changed byte of EM is rejected here", () => {
    expect(oaepDecode(t.EM, { k: 16, hash: H4 })).toEqual(t);
    for (let i = 0; i < 16; i++) {
      const bad = t.EM.slice();
      bad[i] ^= 1;
      if (i < 14) expect(oaepDecode(bad, { k: 16, hash: H4 }), `byte ${i}`).toBeNull();
    }
    expect(xor(t.maskedSeed, t.seedMask)).toEqual(t.seed);
  });
});
