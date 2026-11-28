# GitHub runs no job on this account

Learned 2026-11-28, on office-trial#1.

Every job of every workflow stopped before its first step, in one or two seconds, with GitHub's own words: «The job was not started because your account is locked due to a billing issue». Actions is on for the repository and every action is allowed, so the cause is the account, not the workflow. The owner's other repositories have had the same since 12 November.

**What the office does about it:** the checking role runs `npm run checks` itself and posts the six results on the commit (`brain/decisions/`, the third decision). Read a failed run's annotations (`gh api repos/<owner>/<repo>/check-runs/<id>/annotations`) before suspecting a workflow. Lifting the lock is the owner's, in GitHub's billing settings.
