# Phonics Adventure — Handover

Snapshot: 2026-11-17 (Asia/Taipei)

## Repositories and storage
- GitHub: https://github.com/avelynkids/phonics-game (must remain Private).
- Dropbox target: `/ROS/01_Projects/Phonics_Game`.

## Version inventory
- Latest numbered website file found locally: `Phonics_Adventure_MVP_V0_8.html`.
- User-specified baseline: `Phonics_Adventure_MVP_V0_6.html`.
- Website files found: V0.1–V0.6 and V0.8; V0.7 not found.
- Knowledge-base ZIPs found: V0.1–V0.3; V0.4 not found.
- V0.8 package includes the V0.8 HTML and QA report.

## Technical inspection
- V0.6 and V0.8 contain one inline JavaScript block each.
- `node --check` passed for both scripts.
- No external `src` or `href` dependencies detected in those HTML files; they appear self-contained.
- LocalStorage and JSON export logic are present.
- No full Edge test, child test, professional audio test, or exhaustive manual question audit is claimed.

## Cloud status at first inspection
- GitHub repository exists, Private, default branch `main`, connected account has write permission; repository size was 0 and contents API reported it empty.
- Dropbox project folder exists and had zero direct children.
- No source code had been found in either cloud destination at audit start.

## Next actions
1. Commit versioned HTML files V0.1–V0.6 and V0.8 without overwriting historical versions.
2. Add the V0.8 QA report and knowledge-base archives V0.1–V0.3.
3. Create Dropbox subfolders only after confirming the exact folder plan; upload the complete backup archive and supporting documents.
4. Verify remote files and checksums after upload.
5. Run full Edge acceptance tests and question-level answer-leakage review before marking a release as tested.

## Version interpretation
V0.8 is the latest numbered website artifact found in the current workspace. V0.6 remains preserved as the requested baseline. This does not mean V0.8 is fully tested or approved.