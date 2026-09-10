# Screenshot storage cleanup — 10 September 2026

Requested by Calvin after publication of `463f434`: inspect the v2/v3 `shots` folders and
delete unnecessary old screenshot/image checks. Only generated media in those folders
was eligible; no source, Git data, reference images elsewhere or live assets were removed.

| Folder | Before | Removed | Retained |
| --- | ---: | ---: | ---: |
| `/Users/calvinhayes/the-garden-v2/shots` | 12.10 GB | 11.29 GB / 2,530 files | 0.81 GB |
| `/Users/calvinhayes/the-garden-v3/shots` | 13.50 GB | 12.26 GB / 2,428 files | 1.25 GB |
| Total | 25.60 GB | **23.55 GB / 4,958 files** | **2.06 GB** |

Decimal GB, file-content sizes; the small cleanup manifests are additional. These are
removed files, not a promise about APFS snapshots or physical-block reclamation.

Retained:

- Every declared identity epoch and standing-evidence register, unchanged.
- All reports, logs, metadata, manifests and compact comparison/contact sheets.
- The approved sky/foliage review and its videos; current final audition and live proof.
- Actual source pairs for the known maximal-canopy, stock-repeat, previous UI identity
  and new release pixel mismatches, including the classification investigation.
- Representative current Walk and Orbit recordings and launch captures.

Removed: superseded full screenshot sweeps, unaffected bulk corpus/fixture captures,
duplicate test print files and obsolete intermediate recordings. Historical reports still
describe the original runs; their entire raw output is no longer retained. Current epoch
comparisons and the open-fault investigations retain the images they require.

Safety check: no tracked files selected. Every proposed deletion was checked against the
inventory's size/modification time, restricted to a regular file inside the requested
lane folders, and refused if changed. Every retained regular file was SHA-256 verified
afterward; **zero retained-file changes**. The selected files were deleted directly rather
than moved elsewhere on the same disk.

Complete inventory and outcome are local, outside Git:

- `shots/cleanup-2026-09-10.json`
- `shots/cleanup-2026-09-10-result.json`

The existing generate-on-demand policy remains appropriate: reports, approved comparisons
and fault evidence are durable; full successful capture sets need not accumulate forever.
