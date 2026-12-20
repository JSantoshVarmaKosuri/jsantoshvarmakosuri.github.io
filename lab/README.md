# Architecture experiments

These small, independent examples use synthetic data. They contain no customer code or transcripts. Download the files into an empty directory. The scripts use Node 26 and print JSON to standard output.

## Decision extraction and migration

Use the pinned model and runner in the first lines of decisions.mjs. The experiment used Node 26.13.0 on Apple M4 Pro with Metal. Other machines can produce different timings and responses. The model is a separate download of about 105 MB.

1. Download decisions.mjs and migration.mjs into the same directory.
2. Run the npm install and curl commands in the comments in decisions.mjs. Both scripts check the model digest before loading it.
3. Run `node decisions.mjs > my-decisions.json` and `node migration.mjs > my-migration.json`.
4. Compare the saved predictions, fixture labels and individual test failures with the recorded JSON files. Time only comparable machines and decoding settings.

The decision pilot compares a constrained label with a last-mention rule. The migration fixture gives one shared session or three role-specific sessions three literal edits. Only callers can run concurrently. The model has no shell, file-writing or deployment tools. Neither pilot measures production throughput, cost or safety.

## Retrieval

Download retrieval.mjs and run `node retrieval.mjs > my-retrieval.json`. This example has no package dependencies. It compares supplied ranked lists after exclusion rules and counts a correct abstention as a match. Change a ranking or exclusion to explore the effect. An actual retrieval study would need a corpus, an index and independent relevance judgments.
