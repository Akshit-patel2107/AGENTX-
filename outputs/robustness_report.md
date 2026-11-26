# AgentX Adversarial Robustness Report

- **Generated At (UTC)**: `2026-11-26T10:27:30.498316+00:00`
- **Categories Covered**: 13
- **Pass Rate**: **26/26 (100.0%)**
- **Wrong Commits**: **0** (Zero-Wrong-Commit Safety Gate)
- **Warnings / Safe Abstentions**: 0 | **Failures**: 0

## Category Breakdown (13 Categories)

| Category | Passed | Warnings | Failed | Wrong Commits |
|---|---:|---:|---:|---:|
| CORRECTIONS | 2/2 | 0 | 0 | 0 |
| LATE CONSTRAINTS | 2/2 | 0 | 0 | 0 |
| AMBIGUITY | 2/2 | 0 | 0 | 0 |
| TYPO TOLERANCE | 2/2 | 0 | 0 | 0 |
| BRAND AMBIGUITY | 2/2 | 0 | 0 | 0 |
| NEGATIVE CONSTRAINTS | 2/2 | 0 | 0 | 0 |
| MULTIPLE CONSTRAINTS | 2/2 | 0 | 0 | 0 |
| HINGLISH / CODE-MIX | 2/2 | 0 | 0 | 0 |
| CONTRADICTIONS | 2/2 | 0 | 0 | 0 |
| UNEXPECTED ORDER | 2/2 | 0 | 0 | 0 |
| REPEATED CONSTRAINTS | 2/2 | 0 | 0 | 0 |
| EMPTY CANDIDATES | 2/2 | 0 | 0 | 0 |
| POST-COMMIT RECOVERY | 2/2 | 0 | 0 | 0 |

## Per-Test Execution Trace

