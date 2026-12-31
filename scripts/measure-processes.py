#!/usr/bin/env python3
"""Measure a Linux process tree; no network, message content or command-line collection."""
import argparse
import json
import os
import time
from pathlib import Path

PROC = Path('/proc')
TICKS = os.sysconf('SC_CLK_TCK')
PAGE_KIB = os.sysconf('SC_PAGE_SIZE') / 1024


def snapshot(root):
    processes = {}
    children = {}
    for entry in PROC.iterdir():
        if not entry.name.isdigit():
            continue
        try:
            # The command field in /proc/PID/stat can contain spaces and parentheses.
            values = (entry / 'stat').read_text().rsplit(')', 1)[1].split()
            pid = int(entry.name)
            ppid = int(values[1])
            processes[pid] = (int(values[19]), int(values[11]) + int(values[12]),
                              max(0, int(values[21])) * PAGE_KIB)
            children.setdefault(ppid, []).append(pid)
        except (OSError, ValueError, IndexError):
            continue
    if root not in processes:
        raise RuntimeError('The selected root process is no longer available.')
    result = {}
    queue = [root]
    while queue:
        pid = queue.pop()
        if pid in result:
            continue
        result[pid] = processes[pid]
        queue.extend(children.get(pid, ()))
    return result


def memory(tree):
    pss = 0
    for pid in tree:
        try:
            # PSS apportions shared pages rather than counting them for every process.
            line = next(line for line in (PROC / str(pid) / 'smaps_rollup').read_text().splitlines()
                        if line.startswith('Pss:'))
            pss += int(line.split()[1])
        except (OSError, StopIteration, ValueError, IndexError):
            return {'metric': 'RSS (shared memory may be counted multiple times)',
                    'MiB': round(sum(record[2] for record in tree.values()) / 1024, 2)}
    return {'metric': 'PSS', 'MiB': round(pss / 1024, 2)}


def measure(pid, seconds):
    before = snapshot(pid)
    start = time.monotonic()
    time.sleep(seconds)
    after = snapshot(pid)
    elapsed = time.monotonic() - start
    if before[pid][0] != after[pid][0]:
        raise RuntimeError('Root PID was reused; repeat the measurement.')
    stable = {p for p in before.keys() & after.keys() if before[p][0] == after[p][0]}
    ticks = sum(max(0, after[p][1] - before[p][1]) for p in stable)
    return {
        'duration_seconds': round(elapsed, 2),
        'process_count_start': len(before), 'process_count_end': len(after),
        'processes_started_or_reused': len(after) - len(stable),
        'processes_exited_or_reused': len(before) - len(stable),
        'cpu_percent_of_one_core_stable_processes': round(100 * ticks / TICKS / elapsed, 2),
        'memory_end': memory(after),
        'note': 'CPU excludes started/exited processes; repeat if process churn is significant.'
    }


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--pid', type=int, required=True, help='AWhatsapp main process PID')
    parser.add_argument('--seconds', type=float, default=60)
    args = parser.parse_args()
    if args.pid <= 0 or not 0.1 <= args.seconds <= 3600:
        parser.error('PID must be positive and duration between 0.1 and 3600 seconds')
    try:
        print(json.dumps(measure(args.pid, args.seconds), indent=2))
    except RuntimeError as error:
        parser.exit(1, str(error) + '\n')
