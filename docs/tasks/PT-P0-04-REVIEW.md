# PT P0 04 Save review correction

You own only src/save.ts and its tests for this small follow-up. Luna performed a read-only second review. MiMo is concurrently editing App.tsx/styles.css/README; do not edit UI or change the API signatures the UI is using.

Finding: loadGame rejects malformed save versions, but inspectExistingSave only protects unsupported versions that are safe integers. A stored payload with version set to the string "2" is rejected by loadGame yet treated as usable/null by saveGame; passing a valid state to saveGame then returns ok and overwrites the rejected payload. Missing/non-integer versions follow a similar unsafe path.

Investigate and correct the inconsistency. Saving over an existing payload with a malformed or unsupported version must return an appropriate error and preserve the exact stored bytes. An explicit player reset/replacement can clear the old payload at the UI boundary; do not silently interpret it as an absent save. Preserve recovery from a corrupt current state when the enclosing format version is valid and history is usable.

Add concise regression coverage for malformed string/missing version and preservation of the original stored value. Keep existing unsupported-version and valid-history recovery behavior. Do not weaken existing tests. Run the tests; root will independently verify the final state. No commit, push, deployment or new dependencies. Finish with a brief report.
