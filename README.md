[![make.fun · u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/oy-builds/iban-validator-20261217/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/oy-builds/iban-validator-20261217/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)

# Fastest Bulk IBAN Checksum Validator

Validates one candidate IBAN per line (ISO 13616 mod-97) in pure Node,
built for least CPU time over ~100k-line inputs.

For each line, spaces are stripped and the rest upper-cased. If the first
two characters are not both ASCII letters the answer is `XX INVALID`;
otherwise it is `<CC> VALID` when the compact form is 15–34 characters,
matches `^[A-Z]{2}\d{2}[A-Z0-9]+$`, and the rearranged number is
1 mod 97, else `<CC> INVALID`.

## How it works

`main.ts` makes a single pass over the input bytes — no per-line strings
are ever built. The first four compact characters are parsed separately
from the body so the hot body loop carries no position checks, and a line
already known to be invalid is skipped with a native newline search. The
rearranged number is body ++ head, where the head (two letters + two check
digits) always expands to six digits and 10^6 mod 97 = 27, so the checksum
is `(bodyMod * 27 + headValue) mod 97`. The body remainder is accumulated
digit/letter by digit/letter and reduced whenever it passes 100,000,
keeping every intermediate a small integer — no BigInt anywhere. Answers
are written as raw bytes into a preallocated buffer.

## Run

```sh
node main.ts
```

Reads the single `<id>.in` file in `$MAKEFUN_INPUT_DIR` (default `/input`)
and writes `<id>.out` to `$MAKEFUN_OUTPUT_DIR` (default `/output`), one
answer line per input line. Node.js 22+, standard library only.

## License

MIT — see `LICENSE`.
