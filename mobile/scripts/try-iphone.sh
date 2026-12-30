#!/usr/bin/env bash
# Starts the app in a simulated iPhone and reads its first page. Usage: scripts/try-iphone.sh PATH/App.app
set -euo pipefail
app="$1"
phone="$(xcrun simctl list devices available -j | python3 -c '
import json, sys
phones = [d["udid"] for runtime, all in sorted(json.load(sys.stdin)["devices"].items()) if "iOS" in runtime for d in all if d["name"].startswith("iPhone")]
print(phones[-1])')"
xcrun simctl boot "$phone" || true
xcrun simctl bootstatus "$phone" -b > /dev/null
xcrun simctl install "$phone" "$app"
xcrun simctl launch "$phone" io.github.s4yush.codesphere
cat > read.swift <<'S'
import AppKit
import Vision
let image = NSImage(contentsOfFile: CommandLine.arguments[1])!.cgImage(forProposedRect: nil, context: nil, hints: nil)!
let request = VNRecognizeTextRequest()
try VNImageRequestHandler(cgImage: image).perform([request])
print((request.results ?? []).compactMap { $0.topCandidates(1).first?.string }.joined(separator: " | "))
S
for try in 1 2 3 4 5 6; do
  sleep 10
  xcrun simctl io "$phone" screenshot "screen-$try.png" > /dev/null 2>&1
  text="$(swift read.swift "screen-$try.png" 2> /dev/null)"
  echo "$text"
  if [[ "$text" == *"Create a free account"* ]]; then
    echo "::notice::The iPhone app starts and shows: $text"
    exit 0
  fi
done
echo "::error::The first page did not appear. On the screen: $text"
exit 1
