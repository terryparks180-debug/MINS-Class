#!/bin/bash

# Music Man API Smoke Tests
# Tests core API endpoints using cURL

set -e

BASE_URL="${BASE_URL:-http://localhost:3000}"

echo "=== Music Man API Smoke Tests ==="
echo "Testing against: $BASE_URL"
echo ""

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Function to check HTTP status code
check_status() {
  local response=$1
  local expected=$2
  local endpoint=$3

  local status=$(echo "$response" | head -n 1 | awk '{print $2}')

  if [ "$status" = "$expected" ]; then
    echo -e "${GREEN}✓${NC} $endpoint - Status: $status"
    return 0
  else
    echo -e "${RED}✗${NC} $endpoint - Expected: $expected, Got: $status"
    return 1
  fi
}

echo "1. Testing health check endpoint..."
response=$(curl -s -w "\n%{http_code}" "$BASE_URL/api/health")
check_status "$response" "200" "GET /api/health"
echo ""

echo "2. Testing GET /api/songs..."
response=$(curl -s -w "\n%{http_code}" "$BASE_URL/api/songs")
check_status "$response" "200" "GET /api/songs"
echo ""

echo "3. Testing GET /api/setlists..."
response=$(curl -s -w "\n%{http_code}" "$BASE_URL/api/setlists")
check_status "$response" "200" "GET /api/setlists"
echo ""

echo "4. Testing POST /api/setlists (create test setlist)..."
# Create a test setlist using a known user ID from seed data
test_user_id="10000000-0000-4000-8000-000000000001"
test_setlist_name="Smoke Test Setlist $(date +%s)"

response=$(curl -s -w "\n%{http_code}" \
  -X POST \
  -H "Content-Type: application/json" \
  -d "{\"name\": \"$test_setlist_name\", \"owner_user_id\": \"$test_user_id\"}" \
  "$BASE_URL/api/setlists")

if check_status "$response" "201" "POST /api/setlists"; then
  # Extract setlist_id for cleanup
  setlist_id=$(echo "$response" | grep -o '"setlist_id":"[^"]*"' | cut -d'"' -f4)
  echo "Created setlist with ID: $setlist_id"
  echo ""

  echo "5. Testing GET /api/practice-settings with valid song ID..."
  # Use a known song ID from seed data
  test_song_id="20000000-0000-4000-8000-000000000001"
  response=$(curl -s -w "\n%{http_code}" "$BASE_URL/api/practice-settings/$test_song_id")
  # 404 is acceptable if no practice settings exist, 200 if they do
  status=$(echo "$response" | head -n 1 | awk '{print $2}')
  if [ "$status" = "200" ] || [ "$status" = "404" ]; then
    echo -e "${GREEN}✓${NC} GET /api/practice-settings - Status: $status"
  else
    echo -e "${RED}✗${NC} GET /api/practice-settings - Expected 200 or 404, Got: $status"
    exit 1
  fi
  echo ""

  echo "6. Testing PUT /api/practice-settings (update test settings)..."
  response=$(curl -s -w "\n%{http_code}" \
    -X PUT \
    -H "Content-Type: application/json" \
    -d "{\"tempo_bpm\": 120, \"loop_start_seconds\": 10, \"loop_end_seconds\": 30, \"count_in_beats\": 4}" \
    "$BASE_URL/api/practice-settings/$test_song_id")
  check_status "$response" "200" "PUT /api/practice-settings"
  echo ""

  echo "7. Cleanup: Deleting test setlist..."
  # Note: This endpoint doesn't exist yet, so we skip actual cleanup
  echo "Cleanup skipped (delete endpoint not implemented)"
  echo ""

  echo "=== All smoke tests passed ==="
else
  echo "=== Smoke tests failed ==="
  exit 1
fi
