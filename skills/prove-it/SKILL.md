---
name: prove-it
description: Verify a concrete claim about software by reproducing behavior and reporting evidence. Use when the user says "prove it", "show me it works", "prove you're not lying", or asks for receipts for a fix, demo, or performance claim.
license: MIT
---

# PROVE IT

State the claim and the smallest observation that could disprove it. Use the current task when the claim is clear from context. Ask for the claim if there is nothing concrete to verify.

1. Pick a check that exercises the actual path named in the claim. Run the CLI for a CLI claim, execute the flow for a UI claim, or compare measurements under the same conditions for a speed claim. For bug fixes, use the original triggering input and record baseline behavior if you can reproduce it safely.
2. Run the check with available tools in a suitable local or test environment. Inspect the exit status and the actual output, artifact, or state. A successful build verifies compilation. A passing test verifies the behavior that test exercised. If the relevant path is unavailable, report the dependency or access needed and run any narrower check you can label accurately.
3. Show receipts in a short verdict: **confirmed**, **contradicted**, or **unverified**. Include the command or steps, the decisive observation, and any important gap between the check and the claim. Keep existing code intact for a verification-only request. When the user also asked for a fix, rerun the same reproduction after editing.

“Make no mistakes” means check the claim. “Show receipts” means show the output that decides it.
