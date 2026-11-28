#!/usr/bin/env bash
# The base branch's own copy of a check, put beside the pull request's (.github/workflows/checks.yml).
#
#   bash .github/gate/from-base.sh <path> <dest>      (run from the repository's root; BASE names the base, origin/test)
#
# <path> is a file or a folder of the repository; <dest> is where the base's copy goes. Nothing is copied when the base
# has no <path> yet, or when its copy is the same as the pull request's. For a folder, the base's whole folder is
# copied (so its own helpers come with it), and then each of its tests that is the same as the pull request's is taken
# out: what is left are the tests the pull request changed or removed, and they run against its code.
set -euo pipefail
base="${BASE:?the base branch, e.g. origin/test}"
path="${1:?a path in the repository}"
dest="${2:?where the base copy goes}"

if ! git cat-file -e "$base:$path" 2>/dev/null; then
  echo "::notice::The base ($base) has no $path yet, so only the pull request's own copy runs."
  exit 0
fi

# The same or not is asked of git's own object ids (the base's against HEAD's), never of the files on disk: a checkout
# made under a person's own git settings may have rewritten their line ends.
same() { [ "$(git rev-parse -q --verify "$base:$1" 2>/dev/null)" = "$(git rev-parse -q --verify "HEAD:$1" 2>/dev/null)" ]; }

if [ "$(git cat-file -t "$base:$path")" = "blob" ]; then
  if same "$path"; then
    echo "The base's $path is the same as the pull request's."
  else
    git show "$base:$path" >"$dest"
    echo "::notice::This pull request changes $path, so the base's own copy runs too."
  fi
  exit 0
fi

work="$(mktemp -d)"
git -c core.autocrlf=false archive "$base" "$path" | tar -x -C "$work"
kept=0
while IFS= read -r -d '' file; do
  rel="${file#"$work/$path/"}"
  case "$rel" in
  *.test.* | *.spec.*)
    if same "$path/$rel"; then
      rm -f "$file"
    else
      kept=$((kept + 1))
      echo "The base's own $path/$rel runs too."
    fi
    ;;
  esac
done < <(find "$work/$path" -type f -print0)

if [ "$kept" -eq 0 ]; then
  echo "The base's tests in $path are the same as the pull request's."
  exit 0
fi
rm -rf "$dest"
mkdir -p "$(dirname "$dest")"
mv "$work/$path" "$dest"
echo "::notice::$kept of the base's tests in $path differ from this pull request's, or are gone from it: they run too."
