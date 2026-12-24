# Run everything on one VPS

This is the simplest setup. One server runs the website, the API, the database and the code sandboxes.

```
Browser --HTTPS--> Caddy (ports 80, 443)
                     |-- /api/*  --> Go backend --> PostgreSQL
                     |                   `--> Docker: one short-lived container per code run
                     `-- everything else --> nginx serving the React build
```

## What to ask your provider

The VPS must be a full virtual machine (KVM) so that Docker works. Containers based on OpenVZ or LXC usually cannot run Docker. Use Ubuntu 22.04 or 24.04 with at least 2 vCPU, 4 GB RAM and 30 GB disk.

## Steps

1. Log in over SSH: `ssh root@YOUR_SERVER_IP`
2. Update: `apt update && apt upgrade -y`
3. DNS: at your domain provider add an A record, name `@` or a subdomain such as `practice`, pointing to the server IP. No domain yet? Use `YOUR-IP-WITH-DASHES.sslip.io`, for example `203-0-113-10.sslip.io`, which points to that IP for free.
4. Get the project: `apt install -y git && git clone https://github.com/s4yush/codesphere.git && cd codesphere`
5. Run the setup script. It installs Docker, opens ports 22, 80 and 443, creates `.env` with random secrets and starts everything:

```
sudo bash scripts/setup-vps.sh
```

6. Wait for the first build, 10 to 20 minutes, since it downloads the language images. Then open `https://YOUR_DOMAIN`.
7. Log in with the admin account printed by the script, open Admin and check that the questions exist.
8. Open the problem Sum of Two Numbers, choose Python, paste `a, b = map(int, input().split())` and `print(a + b)` on two lines, and press Submit. You should see Accepted.

Google sign-in, Cloudflare and email are optional. The [README](../README.md#settings) lists the settings.

## Daily use

| Task | Command |
| --- | --- |
| Status | `docker compose ps` |
| Logs | `docker compose logs -f backend` |
| Update the code | `git pull && docker compose up -d --build` |
| Update with [finished images](../README.md#releases-and-packages) | `git pull`, set `CODESPHERE_VERSION` in `.env`, then `docker compose pull backend frontend && docker compose up -d` |
| Use changed settings | `docker compose up -d` |
| Restart | `docker compose restart` |
| Backup | `scripts/backup.sh`, then add the cron line from [OPERATIONS.md](OPERATIONS.md) |

## Harden the server

- Log in with an SSH key and set `PasswordAuthentication no` in `/etc/ssh/sshd_config`.
- `apt install -y fail2ban unattended-upgrades`
- Keep nothing else on this server. The backend controls Docker, so a break-in there reaches the whole machine.
- Run `scripts/security-audit.sh` after setup.

## Problems

| Symptom | Fix |
| --- | --- |
| Backend keeps restarting | `docker compose logs backend`. It names the `.env` value that is missing or still a placeholder. |
| No HTTPS or certificate error | DNS does not point to the server yet, or ports 80 and 443 are blocked at the provider firewall. Check `docker compose logs proxy`. |
| "code runner is unavailable" | Sandbox images are missing. Run `docker images \| grep codesphere-sandbox`, you should see 7. If not, `docker compose build`. |
| Java or Rust runs are killed | Not enough RAM. Add swap: `fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile`. |
| The disk fills up | `docker system df` shows what Docker uses. `docker builder prune` removes old build files. |
| Google says `redirect_uri_mismatch` | The address in the Google client must be exactly `https://YOUR_DOMAIN/api/auth/google/callback`. |
| Cannot connect to the Docker daemon | `systemctl start docker`. |
