# Putting EduTrack online

Everything runs on one Linux server with Docker: the site, the reminder worker, the database, HTTPS and daily backups. [deploy/compose.yml](../deploy/compose.yml) describes it.

## Before you start

- **A server** with Ubuntu or Debian, 2 GB of memory or more, and ports 80 and 443 open to the internet. Both ordinary (x86) and ARM servers work. For Oracle's free server, start with [launch-oracle.md](launch-oracle.md).
- **An address.** A domain, or a free name from a service such as DuckDNS. Add an `A` record that points to the server's IP address.
- **An email service** with SMTP, for "Forgot your password?". The site runs without one, but then nobody who forgets their password gets back in by themselves.
- **The legal pages.** Fill in [operator.ts](../client/src/features/site/operator.ts) and have the Terms and the Privacy Policy checked. Until then both say that they are drafts.

## Start it

On the server, [install Docker](https://docs.docker.com/engine/install/), then:

```sh
git clone https://github.com/stackNova7/Edutrack.git
cd Edutrack/deploy
cp .env.example .env
sed -i "s/^POSTGRES_PASSWORD=.*/POSTGRES_PASSWORD=$(openssl rand -hex 32)/; s/^JWT_SECRET=.*/JWT_SECRET=$(openssl rand -hex 32)/" .env
nano .env
docker compose up -d --build --wait
```

The `sed` line fills in the two passwords. Run it only this once: a new database password would lock the site out of its database. In `nano`, set `SITE_ADDRESS` and anything else you have, then save with Ctrl+O, Enter and Ctrl+X. [.env.example](../deploy/.env.example) explains each value. The first start takes a few minutes. Then open the site and check that you can sign up, add a task and get a "Forgot your password?" email.

The logs go to the system's journal. To delete them after 14 days, put `MaxRetentionSec=14day` in `/etc/systemd/journald.conf`, run `sudo systemctl restart systemd-journald`, and set `logDays` in `operator.ts` to `14`.

## Update it

```sh
cd Edutrack
git pull
cd deploy
docker compose up -d --build --wait
```

The database is brought up to date before the new version starts. The site is away for a few seconds.

## Backups

The database is saved to `deploy/backups` when the setup starts and every day after, and each backup is kept for 14 days. If you change that, change what the Privacy Policy says about it.

**Copy them off the server too**, or you lose them together with it. From your own computer, for example:

```sh
sftp -s "sudo /usr/lib/openssh/sftp-server" "ubuntu@your-server:Edutrack/deploy/backups/*.dump" .
```

Only `root` can read the backups, which is why the command asks for `sudo`. It works where `sudo` needs no password, as on most cloud servers. The files hold everyone's data, so keep the copies somewhere private, and delete old ones: the Privacy Policy says how long deleted data can stay in backups.

To go back to a backup:

```sh
cd Edutrack/deploy
sudo ls backups
sudo ./restore.sh edutrack-2027-01-31-030000.dump
```

It saves the database as it is now first. Anything people added after the backup is gone from the site, and accounts deleted after it are back: delete those again.

## Look after it

| To                    | Run in `deploy`                                 |
| --------------------- | ----------------------------------------------- |
| See what is running   | `docker compose ps`                             |
| Read the latest logs  | `docker compose logs --tail 100 app`            |
| Check the last backup | `docker compose logs --tail 5 backup`           |
| Make a backup now     | `docker compose exec backup sh /backup.sh once` |
| Stop it, keeping data | `docker compose down`                           |

`docker compose down -v` also deletes the database.

`https://your-address/api/health` answers 200 while the site and its database work. A free uptime checker can watch it and email you when it doesn't.