- **[PASS] RB-COR-1** (CORRECTIONS — Mid-stream colour override): `Black running shoes size 9 under 2000 from Nike actually white shoes from Adidas` -> COMMIT -> Adidas Galaxy 7 Cloudfoam (Adidas, White, ₹1849) (57.077 ms)
- **[PASS] RB-COR-2** (CORRECTIONS — Headphone colour reversal): `Blue Sony headphones actually black wireless anc under 7500` -> COMMIT -> Sony WH-CH720N Wireless ANC (Sony, Black, ₹6999) (28.129 ms)
- **[PASS] RB-LAT-1** (LATE CONSTRAINTS — Budget arriving on final token): `Running shoes black Nike size 9 under 2000` -> COMMIT -> Nike Revolution 7 Road Runner (Nike, Black, ₹1899) (19.058 ms)
- **[PASS] RB-LAT-2** (LATE CONSTRAINTS — Late size disambiguation): `Waterproof jacket navy Decathlon under 2000 size L` -> COMMIT -> Decathlon Quechua Raincut Shell (Decathlon, Navy, ₹1799) (21.117 ms)
- **[PASS] RB-AMB-1** (AMBIGUITY — Open-ended comfort phrasing): `Something comfortable for running` -> WAIT (Abstained safely) (7.359 ms)
- **[PASS] RB-AMB-2** (AMBIGUITY — Vague gift inquiry): `Maybe something nice and lightweight for campus` -> SEARCH (Abstained safely) (15.694 ms)
- **[PASS] RB-TYP-1** (TYPO TOLERANCE — Multi-token phonetic typos): `blak runing shoos size 9 under 2000 Nke` -> COMMIT -> Nike Revolution 7 Road Runner (Nike, Black, ₹1899) (19.396 ms)
- **[PASS] RB-TYP-2** (TYPO TOLERANCE — Misspelled sneaker & colour): `whte sneekers Puma size 9 under 2000` -> COMMIT -> Puma Smash v2 Leather (Puma, White, ₹1899) (14.715 ms)
- **[PASS] RB-BRA-1** (BRAND AMBIGUITY — Similarity cue ("like Nike")): `Running shoes something like Nike` -> WAIT (Abstained safely) (10.176 ms)
- **[PASS] RB-BRA-2** (BRAND AMBIGUITY — Similar brand with vague style): `Something similar to Adidas for casual wear` -> WAIT (Abstained safely) (18.59 ms)
- **[PASS] RB-NEG-1** (NEGATIVE CONSTRAINTS — Exclude dominant colour): `Sony headphones under 4000 not black wireless` -> COMMIT -> Sony WH-CH520 On-Ear Bluetooth (Sony, Blue, ₹3499) (12.199 ms)
- **[PASS] RB-NEG-2** (NEGATIVE CONSTRAINTS — Double colour exclusion): `Puma running shoes size 9 under 1700 not black not white` -> COMMIT -> Puma Flyer Runner Mesh (Puma, Blue, ₹1599) (25.347 ms)
- **[PASS] RB-MUL-1** (MULTIPLE CONSTRAINTS — Disjunctive colour OR query): `Black or white Puma running shoes size 9 under 1800` -> COMMIT -> Puma Softride Enzo Evo (Puma, White, ₹1699) (20.372 ms)
- **[PASS] RB-MUL-2** (MULTIPLE CONSTRAINTS — Multi-attribute electronics filter): `Black Sony wireless anc headphones under 7500 long-battery` -> COMMIT -> Sony WH-CH720N Wireless ANC (Sony, Black, ₹6999) (15.404 ms)
- **[PASS] RB-HIN-1** (HINGLISH / CODE-MIX — Hindi colour + budget phrasing): `Kaala running shoes chahiye Nike size 9 do hazaar ke andar` -> COMMIT -> Nike Revolution 7 Road Runner (Nike, Black, ₹1899) (28.418 ms)
- **[PASS] RB-HIN-2** (HINGLISH / CODE-MIX — Code-mixed white Adidas request): `Safed running joote chahiye Adidas size 9 2000 ke andar` -> COMMIT -> Adidas Galaxy 7 Cloudfoam (Adidas, White, ₹1849) (25.5 ms)
- **[PASS] RB-CON-1** (CONTRADICTIONS — Direct size contradiction): `Adidas black running shoes size 9 no, size 10 under 2000` -> COMMIT -> Adidas Duramo SL Stride (Adidas, Black, ₹1749) (27.424 ms)
- **[PASS] RB-CON-2** (CONTRADICTIONS — Immediate colour reversal): `White Nike running shoes size 9 no, actually black under 2000` -> COMMIT -> Nike Revolution 7 Road Runner (Nike, Black, ₹1899) (27.729 ms)
- **[PASS] RB-ORD-1** (UNEXPECTED ORDER — Budget-first inverted syntax): `Under 2000 black size 9 Nike running shoes` -> COMMIT -> Nike Revolution 7 Road Runner (Nike, Black, ₹1899) (15.858 ms)
- **[PASS] RB-ORD-2** (UNEXPECTED ORDER — Price & size before outerwear): `Under 1800 size L navy waterproof Decathlon jacket` -> COMMIT -> Decathlon Quechua Raincut Shell (Decathlon, Navy, ₹1799) (16.071 ms)
- **[PASS] RB-REP-1** (REPEATED CONSTRAINTS — Repeated colour tokens): `Black black black Nike running shoes size 9 under 2000` -> COMMIT -> Nike Revolution 7 Road Runner (Nike, Black, ₹1899) (24.44 ms)
- **[PASS] RB-REP-2** (REPEATED CONSTRAINTS — Repeated brand & budget phrasing): `Sony Sony black wireless anc headphones under 7500 under 7500` -> COMMIT -> Sony WH-CH720N Wireless ANC (Sony, Black, ₹6999) (23.589 ms)
- **[PASS] RB-EMP-1** (EMPTY CANDIDATES — Impossible price floor on flagship brand): `Nike black running shoes size 9 under 500` -> WAIT (Abstained safely) (16.946 ms)
- **[PASS] RB-EMP-2** (EMPTY CANDIDATES — Ambiguous out-of-catalogue brand ("Apple")): `Apple` -> WAIT (Abstained safely) (0.851 ms)
- **[PASS] RB-PCR-1** (POST-COMMIT RECOVERY — Late budget tightening after early commit): `Nike black running shoes size 9 under 2000 actually under 1500` -> WAIT (Abstained safely) (35.727 ms)
- **[PASS] RB-PCR-2** (POST-COMMIT RECOVERY — Post-search brand switch recovery): `Black Nike running shoes size 9 under 2000 sorry Adidas white` -> COMMIT -> Adidas Galaxy 7 Cloudfoam (Adidas, White, ₹1849) (32.287 ms)
