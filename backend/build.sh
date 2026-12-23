#!/bin/sh
set -e
go mod tidy
go build -trimpath -ldflags="-s -w" -o server .
