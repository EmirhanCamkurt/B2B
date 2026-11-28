#!/bin/sh

set -e

INTERFACE="${1:-eth0}"

sudo tc qdisc del dev "$INTERFACE" root 2>/dev/null || true

run_profile() {
  name="$1"
  netem="$2"

  echo "Running $name: $netem"
  if [ -n "$netem" ]; then
    sudo tc qdisc add dev "$INTERFACE" root netem $netem
  fi
  curl -s http://localhost:8080/telemetry
  sleep 30
  curl -s http://localhost:8080/telemetry
  sudo tc qdisc del dev "$INTERFACE" root
  echo
}

run_profile baseline ""
run_profile medium-delay "delay 100ms 10ms"
run_profile high-latency "delay 300ms 30ms"
run_profile hostile-loss "delay 100ms 10ms loss 5%"
