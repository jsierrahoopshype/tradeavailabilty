// Turns the roster sheet's CSV into players.json, and refuses anything that is not a full player list:
// an error page, a half-loaded sheet or a sheet with its first columns moved. A refused file leaves
// players.json as it was and fails the run. Run: node scripts/sync_players.mjs data.csv players.json
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const MIN_PLAYERS = 350;   // a full league has 450 to 550
const TEAMS = 30;

function cells(line) {
  const values = [];
  let current = '', inQuotes = false;
  for (const char of line) {
    if (char === '"') inQuotes = !inQuotes;
    else if (char === ',' && !inQuotes) { values.push(current.trim()); current = ''; }
    else current += char;
  }
  values.push(current.trim());
  return values;
}

export function convert(csv) {
  const lines = csv.split('\n').filter((l) => l.trim());
  if (!lines.length) throw new Error('the file is empty');
  if (/^\s*<|<html|<script/i.test(csv)) throw new Error('that is a web page, not the sheet');
  const headers = cells(lines[0]);
  if (headers[0].toUpperCase() !== 'PLAYER' || (headers[2] || '').toUpperCase() !== 'TEAM') throw new Error('the first columns are not PLAYER and TEAM');
  const players = lines.slice(1).map((line) => {
    const values = cells(line);
    return Object.fromEntries(headers.map((h, i) => ['_col' + i, values[i] || '']));
  }).filter((p) => p._col0 && p._col2 && p._col3);
  const paid = players.filter((p) => /^\$[\d,]+$/.test(p._col3)).length;
  const teams = new Set(players.map((p) => p._col2)).size;
  if (players.length < MIN_PLAYERS) throw new Error(`only ${players.length} players`);
  if (paid < players.length * 0.9) throw new Error(`only ${paid} of ${players.length} players have a salary`);
  if (teams < TEAMS) throw new Error(`only ${teams} teams`);
  return players;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const players = convert(fs.readFileSync(process.argv[2], 'utf8'));
    fs.writeFileSync(process.argv[3], JSON.stringify(players));
    console.log(`Converted ${players.length} players`);
  } catch (e) {
    console.log(`::error::players.json was not changed: ${e.message}`);
    process.exit(1);
  }
}
