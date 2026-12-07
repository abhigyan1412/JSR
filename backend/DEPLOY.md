# Contact form backend — Oracle Cloud deployment guide

Replaces Web3Forms. The website stays on GitHub Pages; only the contact form posts to
`https://api.jsrnetsol.com/inquiry`, which saves each inquiry (with its privacy consent record)
in a SQLite database on your VM and emails the team.

```
Visitor ── jsrnetsol.com (GitHub Pages) ── form POST ──► api.jsrnetsol.com (Caddy, HTTPS)
                                                          └─► Node app :3000 (localhost only)
                                                                ├─► SQLite /var/lib/jsr-inquiry/inquiries.db
                                                                └─► OCI Email Delivery ─► team + submitter confirmation
```

Web3Forms keeps working until step 7, so no inquiries are lost during the switch.

---

## 1. Oracle account (once)
1. Sign in to the OCI Console. Home region should be **India West (Mumbai)** or **India South (Hyderabad)**.
2. *Recommended:* Billing → Upgrade to **Pay As You Go**. You stay on Always Free resources at no cost,
   but Oracle stops reclaiming "idle" free VMs. Then Billing → Budgets → create a budget alert of ₹1.

## 2. Create the VM
1. Compute → Instances → **Create instance**.
2. Image: **Canonical Ubuntu 24.04**. Shape: **VM.Standard.A1.Flex** (Ampere), 1 OCPU, 6 GB.
   If Ampere capacity is unavailable, use **VM.Standard.E2.1.Micro**.
3. SSH keys: on your PC run this in PowerShell and upload the `.pub` file:
   ```powershell
   ssh-keygen -t ed25519 -f "$HOME\.ssh\jsr-oci"
   ```
4. Create. Note the **public IP address**. Then, on the instance's VNIC, make that IP **Reserved** so it never changes.

## 3. Open the web ports in Oracle's network
Networking → Virtual Cloud Networks → your VCN → Security Lists → Default → **Add Ingress Rules**:
- Source `0.0.0.0/0`, TCP, destination port **80**
- Source `0.0.0.0/0`, TCP, destination port **443**

Leave port 22 (SSH) as is; ideally restrict its source to your office IP.

## 4. DNS
At your domain's DNS provider add: `api.jsrnetsol.com  A  <VM public IP>`.

## 5. Email Delivery (sends the notification emails)
1. Developer Services → **Email Delivery** → Email Domains → create `jsrnetsol.com`.
2. Add the **DKIM** record and the **SPF** record it shows you to your DNS
   (if you already have an SPF record, merge `include:` into it; don't create a second one).
3. Approved Senders → add `noreply@jsrnetsol.com`.
4. Identity → your user → **SMTP Credentials** → generate. Copy the username and password now (shown once).
5. Note the SMTP endpoint for your region (Email Delivery → Configuration), e.g.
   `smtp.email.ap-mumbai-1.oci.oraclecloud.com`.

## 6. Install on the VM
```powershell
ssh -i "$HOME\.ssh\jsr-oci" ubuntu@<VM public IP>
```
Then on the VM:
```bash
git clone https://github.com/abhigyan1412/JSR.git && cd JSR/backend
sudo bash deploy/setup.sh
sudo nano /etc/jsr-inquiry/env      # fill SMTP_HOST, SMTP_USER, SMTP_PASS
sudo systemctl restart jsr-inquiry
curl -s https://api.jsrnetsol.com/health   # → {"ok":true}
```
Caddy fetches the HTTPS certificate automatically once DNS (step 4) points at the VM.

### Backups to Object Storage
1. Storage → Buckets → create `jsr-inquiry-backups` (private).
2. Bucket → **Pre-Authenticated Requests** → create: *Objects with prefix*, access **Permit object writes**,
   expiry e.g. 1 year. Copy the URL.
3. On the VM:
   ```bash
   echo '<PAR URL>' | sudo tee /etc/jsr-inquiry/backup-par-url >/dev/null && sudo chmod 600 /etc/jsr-inquiry/backup-par-url
   sudo /usr/local/bin/jsr-inquiry-backup     # test now; runs nightly at 02:30 after this
   ```
4. Optional: bucket → Lifecycle Policy → delete objects older than 30 days.
   Put a reminder in your calendar to renew the PAR before it expires.

## 7. Switch the website over
1. Submit a test with curl from your PC (should return `{"ok":true,...}`, email the inquiry recipients, and send a confirmation email to the submitter):
   ```powershell
   curl.exe -s -X POST https://api.jsrnetsol.com/inquiry -H "Origin: https://jsrnetsol.com" -H "Content-Type: application/json" -d '{\"name\":\"Test\",\"company\":\"JSR\",\"role\":\"IT\",\"email\":\"test@jsrnetsol.com\",\"phone\":\"9810078410\",\"city\":\"Delhi\",\"interest\":\"storage\",\"privacy_consent\":\"Agreed\"}'
   ```
2. In `js/main.js` set:
   ```js
   const INQUIRY_ENDPOINT = "https://api.jsrnetsol.com/inquiry";
   ```
   and delete the Web3Forms `else { ... }` branch and its access key.
3. In `privacy.html` §3 replace the Web3Forms paragraph with: *Inquiry submissions are sent over
   encrypted HTTPS to JSR NetSol's own server hosted on Oracle Cloud Infrastructure in India.*
   Bump `PRIVACY_POLICY_VERSION` in `/etc/jsr-inquiry/env` to the new "Last updated" date.
4. Push to main, submit the live form once, then delete the form in your Web3Forms dashboard.

---

## Day-to-day

| Task | Command (on the VM) |
|---|---|
| Export all inquiries to Excel | `cd /opt/jsr-inquiry && sudo -u jsrinquiry env DB_PATH=/var/lib/jsr-inquiry/inquiries.db node src/export-csv.js > ~/inquiries.csv` then `scp` it to your PC |
| Only since a date | add `--since 2026-12-01` |
| Inquiries whose email failed | `sudo sqlite3 /var/lib/jsr-inquiry/inquiries.db "select id,created_at,company,email from inquiries where email_status='failed'"` |
| App logs | `journalctl -u jsr-inquiry -n 100` |
| Restart | `sudo systemctl restart jsr-inquiry` |
| Deploy code changes | `cd ~/JSR && git pull && cd backend && sudo bash deploy/setup.sh` |
| Delete one person's data (privacy request) | `sudo sqlite3 /var/lib/jsr-inquiry/inquiries.db "delete from inquiries where email='person@example.com'"` (also remove from older backups if required) |

## Security notes (ISO 27001)
- The app listens only on `127.0.0.1`; only Caddy (ports 80/443) is reachable from the internet.
- Accepts requests only from `jsrnetsol.com` origins, max 5 per IP per hour, 20 KB max, hidden anti-spam field.
- Runs as an unprivileged `jsrinquiry` user under systemd sandboxing; DB and env file are not world-readable.
- Ubuntu security updates install automatically (`unattended-upgrades`).
- SSH: key-only (OCI default). Restrict port 22 to your office IP in the security list.
- Each record stores consent time, privacy policy version, IP and user agent as evidence of consent.
