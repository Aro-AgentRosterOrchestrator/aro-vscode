# Regression evidence

The fixture-only regression harness generates a reviewed, redacted evidence
record under `.task-temp/regression/`. It verifies the supported
P045/P046/P049 contracts and preserves the explicitly BLOCKED or EXCLUDED
P050 host matrix.

It is not real-host E2E evidence. The real regression matrix, VAL-013/VAL-014
production enforcement, and complete P050 matrix remain open.

Run `npm run regression:verify` to produce and validate a fresh record.
