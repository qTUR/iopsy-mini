# Oracle Always Free — steps (about 20 minutes)

You do these (account + card are yours); then run one script.

1. Sign up at oracle.com/cloud/free (credit/debit card required; prepaid/virtual cards are rejected). Pick a home region near you; it cannot be changed later.
2. Compute -> Instances -> Create. Image: Ubuntu 24.04. Shape: Ampere A1 (VM.Standard.A1.Flex, 1-2 OCPU, 6-12 GB), "Always Free eligible". If "Out of capacity", retry later or use the AMD micro shape (works, slower). Add your SSH key; note the public IP.
3. Networking -> your VCN -> Security List -> ingress rules (source 0.0.0.0/0): TCP 80, TCP 443, TCP 7901, UDP 7902.
4. SSH in and run:
   ```
   curl -fsSL https://raw.githubusercontent.com/qTUR/iopsy-mini/master/deploy/setup.sh -o setup.sh
   sudo bash setup.sh <YOUR_PUBLIC_IP>
   ```
5. Open the printed `https://<ip-with-dashes>.sslip.io` on phone and computer.

Checks: `systemctl status iopsy-mini`, `journalctl -u iopsy-mini -f`, `curl https://<host>/api/info`.
Caveats: the keep-busy timer is a mitigation for Oracle's idle reclaim and is untested; the script has not been run on a real Oracle VM; sslip.io is a third-party free DNS service (use your own domain later if you like).
