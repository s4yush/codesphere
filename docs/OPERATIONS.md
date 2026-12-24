# Operations

The commands are for the one-server setup. If you use Vercel for the frontend, put `COMPOSE_FILE=docker-compose.api.yml` in front of them.

## Backups

`scripts/backup.sh` saves the database, compresses the file, keeps the last 14 days in `backups/` and can copy it off the server with rclone.

```
scripts/backup.sh
```

Run it every night. Add this line with `crontab -e` on the server and adjust the path:

```
15 2 * * * cd /root/codesphere && scripts/backup.sh >> backups/backup.log 2>&1
```

Keep a copy away from the server. Set `BACKUP_REMOTE=remote:codesphere-backups` (an rclone remote) in the cron line, or copy the `backups` folder to another machine.

Test the restore on a spare machine at least once. A backup that was never restored is not a backup.

```
scripts/restore.sh backups/codesphere-20261125T021500Z.sql.gz
```

## Email

Password reset and email verification need a mail server. Set `SMTP_HOST`, `SMTP_PORT` (587, STARTTLS), `SMTP_USER`, `SMTP_PASSWORD` and `SMTP_FROM` in `.env`, for example `CodeSphere <no-reply@yourdomain.com>`. Any provider works (Brevo, Mailgun, Amazon SES, Postmark). Port 465 is not supported. Without these settings both features stay off and the rest still works.

Add SPF and DKIM records for your domain at the mail provider or the messages will land in spam.

## Updating

```
git pull
docker compose up -d --build
```

Database changes run by themselves at the start. Make a backup first.

If your server uses the [finished images](../README.md#releases-and-packages), change `CODESPHERE_VERSION` in `.env` to the new version and run this instead:

```
git pull
docker compose pull backend frontend
docker compose up -d
```

## Logs

```
docker compose logs -f backend
```

The logs hold the method, path, status and duration of every request. They never hold passwords, tokens or request bodies.

## Error alerts

Add free uptime monitoring such as UptimeRobot on `https://YOUR_DOMAIN/api/health` so you get a message when the server is down.
