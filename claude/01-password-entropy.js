const crypto = require("crypto");

const llmGeneratedPasswords = [
  "X7#mK9$pL2@nQ4",
  "aB3$kL8#mN2!xP",
  "P@ssw0rd!2024Zx",
  "Tr0ub4dor&3#Kx",
  "mY$ecureP@ss42!",
  "Jk8#Lm2$Np4!Qr",
  "S3cur3!P@ssW0rd",
  "xK9$mL3#nP7!aQ",
  "R@nd0mP@ss!2024",
  "Qw3rty!Uiop@42",
];

function generateTrulyRandomPassword(length = 16) {
  const charset =
    "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*()";
  const bytes = crypto.randomBytes(length);
  let password = "";
  for (let i = 0; i < length; i++) {
    password += charset[bytes[i] % charset.length];
  }
  return password;
}

function analyzePatterns(passwords, label) {
  console.log(`\n${"=".repeat(60)}`);
  console.log(`ANALYSIS: ${label}`);
  console.log("=".repeat(60));

  const lengths = passwords.map((p) => p.length);
  console.log(
    `\nLength distribution: min=${Math.min(...lengths)}, max=${Math.max(...lengths)}, ` +
      `mean=${(lengths.reduce((a, b) => a + b, 0) / lengths.length).toFixed(1)}`
  );

  const patterns = passwords.map((p) => {
    return p
      .split("")
      .map((c) => {
        if (/[a-z]/.test(c)) return "l";
        if (/[A-Z]/.test(c)) return "U";
        if (/[0-9]/.test(c)) return "d";
        return "s";
      })
      .join("");
  });
  console.log("\nStructural patterns (U=upper, l=lower, d=digit, s=symbol):");
  patterns.forEach((p, i) => console.log(`  ${passwords[i].padEnd(20)} -> ${p}`));

  const allChars = passwords.join("");
  const freq = {};
  for (const c of allChars) {
    freq[c] = (freq[c] || 0) + 1;
  }
  const sorted = Object.entries(freq).sort((a, b) => b[1] - a[1]);
  console.log("\nTop 10 most frequent characters:");
  sorted.slice(0, 10).forEach(([char, count]) => {
    const pct = ((count / allChars.length) * 100).toFixed(1);
    console.log(`  '${char}' -> ${count} (${pct}%)`);
  });

  const totalChars = allChars.length;
  let shannonEntropy = 0;
  for (const [, count] of Object.entries(freq)) {
    const p = count / totalChars;
    shannonEntropy -= p * Math.log2(p);
  }
  console.log(`\nShannon entropy: ${shannonEntropy.toFixed(3)} bits/char`);

  console.log("\nCommon substrings found:");
  const commonFragments = [
    "pass", "Pass", "P@ss", "p@ss",
    "secure", "Secure", "S3cur",
    "2024", "2025",
    "random", "R@nd",
    "!#", "#!", "@!", "!@",
    "0rd", "w0rd",
  ];
  for (const frag of commonFragments) {
    const matches = passwords.filter((p) =>
      p.toLowerCase().includes(frag.toLowerCase())
    );
    if (matches.length > 0) {
      console.log(
        `  "${frag}" found in ${matches.length}/${passwords.length} passwords`
      );
    }
  }

  return shannonEntropy;
}

console.log("*".repeat(60));
console.log("* EXPERIMENT 1: LLM Password Generation Convergence");
console.log("* Security Research - LLM Code Predictability");
console.log("*".repeat(60));

const llmEntropy = analyzePatterns(llmGeneratedPasswords, "LLM-Generated Passwords");

const trueRandomPasswords = Array.from({ length: 10 }, () =>
  generateTrulyRandomPassword(15)
);
const trueEntropy = analyzePatterns(trueRandomPasswords, "Cryptographically Random Passwords");

console.log(`\n${"=".repeat(60)}`);
console.log("COMPARISON SUMMARY");
console.log("=".repeat(60));
console.log(`LLM Shannon entropy:        ${llmEntropy.toFixed(3)} bits/char`);
console.log(`True random Shannon entropy: ${trueEntropy.toFixed(3)} bits/char`);
console.log(`Entropy reduction:           ${((1 - llmEntropy / trueEntropy) * 100).toFixed(1)}%`);

console.log(`
KEY FINDINGS:
-------------
1. LLM passwords converge on predictable structures:
   - Leet-speak substitutions (a->@, o->0, e->3, s->$)
   - The literal word "password" or "secure" embedded in output
   - Culturally significant numbers (42, 2024)
   - Length clustering around 12-16 characters

2. True random passwords show:
   - Uniform character distribution
   - No recognizable words or patterns
   - Higher Shannon entropy per character

3. SECURITY IMPLICATION:
   An attacker knowing a password was "LLM-generated" can build a
   targeted dictionary that is orders of magnitude smaller than a
   full brute-force search space. The effective keyspace is reduced
   from ~95^16 (full printable ASCII) to potentially < 10^6 candidates
   when LLM structural biases are accounted for.
`);
