# Putting EduTrack online on Oracle's free server

These steps get you a free server and an address. [launch.md](launch.md) covers everything after that. Oracle changes its pages now and then, so a button may have another name.

## Know this first

- **What is free:** up to 2 cores and 12 GB of memory on an ARM server, 200 GB of disk, and 10 TB of traffic a month ([Oracle's list](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm)).
- **Oracle may take back a quiet server.** It counts as idle when processor, network and memory use all stay under 20% for 7 days. A new site hardly uses the first two, so memory is what counts, and step 3 picks a small server for that reason.
- **So keep copies of the backups somewhere else.** With a backup, the site can move to another server in an hour or so. Without one, everything is lost.

## 1. Make the account

Sign up at [oracle.com/cloud/free](https://www.oracle.com/cloud/free/). Oracle asks for a phone number and a credit card, or a debit card that works like one, and may hold a small amount on it for a while. Prepaid and virtual cards are refused, and each person may have one free account.

Choose the **home region** with care: the free server can only be there. Pick one near your students.

## 2. Make a key for signing in

In PowerShell on your computer:

```powershell
ssh-keygen -t ed25519
```

Press Enter to accept the suggested place. If it says that the file already exists, answer `n` and use the key you have. Then show the public half, which is the one you give to Oracle:

```powershell
Get-Content "$HOME\.ssh\id_ed25519.pub"
```

Never share the other file, `id_ed25519`.

## 3. Make the server

In the Oracle console, open **Compute, Instances, Create instance**:

| Setting    | Choose                                                                      |
| ---------- | --------------------------------------------------------------------------- |
| Image      | Canonical Ubuntu 24.04, not the "Minimal" one                               |
| Shape      | Ampere, `VM.Standard.A1.Flex`, with **2 OCPUs and 2 GB** of memory          |
| Networking | A new virtual cloud network with a public subnet, and a public IPv4 address |
| SSH keys   | Paste the public key from step 2                                            |

If it says **Out of capacity**, Oracle has no free servers left in your region right now. Try another availability domain if your region has more than one, or try again later. Upgrading the account to Pay As You Go can also help, and the free server stays free, but then anything above the free limits is charged to your card.

2 GB is enough to run and update EduTrack, and small enough that normal use should stay above the 20% line. After a few days, look at **Memory utilization** among the server's metrics to be sure. You can give it more memory later, up to the free 12 GB.

Write down the server's **public IP address**.

## 4. Let visitors in

Oracle blocks everything except signing in. On the server's page, open its subnet, then the default security list, and add an **ingress rule**:

- Source CIDR: `0.0.0.0/0`
- IP protocol: TCP
- Destination port range: `80,443`

Other guides also change the firewall on the server itself, with `iptables` or `ufw`. EduTrack doesn't need that, because Docker opens its own ports, and a mistake there can lock you out.

## 5. Get an address

For a free one, sign in to [DuckDNS](https://www.duckdns.org), add a name such as `my-edutrack`, and put the server's public IP address next to it. The site is then at `my-edutrack.duckdns.org`. With your own domain, add an `A` record with that IP address.

## 6. Sign in and install Docker

In PowerShell, with your server's IP address:

```powershell
ssh ubuntu@203.0.113.10
```

On the server:

```sh
sudo apt-get update && sudo apt-get upgrade -y
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker ubuntu
sudo reboot
```

Wait a minute, sign in again, and follow [Start it](launch.md#start-it) in the main guide.
