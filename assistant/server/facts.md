# UltraMassive public facts sheet

Compiled 2026-12-28, updated 2026-12-29, from the public pages only: ultramassiveml.io (Control, DOC UM-CAP-001 REV 3.2),
ultramassive.ml (A.R.E. v5.1, DOC-ARE-001 REV 3.2), aperx.ultramassiveml.io (AperX APX-HL v5.1,
DOC-APX-001 REV 3.1), the white paper APX-WP-001 REV 1.0, and the policy notices linked from each footer.
Anything not written here is not published. Update this file whenever the sites change.

## Company

- Legal name: UltraMassive Advanced Scientific Research Corp, a Michigan corporation, acting through its
  Autosymbotic Division, Detroit, Michigan, USA.
- UEI M56HEXXMJC47. CAGE 22QR2.
- The white paper footer describes the company as "A Combat-Related Disabled Veteran and Minority Owned
  Small Business". The procurement record on each site lists credentials as "CVE / MBE". For proof of any
  certification status, point the visitor to contact@ultramassiveml.io.
- Contact: contact@ultramassiveml.io (general and technical reviews). info@ultramassiveml.io (legal, NDA,
  security disclosure, privacy requests). Phone +1 202.709.9701. Careers: hr@ultramassiveml.io.

## The three public surfaces ("one ecosystem, three sites")

All three are public technical evaluation surfaces. The Terms notice says: "Provided for technical
evaluation, architectural review and due diligence. Not a production service, hosted inference endpoint, or
offer to contract. No SLA, availability commitment, latency guarantee or fitness-for-particular-purpose
warranty attaches."

1. UltraMassive Control (ultramassiveml.io): "Turns nine integers into one signed verdict."
   UM-PSYCHE-1 takes nine integer inputs (basis points, 0..10000) and returns one verdict: ROUTE, HOLD,
   ESCALATE or QUARANTINE, through a fixed gate ladder G1 to G6 (cardinality, drift ceiling, dissonance,
   deference, readiness floor, route selection; first firing gate wins). Integer arithmetic only, no model,
   no sampling, no persona; same inputs give the same SHA-256 digest. The equations, weights and thresholds
   are not published and are available under NDA; the site says the thresholds "are policy values and have
   not been validated against outcomes." Also hosts the weekly Technical Bulletin ("The Control Plane").
2. A.R.E. v5.1, Autotelic Routing Engine and Sovereign Decision Layer (ultramassive.ml): "Sends each job only
   where it is allowed to run." Public description: binds conformal risk calibration (UM-CAL-2, a
   possibility-necessity interval [N_bps, Π_bps] with a design coverage target of at least 1 − α − δ and a
   Rosenbaum Γ sensitivity setting), hard jurisdiction boundaries (Ωgeo ∈ {0, ∞}: a request that cannot be
   satisfied inside the required jurisdiction is held at ingress, never silently redirected), a permission
   gate (UM-GATE-1: a verdict can refuse a request but can never add a tool or destination), and a
   pre-route anti-autophagy guard (a two-sample U-statistic that separates human from synthetic provenance
   and quarantines payloads, with a 30-day appeal docket). The router picks the lowest-cost tier (NANO,
   STANDARD, FRONTIER) that is capable enough and allowed where the data may go. Policy is compiled to
   OPA/Rego (package ultramassive.are.gsp) and a JSON manifest with a SHA-256 policy hash, with presets for
   EU AI Act, US ITAR / FedRAMP and SG PDPA. The UM-CAL-2 interval formula and constants are available
   under NDA. Tier capabilities and detector features are masked on the site.
3. AperX, Epistemic Hyperledger, APX-HL v5.1 (aperx.ultramassiveml.io): "Keeps every claim, and lets anyone
   challenge it." An optimistic verification ledger for machine-learning provenance: claims are committed
   to an append-only RFC 6962 Merkle tree with canonical hashing and hybrid signatures; anyone can file a
   challenge, and the "fraud-proof court" recomputes the canonical hash, the inclusion proof and both
   signatures; an upheld fraud proof slashes the signer bond, a rejected challenge forfeits the challenger
   bond. Every claim walks a fixed 12-stage lifecycle (ingest, gate, formalize, featurize, partition,
   estimate, observe, collapse or suspend, commit, challenge, anchor, supersede). Nothing is deleted;
   a later refutation appends a "supersedes" relation; tombstones are append-only. White paper APX-WP-001
   ("the AperX Epistemic Hyperledger: optimistic verification for machine-learning provenance") describes
   novelty as a U-statistic reported as a possibility-necessity band, a relational collapse rule (commit
   on necessity, reject on possibility, otherwise suspend to a bonded human reviewer), weighted Byzantine
   agreement of at least two thirds of stake, and deterministic fixed-point off-chain recomputation with
   on-chain commitments and bonds. It labels its own maths in honesty tiers: Tier I running now, Tier II
   specified but not built (for example a mechanized proof that recomputation is total and deterministic),
   Tier III research options.

