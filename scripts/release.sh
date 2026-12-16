#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Abren One — Release Automation Tool
# Usage:
#   ./scripts/release.sh [patch|minor|major|<explicit-version>] [--dry-run] [--skip-tests]
#
# Examples:
#   ./scripts/release.sh patch
#   ./scripts/release.sh 0.2.0
#   ./scripts/release.sh 0.1.0-alpha.1          # prerelease (alpha/beta/rc)
#   ./scripts/release.sh minor --dry-run
# ==============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$REPO_ROOT"

BUMP_TYPE="${1:-patch}"
DRY_RUN=false
SKIP_TESTS=false

for arg in "$@"; do
    case "$arg" in
        --dry-run)
            DRY_RUN=true
            ;;
        --skip-tests)
            SKIP_TESTS=true
            ;;
    esac
done

# ------------------------------------------------------------------------------
# 1. Verify working directory is clean (unless dry-run)
# ------------------------------------------------------------------------------
if [ "$DRY_RUN" = false ]; then
    if ! git diff --quiet || ! git diff --staged --quiet; then
        echo "❌ Error: Working tree has unstaged or staged changes. Please commit or stash them first."
        git status --short
        exit 1
    fi

    CURRENT_BRANCH="$(git rev-parse --abbrev-ref HEAD)"
    if [ "$CURRENT_BRANCH" != "main" ]; then
        echo "⚠️ Warning: You are on branch '$CURRENT_BRANCH'. Releases are typically cut from 'main'."
        read -p "Continue anyway? (y/N) " -n 1 -r
        echo
        if [[ ! $REPLY =~ ^[Yy]$ ]]; then
            exit 1
        fi
    fi
else
    echo "🔍 [DRY RUN MODE ACTIVE]"
fi

# ------------------------------------------------------------------------------
# 2. Extract current version
# ------------------------------------------------------------------------------
CURRENT_VERSION="$(grep -m1 '^version = ' "$REPO_ROOT/pyproject.toml" | sed -E 's/version = "([^"]+)"/\1/')"
echo "==> Current version: $CURRENT_VERSION"

# Calculate target version (bump from the release core, ignoring any prerelease suffix)
CURRENT_CORE="${CURRENT_VERSION%%-*}"
IFS='.' read -r MAJOR MINOR PATCH <<< "$CURRENT_CORE"

case "$BUMP_TYPE" in
    patch)
        TARGET_VERSION="$MAJOR.$MINOR.$((PATCH + 1))"
        ;;
    minor)
        TARGET_VERSION="$MAJOR.$((MINOR + 1)).0"
        ;;
    major)
        TARGET_VERSION="$((MAJOR + 1)).0.0"
        ;;
    [0-9]*.[0-9]*.[0-9]*)
        TARGET_VERSION="$BUMP_TYPE"
        ;;
    *)
        echo "❌ Invalid bump type: '$BUMP_TYPE'. Use patch, minor, major, or X.Y.Z"
        exit 1
        ;;
esac

# Validate the resolved version is well-formed semver (X.Y.Z or X.Y.Z-prerelease).
if [[ ! "$TARGET_VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$ ]]; then
    echo "❌ Invalid version: '$TARGET_VERSION'. Expected X.Y.Z or X.Y.Z-prerelease (e.g. 0.1.0-alpha.1)."
    exit 1
fi

TARGET_TAG="v$TARGET_VERSION"
echo "==> Target release version: $TARGET_VERSION ($TARGET_TAG)"

# Check if git tag already exists
if git rev-parse "$TARGET_TAG" >/dev/null 2>&1; then
    echo "❌ Tag $TARGET_TAG already exists in git repository."
    exit 1
fi

# ------------------------------------------------------------------------------
# 3. Execute quality validation gates
# ------------------------------------------------------------------------------
if [ "$SKIP_TESTS" = false ]; then
    echo "==> Running full quality validation suite (./scripts/verify.sh full)..."
    ./scripts/verify.sh full
else
    echo "⚠️ Skipping test validation as requested (--skip-tests)."
fi

# ------------------------------------------------------------------------------
# 4. Perform version bump & tagging
# ------------------------------------------------------------------------------
if [ "$DRY_RUN" = true ]; then
    echo "🔍 [DRY RUN] Would update pyproject.toml and package.json to version: $TARGET_VERSION"
    echo "🔍 [DRY RUN] Would commit: chore(release): bump version to $TARGET_TAG"
    echo "🔍 [DRY RUN] Would tag: $TARGET_TAG"
    echo "🔍 [DRY RUN] Completed dry run successfully."
    exit 0
fi

# Update pyproject.toml
sed -i '' -E "s/^version = \"$CURRENT_VERSION\"/version = \"$TARGET_VERSION\"/" "$REPO_ROOT/pyproject.toml"

# Update frontend/package.json
sed -i '' -E "s/\"version\": \"$CURRENT_VERSION\"/\"version\": \"$TARGET_VERSION\"/" "$REPO_ROOT/frontend/package.json"

# Sync uv.lock to the new project version (uv normalises, e.g. 0.1.0-alpha.1 -> 0.1.0a1)
uv lock

# Commit version bump
git add "$REPO_ROOT/pyproject.toml" "$REPO_ROOT/frontend/package.json" "$REPO_ROOT/uv.lock"
git commit -m "chore(release): bump version to $TARGET_TAG"

# Create annotated tag
git tag -a "$TARGET_TAG" -m "Release $TARGET_TAG"

echo "=============================================================================="
echo " ✅ Release $TARGET_TAG prepared and tagged successfully!"
echo "=============================================================================="
echo
echo "To trigger the automated GitHub Actions GHCR build & release deployment, run:"
echo "    git push origin $CURRENT_BRANCH && git push origin $TARGET_TAG"
echo
