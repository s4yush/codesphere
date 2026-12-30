#!/usr/bin/env bash
# Starts the app in a simulated iPhone and reads its first page.
#   scripts/try-iphone.sh boot            starts the phone and returns at once, it needs some minutes
#   scripts/try-iphone.sh PATH/App.app    installs the app, opens it and waits for the first page
set -euo pipefail
say() { echo "$(date +%T) $1"; }
# limit SECONDS COMMAND... stops a command that hangs. macOS has no "timeout".
limit() { perl -e 'alarm shift; exec @ARGV' "$@"; }

phone="$(xcrun simctl list devices available -j | python3 -c '
import json, sys
phones = [d for runtime, all in sorted(json.load(sys.stdin)["devices"].items()) if "iOS" in runtime for d in all if d["name"].startswith("iPhone")]
started = [d for d in phones if d["state"] != "Shutdown"]
print((started or phones)[-1]["udid"])')"

if [ "$1" = boot ]; then
  limit 60 xcrun simctl boot "$phone"
  exit 0
fi

fail() {
  echo "::error::$1"
  exit 1
}
xcrun simctl boot "$phone" 2> /dev/null || true
say "Waiting for the phone"
limit 420 xcrun simctl bootstatus "$phone" > boot.log 2>&1 || fail "The phone did not start: $(tail -n 3 boot.log | tr '\n' ' ')"
say "Installing"
limit 180 xcrun simctl install "$phone" "$1" || fail "The app could not be installed"
say "Opening"
limit 120 xcrun simctl launch "$phone" io.github.s4yush.codesphere || fail "The app could not be opened"

cat > read.swift <<'S'
import AppKit
import Vision
let image = NSImage(contentsOfFile: CommandLine.arguments[1])!.cgImage(forProposedRect: nil, context: nil, hints: nil)!
let request = VNRecognizeTextRequest()
request.recognitionLevel = .fast
try VNImageRequestHandler(cgImage: image).perform([request])
print((request.results ?? []).compactMap { $0.topCandidates(1).first?.string }.joined(separator: " | "))
S
swiftc -o read-screen read.swift
text=""
for try in 1 2 3 4 5 6 7 8; do
  sleep 8
  limit 60 xcrun simctl io "$phone" screenshot "screen-$try.png" > /dev/null 2>&1 || continue
  text="$(limit 60 ./read-screen "screen-$try.png" || true)"
  say "$text"
  if [[ "$text" == *"free account"* ]]; then
    echo "::notice::The iPhone app starts and shows: $text"
    exit 0
  fi
done
fail "The first page did not appear. On the screen: $text"