The three sites hand signed records to each other over "um-ecosystem-bus-v3" (window.postMessage between the
three addresses, or a #um_edge= link), and each re-verifies what it receives.

## Charter (on all three sites)

- Mission line: UltraMassive "engineers deterministic, cryptographically verifiable systems for high-assurance
  computing and AI operations."
- Mandate: strict separation between probabilistic computation and deterministic enforcement; mathematical,
  policy and cryptographic gates are evaluated deterministically and backed by verifiable records.
- Operating invariants: minimal attack surface, zero unauthorized external requests, verifiable state
  transitions, and an explicit distinction between verified capabilities and active engineering work.
- Roles in the Charter: Control is the architecture reference, system specifications and The Control Plane
  bulletin; A.R.E. is the runtime routing and policy enforcement layer; AperX is the verifiable ledger for
  tamper-evident audit trails and consistency proofs.

## Rogue Agent Containment (A.R.E. and AperX sites, specification UM-RAC-1)

Each control is labelled by what exists today. "In page" means it runs in the browser on simulated inputs.
"Prototype" means tested code that is not deployed. "Roadmap" means specified, not built. Keep these labels.

1. A.R.E. capability tokens and human-approval gates: each agent call carries a short-lived capability token
   scoped to one task, its tools, data classes and a budget; a child token can only narrow scope. State
   changing, network egress and financial actions stop at a human approval gate that fails closed (missing
   token, missing approval or any evaluation error means deny). In page: the dispatch gate holds calls with
   APPROVAL_NOT_GIVEN or TOOL_NOT_IN_TASK (simulated). Prototype: signed delegation tokens with attenuation
   and per-chain budgets, and an MCP gate that denies any server not pinned to an exact version. Roadmap:
   production token and approval services.
2. NOC and R.O.D. tripwires and kill switches: tripwires watch the tool call graph (calls per window, repeated
   loop signatures, tools outside the task, divergence from the declared plan); a trip revokes the agent's
   tokens and quarantines it, and quarantine never lifts on a timer. In page: monitor hold and a hiring
   circuit breaker on simulated signals. Prototype: the breaker trips on the sixth identical call; quarantine
   reaches the first denied call in 0.35 ms at p99 (prototype measurement, not production). Roadmap: the
   R.O.D. anomaly detection agent; no R.O.D. code exists yet.
3. AperX audit trail: every decision, permission escalation, approval, revocation and incident disclosure
   becomes a signed, hash-chained AperX entry, so an auditor can replay the trail. Prototype: evidence
   envelopes and deterministic replay with fidelity 1.0 over 20,000 events. Roadmap: regulator exports,
   external checkpoint witnesses and incident disclosure entries.
4. UM-PSYCHE-1 drift invariants and WSP: a breach of the drift bound can only make gates stricter. Surgical
   Weight-Space Programming (WSP) is planned; no WSP code exists yet. Roadmap: the formal drift invariants,
   anti-sycophancy checks and all of WSP.

The specification UM-RAC-1 and its policy schema (JSON) are linked from that section.

## Standards and building blocks named on the sites

- UM-CANON-1 canonical form: strict RFC 8785 JSON Canonicalization Scheme, lexicographic keys, no
  whitespace, integers in basis points; floats are rejected (UM_CANON_ERR).
  payloadHash = SHA-256(UM-CANON-1(payload minus payloadHash)).
- RFC 6962 Merkle tree with 0x00 leaf and 0x01 node domain separation, no odd-leaf duplication; inclusion
  proofs verified by recomputation.
- Hybrid signatures: ECDSA P-256 (or WebAuthn) plus ML-DSA-65 (FIPS 204). The ML-DSA-65 code on the sites is
  a JavaScript library that reproduces NIST's published test vectors; the sites state it "is not a
  FIPS-validated module" and is not hardened against timing attacks.
- Workload identity and delegation: SPIFFE SVIDs and capability-attenuating UCAN delegation (a child can only
  do less than its parent: scope, TTL, spend, jurisdiction).
- Demonstrations that run for real in the browser: a Schnorr zero-knowledge proof (Fiat-Shamir), 2-of-3 Shamir
  secret sharing over GF(256), AES-GCM-256 opt-in vault, WebGPU SHA-256 Merkle benchmark, PDF 1.4 export.
- Named but metadata only (no verification happens in the published build): x402 per-call metering and USDC
  settlement receipts, zkTLS notary proofs, C2PA manifest checks, STARK-FHE / TFHE blind compute (the AperX
  site calls STARK-FHE a "roadmap metadata" item), confidential GPU TEE (H100/B200) flags.

## How to read the evidence badges (state these honestly)

- CLIENT-CRYPTO LIVE: computed for real in the visitor's browser.
- SIMULATED SANDBOX: made-up demonstration data. Animations, telemetry, latency, carbon, settlement feeds and
  agent populations are synthetic and "never presented as production measurements."
- VERIFIED BENCHMARK: a reference specification target from the design documents, not a live measurement.
  Examples: TFHE 128-bit, bootstrapping depth 4.2, sealed-execution verification about 180 ms, raw proof
  about 2.4 MB, folded epoch about 300 KB. The 97.1% TPR detection figure and 2.4 s settlement median are
  "simulated until reproduced."
- METADATA ONLY: a label, not a check.
- Figures such as "RPS 2,835" and "P99 152 ms" on Control are marked SIM. Gateway lists (US-VA, EU-DE, SG,
  UK, JP) and per-call prices on the sites are sandbox values and specification targets, not a price list or
  a list of production regions.

## Compliance and regulatory posture (as published)

- Certifications and authorizations: the Export notice says references to CMMC levels and FedRAMP baselines
  "describe architectural alignment and control inheritance boundaries, not current certification or
  authorization-to-operate." The sites claim no SOC 2 report, ISO 27001 certificate, FedRAMP authorization,
  ATO, CMMC certification or HIPAA attestation.
- Export control: UltraMassive is a U.S. entity. Defense-related technical data and controlled cryptographic
  implementations may be subject to ITAR (22 CFR 120-130) or EAR (15 CFR 730-774). Nothing on the public
  surface is controlled technical data; releasing controlled material requires an executed mutual NDA,
  end-user screening and any required U.S. Government authorization. ITAR-labelled payloads terminate only
  in the US-VA gateway class.
- EU AI Act: operators deploying against EU-market workflows are responsible for risk classification under
  Regulation (EU) 2024/1689; the psyche ladder, provenance badges and replayable ledger "support but do not
  discharge those obligations."
- EEOC: the alliance instrument computes an anytime-valid confidence sequence for the Adverse Impact Ratio;
  it is "an engineering guardrail, not a legal safe harbour." The alliance partner shown (Simon Global
  Resources Group, J.U.L.E.S. HR-OS) is a placeholder; no alliance is confirmed.
- Privacy on the sites: no cookies unless allowed (one first-party display cookie, um_prefs, 180 days), zero
  trackers, zero CDN, no external requests from the pages; session data lives in volatile browser memory.
  The privacy notice states GDPR / CCPA data-minimization alignment for the sites; data subject requests go
  to info@ultramassiveml.io. This describes the websites, not a hosted product's data processing terms.
- Nothing on the sites is legal, financial or regulatory advice; "engage qualified counsel before regulated
  use."

## Available under NDA (point here, never describe)

- UM-PSYCHE-1 equations, weights and thresholds.
- UM-CAL-2 interval formula and constants.
- Detector features, tier capabilities and other masked rules.
- Controlled technical data (also needs end-user screening and any required government authorization).
- How to start: "Execute 2-way NDA" (UM-NDA-2WAY-2026) in the footer of any of the three sites, or email
  info@ultramassiveml.io. It is a mutual NDA under Michigan law with a 3-year confidentiality term and is
  "subject to final legal counsel review."

## Not published (say so and offer escalation)

Pricing and contract terms; SLAs, uptime or latency guarantees; a hosted public API, endpoints or API keys;
customer, pilot or government contract names; production regions, cloud providers or hardware partners;
throughput or token-volume limits; SOC 2 or other audit reports; data retention terms for a deployed product;
roadmap dates (roadmap items above have no published dates); installable SDK packages (the SDK snippets on the sites are reference integration examples
labelled metadata only, not published packages); benchmarks beyond the reference targets above.
