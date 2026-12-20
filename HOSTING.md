# Permanent hosting for IOPsy mini

Findings of 2026-12-20 (full notes with sources: side-session-notes `iopsy-mini-hosting-research.md`; unverified: exact Hetzner/GCP numbers).

**Why not home / GitHub Pages / Cloudflare Tunnel:** Pages is static only; tunnels carry HTTP+WebSocket but not LiveKit media (UDP/TCP); a CGNAT/symmetric-NAT home line cannot accept inbound media.

| Option | Cost | Verdict |
|---|---|---|
| Oracle Cloud Always Free (A1 Arm VM, public IP, open ports) | $0, but needs a credit/debit card at signup; idle instances are reclaimed after 7 days of <20% usage; "out of capacity" is common | Best free route; needs a keep-busy cron |
| Hetzner (or similar) small VPS | ~EUR 5-6/mo | Most reliable |
| Fly.io | $5/mo usage allowance, then pay-as-you-go | Possible, more fiddly for UDP |
| LiveKit Cloud free + free ws host | 5,000 participant-min/mo | Not permanent (2-3 sessions/month) |
| Railway / Render / Koyeb free | no inbound UDP confirmed | No |

## Setup on a VPS (Linux)
1. Install Node 22, download the Linux `livekit-server` into `bin/`, `npm ci && npm run build`.
2. Open firewall: TCP 80/443 (Caddy), UDP 7902, TCP 7901. Run with `LK_EXTERNAL_IP=1 PORT=3010 node server/index.mjs` (systemd).
3. Caddy reverse proxy `yourname.example` -> `localhost:3010` (auto HTTPS; a free DuckDNS subdomain works). WebSocket and `/lk` pass through the same proxy.
4. Phones/computers open `https://yourname.example`.
