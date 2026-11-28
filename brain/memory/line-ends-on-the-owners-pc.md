# Line ends on the owner's PC

Learned 2026-11-28, on office-trial#1.

The owner's Windows PC has git's `core.autocrlf` on in its system settings. On that PC a clone, a checkout, and `git archive` write Windows line ends, unless the repository says otherwise.

**What holds it here:**
- `.gitattributes` says `* text=auto eol=lf`, and a fresh clone on that PC has 0 files with CRLF.
- The gate's base copy of a check asks git's object ids whether two files are the same, never the files on disk. Comparing bytes once made every test of the base read as changed.
